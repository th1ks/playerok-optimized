<template>
  <div class="gs">
    <!-- phone: back + search, like the original -->
    <div class="gs-mbar container">
      <button type="button" class="gs-back" aria-label="Назад" @click="back"><Icon name="arrow-left" size="100%" /></button>
      <button type="button" class="gs-msearch" @click="searchOpen = true"><Icon name="search" :size="24" /><span>Поиск игр и приложений</span></button>
    </div>

    <!-- type switch -->
    <div class="container gs-top">
      <div class="gs-types scroller">
        <NuxtLink v-for="t in TYPES" :key="t.type" :to="t.query ? { query: { type: t.query } } : { query: {} }" replace class="gs-type" :class="{ on: t.type === type }" :aria-current="t.type === type ? 'page' : undefined">
          <span class="gs-type-name"><img :src="t.icon" alt="" width="18" height="18" class="gs-emoji" />{{ t.name }}</span>
          <span v-if="counts[t.type] != null" class="gs-type-count">{{ counts[t.type] }}</span>
        </NuxtLink>
      </div>
      <NuxtLink :to="viewer ? '/chats' : '/profile/auth'" class="gs-propose"><span class="gs-propose-ico"><Icon name="plus" :size="16" /></span><span>Предложить</span></NuxtLink>
    </div>

    <div class="container gs-head">
      <h1 class="gs-title"><img :src="current.icon" alt="" width="24" height="24" class="gs-emoji" />{{ current.name }}</h1>
    </div>

    <div class="container">
      <div :key="type" class="gs-grid">
        <NuxtLink v-for="g in games" :key="g.id" :to="gameLink(g)" class="gs-tile" v-bind="nav.hoverHandlers(() => g.slug, () => g.categories?.[0]?.slug)" @click="onPick(g)">
          <span class="gs-logo"><PImg v-if="g.logo?.url" :src="imgSize(g.logo.url, 240)" :alt="g.name" width="88" height="88" /></span>
          <span v-if="mounted && viewedIds.has(g.id)" class="gs-viewed" title="Вы смотрели"><img src="/images/emojis/Eyes.png" alt="" width="20" height="20" /></span>
          <span v-else-if="g.isNew" class="gs-new">Новое</span>
          <span class="gs-name">{{ g.name }}</span>
        </NuxtLink>
        <template v-if="loading">
          <div v-for="i in games.length ? 14 : 28" :key="'sk' + i" class="gs-tile gs-sk" aria-hidden="true"><span class="skeleton gs-logo" /><span class="skeleton gs-sk-name" /></div>
        </template>
      </div>
      <div v-if="!loading && !games.length" class="gs-empty">Ничего не найдено</div>
      <!-- infinite scroll: the next page starts loading well before the end of the list -->
      <div v-if="hasMore" ref="sentinel" class="gs-sentinel" aria-hidden="true" />
    </div>
  </div>
</template>

<script setup lang="ts">
type GameType = 'GAME' | 'MOBILE_GAME' | 'APPLICATION'
const TYPES: Array<{ type: GameType; query: string; name: string; icon: string }> = [
  { type: 'GAME', query: '', name: 'Игры', icon: '/images/emojis/Gamepad.png' },
  { type: 'MOBILE_GAME', query: 'mobile', name: 'Мобильные игры', icon: '/images/emojis/MobilePhone.png' },
  { type: 'APPLICATION', query: 'apps', name: 'Приложения', icon: '/images/emojis/Apps.png' },
]
// the API refuses more than 24 games per request
const PAGE = 24

definePageMeta({ layout: 'game' })
useSeoMeta({ title: 'Все игры на Playerok', description: 'Все игры и приложения на Playerok: донат, аккаунты, предметы, подписки и пополнение баланса.' })

const route = useRoute()
const router = useRouter()
const { gql } = useApi()
const nav = useGameNav()
const viewed = useViewedGames()
const { viewer } = useViewer()
const searchOpen = useState<boolean>('search-open', () => false)

