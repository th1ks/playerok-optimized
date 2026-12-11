<template>
  <div class="gp" :class="{ 'event-rating': winterCategory?.rating }">
    <MobileTopBar />

    <!-- hero -->
    <section class="gp-hero-wrap">
      <div class="gp-hero" :class="{ 'gp-hero-wait': !game?.banner?.url }">
        <PImg v-if="game?.banner?.url" :src="imgSize(game.banner.url, 480)" :fallback-src="game.banner.url" :alt="heading" class="gp-hero-img" eager />
        <div class="gp-hero-shade" />
        <SpecialEventFrame v-if="game?.banner?.url && winterCategory?.bannerMask" kind="category-banner" />
        <div class="gp-hero-info">
          <span class="gp-hero-logo" :class="{ skeleton: !game?.logo?.url }"><PImg v-if="game?.logo?.url" :src="imgSize(game.logo.url, 128, 128)" :fallback-src="game.logo.url" :alt="heading" width="64" height="64" /></span>
          <h1 v-if="heading" class="gp-title">{{ heading }}</h1>
          <span v-else class="skeleton gp-title-sk" />
        </div>
      </div>
    </section>

    <!-- category tabs -->
    <section class="container gp-tabs-wrap">
      <div class="gp-tabs" :class="{ 'event-tabs': winterCategory?.tabs }">
        <Carousel v-if="gameFull" :gap="0" size="md" :step="400">
          <NuxtLink v-for="c in game.categories" :key="c.id" :to="`/${game.slug}/${c.slug}`" class="gp-tab" :class="{ on: c.slug === catSlug }" :aria-current="c.slug === catSlug ? 'page' : undefined" v-bind="tabHover(c.slug)">{{ c.name }}</NuxtLink>
        </Carousel>
        <div v-else class="gp-tabs-sk" aria-hidden="true"><span v-for="w in [76, 92, 84, 64, 128, 52, 80]" :key="w" class="skeleton" :style="{ width: w + 'px' }" /></div>
      </div>
    </section>

    <!-- quick deal for this category -->
    <div v-if="catReady && head?.widgets?.length" class="container gp-qd">
      <QuickDealWidget :key="cat.id" :widgets="head.widgets" />
    </div>

    <!-- listing -->
    <section class="gp-list">
      <div class="container">
        <div class="gp-bar">
          <label class="gp-search gp-search-m">
            <Icon name="search" :size="24" class="gp-search-ico" />
            <input v-model="searchText" type="search" placeholder="Название товара или игры" autocomplete="off" enterkeyhint="search" @keydown.enter.prevent="commitSearch(true)" />
            <button v-if="searchText" type="button" class="gp-search-clear" aria-label="Очистить" @click="clearSearch"><Icon name="close-circle" :size="24" /></button>
          </label>

          <div class="gp-chips-wrap">
            <div class="gp-chips scroller">
              <button type="button" class="gp-chip gp-chip-cfg" aria-label="Фильтры" @click="openModal('all')">
                <Icon name="config" :size="24" />
                <span v-if="activeN" class="gp-badge">{{ activeN }}</span>
              </button>
              <div v-if="!catReady" class="gp-chips-in" aria-hidden="true"><span v-for="w in [158, 103, 131, 138, 221, 103, 131]" :key="w" class="skeleton gp-chip-sk" :style="{ width: w + 'px' }" /></div>
              <TransitionGroup v-else name="chip" tag="div" class="gp-chips-in">
                <button v-for="c in chips" :key="c.key" type="button" class="gp-chip" :class="[{ on: c.active }, c.cls]" @click="c.click">
                  <svg v-if="c.icon === 'box'" viewBox="0 0 20 20" aria-hidden="true" class="gp-chip-ico"><clipPath id="gp-box"><path d="M3.40009 14.8452L9.10373 18.1375C9.65861 18.4578 10.3419 18.459 10.8979 18.1407L16.5924 14.8806C17.153 14.5596 17.4987 13.9628 17.4981 13.3168L17.492 6.70965C17.4914 6.06689 17.1481 5.47322 16.5914 5.15207L10.8902 1.86373C10.3338 1.54281 9.64859 1.54269 9.09209 1.86342L7.47279 2.79665C7.40785 2.83408 7.40783 2.92779 7.47275 2.96525L14.3304 6.92213C14.6397 7.1006 14.8304 7.43044 14.8307 7.78753L14.8338 11.9465C14.8339 12.0586 14.7127 12.129 14.6154 12.0733L14.0218 11.7336C13.9786 11.7089 13.9238 11.7207 13.8947 11.7609L12.8356 13.2216C12.7802 13.298 12.6596 13.2589 12.6595 13.1646L12.6563 9.0419C12.6561 8.68483 12.4654 8.355 12.1562 8.17653L5.30965 4.22555C5.21696 4.17205 5.10278 4.17199 5.01003 4.22539L3.40107 5.1517C2.843 5.47298 2.49907 6.06792 2.49915 6.71186L2.49995 13.2865C2.50003 13.9296 2.84316 14.5237 3.40009 14.8452Z" /></clipPath><g clip-path="url(#gp-box)"><path d="M0 0H20V20H0Z" fill="#CFA17C" /><path d="M10 10.15L20 4.4V20H10Z" fill="#BE906C" /><path d="M0 0H20V4.4L10 10.15L0 4.4Z" fill="#D8AB88" /></g></svg>
                  <svg v-else-if="c.icon === 'sale'" viewBox="0 0 32 24" aria-hidden="true" class="gp-chip-sale"><rect y="2" width="32" height="20" rx="10" fill="#FF4D76" /><g fill="#fff"><path d="M19.8317 15.5068V14.9151C19.8317 14.4658 19.931 14.053 20.1297 13.6767C20.3321 13.2968 20.6243 12.9936 21.0063 12.7671C21.3921 12.537 21.862 12.4219 22.4159 12.4219C22.9774 12.4219 23.4491 12.5352 23.8311 12.7616C24.2169 12.9881 24.5072 13.2913 24.7021 13.6712C24.9007 14.0475 25 14.4621 25 14.9151V15.5068C25 15.9562 24.9007 16.3708 24.7021 16.7507C24.5034 17.1269 24.2112 17.4283 23.8254 17.6548C23.4396 17.8849 22.9697 18 22.4159 18C21.8543 18 21.3826 17.8849 21.0006 17.6548C20.6186 17.4283 20.3283 17.1269 20.1297 16.7507C19.931 16.3708 19.8317 15.9562 19.8317 15.5068ZM21.4991 14.9151V15.5068C21.4991 15.7662 21.564 16.011 21.6939 16.2411C21.8276 16.4712 22.0683 16.5863 22.4159 16.5863C22.7635 16.5863 23.0003 16.4731 23.1264 16.2466C23.2562 16.0201 23.3212 15.7735 23.3212 15.5068V14.9151C23.3212 14.6484 23.2601 14.4 23.1378 14.1699C23.0156 13.9397 22.7749 13.8247 22.4159 13.8247C22.0721 13.8247 21.8333 13.9397 21.6996 14.1699C21.5659 14.4 21.4991 14.6484 21.4991 14.9151ZM13.8097 9.08493V8.49315C13.8097 8.04018 13.9109 7.62557 14.1134 7.24931C14.3158 6.86941 14.6081 6.56621 14.99 6.33973C15.3759 6.11324 15.8419 6 16.3881 6C16.9535 6 17.4271 6.11324 17.8091 6.33973C18.1911 6.56621 18.4814 6.86941 18.68 7.24931C18.8787 7.62557 18.978 8.04018 18.978 8.49315V9.08493C18.978 9.5379 18.8768 9.95251 18.6743 10.3288C18.4757 10.705 18.1835 11.0064 17.7976 11.2329C17.4157 11.4557 16.9458 11.5671 16.3881 11.5671C15.8304 11.5671 15.3587 11.4539 14.9729 11.2274C14.5909 10.9973 14.3006 10.6959 14.1019 10.3233C13.9071 9.94703 13.8097 9.53425 13.8097 9.08493ZM15.4885 8.49315V9.08493C15.4885 9.3516 15.5535 9.59817 15.6834 9.82466C15.817 10.0511 16.052 10.1644 16.3881 10.1644C16.7395 10.1644 16.9783 10.0511 17.1043 9.82466C17.2342 9.59817 17.2992 9.3516 17.2992 9.08493V8.49315C17.2992 8.22648 17.238 7.97808 17.1158 7.74795C16.9936 7.51781 16.751 7.40274 16.3881 7.40274C16.0482 7.40274 15.8132 7.51963 15.6834 7.75342C15.5535 7.98721 15.4885 8.23379 15.4885 8.49315ZM14.566 17.611L22.6336 6.38904H24.1348L16.0673 17.611H14.566Z" /><path d="M11.3516 11.074V12.926H6V11.074H11.3516Z" /></g></svg>
                  <Icon v-else-if="c.icon" :name="c.icon" :size="24" class="gp-chip-icon" />
                  <span>{{ c.label }}</span>
                </button>
              </TransitionGroup>
            </div>
          </div>

          <label class="gp-search gp-search-d">
            <Icon name="search" :size="24" class="gp-search-ico" />
            <input v-model="searchText" type="search" placeholder="Название товара или игры" autocomplete="off" @keydown.enter.prevent="commitSearch(true)" />
            <button v-if="searchText" type="button" class="gp-search-clear" aria-label="Очистить" @click="clearSearch"><Icon name="close-circle" :size="24" /></button>
          </label>
        </div>
      </div>

      <div class="container gp-meta">
        <div class="gp-count">
          <span v-if="countShown != null" class="gp-count-text">{{ countLabel }}</span>
          <span v-else-if="!catalogError" class="skeleton gp-count-sk" />
          <button v-if="activeN || applied.searchQuery" type="button" class="gp-reset" @click="resetAll">Сбросить</button>
        </div>
        <button type="button" class="gp-sort" @click="modal = 'sort'">
          <span class="gp-sort-label">{{ sortLabel }}</span>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" class="gp-sort-ico"><path fill-rule="evenodd" clip-rule="evenodd" d="M19 18H13V16H19V18Z" fill="currentColor" /><path fill-rule="evenodd" clip-rule="evenodd" d="M19 13H9V11H19V13Z" fill="currentColor" /><path fill-rule="evenodd" clip-rule="evenodd" d="M19 8H5V6H19V8Z" fill="currentColor" /></svg>
        </button>
      </div>

      <div class="container">
        <ItemGrid v-if="!catalogError || items.length" :items="items" :loading="loading" :has-more="hasMore && !catalogError" :show-game="false" :skeletons="10" @more="more" />
        <div v-if="catalogError" class="gp-load-error" role="status">
          <span>{{ moreError ? 'Не удалось загрузить ещё товары' : 'Не удалось загрузить каталог' }}</span>
          <button type="button" class="btn" :disabled="requestPending" @click="retryCatalog">Повторить</button>
        </div>
      </div>
    </section>

    <!-- dialogs -->
    <AppModal :open="!!modal && modal !== 'sort'" :title="modalTitle" resettable @close="modal = null" @reset="resetDraft">
      <CatalogFilterSections :draft="draft" :sections="modalSections" :groups="groups" :obtaining-types="obtainingTypes" :has-official="hasOfficial" :labels="modal === 'all'" />
      <template #footer>
        <button type="button" class="btn btn-primary gp-apply" @click="applyDraft">Показать</button>
      </template>
    </AppModal>

    <AppModal :open="modal === 'sort'" title="Сортировка" @close="modal = null">
      <div class="gp-sorts" role="radiogroup" aria-label="Сортировка">
        <label v-for="s in SORTS" :key="s.key" class="gp-sort-row" @click.prevent="setSort(s.key)">
          <span>{{ s.label }}</span>
          <button type="button" role="radio" class="gp-radio" :class="{ on: applied.sort === s.key }" :aria-checked="applied.sort === s.key"><Icon v-if="applied.sort === s.key" name="check" size="100%" /></button>
        </label>
      </div>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import type { CatalogItem } from '~/composables/useApi'
