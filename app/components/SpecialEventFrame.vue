<template>
  <span v-if="style" class="event-frame" :class="`event-frame-${kind}`" :style="style" aria-hidden="true" />
</template>

<script setup lang="ts">
const props = defineProps<{ kind: 'item-card' | 'promo-banner' | 'category-banner' | 'top-up-widget' }>()
const { winter, asset } = useSpecialEvent()
const style = computed(() => {
  if (!winter.value) return undefined
  const { kind } = props
  const themed = kind === 'item-card' || kind === 'promo-banner'
  const variables: Record<string, string> = {}
  const url = (path: string) => `url("${asset(path)}")`
  for (const width of [360, 720, 1024, 1440]) {
    for (const theme of ['light', 'dark']) variables[`--frame-${width}-${theme}`] = url(`${kind}/frame-${width}${themed ? '-' + theme : ''}.svg`)
    variables[`--outline-${width}`] = url(kind === 'item-card' || kind === 'top-up-widget' ? 'item-card/outline.svg' : `${kind}/outline-${width}.svg`)
  }
  for (const corner of ['top-left', 'top-right', 'bottom-left', 'bottom-right']) variables[`--${corner}`] = url(`mask-overlay/${corner}.png`)
  return variables
})
</script>

<style scoped>
.event-frame {
  --frame-light: var(--frame-360-light);
  --frame-dark: var(--frame-360-dark);
  --frame-mask: var(--frame-dark);
  --frame-outline: var(--outline-360);
  --corner-size: 30%;
  position: absolute;
  z-index: 1;
  inset: 0;
  pointer-events: none;
}
:global(html.light .event-frame) { --frame-mask: var(--frame-light); }
.event-frame::before, .event-frame::after { content: ''; position: absolute; inset: 0; }
.event-frame::before { background: var(--bg-primary); mask: var(--frame-mask) center / 100% 100% no-repeat; }
.event-frame::after {
  background-image: var(--top-left), var(--top-right), var(--bottom-left), var(--bottom-right), var(--frame-outline);
  background-repeat: no-repeat;
  background-position: left top, right top, left bottom, right bottom, center;
  background-size: var(--corner-size) auto, var(--corner-size) auto, var(--corner-size) auto, var(--corner-size) auto, 100% 100%;
}
.event-frame-promo-banner, .event-frame-category-banner { --corner-size: 64px; }
@media (min-width: 720px) {
  .event-frame { --frame-light: var(--frame-720-light); --frame-dark: var(--frame-720-dark); --frame-outline: var(--outline-720); }
  .event-frame-promo-banner, .event-frame-category-banner { --corner-size: 96px; }
}
@media (min-width: 1024px) { .event-frame { --frame-light: var(--frame-1024-light); --frame-dark: var(--frame-1024-dark); --frame-outline: var(--outline-1024); } }
@media (min-width: 1440px) { .event-frame { --frame-light: var(--frame-1440-light); --frame-dark: var(--frame-1440-dark); --frame-outline: var(--outline-1440); } }
</style>
