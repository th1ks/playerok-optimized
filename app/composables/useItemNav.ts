/**
 * Product pages open instantly: cards remember what they already show (name, price, picture,
 * seller) so the page can draw before the full item arrives; hovering a card warms the item.
 */
import type { CatalogItem } from '~/composables/useApi'
import type { Viewer } from './useViewer'
import type { EditableListing } from '#shared/utils/editListing'
import { clearProfileItemsCache } from './useProfileItemsPage'

const TTL = 30_000
interface ItemSnapshot { t: number; p: Promise<any | null>; retryAt?: number }
const itemCache = new Map<string, ItemSnapshot>()
type EditedItem = Omit<EditableListing, 'comment' | 'dataFields'>
type ItemText = Pick<EditableListing, 'name' | 'description'>
const editedItems = new Map<string, { item: EditedItem; previousText: ItemText; session: string; expires: number }>()

function displayItem<T extends { comment?: unknown; dataFields?: unknown }>(item: T) {
  const { comment, dataFields, ...display } = item
  return display
}

export function rememberLoadedItem(item: { slug: string; user?: { id: string }; comment?: unknown; dataFields?: unknown }) {
  if (import.meta.client) clearProfileItemsCache()
  if (import.meta.client && item.slug && item.user?.id) {
    itemCache.set(`${item.user.id}:${item.slug}`, { t: Date.now(), p: Promise.resolve(displayItem(item)) })
  }
}

export function forgetLoadedItem(slug: string, accountId = '') {
  itemCache.delete(`${accountId}:${slug}`)
}

export function loadItem(slug: string, fetcher = $fetch, onResponse?: (context: { response: Response }) => void, accountId = ''): Promise<any | null> {
  const fetchIt = (observe = onResponse) => fetcher<{ data?: { item: any } }>('/api/graphql', { method: 'POST', body: { operationName: 'item', variables: { slug } }, onResponse: observe, retry: 0 })
    .then((r) => r?.data?.item ? displayItem(r.data.item) : null).catch((error) => {
      if (error?.status === 429 || error?.statusCode === 429) throw error
      return null
    })
  if (import.meta.server) return fetchIt()
  const now = Date.now()
  const key = `${accountId}:${slug}`
  const hit = itemCache.get(key)
  if (hit && now - hit.t < TTL && (!hit.retryAt || hit.retryAt > now)) {
    if (!onResponse) return hit.p
    return hit.p.then(item => {
      if (hit.retryAt) {
        const headers = { 'x-playerok-cache': 'stale', 'retry-after': String(Math.max(1, Math.ceil((hit.retryAt - Date.now()) / 1000))) }
        onResponse({ response: new Response(null, { headers }) })
      }
      return item
    })
  }
  const p = fetchIt(context => {
    if (context.response.headers.get('x-playerok-cache') === 'stale') {
      const seconds = Number(context.response.headers.get('retry-after'))
      if (seconds > 0) entry.retryAt = Date.now() + seconds * 1000
    }
    onResponse?.(context)
  })
  const entry: ItemSnapshot = { t: now, p }
  itemCache.set(key, entry)
  const forgetPending = () => { if (itemCache.get(key)?.p === p) itemCache.delete(key) }
  p.then((v) => { if (!v) forgetPending() }, forgetPending)
  if (itemCache.size > 80) for (const [k, v] of itemCache) if (now - v.t >= TTL) itemCache.delete(k)
  return p
}

const useItemPreviews = () => useState<Record<string, CatalogItem>>('item-previews', () => ({}))

export function useItemCardLink(item: () => CatalogItem) {
  const previews = useItemPreviews()
  // The app initializes the viewer once. Cards only need the current id on interaction.
  const viewer = useState<Viewer | null>('viewer')
  let timer: ReturnType<typeof setTimeout> | undefined
  function warm() {
    const it = item()
    if (!it.slug) return
    if (previews.value[it.slug] !== it) previews.value = { ...previews.value, [it.slug]: it }
    void loadItem(it.slug, $fetch, undefined, viewer.value?.id).catch(() => {})
  }
  onScopeDispose(() => clearTimeout(timer))
  return {
    onPointerenter: (e: PointerEvent) => { if (e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(warm, 80) } },
    onPointerleave: () => clearTimeout(timer),
    onPointerdown: warm,
    onFocus: warm,
  }
}

