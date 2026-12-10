<template>
  <Teleport to="body">
    <Transition name="t-fade">
      <div v-if="open" class="sm" role="dialog" aria-modal="true" aria-label="Поиск игр и приложений">
        <div class="sm-backdrop" @click="emit('close')" />
        <div class="sm-panel">
          <div class="sm-top">
            <label class="sm-field">
              <Icon name="search" :size="24" class="sm-field-ico" />
              <input ref="input" v-model="q" type="search" class="sm-input" placeholder="Поиск игр и приложений" maxlength="128" autocapitalize="on" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" @keydown.enter.prevent="submit" />
              <button v-if="q" type="button" class="sm-clear" aria-label="Очистить" @click="clearQuery"><Icon name="close-circle" :size="24" /></button>
            </label>
            <button type="button" class="sm-cancel" @click="emit('close')">Отмена</button>
          </div>

          <div v-if="!searching" class="sm-types">
            <div class="sm-types-in scroller">
              <button v-for="t in TYPES" :key="t.type" type="button" class="sm-type" :class="{ on: activeType === t.type }" :aria-pressed="activeType === t.type" @click="activeType = activeType === t.type ? null : t.type">
                <img :src="t.icon" alt="" width="20" height="20" />
                <span class="sm-type-name">{{ t.name }}</span>
                <span v-if="counts[t.type] != null" class="sm-type-count">{{ counts[t.type] }}</span>
                <span v-else class="skeleton sm-type-sk" />
              </button>
            </div>
          </div>

          <div ref="scroller" class="sm-scroll" :aria-busy="loading">
            <div v-if="failure" class="sm-none" role="status">
              Не удалось загрузить результаты
              <button type="button" class="sm-reset" @click="fetchPage(failure === 'search')">Повторить</button>
            </div>
            <div v-else-if="nothingFound" class="sm-none">Не найдено</div>

            <div class="sm-list">
              <section v-if="!searching && viewedShown.length" class="sm-section">
                <div class="sm-sec-head">
                  <span class="sm-sec-title"><img src="/images/emojis/Eyes.png" alt="" width="20" height="20" />Вы смотрели</span>
                  <button type="button" class="sm-reset" @click="confirmReset = true">Сбросить</button>
                </div>
                <div v-for="g in viewedShown" :key="'v' + g.id" class="sm-row-wrap">
                  <NuxtLink :to="g.href" class="sm-row" v-bind="nav.hoverHandlers(() => g.slug, () => g.href.split('/')[2])" @click="onPick(g)">
                    <span class="sm-logo"><PImg v-if="g.logo" :src="imgSize(g.logo, 112, 112)" width="56" height="56" /></span>
                    <span class="sm-meta sm-meta-pr">
                      <span class="sm-name">{{ g.name }}<span v-if="g.isNew" class="sm-new">Новое</span></span>
                      <span class="sm-cats">{{ g.cats }}</span>
                    </span>
                  </NuxtLink>
                  <button type="button" class="sm-remove" aria-label="Убрать из просмотренных" @click="viewed.remove(g.id)"><Icon name="close" :size="24" /></button>
                  <div class="sm-divider" />
                </div>
              </section>

              <section class="sm-section">
                <div v-if="!searching" class="sm-sec-head">
                  <span class="sm-sec-title"><img src="/images/emojis/Fire.png" alt="" width="20" height="20" />Популярные</span>
                </div>

                <template v-if="loading && resultKey === null">
                  <div v-for="i in 5" :key="'sk' + i" class="sm-row-wrap">
                    <div class="sm-row">
                      <span class="skeleton sm-logo" />
                      <span class="sm-meta">
                        <span class="skeleton sm-sk-name" :style="{ width: 90 + ((i * 37) % 80) + 'px' }" />
                        <span class="skeleton sm-sk-cats" :style="{ width: 40 + ((i * 23) % 35) + '%' }" />
                      </span>
                    </div>
                  </div>
                </template>

                <template v-else>
                  <div v-for="g in games" :key="g.id" class="sm-row-wrap">
                    <NuxtLink :to="gameHref(g)" class="sm-row" v-bind="nav.hoverHandlers(() => g.slug, () => (g.defaultGameCategory || g.categories?.[0])?.slug)" @click="onPick(g)">
                      <span class="sm-logo"><PImg v-if="g.logo?.url" :src="imgSize(g.logo.url, 112, 112)" width="56" height="56" /></span>
                      <span class="sm-meta">
                        <span class="sm-name">{{ g.name }}<span v-if="g.isNew" class="sm-new">Новое</span></span>
                        <span class="sm-cats">{{ catsOf(g) }}</span>
                      </span>
                    </NuxtLink>
                    <div class="sm-divider" />
                  </div>
                </template>
              </section>
            </div>

            <!-- next page -->
            <div v-if="resultsCurrent && hasNext" ref="sentinel" class="sm-more" aria-hidden="true" />
            <NuxtLink v-else-if="searching && resultsCurrent && !loading" :to="{ path: '/games', query: { q: term } }" class="sm-row sm-propose" @click="emit('close')">
              <span class="sm-logo sm-propose-ico"><Icon name="plus" :size="24" /></span>
              <span class="sm-propose-text">Все результаты</span>
            </NuxtLink>
          </div>
        </div>

        <!-- reset confirmation -->
        <Transition name="t-fade">
          <div v-if="confirmReset" class="sm-confirm" @click.self="confirmReset = false">
            <div class="sm-confirm-box animate-in fade-in zoom-in-95 duration-200" role="alertdialog" aria-label="Сбросить игры?">
              <div class="sm-confirm-title">Сбросить игры?</div>
              <div class="sm-confirm-text">История просмотренных игр и приложений будет очищена</div>
              <div class="sm-confirm-actions">
                <button type="button" class="btn btn-sm" @click="confirmReset = false">Отменить</button>
                <button type="button" class="btn btn-sm btn-primary" @click="viewed.clear(); confirmReset = false">Подтвердить</button>
              </div>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

