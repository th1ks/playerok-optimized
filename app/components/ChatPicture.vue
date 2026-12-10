<template>
  <span class="chat-picture" :class="{ 'picture-ready': loaded, 'picture-failed': !source }">
    <img v-if="source" :key="source" ref="picture" :src="source" :alt="alt" :loading="eager ? 'eager' : 'lazy'"
      decoding="async" referrerpolicy="no-referrer" @load="loaded = true" @error="tryNext" />
    <span v-else class="picture-error"><Icon name="image-plus" :size="20" /><span>Изображение недоступно</span></span>
  </span>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{ sources: string[]; alt?: string; eager?: boolean }>(), { alt: '', eager: false })
const picture = ref<HTMLImageElement>()
const sourceIndex = ref(0)
const loaded = ref(false)
const source = computed(() => props.sources[sourceIndex.value])

function tryNext() {
  if (!source.value) return
  loaded.value = false
  sourceIndex.value++
}

function checkCachedPicture() {
  if (!picture.value?.complete) return
  if (picture.value.naturalWidth) loaded.value = true
  else tryNext()
}

watch(() => props.sources.join('\n'), () => {
  sourceIndex.value = 0
  loaded.value = false
})
watch(source, checkCachedPicture, { flush: 'post' })
onMounted(checkCachedPicture)
</script>

<style scoped>
.chat-picture { position: relative; display: grid; width: 100%; height: 100%; place-items: center; overflow: hidden; border-radius: inherit; background: var(--bg-secondary); }
.chat-picture img { width: 100%; height: 100%; min-width: 0; min-height: 0; object-fit: contain; opacity: 0; }
.picture-ready img { opacity: 1; }
.picture-error { display: grid; justify-items: center; gap: 5px; padding: 8px; color: var(--text-secondary); font-size: 13px; text-align: center; }
</style>
