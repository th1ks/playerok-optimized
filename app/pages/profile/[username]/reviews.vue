<template>
  <div class="rv">
    <ProfileHead :user="user" :load-error="profileError" @retry="refreshProfile" :title="isOwn ? 'Отзывы' : `Отзывы ${name}`" headless />
    <div v-if="!user" class="container" aria-busy="true">
      <div class="rv-sum"><span class="skeleton rv-sk-line" style="width: 64px; height: 52px" /><span class="rv-sum-r"><span class="skeleton rv-sk-line" style="width: 128px; height: 24px" /><span class="skeleton rv-sk-line" style="width: 80px; height: 14px; margin-top: 6px" /></span></div>
      <span class="skeleton rv-sk-line" style="width: 260px; height: 14px; margin-top: 20px" />
    </div>
    <template v-if="user">
      <div class="container">
        <div class="rv-sum">
          <span class="rv-big">{{ Number(user.rating ?? 0).toFixed(1) }}</span>
          <span class="rv-sum-r"><Rating :value="user.rating ?? 0" :size="24" /><span class="rv-sum-n">{{ user.testimonialCounter }} {{ plural(user.testimonialCounter, 'отзыв', 'отзыва', 'отзывов') }}</span></span>
        </div>
        <p class="rv-note">Все отзывы оставлены после покупки товаров<Icon name="verified-rounded" :size="20" class="c-brand rv-note-ico" /></p>
      </div>

      <!-- filters: chips row (phones / tablets), stars + chips + sort (desktop) -->
      <div class="rv-filters">
        <div class="rv-chips-wrap rv-chips-sm"><div class="rv-chips"><FilterChips /></div></div>
        <div class="container rv-bar">
          <div class="rv-bar-l">
            <Rating :value="f.rating ?? 0" :size="starSize" selectable class="rv-stars" @select="setRating" />
            <div class="rv-chips-wrap rv-chips-lg"><div class="rv-chips"><FilterChips /></div></div>
          </div>
          <button type="button" class="rv-sort" @click="modal = 'sort'"><span>{{ sortLabel }}</span><Icon name="chevron-down" :size="24" class="rv-sort-ico" :class="{ open: modal === 'sort' }" /></button>
        </div>
      </div>

      <section class="container rv-list-wrap">
        <template v-if="reviews.length || firstPending">
          <TransitionGroup tag="div" class="rv-grid" name="rv-in" :aria-busy="firstPending || loading">
            <article v-for="(r, i) in reviews" :key="r.id" class="rv-card" :style="{ '--i': i % PAGE }">
              <div class="rv-head">
                <NuxtLink :to="link(r.creator?.username || '')" class="rv-user">
                  <UserAvatar :name="r.creator?.username || '?'" :src="imgSize(r.creator?.avatarURL, 80, 80)" :size="40" class="rv-ava" />
                  <span class="rv-user-col"><span class="rv-name">{{ r.creator?.username }}</span><Rating v-if="r.text && r.rating" :value="r.rating" :size="16" /></span>
                </NuxtLink>
                <span class="rv-date">{{ humanDate(r.createdAt) }}</span>
              </div>
              <div class="rv-body">
                <template v-if="r.text">
                  <p class="rv-text" :class="{ clamp: !expanded[r.id] }">{{ r.text }}</p>
                  <button v-if="!expanded[r.id] && r.text.length > 90" type="button" class="rv-more" @click="expanded[r.id] = true">ещё</button>
                </template>
                <div v-else class="rv-stars-big"><Rating :value="r.rating" :size="40" /></div>
              </div>
              <NuxtLink v-if="r.deal?.item" :to="`/products/${r.deal.item.slug}`" class="rv-item">
                <span class="rv-img"><PImg :src="imgSize(r.deal.item.attachment?.url || PHOTO_DELETED, 150, 200)" alt="" width="99" height="74" /></span>
                <span class="rv-item-meta">
                  <span class="rv-price">
                    <b v-if="r.deal.item.price === 0" class="rv-free">Бесплатно</b>
                    <template v-else><b :class="{ sale: r.deal.item.rawPrice > r.deal.item.price }">{{ formatPrice(r.deal.item.price) }}</b><template v-if="r.deal.item.rawPrice > r.deal.item.price"><span class="pill-discount rv-mini-pill">-{{ discountPercent(r.deal.item.price, r.deal.item.rawPrice) }}%</span><span class="price-old">{{ formatNumber(r.deal.item.rawPrice) }}</span></template></template>
                  </span>
                  <span class="rv-item-name">{{ r.deal.item.name }}</span>
                </span>
              </NuxtLink>
            </article>
            <div v-for="i in skeletonCount" :key="'sk-' + i" class="rv-card rv-sk" aria-hidden="true">
              <div class="rv-head"><span class="rv-user"><span class="skeleton rv-sk-ava" /><span class="rv-user-col"><span class="skeleton rv-sk-line" style="width: 100px; height: 16px" /><span class="skeleton rv-sk-line" style="width: 74px; height: 14px; margin-top: 4px" /></span></span><span class="skeleton rv-sk-line" style="width: 80px; height: 14px" /></div>
              <div class="rv-body"><span class="skeleton rv-sk-line" style="width: 100%; height: 16px" /><span class="skeleton rv-sk-line" style="width: 70%; height: 16px; margin-top: 6px" /></div>
              <div class="rv-item"><span class="skeleton rv-img" /><span class="rv-item-meta"><span class="skeleton rv-sk-line" style="width: 96px; height: 20px" /><span class="skeleton rv-sk-line" style="width: 85%; height: 16px; margin-top: 6px" /></span></div>
            </div>
          </TransitionGroup>
          <div v-if="moreFailed && !loading" class="rv-empty" role="status">
            <h3 class="rv-empty-title">Что-то пошло не так</h3>
            <button type="button" class="btn btn-primary" @click="fetchPage(cursor)">Повторить</button>
          </div>
          <div v-if="hasMore && !firstPending" ref="sentinel" class="rv-sentinel" aria-hidden="true" />
        </template>
        <div v-else-if="firstError" class="rv-empty" role="status">
          <h3 class="rv-empty-title">Что-то пошло не так</h3>
          <button type="button" class="btn btn-primary" @click="refreshFirst()">Повторить</button>
        </div>
        <div v-else class="rv-empty">
          <img src="/images/icons/Sad.png" alt="" width="56" height="56" />
          <h3 class="rv-empty-title">Не найдено</h3>
          <p class="rv-empty-caption">Попробуйте изменить фильтры</p>
        </div>
      </section>
    </template>

    <!-- sort -->
    <AppModal :open="modal === 'sort'" title="Сортировка" @close="modal = null">
      <div class="rv-rows" role="radiogroup" aria-label="Сортировка">
        <button v-for="s in SORTS" :key="s.key" type="button" class="rv-row" @click="apply({ sort: s.key }); modal = null">
          <span>{{ s.label }}</span>
          <span class="rv-radio" :class="{ on: f.sort === s.key }"><Icon v-if="f.sort === s.key" name="check" size="100%" /></span>
        </button>
      </div>
    </AppModal>

    <!-- all filters -->
    <AppModal :open="modal === 'all'" title="Отзывы" resettable @close="modal = null" @reset="draft = emptyDraft()">
      <div class="rv-fsec">
        <p class="rv-flabel">Игра</p>
        <button type="button" class="rv-select" @click="openGame(true)"><span :class="{ ph: !draftGameName }">{{ draftGameName || 'Игра или приложение' }}</span><Icon name="chevron-right" :size="24" /></button>
      </div>
      <div class="rv-fsec">
        <p class="rv-flabel">Оценка</p>
        <div class="rv-rows">
          <button v-for="n in [5, 4, 3, 2, 1]" :key="n" type="button" class="rv-row" @click="draft.rating = draft.rating === n ? null : n">
            <Rating :value="n" :size="16" class="rv-row-stars" />
            <span class="rv-radio" :class="{ on: draft.rating === n }"><Icon v-if="draft.rating === n" name="check" size="100%" /></span>
          </button>
        </div>
      </div>
      <div class="rv-fsec">
        <p class="rv-flabel">Цена</p>
        <PriceRange v-model:min="draft.min" v-model:max="draft.max" />
      </div>
      <div class="rv-fsec">
        <label class="rv-row rv-row-switch"><span>С текстом</span><UiSwitch v-model="draft.hasComment" /></label>
      </div>
      <div class="rv-fsec">
        <p class="rv-flabel">Сортировка</p>
        <div class="rv-rows" role="radiogroup">
          <button v-for="s in SORTS" :key="s.key" type="button" class="rv-row" @click="draft.sort = s.key"><span>{{ s.label }}</span><span class="rv-radio" :class="{ on: draft.sort === s.key }"><Icon v-if="draft.sort === s.key" name="check" size="100%" /></span></button>
        </div>
      </div>
      <template #footer><button type="button" class="btn btn-primary rv-apply" @click="applyDraft">Показать</button></template>
    </AppModal>

    <!-- price -->
    <AppModal :open="modal === 'price'" title="Цена" resettable @close="modal = null" @reset="draft.min = ''; draft.max = ''">
      <PriceRange v-model:min="draft.min" v-model:max="draft.max" />
      <template #footer><button type="button" class="btn btn-primary rv-apply" @click="apply({ min: draft.min, max: draft.max }); modal = null">Показать</button></template>
    </AppModal>

    <!-- game -->
    <AppModal :open="modal === 'game'" title="Игра или приложение" :back="gameFromSheet" @close="modal = null" @back="modal = 'all'">
      <template #top>
        <label class="rv-search"><Icon name="search" :size="24" class="rv-search-ico" /><input v-model="gameQuery" type="search" placeholder="Поиск" class="rv-search-in" autocomplete="off" /></label>
      </template>
      <div v-if="gamesLoading" class="rv-rows" aria-busy="true">
        <div v-for="i in 5" :key="i" class="rv-row rv-game" aria-hidden="true">
          <span class="skeleton rv-game-logo" />
          <span class="skeleton rv-sk-line" style="width: 45%; height: 16px" />
        </div>
      </div>
      <div v-else-if="gamesFailed" class="rv-empty" role="status">
        <h3 class="rv-empty-title">Что-то пошло не так</h3>
        <button type="button" class="btn btn-primary" @click="loadGames">Повторить</button>
      </div>
      <div v-else class="rv-rows">
        <button v-for="g in games" :key="g.id" type="button" class="rv-row rv-game" @click="pickGame(g)">
          <img v-if="g.logo?.url" :src="imgSize(g.logo.url, 80, 80)" alt="" class="rv-game-logo" /><span v-else class="rv-game-logo" />
          <span class="rv-game-col"><span class="rv-game-name">{{ g.name }}</span></span>
          <span class="rv-radio" :class="{ on: (gameFromSheet ? draft.gameId : f.gameId) === g.id }"><Icon v-if="(gameFromSheet ? draft.gameId : f.gameId) === g.id" name="check" size="100%" /></span>
        </button>
      </div>
    </AppModal>

    <!-- category -->
    <AppModal :open="modal === 'category'" title="Категории" @close="modal = null">
      <div v-if="!categories.length" class="rv-empty rv-empty-sm"><p class="rv-empty-caption">Сначала выберите игру</p></div>
      <div v-else class="rv-rows">
        <button v-for="c in categories" :key="c.id" type="button" class="rv-row" @click="apply({ categoryId: f.categoryId === c.id ? null : c.id }); modal = null"><span>{{ c.name }}</span><span class="rv-radio" :class="{ on: f.categoryId === c.id }"><Icon v-if="f.categoryId === c.id" name="check" size="100%" /></span></button>
      </div>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { defineComponent, h } from 'vue'
