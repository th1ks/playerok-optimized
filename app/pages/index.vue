<template>
  <div class="home">
    <div class="container">
      <BannerCarousel v-if="banners.length" :banners="banners" />
      <div v-else-if="headPending" class="skeleton banners-sk" />
    </div>

    <LazySpecialEventItems v-if="event?.items.length" />

    <div class="container games-wrap">
      <GameCarousel v-if="games.length" :games="games" :total="gamesTotal" />
      <div v-else-if="headPending" class="games-sk" aria-hidden="true">
        <div v-for="i in 18" :key="i" class="games-sk-item"><span class="skeleton games-sk-logo" /><span class="skeleton games-sk-name" /></div>
      </div>
    </div>

    <div class="container">
      <QuickDealWidget v-if="widgets.length" :widgets="widgets" />
      <div v-else-if="headPending" class="qd-sk" aria-hidden="true">
        <span class="skeleton qd-sk-tabs" />
        <div class="qd-sk-card">
          <span class="skeleton qd-sk-cover" />
          <div class="qd-sk-body">
            <span class="skeleton qd-sk-title" />
            <div class="qd-sk-row"><span class="skeleton qd-sk-field" /><span class="skeleton qd-sk-field" /><span class="skeleton qd-sk-btn" /></div>
            <span class="skeleton qd-sk-badges" />
          </div>
        </div>
      </div>
    </div>

    <div class="container chips-wrap">
      <CategoryChips :active="category" @select="selectCategory" />
    </div>

    <div class="container">
      <ItemGrid :items="items" :loading="loading" :has-more="hasMore" @more="more" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CatalogItem, CatalogFilter } from '~/composables/useApi'

definePageMeta({ key: () => 'home' })
useSeoMeta({
  title: 'Маркетплейс игровых товаров и услуг',
  description: 'Playerok — безопасная покупка и продажа игровых товаров: донат, аккаунты, подписки, ключи, пополнение баланса.',
})

const route = useRoute()
const router = useRouter()
const api = useApi()
const { event } = useSpecialEvent()

const category = ref<string>((route.query.category as string) || '')

const { data: head, pending: headPending } = useAsyncData('home-head', async () => {
  const [g, b, w] = await Promise.all([
    api.gql<{ games: { edges: Array<{ node: any }>; totalCount: number } }>('games', { pagination: { first: 24 }, filter: { name: '' } }).catch(() => null),
    api.rest<{ items: any[] }>('promo-banners').catch(() => null),
    api.rest<any[]>('quick-deal-widgets/home').catch(() => []),
  ])
  return {
    games: g?.games.edges.map((e) => e.node) ?? [],
    gamesTotal: g?.games.totalCount ?? 0,
    banners: (b?.items ?? []).slice(0, 10),
    widgets: Array.isArray(w) ? w : [],
  }
}, { lazy: true, default: () => ({ games: [], gamesTotal: 0, banners: [], widgets: [] }) })

const games = computed(() => head.value.games)
const nav = useGameNav()
watch(games, (gs) => { if (gs.length) nav.rememberMany(gs) }, { immediate: true })
const gamesTotal = computed(() => head.value.gamesTotal)
const banners = computed(() => head.value.banners)
const widgets = computed(() => head.value.widgets)

/** Resolve the home-category chip into a feed filter. */
const catIds = useState<Record<string, string>>('home-cat-ids', () => ({}))
async function filterFor(slug: string): Promise<CatalogFilter> {
  if (!slug) return {}
  if (slug === 'playerok') return { onlyOfficial: true }
  let id = catIds.value[slug]
  if (!id) {
    const d = await api.gql<{ category: { id: string } | null }>('category', { slug }).catch(() => null)
    id = d?.category?.id || ''
    if (id) catIds.value = { ...catIds.value, [slug]: id }
  }
  return id ? { categoryIds: [id] } : {}
}

/**
 * The home feed (same source as the original) already mixes Playerok's own items in, about one
 * in four. We thin them out: at most one official item per OFFICIAL_EVERY cards, so the first row
 * is sellers' items; extra official items wait for the next free slot and the surplus is dropped.
 */
const OFFICIAL_EVERY = 6
interface SpreadState { queue: CatalogItem[]; since: number }
function spreadOfficial(items: CatalogItem[], st: SpreadState): CatalogItem[] {
  const out: CatalogItem[] = []
  for (const it of items) {
    if (it.isOfficial) st.queue.push(it)
    else { out.push(it); st.since++ }
    if (st.queue.length && st.since >= OFFICIAL_EVERY - 1) { out.push(st.queue.shift()!); st.since = 0 }
  }
  if (st.queue.length > 3) st.queue.splice(0, st.queue.length - 3)
  return out
}