type GameType = 'GAME' | 'MOBILE_GAME' | 'APPLICATION'
const TYPES: Array<{ type: GameType; name: string; icon: string }> = [
  { type: 'GAME', name: 'Игры', icon: '/images/emojis/Gamepad.png' },
  { type: 'MOBILE_GAME', name: 'Мобильные игры', icon: '/images/emojis/MobilePhone.png' },
  { type: 'APPLICATION', name: 'Приложения', icon: '/images/emojis/Apps.png' },
]
const PAGE = 20

const { gql } = useApi()
const router = useRouter()
const viewed = useViewedGames()
const nav = useGameNav()

const input = ref<HTMLInputElement | null>(null)
const scroller = ref<HTMLElement | null>(null)
const sentinel = ref<HTMLElement | null>(null)
const q = ref('')
const term = computed(() => q.value.trim())
const activeType = ref<GameType | null>(null)
const counts = useState<Record<string, number | null>>('search-type-counts', () => ({}))
const games = ref<any[]>([])
const cursor = ref<string | null>(null)
const hasNext = ref(false)
const loading = ref(false)
const resultKey = ref<string | null>(null)
const failure = ref<'search' | 'page' | null>(null)
const confirmReset = ref(false)
const cache = new Map<string, { games: any[]; cursor: string | null; hasNext: boolean }>()
let request: AbortController | undefined
let timer: ReturnType<typeof setTimeout> | undefined

const searching = computed(() => term.value.length > 0)
const searchKey = computed(() => searching.value ? 's:' + term.value.toLowerCase() : 'p:' + (activeType.value || ''))
const resultsCurrent = computed(() => resultKey.value === searchKey.value)
const nothingFound = computed(() => searching.value && resultsCurrent.value && !loading.value && !games.value.length)
const viewedShown = computed(() => viewed.list.value.filter((g) => !activeType.value || g.type === activeType.value).slice(0, 4))
function catsOf(g: any) { return (g.categories || []).map((c: any) => c.name).join(', ') }

function filterOf() { return searching.value ? { name: term.value } : activeType.value ? { type: activeType.value } : {} }