import { SORTS, groupOptions, parseQuery, toQuery, toCatalogFilter, activeCount, emptyDraft, rangeSet, rangeLabel, type AppliedFilters, type FilterDraft, type SortKey } from '~/utils/catalogFilters'

// One page instance per game: switching category tabs keeps the hero and tabs on screen.
definePageMeta({ layout: 'game', key: (r) => String(r.params.game) })

const route = useRoute()
const router = useRouter()
const gameSlug = String(route.params.game)
const catSlug = computed(() => String(route.params.category))
const { winter } = useSpecialEvent()
const winterCategory = computed(() => {
  const config = winter.value?.categoryPage
  return config && (config.slugs.includes('*') || config.slugs.includes(catSlug.value)) ? config : undefined
})

/* ---------- game + category ----------
 * Never block navigation on the network: the page draws at once from what we already know
 * (a game preview from the home page / search / cards), with skeletons for the rest,
 * and fills in when the single cached /api/category-page request answers.
 * On the server the request is awaited so the HTML is complete and a wrong URL returns 404. */
const nav = useGameNav()
const headReq = useAsyncData(() => `cat-head:${gameSlug}/${catSlug.value}`, () => loadCategoryHead(gameSlug, catSlug.value), { lazy: true, default: () => null })
if (import.meta.server) {
  await headReq
  const h = headReq.data.value
  if (h && !h.game) throw createError({ statusCode: 404, statusMessage: 'Игра не найдена', fatal: true })
  if (h && !h.category) throw createError({ statusCode: 404, statusMessage: 'Категория не найдена', fatal: true })
}
const { data: head, pending: headPending, error: headError } = headReq

