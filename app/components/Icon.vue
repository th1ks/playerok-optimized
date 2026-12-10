<template>
  <svg :width="size" :height="size" :viewBox="viewBox" :fill="FILLED.has(name) || name.startsWith('cat-') ? 'currentColor' : 'none'" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" :class="['icon', `icon-${name}`]">
    <use :href="`/sprite.svg#icon-${name}`" />
  </svg>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{ name: string; size?: number | string; viewBox?: string }>(), { size: 24, viewBox: '' })
const VB: Record<string, string> = {
  'close-rounded': '0 0 32 32', 'close-small': '0 0 14 14', 'close-thin': '0 0 32 32', 'back-thin': '0 0 32 32',
  crown: '0 0 18 18', fire: '0 0 18 18', sale: '0 0 24 15', calendar: '0 0 20 20', divider: '0 0 16 2', 'log-out': '0 0 20 20',
  'arrow-forward': '0 0 18 18', 'spin-minus': '0 0 15 3', 'spin-plus': '0 0 15 15', 'verified-rounded': '0 0 18 18',
  trash: '0 0 20 20', edit: '0 0 20 20', 'tab-nav-chat': '0 0 32 32', 'tab-nav-profile': '0 0 32 32', 'tab-nav-sell': '0 0 32 32',
  'tab-nav-steam': '0 0 32 32', 'warning-badge': '0 0 16 16', copy: '0 0 32 32', 'template-plus': '0 0 32 32',
  'clock-stopwatch': '0 0 20 20', gift: '0 0 28 28', tasks: '0 0 28 28', trophy: '0 0 28 28', 'image-plus': '0 0 32 32',
  delivery: '0 0 20 20', logo: '0 0 133 32', moon: '0 0 20 20',
  'cat-donate': '0 0 32 32', 'cat-subscriptions': '0 0 32 32', 'cat-top-up': '0 0 32 32', 'cat-accounts': '0 0 32 32', 'cat-items': '0 0 28 28',
  'cat-keys': '0 0 32 32', 'cat-services': '0 0 32 32', 'cat-other': '0 0 32 32', 'cat-coins': '0 0 32 32', 'cat-game-accounts': '0 0 32 32',
  'cat-skins': '0 0 32 32', 'cat-boost': '0 0 32 32', 'cat-games': '0 0 32 32', 'cat-media': '0 0 32 32', 'cat-rent': '0 0 32 32',
  'cat-mods': '0 0 32 32', 'cat-coaching': '0 0 32 32', 'cat-design': '0 0 32 32', 'pay-visa': '0 0 32 32', 'pay-mastercard': '0 0 32 32', 'pay-mir': '0 0 32 32',
}
/** Symbols whose paths carry no fill of their own and inherit it from the <svg>. */
const FILLED = new Set(['currency-kzt', 'currency-rub', 'currency-usd', 'resizer', 'boost', 'hourglass', 'tasks', 'trophy', 'ticket'])
const viewBox = computed(() => props.viewBox || VB[props.name] || '0 0 24 24')
</script>

<style scoped>
.icon { flex-shrink: 0; display: block; }
</style>