/** /profile/:username/reviews — testimonials with the original's filters (stars, game, category, price, with text), sort, 3-column grid. */
definePageMeta({ layout: 'game' })
const PAGE = 10
const PHOTO_DELETED = 'https://playerok.fra1.digitaloceanspaces.com/photo_deleted.png'
const SORTS = [
  { key: 'DESC_createdAt', label: 'Сначала новые', field: 'createdAt', direction: 'DESC' },
  { key: 'ASC_createdAt', label: 'Сначала старые', field: 'createdAt', direction: 'ASC' },
  { key: 'DESC_itemPrice', label: 'Сначала дорогие', field: 'itemPrice', direction: 'DESC' },
  { key: 'ASC_itemPrice', label: 'Сначала дешевые', field: 'itemPrice', direction: 'ASC' },
] as const
type SortKey = (typeof SORTS)[number]['key']
interface Filters { sort: SortKey; rating: number | null; hasComment: boolean; min: string; max: string; gameId: string | null; categoryId: string | null }

const route = useRoute()
const router = useRouter()
const { gql } = useApi()

const { name, user, isOwn, link, profileError, refreshProfile } = await useProfilePage()

// ---- filters live in the URL, as on the original
const emptyDraft = (): Filters => ({ sort: 'DESC_createdAt', rating: null, hasComment: false, min: '', max: '', gameId: null, categoryId: null })
const f = computed<Filters>(() => {
  const q = route.query
  const s = (q.sort as string) || ''
  return {
    sort: (SORTS.some((x) => x.key === s) ? s : 'DESC_createdAt') as SortKey,
    rating: q.rating ? Number(q.rating) || null : null,
    hasComment: q.hasComment === 'true',
    min: (q.itemPriceMin as string) || '', max: (q.itemPriceMax as string) || '',
    gameId: (q.gameId as string) || null, categoryId: (q.categoryId as string) || null,
  }
})
const activeCount = computed(() => [f.value.rating, f.value.hasComment, f.value.min || f.value.max, f.value.gameId, f.value.categoryId].filter(Boolean).length)
const sortLabel = computed(() => SORTS.find((s) => s.key === f.value.sort)!.label)
function apply(patch: Partial<Filters>) {
  const n = { ...f.value, ...patch }
  const q: Record<string, string> = {}
  if (n.sort !== 'DESC_createdAt') q.sort = n.sort
  if (n.rating) q.rating = String(n.rating)
  if (n.hasComment) q.hasComment = 'true'
  if (n.min) q.itemPriceMin = n.min
  if (n.max) q.itemPriceMax = n.max
  if (n.gameId) q.gameId = n.gameId
  if (n.categoryId) q.categoryId = n.categoryId
  router.replace({ query: q })
}
function setRating(n: number) { apply({ rating: f.value.rating === n ? null : n }) }
const modal = ref<null | 'sort' | 'all' | 'price' | 'game' | 'category'>(null)
const draft = ref<Filters>(emptyDraft())
watch(modal, (m, prev) => { if ((m === 'all' && prev !== 'game') || m === 'price') draft.value = { ...f.value } })
function applyDraft() { apply(draft.value); modal.value = null }