const type = computed<GameType>(() => TYPES.find((t) => t.query && t.query === route.query.type)?.type ?? 'GAME')
const current = computed(() => TYPES.find((t) => t.type === type.value)!)

/* counts for the switch (shared with the search dialog) */
const counts = useState<Record<string, number | null>>('search-type-counts', () => ({}))
await useAsyncData('games-type-counts', async () => {
  await Promise.all(TYPES.filter((t) => counts.value[t.type] == null).map(async (t) => {
    const d = await gql<{ games: { totalCount: number } }>('games', { pagination: { first: 1 }, filter: { type: t.type } }).catch(() => null)
    if (d) counts.value = { ...counts.value, [t.type]: d.games.totalCount }
  }))
  return true
})

/* list: first page server-rendered, the rest by scrolling or the button */
interface GamesPage { nodes: any[]; cursor: string | null; hasNext: boolean }
async function fetchPage(t: GameType, after: string | null): Promise<GamesPage> {
  const d = await gql<{ games: { edges: Array<{ node: any }>; pageInfo: { endCursor: string | null; hasNextPage: boolean } } }>('games', {
    pagination: { first: PAGE, ...(after ? { after } : {}) },
    filter: { type: t },
  })
  return { nodes: d.games.edges.map((e) => e.node), cursor: d.games.pageInfo?.endCursor ?? null, hasNext: !!d.games.pageInfo?.hasNextPage }
}
const { data: first, pending } = await useAsyncData(() => `games-list:${type.value}`, () => fetchPage(type.value, null).catch(() => ({ nodes: [], cursor: null, hasNext: false })), { lazy: true, default: () => null })
const extra = ref<any[]>([])
const cursor = ref<string | null>(null)
const hasNextExtra = ref<boolean | null>(null)
const loadingMore = ref(false)
watch(first, (p) => { extra.value = []; cursor.value = null; hasNextExtra.value = null; if (p?.nodes.length) nav.rememberMany(p.nodes) }, { immediate: true })

const games = computed(() => (pending.value && !first.value ? [] : [...(first.value?.nodes ?? []), ...extra.value]))
const loading = computed(() => (pending.value && !first.value) || loadingMore.value)
const hasMore = computed(() => !!first.value && (hasNextExtra.value ?? first.value.hasNext))

async function more() {
  if (loadingMore.value || !hasMore.value) return
  const t = type.value
  loadingMore.value = true
  try {
    const p = await fetchPage(t, cursor.value ?? first.value?.cursor ?? null)
    if (t !== type.value) return
    const seen = new Set(games.value.map((g) => g.id))
    extra.value.push(...p.nodes.filter((g) => !seen.has(g.id)))
    cursor.value = p.cursor
    hasNextExtra.value = p.hasNext
    nav.rememberMany(p.nodes)
  } catch {} finally {
    loadingMore.value = false
  }
}

/*
 * Infinite scroll. Three triggers, so a signal is never lost:
 *  - the sentinel entering a wide margin below the screen,
 *  - a (throttled) scroll check,
 *  - a re-check after every page, because the sentinel may still be near the screen.
 */
const sentinel = ref<HTMLElement | null>(null)
let io: IntersectionObserver | null = null
let failures = 0
function nearEnd() {
  const el = sentinel.value
  return !!el && el.getBoundingClientRect().top < window.innerHeight + 1200
}
async function autoLoad() {
  if (!hasMore.value || loadingMore.value || !nearEnd() || failures > 2) return
  const before = games.value.length
  await more()
  failures = games.value.length === before ? failures + 1 : 0
  await nextTick()
  if (failures) setTimeout(autoLoad, 1000 * failures) // back off after an error
  else autoLoad()
}
watch(sentinel, (el) => {
  io?.disconnect()
  if (!el) return
  io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) autoLoad() }, { rootMargin: '1200px 0px' })
  io.observe(el)
})
let scrollRaf = 0
function onScroll() { cancelAnimationFrame(scrollRaf); scrollRaf = requestAnimationFrame(autoLoad) }
watch(type, () => { failures = 0 })
onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onBeforeUnmount(() => { io?.disconnect(); cancelAnimationFrame(scrollRaf); window.removeEventListener('scroll', onScroll) })

