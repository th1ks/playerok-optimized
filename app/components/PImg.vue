<template>
  <span class="pimg" :class="state">
    <img v-if="source" :key="source" ref="el" :src="source" :alt="alt" :width="width" :height="height" :loading="eager ? 'eager' : 'lazy'" :fetchpriority="eager ? 'high' : undefined" decoding="async" @load="sync" @error="tryFallback" />
    <span v-else-if="state === 'unavailable' && alt" role="img" :aria-label="alt" class="pimg-missing"><Icon name="eye-off-filled" :size="24" /></span>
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
let retried = false
let retryTimer: ReturnType<typeof setTimeout> | undefined
function tryFallback(event?: Event) {
  if (event && event.currentTarget !== el.value) return
  if (!source.value || el.value?.getAttribute('src') !== source.value) return
  state.value = 'pending'
  if (props.fallbackSrc && source.value !== props.fallbackSrc) {
    source.value = props.fallbackSrc
    return
  }
  source.value = ''
  if (retried) state.value = 'unavailable'
  else {
    retried = true
    retryTimer = setTimeout(() => { source.value = props.src }, 700)
  }
}
function sync() {
  if (!source.value || el.value?.getAttribute('src') !== source.value) return
  if (!el.value?.complete) state.value = 'pending'
  else if (el.value.naturalWidth > 0) state.value = 'loaded'
  else tryFallback()
}
onMounted(sync)
watch([() => props.src, () => props.fallbackSrc], ([url]) => {
  clearTimeout(retryTimer)
  retried = false
  source.value = url ?? ''
  state.value = 'pending'
  nextTick(sync)
})
onScopeDispose(() => clearTimeout(retryTimer))
</script>

<style scoped>
.pimg { position: relative; display: block; width: 100%; height: 100%; overflow: hidden; border-radius: inherit; background: var(--bg-tertiary); }
.pimg.pending { animation: pulse 1.25s cubic-bezier(.4, 0, .6, 1) infinite; }
.pimg.loaded { background: transparent; }
.pimg img { display: block; width: 100%; height: 100%; object-fit: cover; transition: opacity .3s ease; }
.pimg.pending img { opacity: 0; }
.pimg-missing { display: grid; height: 100%; place-items: center; color: var(--text-tertiary); }
</style>
