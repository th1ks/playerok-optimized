import type { Deal } from './useProfile'

export interface Purchase { kind: 'deal' | 'steam' | 'stars'; id: string; deal?: Deal; raw?: any }

/** Shared loader for the purchases / sales lists: 6 per page, infinite scroll, as the original. */
export function useDealList(opts: { mode: 'purchases' | 'sales'; userId: () => string | undefined; variables: () => Record<string, any> }) {
  const PAGE = 6
  const { gql } = useApi()
  const list = ref<Purchase[]>([])
  const cursor = ref<string | null>(null)
  const hasMore = ref(false)
  const loading = ref(true)
  const error = ref<string | null>(null)
  let seq = 0
  function toPurchase(n: any): Purchase | null {
    if (!n) return null
    if ('steamDepositStatus' in n) return { kind: 'steam', id: n.id, raw: n }
    if ('fragmentDepositStatus' in n) return { kind: 'stars', id: n.id, raw: n }
    if (n.item) return { kind: 'deal', id: n.id, deal: n as Deal }
    return null
  }
  async function fetchPage(after?: string | null) {
    const uid = opts.userId()
    if (!uid) return
    const my = ++seq
    loading.value = true
    error.value = null
    try {
      const op = opts.mode === 'purchases' ? 'dealsWithDeposits' : 'deals'
      const d = await gql<any>(op, { pagination: { first: PAGE, after: after || undefined }, ...opts.variables(), showForbiddenImage: true })
      if (my !== seq || uid !== opts.userId()) return
      const page = d[op]
      const rows = (page?.edges ?? []).map((e: any) => toPurchase(e.node)).filter(Boolean) as Purchase[]
      list.value = after ? [...list.value, ...rows] : rows
      cursor.value = page?.pageInfo?.endCursor ?? null
      hasMore.value = !!page?.pageInfo?.hasNextPage
    } catch (e: any) {
      if (my !== seq) return
      hasMore.value = false
      error.value = e?.data?.statusMessage || e?.message || 'error'
    } finally { if (my === seq) loading.value = false }
  }
  function reload() {
    seq++
    list.value = []
    cursor.value = null
    hasMore.value = false
    error.value = null
    if (opts.userId()) void fetchPage()
    else loading.value = false
  }
  function more() { if (!loading.value && hasMore.value) fetchPage(cursor.value) }
  // infinite scroll
  const sentinel = ref<HTMLElement | null>(null)
  let io: IntersectionObserver | undefined
  onMounted(() => {
    io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) more() }, { rootMargin: '0px 0px 400px 0px' })
    watch(sentinel, (el, old) => { if (old) io?.unobserve(old); if (el) io?.observe(el) }, { immediate: true })
    // short first page: the sentinel is already on screen, so re-observe after each load
    watch(loading, (l) => { if (!l && hasMore.value && sentinel.value) { io?.unobserve(sentinel.value); io?.observe(sentinel.value) } })
  })
  onBeforeUnmount(() => io?.disconnect())
  return { list, hasMore, loading, error, fetchPage, reload, more, sentinel }
}
