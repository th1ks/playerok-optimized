<template>
  <section v-if="variant === 'games'" class="seller-catalog seller-catalog-games" aria-labelledby="seller-games-heading">
    <div class="seller-catalog-inner">
      <div class="seller-games-header">
        <div class="seller-catalog-heading">
          <h2 id="seller-games-heading">Более 1 200 игр<br class="seller-games-break" /> и приложений</h2>
          <p>Продавайте товары для любимых игр и приложений в одном месте</p>
        </div>
        <div class="seller-game-tabs" role="group" aria-label="Тип игры или приложения">
          <button
            v-for="tab in gameTabs"
            :key="tab.type"
            type="button"
            :aria-pressed="gameType === tab.type"
            @click="selectGameType(tab.type)"
          >
            <svg class="seller-game-tab-icon" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path v-for="path in tab.paths" :key="path" :d="path" />
            </svg>
            {{ tab.name }}
          </button>
        </div>
      </div>
      <div ref="gameScroller" class="seller-game-scroller" v-bind="gameDrag.handlers">
        <ul class="seller-game-grid">
          <li
            v-for="(game, index) in shownGames"
            :key="game.slug"
            :style="{ '--catalog-row': index < Math.ceil(shownGames.length / 2) ? 1 : 2 }"
          >
            <a :href="saleHref(game.id)" :title="game.name" class="seller-game-link">
              <span class="seller-game-logo" aria-hidden="true">
                <PImg
                  v-if="game.logo && !failedLogos.has(game.logo)"
                  :src="game.logo"
                  width="80"
                  height="80"
                  @error.capture="hideFailedLogo(game.logo)"
                />
                <span v-else>{{ game.name.slice(0, 1) }}</span>
                <span v-if="pinIds.includes(game.id)" class="seller-game-badge seller-game-viewed">
                  <img src="/images/emojis/Eyes.png" alt="" width="16" height="16" />
                </span>
                <span v-else-if="game.isNew" class="seller-game-badge seller-game-new">Новое</span>
              </span>
              <span class="seller-game-name">{{ game.name }}</span>
            </a>
          </li>
        </ul>
      </div>
    </div>
  </section>

  <section v-else class="seller-catalog seller-catalog-categories" aria-labelledby="seller-categories-heading">
    <div class="seller-catalog-inner">
      <div class="seller-catalog-heading">
        <h2 id="seller-categories-heading">Популярные категории</h2>
        <p>Востребованные категории товаров, которые выбирают пользователи каждый день</p>
      </div>
      <div class="seller-category-tab-bar">
        <div
          ref="categoryTabsScroller"
          class="seller-category-tabs"
          role="group"
          aria-label="Категория товара"
          v-bind="categoryDrag.handlers"
          @scroll.passive="updateCategoryArrows"
        >
          <button
            v-for="tab in categoryTabs"
            :key="tab.slug"
            type="button"
            :aria-pressed="categoryType === tab.slug"
            @click="selectCategory(tab.slug, $event)"
          >
            <Icon :name="`cat-${tab.slug || 'all'}`" :size="28" />
            <span>{{ tab.name }}</span>
            <small v-if="tab.fee !== null" class="seller-fee">{{ tab.fee }}%</small>
          </button>
        </div>
        <button
          v-if="categoryArrows.previous"
          type="button"
          class="seller-tab-arrow seller-tab-arrow-previous"
          aria-label="Предыдущие категории"
          @click="scrollCategories(-1)"
        ><Icon name="chevron-left" :size="20" /></button>
        <button
          v-if="categoryArrows.next"
          type="button"
          class="seller-tab-arrow seller-tab-arrow-next"
          aria-label="Следующие категории"
          @click="scrollCategories(1)"
        ><Icon name="chevron-right" :size="20" /></button>
      </div>
      <div ref="categoryScroller" class="seller-category-scroller" v-bind="productDrag.handlers">
        <ul v-if="shownProducts.length" class="seller-category-grid">
          <li v-for="product in shownProducts" :key="product.id">
            <a
              :href="saleHref(product.gameId, product.id)"
              :title="`${product.gameName} · ${product.name}`"
              class="seller-category-link"
            >
              <span class="seller-category-logo">
                <PImg
                  v-if="product.logo && !failedLogos.has(product.logo)"
                  :src="product.logo"
                  width="56"
                  height="56"
                  @error.capture="hideFailedLogo(product.logo)"
                />
                <span v-else aria-hidden="true">{{ product.gameName.slice(0, 1) }}</span>
                <span v-if="product.fee !== null" class="seller-fee seller-product-fee">{{ product.fee }}%</span>
              </span>
              <span class="seller-category-label">
                <strong>{{ product.gameName }}</strong>
                <span>{{ product.name }}</span>
              </span>
            </a>
          </li>
        </ul>
        <div v-else-if="productsWaiting" class="seller-category-grid" aria-busy="true">
          <span v-for="index in 15" :key="index" class="skeleton seller-category-logo" aria-hidden="true" />
        </div>
        <div v-else class="seller-category-empty" role="status">
          <template v-if="productsRequest?.status.value === 'error'">
            Не удалось загрузить категории
            <button type="button" class="seller-category-retry" @click="productsRequest?.refresh()">Повторить</button>
          </template>
          <template v-else>В этой категории пока нет товаров</template>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import snapshot from '~/data/sellerCatalogSnapshot.json'

