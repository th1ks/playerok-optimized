<template>
  <div class="grid-wrap">
    <div class="items-grid" :aria-busy="loading">
      <ItemCard v-for="it in shown" :key="it.id" :item="it" :show-game="showGame" :show-status="showStatus" />
      <template v-if="loading && (!items.length || hasMore)">
        <div v-for="i in items.length ? Math.min(skeletons, 4) : skeletons" :key="'s' + i" class="sk" aria-hidden="true">
          <div v-if="showGame" class="sk-game"><span class="skeleton sk-logo" /><span class="skeleton sk-line" style="width: 60%" /></div>
          <div class="skeleton sk-img" />
          <span class="skeleton sk-line" style="width: 45%; height: 20px" />
          <span class="skeleton sk-line" style="width: 95%" />
          <span class="skeleton sk-line" style="width: 70%" />
        </div>
      </template>
    </div>
    <div v-if="!loading && !items.length" class="empty">
      <div class="t-lg fw-600">Ничего не найдено</div>
      <div class="t-sm c-secondary">Попробуйте изменить фильтры или поисковый запрос</div>
    </div>
    <div ref="sentinel" class="sentinel" aria-hidden="true" />
  </div>
</template>
<script setup lang="ts">
import type { CatalogItem } from '~/composables/useApi'
const props = withDefaults(defineProps<{ items: CatalogItem[]; loading?: boolean; hasMore?: boolean; showGame?: boolean; showStatus?: boolean; skeletons?: number; auto?: boolean }>(), { loading: false, hasMore: false, showGame: true, showStatus: false, skeletons: 20, auto: true })
const emit = defineEmits<{ (e: 'more'): void }>()
/**
 * A new list (category switch, filters) is painted in two steps: the first row or two in the
 * navigation frame, the rest on the next frame. A click then answers in ~1 frame instead of
 * waiting for all 48 cards to render. Appended pages (infinite scroll) render in one go.
 */
const FIRST = 12
const limit = ref(Infinity)
let raf = 0
let tid: ReturnType<typeof setTimeout> | undefined
function showAll() { cancelAnimationFrame(raf); clearTimeout(tid); limit.value = Infinity }
watch(() => props.items[0]?.id, (id, old) => {
  if (!import.meta.client || !id || id === old || props.items.length <= FIRST) return
  limit.value = FIRST
  cancelAnimationFrame(raf); clearTimeout(tid)
  // right after the first paint; the timer covers tabs where animation frames are paused
  raf = requestAnimationFrame(() => { tid = setTimeout(showAll, 0) })
  tid = setTimeout(showAll, 50)
})
const shown = computed(() => (limit.value >= props.items.length ? props.items : props.items.slice(0, limit.value)))
const sentinel = ref<HTMLElement | null>(null)
let io: IntersectionObserver | null = null
onMounted(() => {
  if (!props.auto) return
  io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting) && props.hasMore && !props.loading && props.items.length) emit('more')
  }, { rootMargin: '600px 0px' })
  if (sentinel.value) io.observe(sentinel.value)
  // a page that fits the screen leaves the sentinel visible: re-observe after each load so the next page follows
  watch(() => props.loading, (l) => { if (!l && props.hasMore && sentinel.value && io) { io.unobserve(sentinel.value); io.observe(sentinel.value) } })
})
onBeforeUnmount(() => { io?.disconnect(); cancelAnimationFrame(raf); clearTimeout(tid) })
</script>
<style scoped>
.items-grid { display: grid; gap: 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.items-grid > :deep(.card) { content-visibility: auto; contain-intrinsic-size: auto 330px; }
@media (min-width: 720px) { .items-grid { gap: 20px; grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (min-width: 1024px) { .items-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (min-width: 1440px) { .items-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); } }
.sk { display: flex; flex-direction: column; gap: 8px; }
.sk-game { display: flex; align-items: center; gap: 8px; }
.sk-logo { width: 32px; height: 32px; border-radius: 8px; flex-shrink: 0; }
.sk-img { aspect-ratio: 4 / 3; border-radius: 16px; }
.sk-line { display: block; height: 14px; border-radius: 6px; }
.empty { padding: 48px 0; text-align: center; }
.empty { --tw-enter-opacity: 0; animation: enter .3s ease both; }
.sentinel { height: 1px; }
</style>
