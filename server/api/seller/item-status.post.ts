import { baseHeaders, expireAccountReads, gql, listingBeforeWrite, rateLimitError, rememberListingTransition, sessionToken, UPSTREAM } from '../../utils/upstream'
import type { ListingSnapshot } from '../../utils/listingTransitions'
import { manualListingChange } from '../../utils/manualListing'

export default defineEventHandler(async (event) => {
  if (!sessionToken(event)) throw createError({ statusCode: 401 })
  const origin = getHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) throw createError({ statusCode: 403 })
  const body = await readBody<{ itemId?: string; action?: 'discontinue' | 'republish' }>(event)
  const id = body?.itemId
  const action = body?.action
  if (typeof id !== 'string' || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id) ||
      (action !== 'discontinue' && action !== 'republish')) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid item status request' })
  }
  setHeader(event, 'cache-control', 'private, no-store')
  const previous = listingBeforeWrite(event, id)
  const result = await manualListingChange(event, id, async () => {
    const response = await fetch(`${UPSTREAM.rest}/item/${id}/${action}`, {
      method: 'POST',
      headers: baseHeaders(event, { accept: 'application/json' }),
      signal: AbortSignal.timeout(10_000),
    })
    if (response.status === 429) throw rateLimitError(response)
    const result = await response.json().catch(() => null)
    if (!response.ok) {
      throw createError({ statusCode: response.status, statusMessage: result?.message || 'Не удалось изменить статус товара' })
    }
    if (typeof result?.status !== 'string') {
      throw createError({ statusCode: 502, statusMessage: 'Playerok не вернул статус товара' })
    }
    return result
  }, () => ({ stop: action === 'discontinue' }))
  expireAccountReads(event)
  const status = {
    status: result.status,
    pauseAvailable: result.pauseAvailable,
    republishAvailable: result.republishAvailable,
    mayBePublished: result.mayBePublished,
    statusExpirationDate: result.statusExpirationDate ?? null,
    sequence: result.sequence ?? null,
  }
  const item = previous ?? (await gql<{ item?: ListingSnapshot }>('item', { id }, event).catch(() => null))?.item
  if (item?.id === id) rememberListingTransition(event, {
    ...item, ...status, updatedAt: result.updatedAt, statusPayment: result.statusPayment ?? null,
  }, previous?.status ?? (action === 'republish' ? 'DISCONTINUED' : undefined))
  return status
})