function cancelSearch() {
  clearTimeout(timer)
  request?.abort()
  request = undefined
}

function scheduleSearch(immediate = false) {
  if (!props.open) return
  cancelSearch()
  failure.value = null
  const key = searchKey.value
  const hit = cache.get(key)
  if (hit) {
    if (resultKey.value !== key) scroller.value?.scrollTo({ top: 0 })
    games.value = hit.games
    cursor.value = hit.cursor
    hasNext.value = hit.hasNext
    resultKey.value = key
    loading.value = false
    return
  }
  loading.value = true
  if (immediate || !searching.value) void fetchPage(true)
  else timer = setTimeout(() => { void fetchPage(true) }, 250)
}

async function fetchPage(reset: boolean) {
  if (!props.open || request || (!reset && (!resultsCurrent.value || loading.value || !hasNext.value || !cursor.value))) return
  const key = searchKey.value
  const controller = new AbortController()
  request = controller
  const after = reset ? null : cursor.value
  loading.value = true
  failure.value = null
  try {
    const d = await gql<{ games: { edges: Array<{ node: any }>; pageInfo: { endCursor: string | null; hasNextPage: boolean }; totalCount: number } }>('games', {
      pagination: { first: PAGE, ...(after ? { after } : {}) },
      filter: filterOf(),
    }, undefined, controller.signal)
    if (request !== controller) return
    const nodes = d.games.edges.map((e) => e.node)
    const seen = new Set(reset ? [] : games.value.map((g) => g.id))
    games.value = reset ? nodes : [...games.value, ...nodes.filter((g) => !seen.has(g.id))]
    cursor.value = d.games.pageInfo?.endCursor ?? null
    hasNext.value = !!d.games.pageInfo?.hasNextPage && nodes.length > 0 && !!cursor.value && cursor.value !== after
    resultKey.value = key
    cache.set(key, { games: games.value, cursor: cursor.value, hasNext: hasNext.value })
    if (reset) scroller.value?.scrollTo({ top: 0 })
  } catch {
    if (request === controller) failure.value = reset ? 'search' : 'page'
  } finally {
    if (request === controller) {
      request = undefined
      loading.value = false
    }
  }
}

async function loadCounts() {
  await Promise.all(TYPES.filter((t) => counts.value[t.type] == null).map(async (t) => {
    try {
      const d = await gql<{ games: { totalCount: number } }>('games', { pagination: { first: 1 }, filter: { type: t.type } })
      counts.value = { ...counts.value, [t.type]: d.games.totalCount }
    } catch {}
  }))
}

watch(searchKey, () => scheduleSearch(), { flush: 'sync' })

function clearQuery() { q.value = ''; input.value?.focus() }
function onPick(g: any) { viewed.add(g); if (g.categories) nav.remember(g); emit('close') }
function submit() {
  const first = resultsCurrent.value && games.value[0]
  if (searching.value && first) { viewed.add(first); router.push(gameHref(first)) } else if (term.value) router.push({ path: '/games', query: { q: term.value } })
  emit('close')
}

/* infinite paging inside the list */
let io: IntersectionObserver | null = null
watch([sentinel, loading], ([el, pending]) => {
  io?.disconnect()
  if (!el || pending || failure.value) return
  io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting) && hasNext.value && !loading.value) fetchPage(false)
  }, { root: scroller.value, rootMargin: '0px 0px 400px 0px' })
  io.observe(el)
}, { flush: 'post' })

/* open / close */
const { lock, unlock } = useBodyLock()
function onEsc(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  if (confirmReset.value) confirmReset.value = false
  else emit('close')
}
watch(() => props.open, (v) => {
  if (!import.meta.client) return
  document.removeEventListener('keydown', onEsc)
  if (v) {
    document.addEventListener('keydown', onEsc)
    viewed.read()
    lock()
    scheduleSearch(true)
    loadCounts()
    nextTick(() => input.value?.focus())
  } else {
    unlock()
    confirmReset.value = false
    cancelSearch()
    loading.value = false
    q.value = ''
    games.value = []
    resultKey.value = null
  }
})
onBeforeUnmount(() => { io?.disconnect(); cancelSearch(); if (import.meta.client) document.removeEventListener('keydown', onEsc) })
</script>

