<template>
  <span class="ava" :class="{ 'ava-loading': !current && candidate }" role="img" :aria-label="name"
    :style="{ width: size + 'px', height: size + 'px', fontSize: Math.round(size * 0.42) + 'px', background: current || candidate ? undefined : color }">
    <img v-for="url in rendered" :key="url" :src="url" alt="" aria-hidden="true"
      :class="{ 'ava-probe': url !== current }" :width="size" :height="size" :loading="eager || (current && url !== current) ? 'eager' : 'lazy'"
      :decoding="eager ? 'sync' : 'async'" @load="checkImage(url, $event.currentTarget)" @error="failImage(url)" @vue:mounted="checkImage(url, $event.el)" />
    <span v-if="!current" aria-hidden="true">{{ letter }}</span>
  </span>
</template>

<script setup lang="ts">
/** Round avatar; without a picture shows the first letter on a colour picked from the name. */
const props = withDefaults(defineProps<{ name: string; src?: string | null; fallbackSrc?: string | string[] | null; size?: number; eager?: boolean }>(), { src: null, fallbackSrc: null, size: 40, eager: false })
const emit = defineEmits<{ resolved: [url: string]; unavailable: [] }>()
const failed = shallowRef(new Set<string>())
const sources = computed(() => {
  const fallbacks = Array.isArray(props.fallbackSrc) ? props.fallbackSrc : [props.fallbackSrc]
  const urls = [props.src, ...fallbacks].filter((src): src is string => !!src)
  const originals = urls.flatMap(src => {
    if (!src.startsWith('/api/img?')) return []
    const original = new URLSearchParams(src.slice('/api/img?'.length)).get('u')
    return original?.startsWith('https://') && !original.startsWith('https://sapi.playerok.com/') ? [original] : []
  })
  return [...new Set([...urls, ...originals])]
})
const candidate = computed(() => sources.value.find(url => !failed.value.has(url)))
const current = ref<string>()
const rendered = computed(() => [...new Set([current.value, candidate.value].filter((url): url is string => !!url))])
const unavailable = computed(() => rendered.value.length === 0)

watch(unavailable, value => { if (value) emit('unavailable') }, { flush: 'post' })
onMounted(() => { if (unavailable.value) emit('unavailable') })

watch([() => props.name, sources], ([name], [previousName]) => {
  if (name !== previousName) {
    failed.value = new Set()
    if (current.value !== candidate.value) current.value = undefined
  } else {
    failed.value = new Set([...failed.value].filter(url => sources.value.includes(url)))
  }
  if (!sources.value.length) current.value = undefined
})

function selectImage(url: string) {
  if (url !== candidate.value || url === current.value) return
  current.value = url
  emit('resolved', url.startsWith('/api/img?') ? new URLSearchParams(url.slice('/api/img?'.length)).get('u') || url : url)
}

async function checkImage(url: string, element: unknown) {
  if (!(element instanceof HTMLImageElement) || !element.complete || url !== candidate.value || url === current.value) return
  if (!element.naturalWidth) { failImage(url); return }
  try {
    await element.decode()
    if (element.isConnected) selectImage(url)
  } catch {
    if (element.isConnected) failImage(url)
  }
}

function failImage(url: string) {
  if (sources.value.includes(url)) failed.value = new Set([...failed.value, url])
  if (url === current.value) current.value = undefined
}
const COLORS = ['#22BD65', '#2663F0', '#F0305D', '#FF8400', '#8C66FB', '#00A3C4', '#E6549F', '#5286FF']
const letter = computed(() => (props.name?.trim() || '?').charAt(0).toUpperCase())
const color = computed(() => { let h = 0; for (const ch of props.name || '') h = (h * 31 + ch.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length] })
</script>

<style scoped>
.ava { position: relative; display: inline-grid; flex-shrink: 0; place-items: center; overflow: hidden; border-radius: 50%; background: var(--bg-quaternary); color: #fff; font-weight: 600; line-height: 1; user-select: none; }
.ava img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.ava-loading { color: var(--text-primary); }
.ava-probe { visibility: hidden; pointer-events: none; }
</style>