// ---- games / categories for the pickers
const gameQuery = ref('')
const games = ref<any[]>([])
const gamesLoading = ref(false)
const gamesFailed = ref(false)
const gameFromSheet = ref(false)
const gameCache = useState<Record<string, any>>('rv-games', () => ({}))
const draftGameName = computed(() => gameCache.value[draft.value.gameId || '']?.name || '')
const gameName = computed(() => gameCache.value[f.value.gameId || '']?.name || '')
const categories = computed(() => gameCache.value[f.value.gameId || '']?.categories ?? [])
const categoryName = computed(() => categories.value.find((c: any) => c.id === f.value.categoryId)?.name || '')
let gameSeq = 0
async function loadGames() {
  const my = ++gameSeq
  gamesLoading.value = true
  gamesFailed.value = false
  try {
    const d = await gql<any>('games', { pagination: { first: 24 }, filter: gameQuery.value.trim() ? { name: gameQuery.value.trim() } : {} })
    if (my !== gameSeq) return
    games.value = (d.games?.edges ?? []).map((e: any) => e.node).filter(Boolean)
    for (const g of games.value) gameCache.value[g.id] = g
  } catch {
    if (my === gameSeq) { games.value = []; gamesFailed.value = true }
  } finally { if (my === gameSeq) gamesLoading.value = false }
}
let gameTimer: ReturnType<typeof setTimeout> | undefined
watch(gameQuery, () => { clearTimeout(gameTimer); gameTimer = setTimeout(loadGames, 250) })
function openGame(fromSheet: boolean) {
  gameFromSheet.value = fromSheet
  modal.value = 'game'
  if (!games.value.length) loadGames()
}
function pickGame(g: any) {
  gameCache.value[g.id] = g
  if (gameFromSheet.value) {
    draft.value.gameId = draft.value.gameId === g.id ? null : g.id
    draft.value.categoryId = null
    modal.value = 'all'
  } else {
    apply({ gameId: f.value.gameId === g.id ? null : g.id, categoryId: null })
    modal.value = null
  }
}
// chips: filter button + Игра / Категория / Цена / С текстом
const FilterChips = defineComponent({
  setup() {
    return () => h('div', { class: 'rv-chips-in' }, [
      h('button', { type: 'button', class: ['rv-chip', 'rv-chip-cfg'], 'aria-label': 'Фильтры', onClick: () => (modal.value = 'all') }, [
        h('svg', { viewBox: '0 0 24 24', class: 'rv-chip-ico', 'aria-hidden': 'true', innerHTML: '<path d="M3 4.5H21V6.5H3V4.5ZM6 10.5H18V12.5H6V10.5ZM9 16.5H15V18.5H9V16.5Z" fill="currentColor"/>' }),
        activeCount.value ? h('span', { class: 'rv-chip-badge' }, String(activeCount.value)) : null,
      ]),
      h('button', { type: 'button', class: ['rv-chip', { on: !!f.value.gameId }], onClick: () => openGame(false) }, gameName.value || 'Игра'),
      f.value.gameId ? h('button', { type: 'button', class: ['rv-chip', { on: !!f.value.categoryId }], onClick: () => (modal.value = 'category') }, categoryName.value || 'Категория') : null,
      h('button', { type: 'button', class: ['rv-chip', { on: !!(f.value.min || f.value.max) }], onClick: () => (modal.value = 'price') }, 'Цена'),
      h('button', { type: 'button', class: ['rv-chip', { on: f.value.hasComment }], onClick: () => apply({ hasComment: !f.value.hasComment }) }, 'С текстом'),
    ])
  },
})
// make sure a game named in the URL is known for the chip label / categories
onMounted(async () => {
  const id = f.value.gameId
  if (id && !gameCache.value[id]) {
    const d = await gql<any>('games', { pagination: { first: 1 }, filter: { id } }).catch(() => null)
    const g = d?.games?.edges?.[0]?.node
    if (g) gameCache.value[g.id] = g
  }
})

