<template>
  <Carousel ref="car" :gap="24" size="sm" :step="400" class="chips" :class="{ 'winter-chips': winter?.categoryChip }" arrows-top="22px">
    <NuxtLink to="/" class="cchip" :class="{ on: !active }" data-slug="" @click.prevent="emit('select', '')">
      <span class="cchip-ico"><Icon name="cat-all" :size="28" /></span><span>Все</span>
    </NuxtLink>
    <NuxtLink v-for="c in HOME_CATEGORIES" :key="c.slug" :to="{ path: '/', query: { category: c.slug } }" class="cchip" :class="{ on: active === c.slug }" :data-slug="c.slug" @click.prevent="emit('select', c.slug)">
      <span class="cchip-ico"><Icon :name="`cat-${c.slug}`" :size="28" /></span><span>{{ c.name }}</span>
    </NuxtLink>
    <!-- light line that glides to the active chip -->
    <span class="cchip-line" :class="{ ready: lineReady }" :style="lineStyle" aria-hidden="true" />
  </Carousel>
</template>
<script setup lang="ts">
const props = defineProps<{ active: string }>()
const { winter } = useSpecialEvent()
const emit = defineEmits<{ (e: 'select', slug: string): void }>()

const car = ref<any>(null)
const line = reactive({ x: 0, w: 0 })
const lineReady = ref(false)
const lineStyle = computed(() => ({ transform: `translateX(${line.x}px)`, width: `${line.w}px` }))

function place(scroll: boolean) {
  const track: HTMLElement | null = car.value?.el ?? null
  if (!track) return
  const chip = track.querySelector<HTMLElement>(`.cchip[data-slug="${CSS.escape(props.active || '')}"]`)
  if (!chip) return
  line.x = chip.offsetLeft
  line.w = chip.offsetWidth
  // keep the chosen chip in view
  if (scroll) {
    const left = chip.offsetLeft - track.clientWidth / 2 + chip.offsetWidth / 2
    track.scrollTo({ left: Math.max(0, left), behavior: 'smooth' })
  }
}
watch(() => props.active, () => nextTick(() => place(true)))
let ro: ResizeObserver | null = null
onMounted(() => {
  nextTick(() => {
    place(false)
    requestAnimationFrame(() => { lineReady.value = true })
    const track: HTMLElement | null = car.value?.el ?? null
    if (track) { ro = new ResizeObserver(() => place(false)); ro.observe(track) }
  })
})
onBeforeUnmount(() => ro?.disconnect())
</script>
<style scoped>
.chips :deep(.car-track) { position: relative; }
.cchip { position: relative; display: flex; align-items: center; gap: 6px; height: 44px; padding-right: 2px; font-size: 16px; line-height: 24px; color: var(--text-primary); white-space: nowrap; transition: color .2s var(--ease-default); -webkit-tap-highlight-color: transparent; }
.cchip-ico { display: grid; place-items: center; color: var(--text-tertiary); transition: color .2s var(--ease-default), transform .35s cubic-bezier(.34, 1.56, .64, 1); }
.cchip:hover, .cchip:hover .cchip-ico { color: var(--brand-hover); }
.cchip:hover .cchip-ico { transform: scale(1.15) rotate(-8deg); }
.cchip:active .cchip-ico { transform: scale(.88); transition-duration: .1s; }
.cchip.on, .cchip.on .cchip-ico { color: var(--brand); }
.cchip.on .cchip-ico { animation: chip-pop .5s cubic-bezier(.34, 1.56, .64, 1); }
@keyframes chip-pop { 0% { transform: scale(.7) rotate(-12deg); } 60% { transform: scale(1.2) rotate(6deg); } 100% { transform: none; } }

.cchip-line { position: absolute; left: 0; bottom: 2px; height: 2px; border-radius: 2px; background: var(--brand); box-shadow: 0 0 12px 1px var(--brand); opacity: 0; pointer-events: none; scroll-snap-align: none !important; }
.cchip-line.ready { opacity: .9; transition: transform .45s cubic-bezier(.65, 0, .35, 1), width .45s cubic-bezier(.65, 0, .35, 1), opacity .2s; }
.winter-chips .cchip.on, .winter-chips .cchip.on .cchip-ico { color: var(--winter-accent); }
.winter-chips .cchip-line { background: var(--winter-accent); box-shadow: 0 0 12px 1px var(--winter-accent); }
@media (min-width: 720px) { .cchip { font-size: 18px; line-height: 28px; } }
@media (prefers-reduced-motion: reduce) { .cchip.on .cchip-ico { animation: none; } }
</style>