<style scoped>
.sm { position: fixed; inset: 0; z-index: 1300; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; }
.sm-backdrop { position: absolute; inset: 0; background: rgba(0, 0, 0, .6); }
.sm-panel { position: relative; display: flex; flex-direction: column; width: 100%; height: 100%; background: var(--bg-primary); color: var(--text-primary); }

.sm-top { display: flex; align-items: center; gap: 12px; width: 100%; max-width: 1560px; margin: 0 auto; flex-shrink: 0; padding: 12px 16px; }
.sm-field { position: relative; display: flex; align-items: center; flex-grow: 1; gap: 8px; height: 40px; padding: 8px 12px; border-radius: 10px; background: var(--bg-tertiary); cursor: text; transition: background-color .15s var(--ease-default); }
.sm-field:hover { background: var(--bg-tertiary-hover); }
.sm-field-ico { color: var(--bg-quaternary); transition: color .15s var(--ease-default); }
.sm-field:focus-within .sm-field-ico { color: var(--text-tertiary); }
.sm-input { flex: 1; min-width: 0; width: 100%; padding: 0 28px 0 0; border: 0; outline: 0; background: transparent; color: var(--text-primary); font-size: 16px; line-height: 1; text-overflow: ellipsis; }
.sm-input::placeholder { color: var(--text-placeholder); }
.sm-input::-webkit-search-cancel-button, .sm-input::-webkit-search-decoration { display: none; }
.sm-clear { position: absolute; top: 50%; right: 12px; transform: translateY(-50%); display: flex; color: var(--gray-4); transition: color .15s var(--ease-default); }
.sm-clear:hover { color: var(--text-primary); }
.sm-cancel { flex-shrink: 0; height: 32px; color: var(--brand); font-size: 16px; line-height: 24px; font-weight: 500; transition: color .2s var(--ease-out); }
.sm-cancel:hover { color: var(--brand-hover); }

.sm-types { width: 100%; max-width: 1560px; margin: 0 auto; flex-shrink: 0; padding: 0 16px 12px; }
.sm-types-in { gap: 8px; }
.sm-type { display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 16px; border-radius: 999px; background: var(--bg-tertiary); color: var(--text-primary); font-size: 14px; line-height: 20px; white-space: nowrap; box-shadow: inset 0 0 0 2px transparent; transition: background-color .2s var(--ease-out), box-shadow .2s var(--ease-out); }
.sm-type:hover { background: var(--bg-tertiary-hover); }
.sm-type.on { box-shadow: inset 0 0 0 2px var(--brand); }
.sm-type img { width: 16px; height: 16px; }
.sm-type-name { font-weight: 700; }
.sm-type-count { color: var(--text-secondary); font-size: 12px; }
.sm-type-sk { width: 28px; height: 12px; border-radius: 6px; background: var(--bg-quaternary); }

.sm-scroll { display: flex; flex: 1; flex-direction: column; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--gray-4) transparent; }
.sm-list { display: flex; flex-direction: column; gap: 16px; }
.sm-section { display: flex; flex-direction: column; }
.sm-sec-head { display: flex; align-items: center; justify-content: space-between; width: 100%; max-width: 1560px; margin: 0 auto; padding: 0 16px; }
.sm-sec-title { display: flex; align-items: center; gap: 4px; color: var(--text-secondary); font-size: 12px; line-height: 18px; }
.sm-sec-title img { width: 16px; height: 16px; }
.sm-reset { color: var(--brand); font-size: 12px; line-height: 18px; }
.sm-none { width: 100%; max-width: 1560px; margin: 0 auto; padding: 0 16px; color: var(--text-secondary); font-size: 12px; }