// price range inputs (От — До ₽)
const PriceRange = defineComponent({
  props: { min: { type: String, default: '' }, max: { type: String, default: '' } },
  emits: ['update:min', 'update:max'],
  setup(props, { emit }) {
    return () => h('div', { class: 'rv-range' }, [
      h('label', { class: 'rv-range-f' }, [h('input', { type: 'number', inputmode: 'numeric', placeholder: 'От', value: props.min, onInput: (e: Event) => emit('update:min', (e.target as HTMLInputElement).value) }), h('span', { class: 'rv-range-cur' }, '₽')]),
      h('span', { class: 'rv-range-dash' }, '—'),
      h('label', { class: 'rv-range-f' }, [h('input', { type: 'number', inputmode: 'numeric', placeholder: 'До', value: props.max, onInput: (e: Event) => emit('update:max', (e.target as HTMLInputElement).value) }), h('span', { class: 'rv-range-cur' }, '₽')]),
    ])
  },
})

// ---- data
function gqlFilter() {
  const x = f.value
  const filter: Record<string, any> = { userId: user.value!.id, status: ['APPROVED'] }
  if (x.hasComment) filter.hasComment = true
  if (x.rating) filter.rating = x.rating
  if (x.min || x.max) filter.itemPrice = { min: x.min ? Number(x.min) : undefined, max: x.max ? Number(x.max) : undefined }
  if (x.gameId) filter.gameId = x.gameId
  // with a game chosen the API wants the game's category id, otherwise the global category id (as the original)
  if (x.categoryId) { if (x.gameId) filter.gameCategoryId = x.categoryId; else filter.categoryId = x.categoryId }
  return filter
}
function gqlSort() { const s = SORTS.find((x) => x.key === f.value.sort)!; return { field: s.field, direction: s.direction } }
const reviews = ref<any[]>([])
const expanded = reactive<Record<string, boolean>>({})
const cursor = ref<string | null>(null)
const hasMore = ref(false)
const loading = ref(false)
const moreFailed = ref(false)
let seq = 0
async function fetchPage(after?: string | null) {
  if (!user.value || !after || loading.value || firstPending.value) return
  const my = ++seq
  loading.value = true
  moreFailed.value = false
  try {
    const d = await gql<{ testimonials: { edges: { node: any }[]; pageInfo: { endCursor: string; hasNextPage: boolean } } }>('testimonials', {
      pagination: { first: PAGE, after: after || undefined }, filter: gqlFilter(), sort: gqlSort(), hasSupportAccess: false,
    })
    if (my !== seq) return
    const page = d.testimonials
    const list = (page?.edges ?? []).map((e) => e.node).filter(Boolean)
    const seen = new Set(reviews.value.map(r => r.id))
    reviews.value.push(...list.filter(r => !seen.has(r.id)))
    cursor.value = page?.pageInfo?.endCursor ?? null
    hasMore.value = !!page?.pageInfo?.hasNextPage && !!cursor.value && cursor.value !== after
  } catch {
    if (my === seq) { hasMore.value = false; moreFailed.value = true }
  } finally { if (my === seq) loading.value = false }
}
function more() { if (!loading.value && hasMore.value) fetchPage(cursor.value) }
// first page on the server too; refetched when the URL filters change
const { data: firstPage, pending: firstPending, error: firstError, refresh: refreshFirst } = await useAsyncData(() => `profile-reviews:${user.value?.id}:${JSON.stringify(route.query)}`, async () => {
  if (!user.value) return null
  const d = await gql<any>('testimonials', { pagination: { first: PAGE }, filter: gqlFilter(), sort: gqlSort(), hasSupportAccess: false })
  return d?.testimonials ?? null
})
const skeletonCount = computed(() => !reviews.value.length && firstPending.value ? 6 : hasMore.value && loading.value ? 3 : 0)
watch(firstPage, (p) => {
  seq++
  loading.value = false
  moreFailed.value = false
  reviews.value = (p?.edges ?? []).map((e: any) => e.node).filter(Boolean)
  cursor.value = p?.pageInfo?.endCursor ?? null
  hasMore.value = !!p?.pageInfo?.hasNextPage && !!cursor.value
}, { immediate: true })

