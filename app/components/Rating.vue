<template>
  <span class="rating" :class="{ selectable }" :title="`${v.toFixed(2)} из 5`">
    <component :is="selectable ? 'button' : 'span'" v-for="i in 5" :key="i" :type="selectable ? 'button' : undefined" class="star" :style="{ '--fill': Math.max(0, Math.min(1, v - (i - 1))) }" :aria-label="selectable ? `${i} из 5` : undefined" @click="selectable && emit('select', i)">
      <Icon name="star" :size="size" class="star-bg" />
      <Icon name="star" :size="size" class="star-fg" />
    </component>
  </span>
</template>
<script setup lang="ts">
const props = withDefaults(defineProps<{ value?: number | null; size?: number; selectable?: boolean }>(), { value: 0, size: 16, selectable: false })
const emit = defineEmits<{ (e: 'select', n: number): void }>()
/** Users without reviews come with a null rating from the API. */
const v = computed(() => (typeof props.value === 'number' && Number.isFinite(props.value) ? props.value : 0))
</script>
<style scoped>
.rating { display: inline-flex; align-items: center; }
.star { position: relative; display: inline-block; line-height: 0; color: inherit; }
.selectable .star { cursor: pointer; }
.selectable .star:hover .star-bg { color: var(--gray-3); }
.star-bg { color: var(--gray-4); }
.star-fg { position: absolute; inset: 0; color: var(--rating-accent, var(--brand)); clip-path: inset(0 calc((1 - var(--fill)) * 100%) 0 0); }
:global(.event-rating) .rating { --rating-accent: var(--winter-accent); }
</style>