const props = withDefaults(defineProps<{ variant: 'games' | 'categories'; sellUrl?: string }>(), {
  sellUrl: '/sell',
})

type GameType = 'GAME' | 'MOBILE_GAME' | 'APPLICATION'
type CatalogQuery =
  | { kind: 'games'; type?: GameType; pinIds?: string[] }
  | { kind: 'categories' }
  | { kind: 'game-categories'; categoryId?: string }
type CatalogLogo = { id?: string; url: string } | null

interface CatalogGame {
  id: string
  slug: string
  name: string
  type: string
  isNew: boolean
  logo: CatalogLogo
}

interface CatalogGroup {
  id: string
  slug: string
  name: string
  minFeeMultiplier: number | null
}

interface CatalogProduct {
  id: string
  name: string
  categoryId: string
  feeMultiplier: number | null
  obtainingTypeMinFeeMultiplier: number | null
  game: { id: string; name: string; logo: CatalogLogo }
}

const gameTabs: { type: GameType | ''; slug: string; name: string; paths: string[] }[] = [
  {
    type: '', slug: '', name: 'Все',
    paths: [
      'M4 18a2 2 0 1 1 4 0 2 2 0 0 1-4 0m6 0a2 2 0 1 1 4 0 2 2 0 0 1-4 0m6 0a2 2 0 1 1 4 0 2 2 0 0 1-4 0M4 12a2 2 0 1 1 4 0 2 2 0 0 1-4 0m6 0a2 2 0 1 1 4 0 2 2 0 0 1-4 0m6 0a2 2 0 1 1 4 0 2 2 0 0 1-4 0M4 6a2 2 0 1 1 4 0 2 2 0 0 1-4 0m6 0a2 2 0 1 1 4 0 2 2 0 0 1-4 0m6 0a2 2 0 1 1 4 0 2 2 0 0 1-4 0',
    ],
  },
  {
    type: 'GAME', slug: 'games', name: 'Игры',
    paths: [
      'M15.986 5.282c.267-1.858 2.497 2.314 2.497 2.314.083.116.177.233.271.344a13.7 13.7 0 0 1 2.816 6.11c.056.3.095.571.139.855q.05.427.039.855v.383a6 6 0 0 1-.078.95q-.03.177-.078.35c-.188.688-.36 1.388-.916 1.8a1.8 1.8 0 0 1-.838.26 2.8 2.8 0 0 1-.767-.078 1.24 1.24 0 0 1-.785-.615l-.021-.034a21 21 0 0 0-1.277-1.594 4.95 4.95 0 0 0-1.921-1.455 8.4 8.4 0 0 0-4.749-.39 5.24 5.24 0 0 0-2.31.945 11 11 0 0 0-1.8 1.916l-.466.627a1.5 1.5 0 0 1-.822.59q-.271.084-.556.094h-.11a1.46 1.46 0 0 1-.667-.128 1.3 1.3 0 0 1-.7-.694c-.1-.233-.2-.461-.294-.694a5 5 0 0 1-.216-.766c-.038-.197-.055-.39-.09-.586a.3.3 0 0 1-.005-.052v-.151a6.3 6.3 0 0 1 .144-2.116c.239-1.34.664-2.635 1.262-3.85l1.906 3.062c.068.108.249.073.306-.058l.858-1.996c.05-.114.198-.16.281-.087l1.613 1.42c.14.123.38-.086.269-.235L6.41 9.18c-.076-.103-.26-.055-.305.08l-.551 1.633c-.045.132-.224.182-.303.084l-1.101-1.37q.235-.408.497-.8.388-.613.883-1.144l2.27-2.584a.277.277 0 0 1 .477.113l.572 2.19a.277.277 0 0 0 .506.075L10 6.399a.278.278 0 0 1 .487.023l.936 1.93c.091.188.35.211.474.043l.94-1.277a.278.278 0 0 1 .467.03l.706 1.284c.132.24.497.163.52-.111l.118-1.42a.278.278 0 0 1 .487-.16l.32.37c.155.181.443.094.483-.127zm1.263 7.43a.83.83 0 1 0 0 1.66.83.83 0 0 0 0-1.66m-1.832-1.833a.83.83 0 1 0 0 1.66.83.83 0 0 0 0-1.66m3.665 0a.83.83 0 1 0 0 1.66.83.83 0 0 0 0-1.66m-1.833-1.833a.83.83 0 1 0 0 1.662.83.83 0 0 0 0-1.662',
    ],
  },
  {
    type: 'MOBILE_GAME', slug: 'mobile-games', name: 'Мобильные игры',
    paths: [
      'M5.381 5.437a1.684 1.684 0 0 1 2.527-1.46l1.808 1.044L7.59 9.157c-.109.211.152.436.308.267l1.56-1.695 1.705-1.872 1.026.593-2.465 4.795c-.108.21.152.435.308.266l1.562-1.696 2.214-2.43 1.077.622-2.688 5.229c-.108.21.152.435.308.266l1.561-1.695 2.55-2.8 2.66 1.535a1.684 1.684 0 0 1 0 2.916L7.908 20.022c-1.123.648-2.527-.162-2.527-1.459z',
    ],
  },
  {
    type: 'APPLICATION', slug: 'applications', name: 'Приложения',
    paths: [
      'M21.2 19.375c.28 0 .42 0 .527-.054a.5.5 0 0 0 .219-.219c.054-.107.054-.247.054-.527v-10.4c0-.28 0-.42-.054-.527a.5.5 0 0 0-.219-.218c-.107-.055-.247-.055-.527-.055h-2.4c-.28 0-.42 0-.527.055a.5.5 0 0 0-.218.218C18 7.755 18 7.895 18 8.175v2.4c0 .28 0 .42-.054.527a.5.5 0 0 1-.219.219c-.107.054-.247.054-.527.054h-2.4c-.28 0-.42 0-.527.055a.5.5 0 0 0-.218.218c-.055.107-.055.247-.055.527v2.4c0 .28 0 .42-.054.527a.5.5 0 0 1-.219.219c-.107.054-.247.054-.527.054h-2.4c-.28 0-.42 0-.527.055a.5.5 0 0 0-.218.218c-.055.107-.055.247-.055.527v2.4c0 .28 0 .42.055.527a.5.5 0 0 0 .218.219c.107.054.247.054.527.054z',
      'M10.75 4.925c0-.28 0-.42.055-.527a.5.5 0 0 1 .218-.218c.107-.055.247-.055.527-.055h2.4c.28 0 .42 0 .527.055a.5.5 0 0 1 .219.218c.054.107.054.247.054.527v2.4c0 .28 0 .42-.054.527a.5.5 0 0 1-.219.219c-.107.054-.247.054-.527.054h-2.4c-.28 0-.42 0-.527-.054a.5.5 0 0 1-.218-.219c-.055-.107-.055-.247-.055-.527z',
      'M3.75 10.925c0-.28 0-.42.055-.527a.5.5 0 0 1 .218-.218c.107-.055.247-.055.527-.055h2.4c.28 0 .42 0 .527.055a.5.5 0 0 1 .219.218c.054.107.054.247.054.527v2.4c0 .28 0 .42-.054.527a.5.5 0 0 1-.219.219c-.107.054-.247.054-.527.054h-2.4c-.28 0-.42 0-.527-.054a.5.5 0 0 1-.218-.219c-.055-.107-.055-.247-.055-.527z',
      'M2.75 2.425c0-.28 0-.42.055-.527a.5.5 0 0 1 .218-.218c.107-.055.247-.055.527-.055h2.4c.28 0 .42 0 .527.055a.5.5 0 0 1 .219.218c.054.107.054.247.054.527v2.4c0 .28 0 .42-.054.527a.5.5 0 0 1-.219.219c-.107.054-.247.054-.527.054h-2.4c-.28 0-.42 0-.527-.054a.5.5 0 0 1-.218-.219c-.055-.107-.055-.247-.055-.527z',
    ],
  },
]
const route = useRoute()
const router = useRouter()
const viewed = useViewedGames()
const gameType = computed(() => gameTabs.find(({ slug }) => slug === route.query['game-type'])?.type ?? '')
const pinIds = computed(() => viewed.list.value
  .filter((game) => !gameType.value || game.type === gameType.value)
  .slice(0, 4)
  .map(({ id }) => id))
