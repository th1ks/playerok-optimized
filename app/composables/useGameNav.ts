/**
 * Makes moving into a game/category page instant:
 *  - previews: games we already know (home carousel, search, cards) so the page can draw
 *    the hero and tabs on the very first frame;
 *  - a short client cache for the page header and the first feed page;
 *  - prefetch() warms both when a link is hovered / touched, so by the click the data is usually there.
 */
import type { CatalogFilter, CatalogOrder, CatalogPage } from '~/composables/useApi'
import { parseQuery, toCatalogFilter } from '~/utils/catalogFilters'

export interface GamePreview {
  id: string
  slug: string
  name: string
  logo?: { url: string } | null
  banner?: { url: string } | null
  categories: Array<{ id: string; slug: string; name: string }>
  /** false when only one category is known (e.g. taken from an item card) */
  full: boolean
}
export interface CategoryHead { game: any | null; category: any | null; obtainingTypes: any[]; widgets: any[] }

const TTL = 60_000
const headCache = new Map<string, { t: number; p: Promise<CategoryHead | null> }>()
const feedCache = new Map<string, { t: number; p: Promise<CatalogPage | null> }>()

function memo<T>(map: Map<string, { t: number; p: Promise<T> }>, key: string, fn: () => Promise<T>): Promise<T> {
  if (import.meta.server) return fn()
  const now = Date.now()
  const hit = map.get(key)
  if (hit && now - hit.t < TTL) return hit.p
  const p = fn()
  map.set(key, { t: now, p })
  p.then((v) => { if (v == null) map.delete(key) }, () => map.delete(key))
  if (map.size > 60) for (const [k, v] of map) if (now - v.t >= TTL) map.delete(k)
  return p
}

export function loadCategoryHead(gameSlug: string, catSlug: string): Promise<CategoryHead | null> {
  return memo(headCache, `${gameSlug}/${catSlug}`, () =>
    $fetch<CategoryHead>('/api/category-page', { query: { game: gameSlug, category: catSlug }, ignoreResponseError: true }).catch(() => null),
  )
}

export function loadCategoryFeed(filter: CatalogFilter, order: CatalogOrder | undefined, seed: number): Promise<CatalogPage | null> {
  const key = JSON.stringify([filter, order ?? null, seed])
  return memo(feedCache, key, () =>
    $fetch<CatalogPage>('/api/catalog', { method: 'POST', body: { kind: 'category-feed', filter, page: { seed, order } } }).catch(() => null),
  )
}

/** The feed filter of a category page opened without query parameters. */
export function defaultCategoryFilter(gameId: string, categoryId: string) {
  return toCatalogFilter(parseQuery({}, []), [], { gameId, categoryId })
}

export function toPreview(g: any, full = true): GamePreview | null {
  if (!g?.slug || !g?.id) return null
  return { id: g.id, slug: g.slug, name: g.name, logo: g.logo?.url ? { url: g.logo.url } : g.logoUrl ? { url: g.logoUrl } : null, banner: g.banner?.url ? { url: g.banner.url } : null, categories: (g.categories || []).map((c: any) => ({ id: c.id, slug: c.slug, name: c.name })), full }
}

export function useGameNav() {
  const previews = useState<Record<string, GamePreview>>('game-previews', () => ({}))
  const seed = useState<number>('feed-seed', () => {
    const saved = useCookie<number | null>('pl_feed_seed', { sameSite: 'lax' })
    const seed = saved.value
    if (typeof seed === 'number' && Number.isInteger(seed) && seed >= 0 && seed < 2_000_000_000) return seed
    const next = Math.floor(Math.random() * 2_000_000_000)
    saved.value = next
    return next
  })

  function remember(g: any, full = true) {
    const p = toPreview(g, full)
    if (!p) return
    const old = previews.value[p.slug]
    if (old?.full && !p.full) return // keep the richer entry
    previews.value = { ...previews.value, [p.slug]: { ...old, ...p, banner: p.banner ?? old?.banner ?? null } }
  }
  function rememberMany(list: any[]) {
    const next = { ...previews.value }
    for (const g of list || []) { const p = toPreview(g); if (p) next[p.slug] = { ...next[p.slug], ...p, banner: p.banner ?? next[p.slug]?.banner ?? null } }
    previews.value = next
  }

  /** Warm the page header and the first feed page for /gameSlug/catSlug. */
  function prefetch(gameSlug: string, catSlug?: string) {
    if (!import.meta.client || !gameSlug) return
    const p = previews.value[gameSlug]
    const cat = catSlug ? p?.categories.find((c) => c.slug === catSlug) : p?.categories[0]
    const slug = catSlug || cat?.slug
    if (!slug) return
    loadCategoryHead(gameSlug, slug)
    if (p?.id && cat?.id) loadCategoryFeed(defaultCategoryFilter(p.id, cat.id), undefined, seed.value)
  }

  /**
   * Hover/touch handlers for links: prefetch after the pointer rests briefly (so sweeping across
   * a carousel does not fire dozens of requests), immediately on touch / keyboard focus.
   */
  let timer: ReturnType<typeof setTimeout> | undefined
  function hoverHandlers(gameSlug: () => string, catSlug?: () => string | undefined, before?: () => void) {
    const run = () => { before?.(); prefetch(gameSlug(), catSlug?.()) }
    return {
      onPointerenter: (e: PointerEvent) => { if (e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(run, 70) } },
      onPointerleave: () => clearTimeout(timer),
      onPointerdown: run,
      onFocus: run,
    }
  }

  return { previews, seed, remember, rememberMany, prefetch, hoverHandlers }
}
