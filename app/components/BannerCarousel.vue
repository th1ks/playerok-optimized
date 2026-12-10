<template>
  <section v-if="banners.length" class="banners" :class="{ paused }" aria-label="Акции" aria-roledescription="carousel" @pointerenter="hover = true" @pointerleave="hover = false" @focusin="hover = true" @focusout="hover = false">
    <ul ref="track" class="scroller banners-track" :class="{ dragging }" v-bind="handlers" @scroll.passive="onScroll" @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)">
      <li v-for="(b, i) in banners" :key="b.id" class="banner-slide" :aria-label="`${i + 1} из ${banners.length}`">
        <a :href="localUrl(b.url)" class="banner" :class="{ current: i === active }" :aria-label="b.name || ''" draggable="false" @click.prevent="open(b)">
          <picture>
            <source media="(min-width: 1440px)" :srcset="src(b.images?.xl, 320)" />
            <source media="(min-width: 1024px)" :srcset="src(b.images?.lg, 228)" />
            <source media="(min-width: 720px)" :srcset="src(b.images?.md, 272)" />
            <img :src="src(b.images?.sm || b.images?.md, 272)" alt="" draggable="false" :loading="i === 0 ? 'eager' : 'lazy'" :fetchpriority="i === 0 ? 'high' : 'auto'" decoding="async" />
          </picture>
          <SpecialEventFrame v-if="winter?.promoBanners.mask" kind="promo-banner" />
        </a>
      </li>
    </ul>
    <div v-if="winter?.promoBanners.garland" class="event-garland" :style="{ backgroundImage: `url(${asset('garland/tile.png')})` }" aria-hidden="true" />

    <template v-if="banners.length > 1">
      <button type="button" class="ban-btn ban-prev" aria-label="Предыдущий баннер" @click="step(-1)"><Icon name="arrow-left-circle" :size="24" /></button>
      <button type="button" class="ban-btn ban-next" aria-label="Следующий баннер" @click="step(1)"><Icon name="arrow-right-circle" :size="24" /></button>
      <div class="dots">
        <button v-for="(b, i) in banners" :key="b.id" type="button" class="dot" :class="{ on: i === active }" :aria-label="`Баннер ${i + 1}`" :aria-current="i === active" @click="goTo(i)">
          <span v-if="i === active" :key="cycle" class="dot-fill" :style="{ animationDuration: INTERVAL + 'ms' }" @animationend="next" />
        </button>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
/**
 * Promo banners (BFF: { id, name, url, images: { sm, md, lg, xl } }).
 * Swipe on touch, drag with the mouse, arrows on hover (like the original), keyboard arrows.
 * Autoplay is driven by the active dot's progress animation, so it pauses together with it
 * (hover, drag, hidden tab) and never fights a manual scroll.
 */
const props = defineProps<{ banners: any[] }>()
const { winter, asset } = useSpecialEvent()
const INTERVAL = 6000
const GAP = 8
const track = ref<HTMLElement | null>(null)
const active = ref(0)
const hover = ref(false)
const cycle = ref(0) // restarts the progress animation
const router = useRouter()

function src(u: string | undefined, h: number) { return u ? imgSize(u, h) : '' }
function localUrl(u: string) {
  try { const url = new URL(u); if (/(^|\.)playerok\.com$/.test(url.hostname)) return url.pathname + url.search } catch {}
  return u
}
function open(b: any) { const u = localUrl(b.url); if (u.startsWith('/')) router.push(u); else window.open(u, '_blank', 'noopener') }

function slideW() { const n = track.value; const f = n?.firstElementChild as HTMLElement | null; return f ? f.offsetWidth + GAP : 1 }
const count = computed(() => props.banners.length)
function goTo(i: number) {
  const n = (i + count.value) % count.value
  track.value?.scrollTo({ left: n * slideW(), behavior: 'smooth' })
  if (n === active.value) cycle.value++
}
function step(dir: 1 | -1) { goTo(active.value + dir) }
let reducedMotion = false
function next() { if (!paused.value && !reducedMotion) goTo(active.value + 1) }