/* "you viewed" badges come from localStorage, so they appear after mount */
const mounted = ref(false)
const viewedIds = computed(() => new Set(viewed.list.value.map((g) => g.id)))
onMounted(() => { viewed.read(); mounted.value = true })

function gameLink(g: any) { const c = g.categories?.[0]; return c ? `/${g.slug}/${c.slug}` : `/${g.slug}` }
function onPick(g: any) { viewed.add(g); nav.remember(g) }
function back() { if (window.history.state?.back) router.back(); else router.push('/') }
</script>

<style scoped>
.gs { display: flex; flex-direction: column; padding-bottom: 40px; }

/* phone bar */
.gs-mbar { display: flex; align-items: center; gap: 16px; height: 64px; }
.gs-back { flex-shrink: 0; width: 24px; height: 24px; color: var(--text-primary); }
.gs-msearch { display: flex; flex: 1; align-items: center; gap: 8px; height: 40px; padding: 0 12px; border-radius: 10px; background: var(--bg-tertiary); color: var(--text-tertiary); font-size: 16px; text-align: left; transition: background-color .15s var(--ease-default); }
.gs-msearch span { color: var(--text-placeholder); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gs-msearch:hover { background: var(--bg-tertiary-hover); }

/* type switch */
.gs-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.gs-types { gap: 8px; margin: 0 -16px; padding: 0 16px; scroll-padding: 0 16px; }
.gs-type { display: flex; flex-shrink: 0; align-items: baseline; height: 40px; padding: 7px 20px; border-radius: 80px; background: var(--bg-tertiary); color: var(--text-primary); white-space: nowrap; user-select: none; transition: background-color .25s var(--ease-out), color .25s var(--ease-out), transform .15s var(--ease-out); -webkit-tap-highlight-color: transparent; }
.gs-type:active { transform: scale(.96); }
.gs-type.on { background: var(--btn); color: #fff; }
.gs-type-name { display: inline-flex; align-items: baseline; gap: 4px; font-size: 16px; line-height: 160%; }
.gs-type.on .gs-type-name { font-weight: 600; }
.gs-emoji { position: relative; top: .125em; width: 1em; height: 1em; }
.gs-type-count { margin-left: 6px; font-size: 14px; line-height: 170%; color: var(--gray-2); transition: color .25s var(--ease-out); }
.gs-type.on .gs-type-count { color: #fff; }
.gs-propose { display: none; flex-shrink: 0; align-items: center; gap: 8px; color: var(--brand); font-size: 16px; line-height: 160%; font-weight: 600; transition: color .15s var(--ease-default); }
.gs-propose-ico { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 8px; background: var(--bg-tertiary); color: var(--text-primary); transition: background-color .15s var(--ease-default), transform .3s cubic-bezier(.34, 1.56, .64, 1); }
.gs-propose:hover { color: var(--brand-hover); }
.gs-propose:hover .gs-propose-ico { background: var(--bg-tertiary-hover); transform: rotate(90deg); }

.gs-head { display: flex; align-items: flex-end; height: 44px; padding-bottom: 4px; }
.gs-title { display: flex; align-items: center; gap: 6px; margin: 0; font-size: 20px; line-height: 28px; font-weight: 700; }
.gs-title .gs-emoji { top: 0; width: 22px; height: 22px; }

/* grid: 4 / 6 columns, then as many 87px tiles as fit (original numbers) */
.gs-grid { display: grid; gap: 16px; grid-template-columns: repeat(4, minmax(60px, 1fr)); justify-items: center; margin-top: 16px; }
.gs-tile { position: relative; display: flex; flex-direction: column; align-items: center; width: 100%; min-width: 0; -webkit-tap-highlight-color: transparent; }
.gs-logo { position: relative; display: block; width: 100%; max-width: 70px; aspect-ratio: 1; border-radius: 16px; overflow: hidden; background: var(--bg-tertiary); transition: transform .35s cubic-bezier(.34, 1.56, .64, 1), box-shadow .3s var(--ease-out); }
.gs-logo::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(120deg, transparent 30%, rgba(255, 255, 255, .22) 50%, transparent 70%); transform: translateX(-110%); transition: transform .6s var(--ease-out); pointer-events: none; }
.gs-tile:hover .gs-logo { transform: translateY(-5px) scale(1.05); box-shadow: 0 14px 24px -10px rgba(0, 0, 0, .55); }
.gs-tile:hover .gs-logo::after { transform: translateX(110%); }
.gs-tile:active .gs-logo { transform: scale(.94); transition-duration: .12s; }
.gs-name { width: 100%; margin-top: 4px; font-size: 12px; line-height: 20px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gs-viewed { position: absolute; top: -8px; right: -4px; z-index: 1; display: flex; align-items: center; justify-content: center; width: 32px; height: 22px; border-radius: 999px; border: 2px solid var(--bg-primary); background: var(--bg-tertiary); animation: enter .3s var(--ease-out) backwards; --tw-enter-scale: .6; --tw-enter-opacity: 0; }
.gs-viewed img { width: 16px; height: 16px; }
.gs-new { position: absolute; top: -8px; left: 50%; z-index: 1; transform: translateX(-50%); padding: 2px 8px; border-radius: 8px; border: 2px solid var(--bg-primary); background: var(--green); color: #fff; font-size: 11px; line-height: 16px; font-weight: 600; white-space: nowrap; }
.gs-sk-name { display: block; width: 70%; height: 12px; margin-top: 8px; border-radius: 6px; }
.gs-empty { padding: 48px 0; color: var(--text-secondary); text-align: center; }
.gs-sentinel { height: 1px; }

@media (min-width: 720px) {
  .gs-mbar { height: 76px; }
  .gs-back { width: 32px; height: 32px; }
  .gs-msearch { height: 52px; padding: 0 16px; gap: 12px; border-radius: 12px; font-size: 18px; }
  .gs-types { gap: 12px; margin: 0 -20px; padding: 0 20px; scroll-padding: 0 20px; }
  .gs-type { height: 52px; padding: 12px 28px; }
  .gs-type-name { font-size: 18px; line-height: 155%; }
  .gs-type-count { margin-left: 8px; font-size: 16px; line-height: 160%; }
  .gs-grid { gap: 20px; grid-template-columns: repeat(6, minmax(96.6px, 1fr)); }
  .gs-logo { max-width: 96px; border-radius: 24px; }
  .gs-name { font-size: 14px; line-height: 170%; }
}
@media (min-width: 1024px) {
  .gs-mbar { display: none; }
  .gs-top { margin-top: 24px; }
  .gs-types { margin: 0; padding: 0; overflow: visible; }
  .gs-type:not(.on):hover { background: var(--bg-tertiary-hover); }
  .gs-type.on:hover { background: var(--btn-hover); }
  .gs-propose { display: flex; }
  .gs-head { height: 64px; padding-bottom: 12px; }
  .gs-grid { margin-top: 20px; grid-template-columns: repeat(auto-fill, minmax(87px, 1fr)); justify-items: start; }
  .gs-tile { width: 87px; }
  .gs-logo { max-width: none; width: 87px; }
  .gs-viewed { top: -8px; right: -8px; width: 36px; height: 24px; }
  .gs-viewed img { width: 20px; height: 20px; }
}
</style>