export function useItemNav() {
  const previews = useItemPreviews()
  const { viewer, token } = useViewer()
  const nuxtApp = useNuxtApp()
  function recentEdit(slug: string) {
    if (import.meta.server) return
    const saved = editedItems.get(slug)
    if (!saved) return
    if (saved.expires <= Date.now() || saved.session !== token.value ||
        (viewer.value?.id && saved.item.user?.id !== viewer.value.id)) {
      editedItems.delete(slug)
      return
    }
    return saved
  }
  function editedItem(slug: string) {
    return recentEdit(slug)?.item
  }
  function reconcileEdit<T extends ItemText & { id: string }>(slug: string, fetched: T | null) {
    const saved = recentEdit(slug)
    if (!saved) return fetched
    if (!fetched) return saved.item
    if (fetched.id !== saved.item.id) return fetched

    // A revalidation can briefly return the pre-edit revision.
    const name = fetched.name === saved.previousText.name ? saved.item.name : fetched.name
    const description = fetched.description === saved.previousText.description ? saved.item.description : fetched.description
    return name === fetched.name && description === fetched.description ? fetched : { ...fetched, name, description }
  }
  function applyEdit(updated: EditableListing, previous: EditableListing) {
    const item = displayItem(updated)
    const previousSlug = previous.slug
    const ownerId = item.user?.id
    if (!ownerId || !token.value) return

    for (const [slug, entry] of editedItems) {
      if (entry.expires <= Date.now() || entry.session !== token.value || slug === previousSlug) editedItems.delete(slug)
    }
    editedItems.set(item.slug, {
      item,
      previousText: { name: previous.name, description: previous.description },
      session: token.value,
      expires: Date.now() + TTL,
    })
    forgetLoadedItem(previousSlug)
    forgetLoadedItem(previousSlug, ownerId)
    rememberLoadedItem(item)

    const slugs = new Set([previousSlug, item.slug])
    const itemKeys = [...slugs].flatMap(slug => [`item:${ownerId}:${slug}`, `item::${slug}`])
    const profileKeys = Object.keys(nuxtApp.payload.data).filter(key => key.startsWith(`profile-items:${ownerId}:`))
    nuxtApp.runWithContext(() => {
      clearNuxtData([...itemKeys, ...profileKeys])
      useNuxtData<EditedItem>(`item:${ownerId}:${item.slug}`).data.value = item
    })

    const preview = previews.value[item.slug] ?? previews.value[previousSlug]
    if (preview) {
      const { [previousSlug]: obsolete, ...rest } = previews.value
      previews.value = { ...rest, [item.slug]: {
        ...preview, slug: item.slug, name: item.name, price: item.price, rawPrice: item.rawPrice,
        status: item.status, attachment: item.attachments?.[0] ?? null,
      } }
    }
  }
  return { previews, editedItem, reconcileEdit, applyEdit }
}

/** Recently opened products ("Вы смотрели"), kept in localStorage like the original. */
const VKEY = 'pl_viewed_items'
export function useViewedItems() {
  const list = useState<CatalogItem[]>('viewed-items', () => [])
  const ready = useState<boolean>('viewed-items-ready', () => false)
  function read() {
    if (!import.meta.client || ready.value) return
    try { const raw = JSON.parse(localStorage.getItem(VKEY) || '[]'); if (Array.isArray(raw)) list.value = raw.filter((x) => x?.id && x?.slug).slice(0, 20) } catch {}
    ready.value = true
  }
  function write() { try { localStorage.setItem(VKEY, JSON.stringify(list.value)) } catch {} }
  function add(it: CatalogItem) { read(); list.value = [it, ...list.value.filter((x) => x.id !== it.id)].slice(0, 20); write() }
  function clear() { list.value = []; write() }
  return { list, read, add, clear }
}
