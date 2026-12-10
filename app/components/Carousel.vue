<template>
  <div class="car" :class="{ 'car-hover': hoverArrows }" :style="arrowsTop ? { '--arrows-top': arrowsTop } : undefined">
    <div ref="el" class="scroller car-track" :class="{ dragging }" :style="{ gap: gap + 'px' }" v-bind="handlers" @scroll.passive="update">
      <slot />
    </div>
    <button type="button" class="car-btn car-prev" :class="{ off: !canPrev }" :disabled="!canPrev" aria-label="Назад" @click="go(-1)"><Icon name="arrow-left-circle" :size="24" /></button>
    <button type="button" class="car-btn car-next" :class="{ off: !canNext }" :disabled="!canNext" aria-label="Вперёд" @click="go(1)"><Icon name="arrow-right-circle" :size="24" /></button>
  </div>
</template>
<script setup lang="ts">
/**
 * Horizontal list with the original's round 52px arrows (border + blurred backdrop, no edge
 * gradients) and mouse drag. `arrowsTop` centres the arrows on part of the row (e.g. on logos).
 */
const props = withDefaults(defineProps<{ gap?: number; size?: 'sm' | 'md'; step?: number; arrowsTop?: string; hoverArrows?: boolean }>(), { gap: 16, size: 'md', step: 0, arrowsTop: '', hoverArrows: false })
const el = ref<HTMLElement | null>(null)
const canPrev = ref(false)
const canNext = ref(false)
let raf = 0
function update() {
  const n = el.value
  if (!n) return
  cancelAnimationFrame(raf)
  raf = requestAnimationFrame(() => {
    canPrev.value = n.scrollLeft > 2
    canNext.value = n.scrollLeft + n.clientWidth < n.scrollWidth - 2
  })
}
function go(dir: 1 | -1) {
  const n = el.value
  if (!n) return
  n.scrollBy({ left: dir * (props.step || n.clientWidth * 0.8), behavior: 'smooth' })
}
const { dragging, handlers } = useDragScroll(el)
let ro: ResizeObserver | null = null
onMounted(() => { update(); ro = new ResizeObserver(update); if (el.value) { ro.observe(el.value); for (const c of el.value.children) ro.observe(c) } })
onBeforeUnmount(() => { ro?.disconnect(); cancelAnimationFrame(raf) })
defineExpose({ el, update })
</script>
<style scoped>
.car { position: relative; }
.car-track { width: 100%; }
.car-track.dragging { scroll-snap-type: none; cursor: grabbing; user-select: none; }
.car-track.dragging :deep(*) { pointer-events: none; }

/* arrows as on the original: 52px, blurred translucent fill, 2px border, brand on hover */
.car-btn { position: absolute; z-index: 2; top: var(--arrows-top, 50%); display: none; place-items: center; width: 52px; height: 52px; margin-top: -26px; border-radius: 50%; border: 2px solid var(--border-tertiary); background: var(--pop-bg); color: var(--text-primary); box-shadow: 0 0 32px -12px rgba(63, 70, 80, .24), 0 5px 6px -2.5px rgba(63, 70, 80, .12); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); transition: opacity .2s var(--ease-out), transform .2s var(--ease-out), color .15s var(--ease-default), border-color .15s var(--ease-default); }
.car-btn:hover, .car-btn:focus-visible { color: var(--brand); border-color: var(--brand); outline: 0; }
.car-btn:active { transform: scale(.92); }
.car-btn.off { opacity: 0; pointer-events: none; transform: scale(.8); }
.car-prev { left: 0; margin-left: -14px; }
.car-next { right: 0; margin-right: -14px; }
.car-hover .car-btn:not(.off) { opacity: 0; transform: scale(.9); }
.car-hover:hover .car-btn:not(.off), .car-hover .car-btn:not(.off):focus-visible { opacity: 1; transform: none; }
@media (hover: hover) and (min-width: 1024px) { .car-btn { display: grid; } }
@media (min-width: 1600px) { .car-prev { margin-left: -26px; } .car-next { margin-right: -26px; } }
</style>