// keep the last full game while another tab of the same game is loading
const lastGame = shallowRef<any>(head.value?.game ?? null)
watch(() => head.value?.game, (g) => { if (g) { lastGame.value = g; nav.remember(g) } }, { immediate: true })
const preview = computed(() => nav.previews.value[gameSlug] ?? null)
const game = computed<any>(() => head.value?.game ?? lastGame.value ?? preview.value)
const gameFull = computed(() => !!(head.value?.game || lastGame.value || preview.value?.full))
/** Category slugs repeat across games, so the id is always taken from this game's list. */
const cat = computed<any>(() => (head.value?.category?.slug === catSlug.value ? head.value.category : null) ?? game.value?.categories?.find((c: any) => c.slug === catSlug.value) ?? null)
const catReady = computed(() => head.value?.category?.slug === catSlug.value)

// wrong game / category discovered on the client
watch([headPending, head], ([pending, h]) => {
  if (!import.meta.client || pending || !h) return
  if (!h.game) showError({ statusCode: 404, statusMessage: 'Игра не найдена' })
  else if (!h.category) showError({ statusCode: 404, statusMessage: 'Категория не найдена' })
})

const heading = computed(() => `${cat.value?.name ?? ''} ${game.value?.name ?? ''}`.trim())
const seo = computed(() => (catReady.value ? head.value?.category?.seo : null) || null)
useSeoMeta({
  title: () => seo.value?.metaTitle || `${heading.value} — купить`,
  description: () => seo.value?.metaDescription || `${heading.value} на Playerok: безопасные сделки, гарантия и быстрая выдача.`,
})

