<template>
  <span class="pimg" :class="state">
    <img v-if="state !== 'unavailable'" ref="el" :src="source" :alt="alt" :width="width" :height="height" :loading="eager ? 'eager' : 'lazy'" :fetchpriority="eager ? 'high' : undefined" decoding="async" @load="state = 'loaded'" @error="tryFallback" />
  </span>
</template>

<script setup lang="ts">
/**
 * Image with a pulsing placeholder that fades in once decoded.
 * Server-rendered images stay visible (state "ssr") so nothing depends on hydration;
 * only images that are still loading after mount get the skeleton + fade.
 */
const props = withDefaults(defineProps<{ src: string; fallbackSrc?: string; alt?: string; width?: number | string; height?: number | string; eager?: boolean }>(), { alt: '', eager: false })
const el = ref<HTMLImageElement | null>(null)
const source = ref(props.src)
const state = ref<'ssr' | 'pending' | 'loaded' | 'unavailable'>('ssr')
function tryFallback() {
  if (props.fallbackSrc && source.value !== props.fallbackSrc) {
    state.value = 'pending'
    source.value = props.fallbackSrc
  } else state.value = props.fallbackSrc ? 'unavailable' : 'loaded'
}
function sync() {
  if (!el.value?.complete) state.value = 'pending'
  else if (el.value.naturalWidth > 0) state.value = 'loaded'
  else tryFallback()
}
onMounted(sync)
watch(() => props.src, (url) => {
  source.value = url
  state.value = 'pending'
  nextTick(sync)
})
</script>

<style scoped>
.pimg { position: relative; display: block; width: 100%; height: 100%; overflow: hidden; border-radius: inherit; background: var(--bg-tertiary); }
.pimg.pending { animation: pulse 1.25s cubic-bezier(.4, 0, .6, 1) infinite; }
.pimg.loaded { background: transparent; }
.pimg img { display: block; width: 100%; height: 100%; object-fit: cover; transition: opacity .3s ease; }
.pimg.pending img { opacity: 0; }
</style>