.sm-row-wrap { position: relative; width: 100%; max-width: 1560px; margin: 0 auto; }
.sm-row { display: flex; align-items: flex-start; padding: 12px 16px; transition: background-color .15s var(--ease-default); }
a.sm-row:hover { background: var(--bg-secondary); }
.sm-logo { flex-shrink: 0; width: 52px; height: 52px; margin-right: 12px; border-radius: 10px; overflow: hidden; }
.sm-meta { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.sm-meta-pr { padding-right: 40px; }
.sm-name { display: flex; align-items: center; gap: 8px; font-size: 16px; line-height: 160%; font-weight: 600; color: var(--text-primary); }
.sm-cats { margin-top: 2px; font-size: 14px; line-height: 130%; color: var(--text-primary); }
.sm-new { display: inline-flex; align-items: center; height: 22px; padding: 2px 6px; border-radius: 7px; border: 1px solid var(--bg-primary); margin: -1px; background: rgba(34, 189, 101, .18); color: var(--green); font-size: 10px; line-height: 1; font-weight: 500; text-transform: uppercase; }
.sm-remove { position: absolute; top: 50%; right: 16px; transform: translateY(-50%); display: flex; color: var(--text-tertiary); transition: color .15s var(--ease-default); }
.sm-remove:hover { color: var(--text-primary); }
.sm-divider { margin-left: 80px; border-bottom: 1px solid var(--border-tertiary); }
.sm-sk-name { width: 140px; height: 16px; margin: 5px 0; border-radius: 6px; }
.sm-sk-cats { width: 60%; height: 12px; margin: 4px 0; border-radius: 6px; }
.sm-more { height: 1px; }
.sm-propose { align-items: center; width: 100%; max-width: 1560px; margin: 0 auto; }
.sm-propose-ico { display: flex; align-items: center; justify-content: center; background: var(--bg-tertiary); color: var(--brand); }
.sm-propose-text { color: var(--brand); font-size: 16px; line-height: 125%; font-weight: 600; }

.sm-confirm { position: absolute; inset: 0; z-index: 2; display: grid; place-items: center; padding: 16px; background: rgba(0, 0, 0, .6); }
.sm-confirm-box { width: 100%; max-width: 400px; padding: 24px; border-radius: 24px; background: var(--bg-secondary); box-shadow: var(--shadow-pop); }
.sm-confirm-title { font-size: 20px; line-height: 28px; font-weight: 700; }
.sm-confirm-text { margin-top: 8px; color: var(--text-secondary); font-size: 16px; line-height: 24px; }
.sm-confirm-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 20px; }

@media (min-width: 720px) {
  .sm-top { padding: 16px 20px; }
  .sm-field { height: 52px; padding: 12px 16px; gap: 12px; }
  .sm-input { font-size: 18px; padding-right: 36px; }
  .sm-clear { right: 16px; }
  .sm-cancel { font-size: 18px; line-height: 28px; }
  .sm-types { padding: 0 20px 16px; }
  .sm-types-in { gap: 12px; }
  .sm-type { gap: 8px; height: 52px; padding: 0 20px; font-size: 16px; line-height: 24px; }
  .sm-type img { width: 20px; height: 20px; }
  .sm-type-count { font-size: 14px; }
  .sm-sec-head, .sm-none { padding: 0 20px; }
  .sm-sec-title, .sm-reset, .sm-none { font-size: 14px; line-height: 20px; }
  .sm-sec-title img { width: 20px; height: 20px; }
  .sm-row { padding: 16px 20px; }
  .sm-logo { width: 56px; height: 56px; }
  .sm-name { gap: 12px; font-size: 18px; line-height: 155%; }
  .sm-cats { margin-top: 0; font-size: 16px; line-height: 140%; }
  .sm-new { height: auto; padding: 4px 8px; border-radius: 9px; font-size: 12px; line-height: 18px; }
  .sm-remove { right: 20px; }
  .sm-divider { margin-left: 88px; }
  .sm-sk-name { height: 18px; }
  .sm-sk-cats { height: 14px; }
}
@media (min-width: 1024px) {
  .sm-panel { height: auto; }
  .sm-top { padding: 20px; }
  .sm-cancel { display: none; }
  .sm-scroll { flex: none; max-height: 370px; padding: 8px 0; }
  .sm-row { padding: 12px 20px; }
  .sm-divider { display: none; }
}
</style>
