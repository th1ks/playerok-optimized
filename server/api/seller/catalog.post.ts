import { baseHeaders, cached, rateLimitError, UPSTREAM } from '../../utils/upstream'
import type { H3Event } from 'h3'

const gameTypes = new Set(['GAME', 'MOBILE_GAME', 'APPLICATION'])
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i
const headers = baseHeaders(null, {
  accept: 'application/json',
  'content-type': 'application/json',
  'x-catalog-block': 'seller-landing',
})

async function catalog<T>(event: H3Event, kind: string, payload: object): Promise<T> {
  const body = JSON.stringify(payload)
  return cached(`seller-catalog:${kind}:${body}`, 5 * 60_000, async () => {
    const response = await fetch(`${UPSTREAM.catalog}/v1/catalog/${kind}`, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(8_000),
    })
    if (response.status === 429) throw rateLimitError(response)
    if (!response.ok) {
      throw createError({ statusCode: 502, statusMessage: 'Playerok catalog unavailable' })
    }
    return await response.json() as T
  }, event)
}

export default defineEventHandler(async (event) => {
  const body = await readBody<{
    kind?: 'games' | 'categories' | 'game-categories'
    type?: string
    categoryId?: string
    pinIds?: string[]
  }>(event)

  switch (body?.kind) {
    case 'games': {
      const { type, pinIds } = body
      if (type !== undefined && !gameTypes.has(type)) {
        throw createError({ statusCode: 400, statusMessage: 'Invalid game type' })
      }
      if (pinIds !== undefined && (!Array.isArray(pinIds) || pinIds.length > 30 || pinIds.some(id => typeof id !== 'string' || !uuid.test(id)))) {
        throw createError({ statusCode: 400, statusMessage: 'Invalid pinned games' })
      }
      return catalog(event, 'games', {
        filter: { ...(type ? { type } : {}), ...(pinIds?.length ? { pinIds } : {}) },
        page: { size: 30 },
      })
    }
    case 'categories':
      return catalog(event, 'categories', { page: { size: 24 } })
    case 'game-categories':
      if (body.categoryId !== undefined && (typeof body.categoryId !== 'string' || !uuid.test(body.categoryId))) {
        throw createError({ statusCode: 400, statusMessage: 'Invalid category' })
      }
      return catalog(event, 'game-categories', {
        filter: body.categoryId ? { categoryId: body.categoryId } : {},
        page: { size: 21, order: 'WEEKLY_REVENUE_DESC' },
      })
    default:
      throw createError({ statusCode: 400, statusMessage: 'Invalid seller catalog request' })
  }
})