/* ---------- filters (URL is the source of truth) ---------- */
const groups = computed(() => groupOptions(catReady.value ? head.value?.category?.options : []))
const obtainingTypes = computed(() => (!catReady.value || head.value?.category?.useCustomObtaining === false ? [] : head.value?.obtainingTypes ?? []))
const applied = computed<AppliedFilters>(() => parseQuery(route.query, groups.value))
const activeN = computed(() => activeCount(applied.value))
const sortLabel = computed(() => SORTS.find((s) => s.key === applied.value.sort)!.label)
const filter = computed(() => toCatalogFilter(applied.value, groups.value, { gameId: game.value?.id ?? '', categoryId: cat.value?.id ?? '' }))
const order = computed(() => SORTS.find((s) => s.key === applied.value.sort)?.order)

function commit(next: AppliedFilters) { router.replace({ query: toQuery(next, groups.value) }) }
function patch(p: Partial<AppliedFilters>) { commit({ ...applied.value, ...p }) }
function resetAll() { searchText.value = ''; commit({ ...emptyDraft(), sort: applied.value.sort, searchQuery: '' }) }

/* search: commits after 300ms, from 2 characters, like the original */
const searchText = ref(applied.value.searchQuery)
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(searchText, () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => commitSearch(false), 300) })
watch(() => applied.value.searchQuery, (v) => { if (v !== searchText.value.trim() && !(searchText.value.trim().length < 2 && !v)) searchText.value = v })
function commitSearch(force: boolean) {
  clearTimeout(searchTimer)
  const s = searchText.value.trim()
  const next = s.length >= 2 || (force && s) ? s : ''
  if (next !== applied.value.searchQuery) patch({ searchQuery: next })
}
function clearSearch() { searchText.value = ''; commitSearch(true) }
onBeforeUnmount(() => clearTimeout(searchTimer))

/* ---------- listing: category feed (48 per page, total count, official flag) ---------- */
const seed = nav.seed
const feedKey = computed(() => `feed:${cat.value?.id}:${JSON.stringify(filter.value)}:${order.value ?? ''}`)
const { data: feed, pending: feedPending, error: feedError, refresh: refreshFeed } = await useAsyncData(
  () => feedKey.value,
  () => (game.value?.id && cat.value?.id ? loadCategoryFeed(filter.value, order.value, seed.value) : Promise.resolve(null)),
  { lazy: true, default: () => null },
)
const extra = shallowRef<CatalogItem[]>([])
const cursor = ref('')
const hasMoreExtra = ref<boolean | null>(null)
const loadingMore = ref(false)
const moreError = shallowRef<{ statusCode?: number; data?: { retryAt?: number } }>()
let generation = 0
watch([feedKey, feed], () => {
  generation++
  extra.value = []
  cursor.value = ''
  hasMoreExtra.value = null
  moreError.value = undefined
  loadingMore.value = false
})