const localLogos = new Map(snapshot.games.map(({ id, logo }) => [id, logo]))
const snapshotGames: CatalogGame[] = snapshot.games
const snapshotGroups: CatalogGroup[] = snapshot.groups
const snapshotProducts: CatalogProduct[] = snapshot.products

function catalog<T>(body: CatalogQuery, signal: AbortSignal) {
  return $fetch<{ items: T[] }>('/api/seller/catalog', { method: 'POST', body, signal })
}

const gamesRequest = props.variant === 'games' ? useAsyncData(
  () => `seller-games:${gameType.value}:${pinIds.value.join(',')}`,
  async (_, { signal }) => {
    const type = gameType.value
    const pins = pinIds.value
    const result = await catalog<CatalogGame>(
      { kind: 'games', type: type || undefined, pinIds: pins.length ? pins : undefined },
      signal,
    )
    return { type, items: result.items }
  },
  { lazy: true, server: false, timeout: 3500 },
) : null

const groupsRequest = props.variant === 'categories' ? useAsyncData(
  'seller-category-groups',
  (_, { signal }) => catalog<CatalogGroup>({ kind: 'categories' }, signal),
  { lazy: true, server: false, timeout: 3500 },
) : null

const groups = computed(() => groupsRequest?.data.value?.items ?? snapshotGroups)
const selectedGroup = computed(() => groups.value.find(({ slug }) => slug === route.query.category))
const categoryType = computed(() => selectedGroup.value?.slug ?? '')
const categoryTabs = computed(() => [
  { slug: '', name: 'Все', fee: reducedFee(...groups.value.map(({ minFeeMultiplier }) => minFeeMultiplier)) },
  ...groups.value.map(({ slug, name, minFeeMultiplier }) => ({ slug, name, fee: reducedFee(minFeeMultiplier) })),
])