let scrollRaf = 0
function onScroll() {
  cancelAnimationFrame(scrollRaf)
  scrollRaf = requestAnimationFrame(() => {
    const n = track.value
    if (!n) return
    const i = Math.min(count.value - 1, Math.max(0, Math.round(n.scrollLeft / slideW())))
    if (i !== active.value) { active.value = i; cycle.value++ }
  })
}

/* mouse drag: a throw goes to the neighbour in that direction, otherwise to the nearest slide */
const { dragging, handlers } = useDragScroll(track, {
  snap: (left, v) => {
    const w = slideW()
    let i = Math.round(left / w)
    if (Math.abs(v) > 0.3) i = active.value + (v < 0 ? 1 : -1)
    i = Math.min(count.value - 1, Math.max(0, i))
    return i * w
  },
})

const hidden = ref(false)
function onVis() { hidden.value = document.hidden }
onMounted(() => {
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.addEventListener('visibilitychange', onVis)
})
onBeforeUnmount(() => { document.removeEventListener('visibilitychange', onVis); cancelAnimationFrame(scrollRaf) })
const paused = computed(() => hover.value || dragging.value || hidden.value)
</script>

<style scoped>
.banners { position: relative; }
.banners-track { gap: 8px; scroll-snap-type: x mandatory; list-style: none; margin: 0; padding: 0; border-radius: 24px; }
.banners-track.dragging { scroll-snap-type: none; cursor: grabbing; user-select: none; }
.banners-track.dragging .banner { pointer-events: none; }
.banner-slide { flex: 0 0 100%; width: 100%; scroll-snap-align: start; scroll-snap-stop: always; }
.banner { position: relative; display: block; height: 272px; border-radius: 24px; overflow: hidden; background: var(--bg-tertiary); -webkit-user-drag: none; }
.event-garland { height: 40px; background-repeat: repeat-x; background-size: auto 100%; pointer-events: none; }
.banner picture, .banner img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }

/* arrows: same look as the other carousels, shown on hover */
.ban-btn { position: absolute; top: 50%; z-index: 2; display: none; place-items: center; width: 52px; height: 52px; margin-top: -26px; border-radius: 50%; border: 2px solid var(--border-tertiary); background: var(--pop-bg); color: var(--text-primary); box-shadow: 0 0 32px -12px rgba(63, 70, 80, .24), 0 5px 6px -2.5px rgba(63, 70, 80, .12); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); opacity: 0; transform: scale(.9); transition: opacity .2s var(--ease-out), transform .2s var(--ease-out), color .15s, border-color .15s; }
.ban-prev { left: 0; margin-left: -14px; }
.ban-next { right: 0; margin-right: -14px; }
.banners:hover .ban-btn, .ban-btn:focus-visible { opacity: 1; transform: none; }
.ban-btn:hover, .ban-btn:focus-visible { color: var(--brand); border-color: var(--brand); outline: 0; }
.ban-btn:active { transform: scale(.92); }

/* dots: the active one fills up while its slide is shown */
.dots { position: absolute; left: 0; right: 0; bottom: 10px; display: flex; justify-content: center; gap: 6px; pointer-events: none; }
.dot { position: relative; width: 24px; height: 3px; padding: 0; border-radius: 2px; overflow: hidden; background: rgba(255, 255, 255, .35); pointer-events: auto; transition: width .3s var(--ease-out), background-color .2s; }
.dot:hover { background: rgba(255, 255, 255, .6); }
.dot.on { width: 36px; }
.dot-fill { position: absolute; inset: 0; border-radius: inherit; background: #fff; transform-origin: left center; animation-name: dot-fill; animation-timing-function: linear; animation-fill-mode: both; }
.paused .dot-fill { animation-play-state: paused; }
@keyframes dot-fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }

@media (hover: hover) and (min-width: 1024px) { .ban-btn { display: grid; } }
@media (min-width: 1024px) { .banner { height: 228px; } }
@media (min-width: 1440px) { .banner, .banners-track { border-radius: 40px; } .banner { height: 320px; } .dots { bottom: 14px; } }
@media (min-width: 1600px) { .ban-prev { margin-left: -26px; } .ban-next { margin-right: -26px; } }
</style>