/** also "loading" while the ids are not known yet, so the grid shows skeletons and never a false "nothing found" */
const feedLoading = computed(() => feedPending.value || !(game.value?.id && cat.value?.id) || !feed.value)
const items = computed(() => {
  if (feedLoading.value || !feed.value) return []
  return extra.value.length ? [...feed.value.items, ...extra.value] : feed.value.items
})
const loading = computed(() => feedLoading.value || loadingMore.value)
const hasMore = computed(() => !feedLoading.value && (hasMoreExtra.value ?? feed.value?.hasNextPage ?? false))
const hasOfficial = computed(() => !!feed.value?.hasOfficial || applied.value.onlyOfficial)
const countShown = computed(() => (feedLoading.value ? null : feed.value?.totalCount ?? null))
const countLabel = computed(() => {
  const n = countShown.value ?? 0
  // the original prints the raw number here ("Всего 10000 товаров")
  return `${activeN.value || applied.value.searchQuery ? 'Найдено' : 'Всего'} ${n} ${plural(n, 'товар', 'товара', 'товаров')}`
})

async function more() {
  if (loadingMore.value || !hasMore.value) return
  const current = generation
  loadingMore.value = true
  try {
    const page = await loadCategoryFeed(filter.value, order.value, seed.value, cursor.value || feed.value?.endCursor)
    if (current !== generation) return
    const seen = new Set([...(feed.value?.items ?? []), ...extra.value].map((i) => i.id))
    extra.value = [...extra.value, ...page.items.filter((i) => !seen.has(i.id))]
    cursor.value = page.endCursor
    hasMoreExtra.value = page.hasNextPage
    moreError.value = undefined
  } catch (error: any) {
    if (current === generation) moreError.value = error
  } finally {
    if (current === generation) loadingMore.value = false
  }
}

const catalogError = computed(() => headError.value || feedError.value || moreError.value)
const requestPending = computed(() => headPending.value || feedPending.value || loadingMore.value)
function retryCatalog() {
  if (headError.value) return headReq.refresh()
  if (feedError.value) return refreshFeed()
  if (moreError.value) return more()
}
onMounted(() => {
  let attempts = 0
  watch([catalogError, requestPending, catSlug, feedKey], ([error, busy, slug, key], previous, onCleanup) => {
    if (slug !== previous[2] || key !== previous[3]) attempts = 0
    if (busy) return
    if (!error) { attempts = 0; return }
    const status = error.statusCode
    if (attempts >= 2 || (status && status < 500 && status !== 408 && status !== 429)) return
    const retryAt = Number((error.data as { retryAt?: number } | undefined)?.retryAt) || 0
    const delay = Math.max(600 * 2 ** attempts, retryAt - Date.now())
    const timer = setTimeout(() => { attempts++; void retryCatalog() }, Math.min(delay, 2_147_483_647))
    onCleanup(() => clearTimeout(timer))
  }, { immediate: true })
})

/* ---------- chips ---------- */
interface Chip { key: string; label: string; icon?: string; active: boolean; cls?: string; click: () => void }
const chips = computed<Chip[]>(() => {
  const f = applied.value
  const list: Chip[] = []
  if (obtainingTypes.value.length) {
    const sel = obtainingTypes.value.find((t: any) => t.id === f.obtainingTypeId)
    list.push({ key: 'obtaining', label: sel?.name ?? 'Получение', icon: 'box', active: !!sel, click: () => openModal('obtaining') })
  }
  for (const g of groups.value) {
    let label = g.name
    let active = false
    if (g.type === 'RANGE') { const r = f.ranges[g.field]; if (rangeSet(r)) { active = true; label = rangeLabel(r!) } }
    else {
      const vals = f.attrs[g.field] ?? []
      if (vals.length) {
        active = true
        const firstLabel = g.options.find((o) => o.value === vals[0])?.label ?? vals[0]!
        label = vals.length > 1 ? `${firstLabel} +${vals.length - 1}` : firstLabel
      }
    }
    list.push({ key: 'g:' + g.field, label, active, click: () => openModal('group:' + g.field) })
  }
  list.push({ key: 'price', label: rangeSet(f.price) ? rangeLabel(f.price) : 'Цена', active: rangeSet(f.price), click: () => openModal('price') })
  list.push({ key: 'sale', label: 'Скидка', icon: 'sale', active: f.hasDiscount, cls: 'gp-chip-red', click: () => patch({ hasDiscount: !f.hasDiscount }) })
  list.push({ key: 'reviews', label: 'Отзывы', icon: 'star', active: f.hasTestimonials, click: () => patch({ hasTestimonials: !f.hasTestimonials }) })
  if (hasOfficial.value) list.push({ key: 'official', label: 'Playerok', icon: 'verified-rounded', active: f.onlyOfficial, click: () => patch({ onlyOfficial: !f.onlyOfficial }) })
  // active filters move to the front, the rest keep their order
  return [...list.filter((c) => c.active), ...list.filter((c) => !c.active)]
})