const productsRequest = props.variant === 'categories' ? useAsyncData(
  () => `seller-products:${selectedGroup.value?.id ?? ''}`,
  async (_, { signal }) => {
    const categoryId = selectedGroup.value?.id
    const result = await catalog<CatalogProduct>({ kind: 'game-categories', categoryId }, signal)
    return { categoryId, items: result.items }
  },
  { lazy: true, server: false, timeout: 3500 },
) : null

const gameScroller = ref<HTMLElement | null>(null)
const categoryTabsScroller = ref<HTMLElement | null>(null)
const categoryScroller = ref<HTMLElement | null>(null)
const gameWidth = ref(0)
const failedLogos = ref(new Set<string>())
const gameDrag = useDragScroll(gameScroller)
const categoryDrag = useDragScroll(categoryTabsScroller)
const productDrag = useDragScroll(categoryScroller)
const categoryArrows = ref({ previous: false, next: false })

const shownGames = computed(() => {
  const request = gamesRequest?.data.value
  const games = request?.type === gameType.value
    ? request.items
    : snapshotGames.filter(({ type }) => !gameType.value || type === gameType.value)
  const pinned = pinIds.value.flatMap((id) => {
    const game = games.find((item) => item.id === id)
    return game ? [game] : []
  })
  const capacity = gameWidth.value ? 2 * Math.floor((gameWidth.value + 20) / 100) : 30
  return [...pinned, ...games.filter(({ id }) => !pinIds.value.includes(id))]
    .slice(0, capacity)
    .map((game) => ({ ...game, logo: gameLogo(game.id, game.logo, 160) }))
})

