import type { Ref } from 'vue'
import type { CatalogItem, CatalogPage } from './useApi'
import type { PublicUser } from './useProfile'
import { ITEM_STATUS_FINISHED, PROFILE_ITEM_STATUS_ACTIVE } from '#shared/utils/profileStatuses'
import { needsListingPlacement } from '#shared/utils/catalogPosition'

type ItemsPage = Pick<CatalogPage, 'items' | 'endCursor' | 'hasNextPage'>
type ListingFilter = { userId: string; status: string[]; priority?: 'DEFAULT' }
const recentPages = new Map<string, { page: ItemsPage; expires: number }>()

export function clearProfileItemsCache() {
  recentPages.clear()
}

function rememberPage(key: string, page: ItemsPage) {
  recentPages.delete(key)
  recentPages.set(key, { page, expires: Date.now() + 8_000 })
  if (recentPages.size > 12) {
    const oldest = recentPages.keys().next()
    if (!oldest.done) recentPages.delete(oldest.value)
  }
}

export function useProfileItemsPage(user: Ref<PublicUser | null | undefined>, isOwn: Ref<boolean>, completed = false) {
  const api = useApi()
  const retry = useReadRetry(completed ? 'profile-completed' : 'profile-active')
  const key = computed(() => `profile-items:${user.value?.id ?? ''}:${completed ? 'completed' : 'active'}:${isOwn.value ? 'own' : 'public'}`)
  const statuses = computed(() => completed ? ITEM_STATUS_FINISHED : isOwn.value ? PROFILE_ITEM_STATUS_ACTIVE : ['APPROVED'])

  async function loadPage(sellerId: string, after?: string): Promise<ItemsPage> {
    const filter: ListingFilter = { userId: sellerId, status: statuses.value }
    if (!completed) return loadRange(filter, after)
    // The unfiltered feed can return several pages of promoted listings before ordinary ones.
    // Keep that feed for drafts and merge its pages with an explicit ordinary-listing feed.
    const [allAfter, ordinaryAfter]: (string | null | undefined)[] = after ? JSON.parse(after) : []
    const [all, ordinary] = await Promise.all([
      allAfter === null ? null : loadRange(filter, allAfter),
      ordinaryAfter === null ? null : loadRange({ ...filter, priority: 'DEFAULT' }, ordinaryAfter),
    ])
    const rows = new Map<string, CatalogItem>()
    for (let i = 0; i < Math.max(all?.items.length ?? 0, ordinary?.items.length ?? 0); i++) {
      for (const item of [all?.items[i], ordinary?.items[i]]) if (item) rows.set(item.id, item)
    }
    const cursors = [all, ordinary].map(page => page?.hasNextPage ? page.endCursor : null)
    return { items: [...rows.values()], endCursor: cursors.some(Boolean) ? JSON.stringify(cursors) : '', hasNextPage: cursors.some(Boolean) }
  }

  async function loadRange(filter: ListingFilter, after?: string): Promise<ItemsPage> {
    const seen = new Set([after])
    let page = await loadGraphqlPage(filter, after)
    while (!page.items.length && page.hasNextPage && page.endCursor && !seen.has(page.endCursor)) {
      seen.add(page.endCursor)
      page = await loadGraphqlPage(filter, page.endCursor)
    }
    return { ...page, hasNextPage: page.hasNextPage && !!page.endCursor && !seen.has(page.endCursor) }
  }

  async function loadGraphqlPage(filter: ListingFilter, after?: string): Promise<ItemsPage> {
    type ProfileNode = Pick<CatalogItem, 'id' | 'slug' | 'name' | 'status' | 'price' | 'rawPrice' | 'priority' | 'sequence' |
      'statusExpirationDate' | 'isAutomated' | 'attachment' | 'isAttachmentsForbidden' | 'sellerType' | 'game' | 'category'> & {
      deletedAt?: string | null
      user?: { id: string; username: string; role: string; avatarURL?: string; rating?: number; testimonialCounter?: number }
    }
    const { items } = await api.gql<{
      items: { edges: { node: ProfileNode | null }[]; pageInfo: { endCursor: string | null; hasNextPage: boolean } }
    }>(completed ? 'profileCompletedItems' : 'profileItems', {
      pagination: { first: completed ? 12 : 16, after },
      filter,
    }, retry.onResponse)
    return {
      ...items.pageInfo,
      endCursor: items.pageInfo.endCursor ?? '',
      items: items.edges.map(({ node }) => node)
        .filter((node): node is ProfileNode => !!node?.status && filter.status.includes(node.status) && !node.deletedAt)
        .map((node): CatalogItem => ({
          ...node, priorityPosition: 0, feeMultiplier: 0, isOfficial: node.sellerType === 'OFFICIAL',
          dealsCounter: null, approvalDate: '', createdAt: '', quantity: null,
          seller: { id: node.user?.id ?? filter.userId, username: node.user?.username ?? '', role: node.user?.role ?? 'USER',
            avatarUrl: node.user?.avatarURL ?? '', rating: node.user?.rating ?? 0,
            testimonialCounter: node.user?.testimonialCounter ?? 0, createdAt: '' },
        })),
    }
  }

  const { data: first, pending, status, error, refresh } = useAsyncData(key, async () => {
    const sellerId = user.value?.id
    if (!sellerId || (completed && !isOwn.value)) return null
    const pageKey = key.value
    const page = await loadPage(sellerId)
    if (import.meta.client && key.value === pageKey) rememberPage(pageKey, page)
    return page
  }, {
    lazy: true,
    deep: false,
    server: !completed,
    getCachedData: (cacheKey, app, { cause }) => {
      if (completed && !isOwn.value) return
      if (app.isHydrating && Object.hasOwn(app.payload.data, cacheKey)) return app.payload.data[cacheKey]
      if (import.meta.client && cause === 'initial') {
        const hit = recentPages.get(cacheKey)
        if (hit && hit.expires > Date.now()) return hit.page
      }
    },
  })

  const extra = shallowRef<{ after: string; page: ItemsPage }[]>([])
  const moreFailed = ref(false)
  const loadingMore = ref(false)
  let version = 0
  watch([key, first], ([currentKey, currentPage], [oldKey, oldPage]) => {
    if (currentKey === oldKey && currentPage?.endCursor && currentPage.endCursor === oldPage?.endCursor) return
    version++
    extra.value = []
    moreFailed.value = false
    loadingMore.value = false
  }, { flush: 'sync' })
  onMounted(() => {
    if (first.value && !recentPages.has(key.value)) rememberPage(key.value, first.value)
  })
  onScopeDispose(() => { version++ })

  const items = computed(() => {
    if (completed && !isOwn.value) return []
    const list = [...(first.value?.items ?? []), ...extra.value.flatMap(entry => entry.page.items)]
      .filter(item => item.status && statuses.value.includes(item.status))
    return [...new Map(list.map(item => [item.id, item])).values()]
  })
  const lastPage = computed(() => extra.value.at(-1)?.page ?? first.value)
  const hasMore = computed(() => !moreFailed.value && !!lastPage.value?.hasNextPage)
  const loading = computed(() => pending.value || (completed && status.value === 'idle') || loadingMore.value)

  useListingPublications(computed(() => isOwn.value && !completed ? user.value?.id ?? '' : ''), publication => {
    if (publication) {
      extra.value = extra.value.map(entry => {
        const items = entry.page.items.flatMap(item => {
          if (item.id !== publication.previousId) return [item]
          if (item.id !== publication.id) return []
          return [{ ...item, status: publication.status, sequence: publication.sequence, statusExpirationDate: publication.statusExpirationDate }]
        })
        return { ...entry, page: { ...entry.page, items } }
      })
    }
    void refresh()
  })

  async function more() {
    const sellerId = user.value?.id
    const after = lastPage.value?.endCursor
    if (loading.value || !hasMore.value || !sellerId || !after || (completed && !isOwn.value)) return
    const request = version
    loadingMore.value = true
    try {
      const page = await loadPage(sellerId, after)
      if (request !== version) return
      extra.value = [...extra.value, { after, page }]
    } catch {
      if (request === version) moreFailed.value = true
    } finally {
      if (request === version) loadingMore.value = false
    }
  }

  // Keep the loaded page and its neighbours visible while Playerok indexes a new placement.
  const incompletePages = computed(() => {
    if (completed || !isOwn.value || !first.value) return []
    return [{ after: '', page: first.value }, ...extra.value].filter(({ page }) =>
      page.items.some(item => needsListingPlacement(item) || item.status === 'PENDING_APPROVAL' || item.status === 'PENDING_MODERATION'))
  })
  onMounted(() => watch([key, () => JSON.stringify(incompletePages.value.map(entry => entry.after)), retry.waiting], (_, __, onCleanup) => {
    if (!incompletePages.value.length || retry.waiting.value) return
    let active = true
    let delay = 3_000
    let timer: ReturnType<typeof setTimeout>
    async function check() {
      if (!document.hidden && !loading.value && user.value?.id) {
        const sellerId = user.value.id
        for (const { after, page } of incompletePages.value) {
          if (!active || loading.value || retry.waiting.value) break
          const updated = await loadPage(sellerId, after || undefined).catch(() => null)
          if (!active || !updated) break
          if (!after && first.value === page) {
            first.value = updated
            rememberPage(key.value, updated)
          } else {
            const index = extra.value.findIndex(entry => entry.page === page)
            if (index < 0) continue
            const pages = extra.value.slice()
            pages[index] = { after, page: updated }
            if (updated.endCursor !== page.endCursor) {
              pages.length = index + 1
              version++
              loadingMore.value = false
            }
            extra.value = pages
          }
        }
      }
      if (active) {
        delay = Math.min(delay * 2, 45_000)
        timer = setTimeout(check, delay)
      }
    }
    timer = setTimeout(check, delay)
    onCleanup(() => { active = false; clearTimeout(timer) })
  }, { immediate: true }))

  retry.refreshWhenReady(refresh)
  return { items, hasMore, loading, error, refresh, more }
}