/* ---------- dialogs: edit a draft, apply with "Показать" ---------- */
const modal = ref<string | null>(null)
const draft = reactive<FilterDraft>(emptyDraft())
function openModal(kind: string) {
  const f = applied.value
  draft.obtainingTypeId = f.obtainingTypeId
  draft.attrs = Object.fromEntries(Object.entries(f.attrs).map(([k, v]) => [k, [...v]]))
  draft.ranges = Object.fromEntries(Object.entries(f.ranges).map(([k, v]) => [k, { ...v }]))
  draft.price = { ...f.price }
  draft.hasDiscount = f.hasDiscount
  draft.hasTestimonials = f.hasTestimonials
  draft.onlyOfficial = f.onlyOfficial
  modal.value = kind
}
const modalSections = computed(() => {
  const m = modal.value
  if (m === 'all') return ['obtaining', 'groups', 'price', 'switches']
  return m ? [m] : []
})
const modalTitle = computed(() => {
  const m = modal.value
  if (m === 'all') return cat.value?.name ?? 'Фильтры'
  if (m === 'obtaining') return 'Получение'
  if (m === 'price') return 'Цена'
  if (m?.startsWith('group:')) return groups.value.find((g) => 'group:' + g.field === m)?.name ?? ''
  return ''
})
function resetDraft() {
  const m = modal.value
  if (m === 'all' || m === 'obtaining') draft.obtainingTypeId = ''
  if (m === 'all' || m === 'price') draft.price = { min: null, max: null }
  if (m === 'all') { draft.attrs = {}; draft.ranges = {}; draft.hasDiscount = false; draft.hasTestimonials = false; draft.onlyOfficial = false }
  if (m?.startsWith('group:')) { const field = m.slice(6); delete draft.attrs[field]; delete draft.ranges[field] }
}
function applyDraft() {
  const clean = (r: { min: number | null; max: number | null }) => ({ min: typeof r.min === 'number' && Number.isFinite(r.min) ? r.min : null, max: typeof r.max === 'number' && Number.isFinite(r.max) ? r.max : null })
  commit({
    ...applied.value,
    obtainingTypeId: draft.obtainingTypeId,
    attrs: Object.fromEntries(Object.entries(draft.attrs).filter(([, v]) => v.length)),
    ranges: Object.fromEntries(Object.entries(draft.ranges).map(([k, v]) => [k, clean(v)]).filter(([, v]) => rangeSet(v as any))),
    price: clean(draft.price),
    hasDiscount: draft.hasDiscount,
    hasTestimonials: draft.hasTestimonials,
    onlyOfficial: draft.onlyOfficial,
  })
  modal.value = null
}
function setSort(key: SortKey) { patch({ sort: key }); modal.value = null }
watch(catSlug, () => { modal.value = null; searchText.value = applied.value.searchQuery })

/* prefetch a tab's header + first page when it is hovered / touched */
function tabHover(slug: string) { return nav.hoverHandlers(() => gameSlug, () => slug) }
</script>

<style scoped>
.gp { display: flex; flex-direction: column; isolation: isolate; }