const shownProducts = computed(() => {
  const request = productsRequest?.data.value
  const categoryId = selectedGroup.value?.id
  const products = request && request.categoryId === categoryId
    ? request.items
    : snapshotProducts.filter((product) => !categoryId || product.categoryId === categoryId)
  return products.map(({ id, name, game, feeMultiplier, obtainingTypeMinFeeMultiplier }) => ({
    id,
    name,
    gameId: game.id,
    gameName: game.name,
    fee: reducedFee(feeMultiplier, obtainingTypeMinFeeMultiplier),
    logo: gameLogo(game.id, game.logo, 112),
  }))
})

const productsWaiting = computed(() => {
  const status = productsRequest?.status.value
  return status === 'idle' || status === 'pending'
})

function reducedFee(...fees: (number | null)[]) {
  const amount = Math.min(0.2, ...fees.map((fee) => fee ?? 0.2))
  return amount < 0.2 ? Math.round(amount * 100) : null
}

function gameLogo(gameId: string, logo: CatalogLogo, size: number) {
  const local = localLogos.get(gameId)
  if (local && (!logo || !logo.id || local.id === logo.id)) return local.url
  return logo ? imgSize(logo.url, size) : undefined
}

function saleHref(gameId: string, gameCategoryId?: string) {
  const query = new URLSearchParams({ gameId })
  if (gameCategoryId) query.set('gameCategoryId', gameCategoryId)
  return `${props.sellUrl}?${query}`
}


function selectGameType(type: GameType | '') {
  if (gameScroller.value) gameScroller.value.scrollLeft = 0
  const slug = gameTabs.find((tab) => tab.type === type)?.slug
  router.replace({ query: { ...route.query, 'game-type': slug || undefined } })
}

function hideFailedLogo(logo?: string) {
  if (logo) failedLogos.value.add(logo)
}

function selectCategory(type: string, event: MouseEvent) {
  if (categoryScroller.value) categoryScroller.value.scrollLeft = 0
  router.replace({ query: { ...route.query, category: type || undefined } })
  const tab = event.currentTarget as HTMLButtonElement
  const scroller = categoryTabsScroller.value
  if (scroller) {
    scroller.scrollTo({
      left: tab.offsetLeft - (scroller.clientWidth - tab.offsetWidth) / 2,
      behavior: scrollBehavior(),
    })
  }
}

function updateCategoryArrows() {
  const scroller = categoryTabsScroller.value
  if (!scroller) return
  categoryArrows.value = {
    previous: scroller.scrollLeft > 2,
    next: scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 2,
  }
}

function scrollBehavior(): ScrollBehavior {
  return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
}

function scrollCategories(direction: number) {
  const scroller = categoryTabsScroller.value
  if (scroller) scroller.scrollBy({ left: direction * scroller.clientWidth * 0.7, behavior: scrollBehavior() })
}