const seed = useGameNav().seed
const { data: first, pending: firstPending } = useAsyncData(
  () => `home-items:${category.value}`,
  async () => {
    const slug = category.value
    const f = await filterFor(slug)
    const page = await api.catalog('home-feed', f, { seed: seed.value })
    const st: SpreadState = { queue: [], since: 0 }
    const items = slug === 'playerok' ? page.items : spreadOfficial(page.items, st)
    return { items, cursor: page.endCursor, hasMore: page.hasNextPage, filter: f, spread: st }
  },
  { lazy: true, default: () => ({ items: [] as CatalogItem[], cursor: '', hasMore: false, filter: {} as CatalogFilter, spread: { queue: [], since: 0 } as SpreadState }) },
)

const extra = ref<CatalogItem[]>([])
const cursor = ref('')
const hasMoreExtra = ref<boolean | null>(null)
const loadingMore = ref(false)
let spread: SpreadState = { queue: [], since: 0 }
watch(first, (p) => {
  extra.value = []; cursor.value = ''; hasMoreExtra.value = null
  spread = { queue: [...(p?.spread?.queue ?? [])], since: p?.spread?.since ?? 0 }
}, { immediate: true })

/** While a new category is loading show skeletons instead of the previous category's items. */
const items = computed(() => (firstPending.value ? [] : [...first.value.items, ...extra.value]))
const loading = computed(() => firstPending.value || loadingMore.value)
const hasMore = computed(() => !firstPending.value && (hasMoreExtra.value ?? first.value.hasMore))

async function more() {
  if (loadingMore.value || !hasMore.value) return
  const slug = category.value
  loadingMore.value = true
  try {
    const page = await api.catalog('home-feed', first.value.filter, { seed: seed.value, cursor: cursor.value || first.value.cursor })
    if (slug !== category.value) return
    const seen = new Set([...first.value.items, ...extra.value].map((i) => i.id))
    const fresh = page.items.filter((i) => !seen.has(i.id))
    extra.value.push(...(slug === 'playerok' ? fresh : spreadOfficial(fresh, spread)))
    cursor.value = page.endCursor
    hasMoreExtra.value = page.hasNextPage
  } finally {
    loadingMore.value = false
  }
}

function selectCategory(slug: string) {
  category.value = slug
  router.replace({ query: slug ? { category: slug } : {} })
}
watch(() => route.query.category, (v) => { category.value = (v as string) || '' })
</script>

<style scoped>
.home { display: flex; flex-direction: column; }
.banners-sk { height: 272px; border-radius: 24px; }
.games-wrap { position: relative; margin-top: 16px; }
.games-sk { display: flex; gap: 10px; padding: 20px 0 8px; overflow: hidden; }
.games-sk-item { display: flex; flex-direction: column; align-items: center; gap: 6px; flex-shrink: 0; width: 64px; }
.games-sk-logo { width: 64px; height: 64px; border-radius: 16px; }
.games-sk-name { width: 44px; height: 12px; border-radius: 6px; }
.chips-wrap { margin: 20px auto 16px; }
.qd-sk { display: flex; flex-direction: column; gap: 12px; }
.qd-sk-tabs { height: 44px; border-radius: 999px; }
.qd-sk-card { display: flex; gap: 20px; }
.qd-sk-cover { display: none; flex-shrink: 0; aspect-ratio: 296 / 222; width: 200px; border-radius: 20px; }
.qd-sk-body { display: flex; flex: 1; flex-direction: column; gap: 16px; min-width: 0; }
.qd-sk-title { width: 220px; max-width: 70%; height: 28px; border-radius: 8px; }
.qd-sk-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.qd-sk-field { height: 60px; border-radius: 12px; }
.qd-sk-btn { grid-column: span 2; height: 40px; border-radius: 10px; }
.qd-sk-badges { width: 190px; height: 24px; border-radius: 8px; }
@media (min-width: 720px) {
  .games-sk-item { width: 80px; }
  .games-sk-logo { width: 80px; height: 80px; border-radius: 24px; }
  .qd-sk-cover { display: block; }
  .qd-sk-field { height: 76px; border-radius: 16px; }
  .qd-sk-btn { height: 52px; }
}
@media (min-width: 1024px) {
  .banners-sk { height: 228px; }
  .games-wrap { margin-top: 20px; padding-top: 8px; border-radius: 24px 24px 0 0; background: linear-gradient(180deg, var(--bg-secondary) 0%, var(--bg-primary) 100%); }
  .chips-wrap { margin: 24px auto 16px; }
  .qd-sk { flex-direction: row; }
  .qd-sk-tabs { flex-shrink: 0; width: 58px; height: auto; }
  .qd-sk-card { flex: 1; padding: 20px 24px 20px 20px; border-radius: 32px; background: var(--qd-surface); box-shadow: 0 0 0 1px var(--qd-ring); }
  .qd-sk-cover { width: 231px; }
}
@media (min-width: 1440px) {
  .banners-sk { height: 320px; border-radius: 40px; }
  .qd-sk-card { align-items: center; padding-right: 40px; }
  .qd-sk-cover { width: 296px; }
  .qd-sk-row { grid-template-columns: 1fr 1fr 320px; gap: 12px 24px; align-items: center; }
  .qd-sk-btn { grid-column: auto; }
}
</style>