const sentinel = ref<HTMLElement | null>(null)
let io: IntersectionObserver | undefined
onMounted(() => {
  io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) more() }, { rootMargin: '0px 0px 400px 0px' })
  watch(sentinel, (el, old) => { if (old) io?.unobserve(old); if (el) io?.observe(el) }, { immediate: true })
  watch(loading, (l) => { if (!l && hasMore.value && sentinel.value) { io?.unobserve(sentinel.value); io?.observe(sentinel.value) } })
})
onBeforeUnmount(() => io?.disconnect())
const starSize = ref(24)
onMounted(() => {
  const mq = window.matchMedia('(min-width: 720px)')
  const upd = () => { starSize.value = mq.matches ? 32 : 24 }
  upd(); mq.addEventListener('change', upd)
  onBeforeUnmount(() => mq.removeEventListener('change', upd))
})

useSeoMeta({
  title: () => (user.value?.testimonialCounter ? `${user.value.username} - ${user.value.testimonialCounter} отзывов, рейтинг ${String(user.value.rating ?? 0).replace('.', ',')} на маркетплейсе игровых товаров и услуг - Playerok` : `Отзывы пользователя ${name.value} на маркетплейсе игровых товаров и услуг - Playerok`),
  robots: () => ((user.value?.testimonialCounter ?? 0) >= 100 ? 'all' : 'noindex, nofollow'),
})
</script>