let observer: ResizeObserver | undefined
onMounted(() => {
  if (props.variant === 'games') viewed.read()
  const target = props.variant === 'games' ? gameScroller.value : categoryTabsScroller.value
  if (!target) return
  const sync = () => {
    if (props.variant === 'games') gameWidth.value = matchMedia('(min-width: 1024px)').matches ? target.clientWidth : 0
    else updateCategoryArrows()
  }
  observer = new ResizeObserver(sync)
  observer.observe(target)
  sync()
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.seller-catalog { --seller-gutter: 16px; --seller-catalog-caption: #b5c3dc; background: var(--bg-primary); }
:global(html.light) .seller-catalog { --seller-catalog-caption: var(--text-tertiary); }
.seller-catalog-games { border-radius: 16px; }
.seller-catalog-categories { border-radius: 16px 16px 0 0; }
.seller-catalog-inner { display: flex; flex-direction: column; gap: 24px; width: 100%; max-width: 1560px; margin: 0 auto; padding: 32px var(--seller-gutter); }
.seller-catalog-heading { display: flex; flex-direction: column; gap: 8px; }
.seller-catalog-heading h2 { font-size: 24px; line-height: 32px; font-weight: 700; letter-spacing: -.04em; }
.seller-catalog-heading p { color: var(--seller-catalog-caption); font-size: 14px; line-height: 20px; }
.seller-games-header { display: flex; flex-direction: column; gap: 20px; }
.seller-game-tabs { display: flex; align-items: center; overflow-x: auto; padding: 2px; border-radius: 100px; background: var(--bg-tertiary); scrollbar-width: none; }
.seller-game-tabs button { display: flex; flex: 0 0 auto; align-items: center; gap: 6px; min-height: 36px; border-radius: 100px; padding: 0 12px; color: var(--text-secondary); font-weight: 500; white-space: nowrap; }
.seller-game-tabs button[aria-pressed="true"] { background: var(--bg-primary); color: var(--text-primary); }
.seller-game-tab-icon { flex-shrink: 0; color: var(--text-tertiary); }
.seller-game-tabs button[aria-pressed="true"] .seller-game-tab-icon { color: var(--brand); }
.seller-game-tabs button[aria-pressed="false"]:hover { background: var(--bg-tertiary); }
.seller-game-tabs button:focus-visible, .seller-category-tabs button:focus-visible { outline-offset: -2px; }
.seller-game-scroller, .seller-category-scroller { margin-inline: calc(-1 * var(--seller-gutter)); padding-inline: var(--seller-gutter); overflow-x: auto; scrollbar-width: none; }
.seller-game-scroller { padding-block-start: 8px; margin-block-start: -8px; }
.seller-game-grid { display: inline-grid; grid-template-rows: repeat(2, 82px); grid-auto-flow: column dense; grid-auto-columns: 64px; gap: 12px; vertical-align: top; }
.seller-game-grid li { grid-row: var(--catalog-row); min-width: 0; }
.seller-game-link { display: flex; flex-direction: column; align-items: center; gap: 2px; border-radius: 8px; }
.seller-game-logo, .seller-category-logo { display: grid; position: relative; place-items: center; flex-shrink: 0; background: var(--bg-tertiary); color: var(--brand-soft); font-weight: 700; }
.seller-game-logo { width: 64px; height: 64px; border-radius: 16px; font-size: 24px; }
.seller-game-badge { position: absolute; z-index: 1; inset: -6px -6px auto auto; padding: 2px 6px; border-radius: 6px; font-size: 11px; line-height: 16px; }
.seller-game-viewed { background: var(--bg-tertiary); }
.seller-game-new { background: var(--red-bg); color: var(--red); }
.seller-game-name { display: block; width: 100%; overflow: hidden; color: var(--text-primary); font-size: 12px; line-height: 16px; text-align: center; white-space: nowrap; mask-image: linear-gradient(90deg, #000 calc(100% - 12px), transparent); }
.seller-game-link:hover .seller-game-name, .seller-category-link:hover strong { color: var(--brand); }
.seller-category-tab-bar { position: relative; }
.seller-category-tabs { display: flex; gap: 16px; position: relative; overflow-x: auto; box-shadow: inset 0 -1px var(--border-tertiary); scrollbar-width: none; }
.seller-category-tabs button { display: flex; flex: 0 0 auto; align-items: center; align-self: stretch; gap: 6px; height: 44px; padding-bottom: 8px; border-bottom: 1px solid transparent; white-space: nowrap; }
.seller-category-tabs button .icon { color: var(--text-tertiary); }
.seller-category-tabs button:hover, .seller-category-tabs button[aria-pressed="true"], .seller-category-tabs button[aria-pressed="true"] .icon { color: var(--brand); }
.seller-category-tabs button[aria-pressed="true"] { border-color: var(--brand); }
.seller-tab-arrow { display: none; }
.seller-fee { display: inline-flex; align-items: center; padding: 0 8px; border-radius: 8px; color: #173a2b; background: #64c491; font-size: 12px; font-weight: 500; line-height: 26px; }
.seller-product-fee { position: absolute; z-index: 1; inset: -10px -4px auto auto; border: 2px solid var(--bg-primary); }
.seller-category-scroller { padding-block-start: 14px; margin-block-start: -14px; }
.seller-category-grid { display: grid; width: max-content; min-height: 184px; grid-template-columns: repeat(5, 132px); column-gap: 12px; row-gap: 20px; align-content: start; }
.seller-category-grid li { min-width: 0; }
.seller-category-grid li:nth-child(n + 16) { display: none; }
.seller-category-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; min-height: 184px; color: var(--text-secondary); text-align: center; }
.seller-category-retry { color: var(--brand); }
.seller-category-link { display: flex; gap: 8px; align-items: center; border-radius: 8px; }
.seller-category-logo { width: 48px; height: 48px; border-radius: 16px; }
.seller-category-label { display: flex; flex-direction: column; flex: 1; min-width: 0; mask-image: linear-gradient(90deg, #000 calc(100% - 16px), transparent); }
.seller-category-label strong, .seller-category-label span { overflow: hidden; white-space: nowrap; }
.seller-category-label strong { font-size: 14px; line-height: 20px; }
.seller-category-label span { color: var(--text-secondary); font-size: 12px; line-height: 16px; }

@media (min-width: 720px) {
  .seller-catalog { --seller-gutter: 20px; }
  .seller-catalog-games { border-radius: 24px; }
  .seller-catalog-categories { border-radius: 24px 24px 0 0; }
  .seller-catalog-games .seller-catalog-inner { gap: 20px; }
  .seller-catalog-categories .seller-catalog-inner, .seller-games-header { gap: 32px; }
  .seller-catalog-heading { gap: 12px; }
  .seller-catalog-heading h2 { font-size: 32px; line-height: 40px; }
  .seller-catalog-heading p { font-size: 16px; line-height: 24px; }
  .seller-games-break { display: none; }
  .seller-game-tabs button { gap: 8px; min-height: 44px; padding-inline: 20px; font-size: 18px; }
  .seller-game-tab-icon { width: 28px; height: 28px; }
  .seller-game-scroller { padding-block: 20px; margin-block-start: 0; }
  .seller-game-grid { grid-template-rows: repeat(2, 104px); grid-auto-columns: 80px; gap: 32px; }
  .seller-game-link { gap: 4px; }
  .seller-game-logo { width: 80px; height: 80px; border-radius: 24px; }
  .seller-game-name { font-size: 14px; line-height: 20px; }
  .seller-category-tabs { gap: 24px; }
  .seller-category-tabs button { font-size: 18px; }
  .seller-category-grid { min-height: 216px; grid-template-columns: repeat(6, max-content); column-gap: 32px; row-gap: 24px; }
  .seller-category-empty { min-height: 216px; }
  .seller-category-grid li:nth-child(n + 16) { display: list-item; }
  .seller-category-grid li:nth-child(n + 19) { display: none; }
  .seller-category-link { gap: 16px; }
  .seller-category-logo { width: 56px; height: 56px; }
  .seller-category-label { max-width: 104px; }
  .seller-category-label strong { font-size: 16px; line-height: 24px; }
  .seller-category-label span { color: var(--text-tertiary); font-size: 14px; line-height: 20px; }
  .seller-product-fee { inset: -13px -8px auto auto; }
}

@media (min-width: 1024px) {
  .seller-catalog { border-radius: 0; }
  .seller-catalog-inner { padding-block: 48px; }
  .seller-catalog-heading { text-align: center; }
  .seller-catalog-heading h2 { font-size: 36px; line-height: 44px; }
  .seller-games-header { align-items: center; }
  .seller-game-scroller, .seller-category-scroller { margin-inline: 0; padding-inline: 0; overflow-x: clip; }
  .seller-game-grid { display: grid; grid-auto-flow: row; grid-template-columns: repeat(auto-fill, minmax(80px, 1fr)); gap: 24px 20px; max-height: 232px; overflow: clip; }
  .seller-game-grid li { grid-row: auto; }
  .seller-category-grid { width: auto; grid-template-columns: repeat(5, minmax(0, 1fr)); column-gap: 40px; }
  .seller-category-grid li:nth-child(n + 16) { display: none; }
  .seller-category-label { max-width: none; }
  .seller-tab-arrow { position: absolute; top: 0; z-index: 1; display: grid; width: 44px; height: 44px; place-items: center; border: 1px solid var(--border-tertiary); border-radius: 100%; background: var(--bg-secondary); box-shadow: 0 0 14px 8px var(--bg-primary); }
  .seller-tab-arrow:hover { background: var(--bg-tertiary-hover); }
  .seller-tab-arrow-previous { left: 4px; }
  .seller-tab-arrow-next { right: 4px; }
}

@media (min-width: 1280px) {
  .seller-game-grid { row-gap: 32px; max-height: 240px; }
  .seller-category-grid { min-height: 232px; grid-template-columns: repeat(6, minmax(0, 1fr)); row-gap: 32px; }
  .seller-category-empty { min-height: 232px; }
  .seller-category-grid li:nth-child(n + 16):nth-child(-n + 18) { display: list-item; }
}

@media (min-width: 1560px) {
  .seller-category-grid { grid-template-columns: repeat(7, minmax(0, 1fr)); }
  .seller-category-grid li:nth-child(n + 19) { display: list-item; }
}
</style>