/* hero */
.gp-hero-wrap { width: 100%; max-width: 1560px; margin: 0 auto; }
.gp-hero { position: relative; height: 140px; border-radius: 16px 16px 0 0; background: var(--bg-tertiary); overflow: hidden; }
.gp-hero-img { position: absolute; inset: 0; user-select: none; pointer-events: none; }
.gp-hero-wait { animation: pulse 1.25s cubic-bezier(.4, 0, .6, 1) infinite; }
.gp-title-sk { display: block; width: 200px; height: 24px; border-radius: 8px; background: rgba(255, 255, 255, .12); }
.gp-tabs-sk { display: flex; gap: 24px; height: 40px; padding-bottom: 12px; overflow: hidden; }
.gp-tabs-sk .skeleton { flex-shrink: 0; height: 20px; margin-top: 2px; border-radius: 6px; }
.gp-chip-sk { flex-shrink: 0; height: 36px; border-radius: 8px; }
.gp-hero-shade { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(to bottom, rgba(20, 22, 26, 0), rgba(20, 22, 26, .7)); }
.gp-hero-info { position: absolute; left: 16px; bottom: 16px; max-width: calc(100% - 32px); display: flex; align-items: center; gap: 12px; }
.gp-hero-logo { position: relative; flex-shrink: 0; width: 56px; height: 56px; border-radius: 16px; background: var(--bg-quaternary); }
.gp-hero-logo::after { content: ''; position: absolute; inset: 0; border-radius: inherit; border: 1px solid rgba(255, 255, 255, .4); }
.gp-title { min-width: 0; margin: 0; font-size: 20px; line-height: 30px; font-weight: 700; color: #fff; }

/* tabs */
.gp-tabs-wrap { margin-top: 12px; margin-bottom: 12px; }
.gp-tabs { position: relative; }
.gp-tabs::before { content: ''; position: absolute; left: 0; right: 0; bottom: 0; border-bottom: 1px solid var(--border-tertiary); }
.gp-tab { position: relative; display: flex; align-items: center; height: 40px; margin-right: 24px; padding-bottom: 8px; font-size: 16px; line-height: 24px; color: var(--text-primary); white-space: nowrap; transition: color .15s var(--ease-default); }
.gp-tab::before { content: ''; position: absolute; left: 0; right: 0; bottom: 0; border-bottom: 1px solid transparent; transition: border-color .15s var(--ease-default); }
.gp-tab:hover { color: var(--brand); }
.gp-tab.on { color: var(--brand); }
.gp-tab.on::before { border-bottom-color: var(--brand); }
.event-tabs .gp-tab.on { color: var(--winter-accent); }
.event-tabs .gp-tab.on::before { border-bottom-color: var(--winter-accent); }
.gp-tabs :deep(.car-btn) { top: 0; }

.gp-qd { margin-bottom: 4px; }

/* listing */
.gp-list { position: relative; isolation: isolate; display: flex; flex-direction: column; gap: 16px; padding: 16px 0; margin-bottom: 16px; }
.gp-bar { display: flex; flex-direction: column; gap: 12px; }
.gp-search { position: relative; display: flex; align-items: center; gap: 8px; width: 100%; height: 40px; padding: 8px 12px; border-radius: 8px; background: var(--bg-tertiary); cursor: text; transition: background-color .15s var(--ease-default); }
.gp-search:hover { background: var(--bg-tertiary-hover); }
.gp-search-ico { flex-shrink: 0; color: var(--text-tertiary); }
.gp-search input { flex: 1; min-width: 0; padding: 0; border: 0; outline: 0; background: transparent; color: var(--text-primary); font-size: 16px; line-height: 1; text-overflow: ellipsis; }
.gp-search input::placeholder { color: var(--text-tertiary); }
.gp-search input::-webkit-search-cancel-button { display: none; }
.gp-search-clear { display: flex; flex: none; color: var(--gray-4); transition: color .15s var(--ease-default); }
.gp-search-clear:hover { color: var(--text-primary); }
.gp-search-d { display: none; }

.gp-chips-wrap { position: relative; min-width: 0; margin: 0 -16px; }
.gp-chips { align-items: center; gap: 12px; padding: 0 16px; scroll-padding: 0 16px; }
.gp-chips-in { display: flex; align-items: center; gap: 12px; }
.gp-chip { position: relative; display: flex; flex-shrink: 0; align-items: center; gap: 6px; height: 36px; padding: 0 16px; border-radius: 8px; background: var(--bg-tertiary); color: var(--text-primary); font-size: 14px; line-height: 20px; white-space: nowrap; transition: background-color .15s var(--ease-default), color .15s var(--ease-default); }
.gp-chip:hover { background: var(--qd-tab-active); }
.gp-chip.on { background: var(--btn); color: #fff; font-weight: 600; }
.gp-chip.on:hover { background: var(--btn-hover); }
.gp-chip.on .gp-chip-icon { color: #fff; }
.gp-chip-red.on { background: var(--red); }
.gp-chip-red.on:hover { background: var(--red); filter: brightness(1.08); }
.gp-chip-cfg { justify-content: center; padding: 0 12px; }
.gp-chip-ico { flex-shrink: 0; width: 24px; height: 24px; }
.gp-chip-sale { flex-shrink: 0; width: 24px; height: 18px; }
.gp-chip-icon { color: var(--brand); }
.gp-badge { position: absolute; top: -2px; right: -2px; display: flex; align-items: center; justify-content: center; min-width: 17px; height: 17px; padding: 0 2px; border-radius: 10px; border: 2px solid var(--bg-primary); background: var(--btn); color: #fff; font-size: 10px; line-height: 15px; font-weight: 700; animation: enter .2s var(--ease-out) backwards; --tw-enter-scale: .6; --tw-enter-opacity: 0; }
.chip-move { transition: transform .25s var(--ease-out); }

.gp-meta { display: flex; flex-direction: row; align-items: center; justify-content: space-between; gap: 6px; }
.gp-count { display: flex; align-items: baseline; gap: 6px; }
.gp-count-text { font-size: 12px; line-height: 16px; color: var(--text-muted); }
.gp-count-sk { display: inline-block; width: 120px; height: 12px; border-radius: 4px; }
.gp-load-error { display: grid; justify-items: center; gap: 12px; padding: 32px 0; color: var(--text-secondary); }
.gp-reset { color: var(--brand); font-size: 12px; line-height: 16px; transition: color .15s var(--ease-default); }
.gp-reset:hover { color: var(--brand-hover); }
.gp-sort { display: flex; align-items: center; gap: 6px; height: 32px; color: var(--text-primary); font-weight: 500; transition: color .2s var(--ease-out); }
.gp-sort:hover { color: var(--brand); }
.gp-sort-label { display: none; font-size: 14px; }
.gp-sort-ico { width: 20px; height: 20px; flex-shrink: 0; }

.gp-apply { width: 100%; height: 40px; font-size: 16px; box-shadow: inset 0 -2px 0 var(--btn-shadow); }
.gp-sorts { display: flex; flex-direction: column; }
.gp-sort-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 0; font-size: 14px; line-height: 20px; cursor: pointer; }
.gp-sort-row + .gp-sort-row { border-top: 1px solid var(--border-tertiary); }
.gp-radio { display: grid; place-items: center; flex-shrink: 0; width: 24px; height: 24px; padding: 2px; border-radius: 50%; background: var(--bg-tertiary); color: #fff; transition: background-color .15s var(--ease-default); }
.gp-sort-row:hover .gp-radio:not(.on) { background: var(--bg-tertiary-hover); }
.gp-radio.on { background: var(--btn); }

@media (min-width: 720px) {
  .gp-hero { height: 240px; }
  .gp-hero-info { left: 20px; bottom: 20px; max-width: calc(100% - 40px); gap: 16px; }
  .gp-hero-logo { width: 64px; height: 64px; }
  .gp-title { font-size: 24px; line-height: 32px; }
  .gp-tabs-wrap { margin-top: 28px; margin-bottom: 16px; }
  .gp-tab { height: 44px; margin-right: 32px; font-size: 18px; line-height: 28px; }
  .gp-list { gap: 20px; padding: 20px 0; margin-bottom: 20px; }
  .gp-bar { gap: 16px; }
  .gp-search { height: 52px; padding: 12px 16px; gap: 12px; }
  .gp-search input { font-size: 18px; }
  .gp-chips-wrap { margin: 0 -20px; }
  .gp-chips { padding: 0 20px; scroll-padding: 0 20px; }
  .gp-chip { gap: 8px; height: 44px; padding: 0 20px; border-radius: 10px; font-size: 16px; line-height: 24px; }
  .gp-chip-cfg { padding: 0 16px; }
  .gp-chip-sk { height: 44px; border-radius: 10px; }
  .gp-tabs-sk { gap: 32px; height: 44px; }
  .gp-tabs-sk .skeleton { height: 24px; }
  .gp-count-text, .gp-reset { font-size: 14px; line-height: 20px; }
  .gp-count-sk { height: 14px; }
  .gp-sort-label { display: inline; }
  .gp-apply { height: 52px; font-size: 18px; }
  .gp-radio { width: 32px; height: 32px; padding: 4px; }
}
@media (min-width: 1024px) {
  .gp-hero-wrap { padding: 0 20px; }
  .gp-hero { border-radius: 32px; }
  .gp-tabs-wrap { margin-bottom: 20px; }
  .gp-bar { flex-direction: row; align-items: flex-start; justify-content: space-between; gap: 24px; }
  .gp-search-m { display: none; }
  .gp-search-d { display: flex; flex-shrink: 0; width: 315px; height: 44px; padding: 8px 16px; }
  .gp-search-d input { font-size: 16px; }
  .gp-chips-wrap { flex: 1; margin: 0; }
  .gp-chips { flex-wrap: wrap; overflow: visible; padding: 0; scroll-snap-type: none; }
  .gp-chips-in { display: contents; }
}
@media (min-width: 1440px) { .gp-search-d { width: 375px; } }
</style>