<style scoped>
.rv { padding-bottom: 40px; }
.rv-sum { display: flex; align-items: center; }
.rv-big { font-size: 48px; line-height: 1.1; font-weight: 700; }
.rv-sum-r { display: flex; flex-direction: column; margin-left: 12px; }
.rv-sum-n { color: var(--gray-2); font-size: 14px; line-height: 170%; }
.rv-note { display: inline-flex; align-items: center; margin: 20px 0 0; color: var(--gray-2); font-size: 12px; line-height: 170%; }
.rv-note-ico { width: 18px; height: 18px; margin-left: 4px; }

.rv-filters { margin-top: 16px; }
.rv-chips-wrap { width: 100%; max-width: 1560px; margin: 0 auto 16px; overflow-x: auto; scrollbar-width: none; }
.rv-chips-wrap::-webkit-scrollbar { display: none; }
.rv-chips { display: inline-flex; padding: 0 16px; }
.rv-chips :deep(.rv-chips-in) { display: inline-flex; gap: 8px; }
.rv-chips :deep(.rv-chip) { position: relative; display: flex; flex-shrink: 0; align-items: center; justify-content: center; height: 36px; padding: 6px 16px; border-radius: 80px; background: var(--bg-tertiary); color: var(--text-primary); font-size: 14px; line-height: 170%; white-space: nowrap; transition: background-color .15s var(--ease-default), color .15s var(--ease-default); }
.rv-chips :deep(.rv-chip.on) { background: var(--btn); color: #fff; font-weight: 600; }
.rv-chips :deep(.rv-chip-ico) { width: 24px; height: 24px; }
.rv-chips :deep(.rv-chip-badge) { position: absolute; top: 0; right: -2px; display: flex; align-items: center; justify-content: center; min-width: 17px; height: 17px; padding: 0 4px; border: 2px solid var(--bg-tertiary); border-radius: 10px; background: var(--btn); color: #fff; font-size: 10px; line-height: 15px; font-weight: 700; }
.rv-chips-lg { display: none; }
.rv-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.rv-bar-l { display: flex; align-items: center; min-width: 0; }
.rv-stars { flex-shrink: 0; color: var(--gray-3); }
.rv-stars :deep(.star) { transition: transform .15s var(--ease-default); }
.rv-stars :deep(.star:hover) { transform: scale(1.15); }
.rv-sort { display: flex; flex-shrink: 0; align-items: center; gap: 4px; height: 32px; color: var(--text-primary); font-size: 14px; font-weight: 500; transition: color .2s var(--ease-out); }
.rv-sort-ico { transition: transform .2s var(--ease-out); }
.rv-sort-ico.open { transform: rotate(180deg); }

.rv-list-wrap { margin-top: 16px; }
.rv-grid { display: grid; grid-template-columns: 1fr; gap: 16px; }
.rv-card { display: flex; flex-direction: column; padding: 16px; border-radius: 8px; background: var(--bg-tertiary); overflow: hidden; transition: background-color .2s var(--ease-default), transform .25s var(--ease-default); }
.rv-in-enter-active { transition: opacity .3s var(--ease-out), transform .3s var(--ease-out); transition-delay: calc(var(--i, 0) * 40ms); }
.rv-in-enter-from { opacity: 0; transform: translateY(12px); }
.rv-in-leave-active { position: absolute; transition: opacity .15s ease; }
.rv-in-leave-to { opacity: 0; }
.rv-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; min-height: 40px; margin-bottom: 12px; }
.rv-user { display: flex; align-items: center; min-width: 0; color: inherit; }
.rv-ava { width: 36px !important; height: 36px !important; font-size: 14px !important; }
.rv-user-col { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; margin-left: 10px; margin-top: -2px; }
.rv-name { max-width: 100%; font-size: 14px; line-height: 170%; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rv-date { flex-shrink: 0; color: var(--gray-2); font-size: 12px; line-height: 170%; }
.rv-body { position: relative; flex: 1; min-height: 50px; word-break: break-word; }
.rv-text { margin: 0; font-size: 14px; line-height: 170%; white-space: pre-wrap; }
.rv-text.clamp { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.rv-more { position: absolute; right: 0; bottom: 1px; color: var(--brand); font-size: 14px; line-height: 170%; background: var(--bg-tertiary); box-shadow: -15px 0 3px var(--bg-tertiary), -33px 0 16px var(--bg-tertiary); }
.rv-stars-big { display: flex; align-items: center; justify-content: center; height: 50px; }
.rv-item { display: flex; align-items: center; width: 100%; min-width: 0; margin-top: 12px; color: inherit; }
.rv-user .rv-name { transition: color .15s var(--ease-default); }
.rv-user:hover .rv-name { color: var(--brand); }
.rv-more { transition: color .15s var(--ease-default); }
.rv-more:hover { color: var(--brand-light, var(--brand)); }
.rv-img { flex-shrink: 0; width: 85px; height: 63.75px; border-radius: 8px; overflow: hidden; background: var(--bg-quaternary, var(--bg-tertiary-hover)); }
.rv-img :deep(img) { width: 100%; height: 100%; object-fit: cover; }
.rv-item-meta { display: flex; flex: 1; flex-direction: column; min-width: 0; padding-left: 12px; overflow: hidden; }
.rv-price { display: flex; align-items: center; gap: 4px; font-size: 16px; line-height: 160%; white-space: nowrap; }
.rv-price b { font-weight: 700; }
.rv-price b.sale { color: var(--red); }
.rv-free { color: var(--green, #22c55e); }
.rv-mini-pill { padding: 0 5px; font-size: 12px; line-height: 18px; }
.rv-item-name { font-size: 14px; line-height: 170%; white-space: nowrap; overflow: hidden; -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 3em), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 3em), transparent); }
.rv-sk-ava { flex-shrink: 0; width: 36px; height: 36px; border-radius: 50%; }
.rv-sk-line { display: block; border-radius: 4px; }
.rv-sk .skeleton { background-color: var(--bg-quaternary); }
.rv-sk.rv-in-enter-active { transition: none; }
.rv-sk.rv-in-enter-from { opacity: 1; transform: none; }
.rv-sk.rv-in-leave-active { display: none; }
.rv-sentinel { height: 1px; }
.rv-empty { display: flex; flex-direction: column; align-items: center; padding: 16px 0 24px; text-align: center; }
.rv-empty-sm { padding: 8px 0; }
.rv-empty-title { margin: 12px 0 0; font-size: 20px; line-height: 140%; font-weight: 700; }
.rv-empty-caption { margin: 6px 0 0; color: var(--gray-2); font-size: 14px; line-height: 170%; }

/* modal pieces */
.rv-rows { display: flex; flex-direction: column; }
.rv-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 12px 0; color: var(--text-primary); font-size: 14px; line-height: 20px; text-align: left; cursor: pointer; transition: color .15s var(--ease-default); }
.rv-row:hover { color: var(--brand); }
.rv-row + .rv-row { border-top: 1px solid var(--border-tertiary); }
.rv-row-stars { color: var(--brand); }
.rv-radio { display: grid; place-items: center; flex-shrink: 0; width: 24px; height: 24px; padding: 2px; border-radius: 50%; background: var(--bg-tertiary); color: #fff; transition: background-color .15s var(--ease-default); }
.rv-row:hover .rv-radio:not(.on) { background: var(--bg-tertiary-hover); }
.rv-radio.on { background: var(--btn); }
.rv-fsec + .rv-fsec { margin-top: 20px; }
.rv-flabel { margin: 0 0 12px; color: var(--gray-2); font-size: 12px; line-height: 170%; }
.rv-select { display: flex; align-items: center; justify-content: space-between; width: 100%; height: 52px; padding: 0 16px; border-radius: 8px; background: var(--bg-tertiary); color: var(--text-primary); font-size: 16px; transition: background-color .15s var(--ease-default); }
.rv-select:hover { background: var(--bg-tertiary-hover); }
.rv-select .ph { color: var(--gray-2); }
.rv-row-switch { font-size: 16px; }
.rv-apply { width: 100%; }
:deep(.rv-range) { display: flex; align-items: center; }
:deep(.rv-range-f) { position: relative; flex: 1; }
:deep(.rv-range-f input) { width: 100%; height: 44px; padding: 0 32px 0 16px; border: 0; border-radius: 8px; background: var(--bg-tertiary); color: var(--text-primary); font: inherit; font-size: 16px; -moz-appearance: textfield; }
:deep(.rv-range-f input::-webkit-outer-spin-button), :deep(.rv-range-f input::-webkit-inner-spin-button) { -webkit-appearance: none; }
:deep(.rv-range-cur) { position: absolute; top: 8px; right: 12px; font-size: 16px; font-weight: 600; }
:deep(.rv-range-dash) { margin: 0 16px; }
.rv-search { display: flex; align-items: center; gap: 8px; height: 44px; margin-bottom: 12px; padding: 0 12px; border-radius: 8px; background: var(--bg-tertiary); }
.rv-search-ico { flex-shrink: 0; color: var(--gray-2); }
.rv-search-in { flex: 1; min-width: 0; border: 0; background: transparent; color: var(--text-primary); font: inherit; font-size: 16px; outline: none; }
.rv-game { justify-content: flex-start; }
.rv-game-logo { flex-shrink: 0; width: 40px; height: 40px; border-radius: 10px; object-fit: cover; background: var(--bg-tertiary); }
.rv-game-col { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.rv-game-name { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

@media (min-width: 720px) {
  .rv { padding-bottom: 56px; }
  .rv-sk-ava { width: 40px; height: 40px; }
  .rv-note { margin-top: 24px; }
  .rv-note-ico { width: 20px; height: 20px; margin-left: 8px; }
  .rv-filters { margin-top: 20px; }
  .rv-chips-wrap { margin-bottom: 24px; }
  .rv-chips { padding: 0 20px; }
  .rv-chips :deep(.rv-chips-in) { gap: 12px; }
  .rv-chips :deep(.rv-chip) { height: 44px; padding: 10px 20px; }
  .rv-list-wrap { margin-top: 20px; }
  .rv-grid { grid-template-columns: repeat(2, 1fr); gap: 20px; }
  .rv-card { padding: 20px; }
  .rv-head { margin-bottom: 16px; }
  .rv-ava { width: 40px !important; height: 40px !important; }
  .rv-user-col { margin-left: 14px; }
  .rv-body { min-height: 52px; }
  .rv-stars-big { height: 52px; }
  .rv-item { margin-top: 16px; }
  .rv-img { width: 98.8px; height: 74.1px; }
  .rv-radio { width: 32px; height: 32px; padding: 4px; }
  .rv-flabel { margin-bottom: 16px; }
  .rv-fsec + .rv-fsec { margin-top: 24px; }
  .rv-row { padding: 16px 0; font-size: 16px; line-height: 24px; }
  :deep(.rv-range-f input) { height: 52px; padding-right: 52px; padding-left: 20px; font-size: 20px; }
  :deep(.rv-range-cur) { top: 11px; right: 20px; font-size: 20px; }
  :deep(.rv-range-dash) { margin: 0 20px; }
  .rv-empty-title { margin-top: 16px; font-size: 24px; line-height: 135%; }
  .rv-empty-caption { margin-top: 12px; font-size: 16px; }
}
@media (min-width: 1024px) {
  .rv-chips-sm { display: none; }
  .rv-chips-lg { display: block; width: auto; margin: 0 0 0 16px; }
  .rv-chips-lg .rv-chips { padding: 0; }
  .rv-chips :deep(.rv-chip:not(.on):hover) { background: var(--bg-tertiary-hover); }
  .rv-sort:hover { color: var(--brand); }
}
@media (min-width: 1440px) { .rv-grid { grid-template-columns: repeat(3, 1fr); } }
</style>
