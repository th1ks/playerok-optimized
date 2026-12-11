import { gql, rest, UpstreamGqlError } from '../utils/upstream'

/**
 * Everything the category page header needs, in one round trip:
 * game (logo, banner, category tabs) + category options/SEO + obtaining types + quick-deal widgets.
 * Upstream reads are cached individually so a rate-limited source can reuse its last result,
 * so the browser waits for one fast request instead of a chain of four.
 */
const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/i
function unlessRateLimited<T>(fallback: T) {
  return (error: { statusCode?: number }) => {
    if (error?.statusCode === 429) throw error
    return fallback
  }
}

export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  const gameSlug = String(q.game || '')
  const catSlug = String(q.category || '')
  if (!SLUG.test(gameSlug) || !SLUG.test(catSlug)) throw createError({ statusCode: 404, statusMessage: 'Not found' })

  const game = await gql<{ game: any }>('GamePage', { slug: gameSlug }, event)
    .then((d) => d?.game ?? null).catch(error => {
      if (error instanceof UpstreamGqlError && error.errors.some(e => e.extensions?.code === 'NOT_FOUND' || e.extensions?.http?.status === 404)) return null
      throw error
    })
  const base = game?.categories?.find((c: any) => c.slug === catSlug)
  if (!base) {
    setResponseStatus(event, 404)
    return { game, category: null, obtainingTypes: [], widgets: [] }
  }
  const id = base.id
  const [category, obtainingTypes, widgets] = await Promise.all([
    gql<{ gameCategory: any }>('GamePageCategory', { id }, event).then((d) => d?.gameCategory ?? null).catch(unlessRateLimited(null)),
    gql<{ gameCategoryObtainingTypes: { edges: Array<{ node: any }> } }>('gameCategoryObtainingTypes', { pagination: { first: 20 }, filter: { gameCategoryId: id } }, event)
      .then((d) => d.gameCategoryObtainingTypes.edges.map((e) => e.node)).catch(unlessRateLimited([])),
    rest<any[]>('/quick-deal-widgets?gameCategoryId=' + encodeURIComponent(id), event, 'rest', AbortSignal.timeout(5_000)).then((w) => (Array.isArray(w) ? w : [])).catch(unlessRateLimited([])),
  ])
  return { game, category: { ...base, ...(category || {}) }, obtainingTypes, widgets }
})
