<template>
  <div class="sell-photo-upload" @dragover.prevent @drop.prevent="addFiles($event.dataTransfer?.files)">
    <div class="photo-slider">
      <div v-if="slides.length" class="photo-count">{{ current + 1 }}/{{ slides.length + 1 }}</div>
      <button v-if="current > 0" type="button" class="photo-arrow previous" aria-label="Предыдущее фото" @click="move(current - 1)"><Icon name="chevron-left" /></button>
      <button v-if="current < slides.length" type="button" class="photo-arrow next" aria-label="Следующее фото" @click="move(current + 1)"><Icon name="chevron-right" /></button>
      <div ref="track" class="photo-track" tabindex="0" aria-label="Фото товара" @scroll.passive="updateCurrent" @keydown.left.prevent="move(current - 1)" @keydown.right.prevent="move(current + 1)">
        <div v-for="(slide, index) in slides" :key="slide.url" class="sell-photo">
          <button type="button" class="photo-preview" :aria-label="`Открыть фото ${index + 1}`" @click="preview = index">
            <img :src="slide.url" :alt="slide.name" :loading="index === 0 ? 'eager' : 'lazy'" decoding="async" />
          </button>
          <button type="button" class="photo-remove" :aria-label="`Удалить фото ${index + 1}`" :disabled="disabled" @click="removePhoto(index)"><Icon name="trash" :size="24" /></button>
        </div>
        <label class="photo-picker" :class="{ 'is-disabled': disabled, 'is-invalid': error || warning }">
          <Icon name="upload" :size="24" />
          <span>Загрузить</span>
          <input class="sr-only" type="file" accept="image/*" multiple :disabled="disabled" :aria-invalid="Boolean(error || warning)" :aria-describedby="error || warning ? 'sale-photo-error' : undefined" @change="pickFiles" />
        </label>
      </div>
    </div>
    <p v-if="!slides.length" class="photo-caption">Загрузите фото 4:3 в порядке выбора на устройстве</p>
    <p v-if="warning || error" id="sale-photo-error" class="photo-warning" role="alert">{{ warning || error }}</p>
    <AppModal :open="preview !== null" title="Фото товара" wide @close="preview = null">
      <img v-if="preview !== null && slides[preview]" class="photo-full" :src="slides[preview]!.url" :alt="slides[preview]!.name" />
      <template v-if="slides.length > 1" #footer>
        <div class="photo-preview-actions">
          <button type="button" class="btn btn-ghost" aria-label="Предыдущее фото" :disabled="!preview" @click="movePreview(-1)"><Icon name="chevron-left" /></button>
          <span>{{ (preview ?? 0) + 1 }}/{{ slides.length }}</span>
          <button type="button" class="btn btn-ghost" aria-label="Следующее фото" :disabled="preview === slides.length - 1" @click="movePreview(1)"><Icon name="chevron-right" /></button>
        </div>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import type { ListingPhoto } from '#shared/utils/editListing'

const files = defineModel<File[]>({ required: true })
const existing = defineModel<ListingPhoto[]>('existing', { default: () => [] })
const props = defineProps<{ disabled: boolean; pasteEnabled: boolean; error?: string }>()
const uploads = shallowRef<Array<{ url: string; name: string }>>([])
const slides = computed(() => [
  ...existing.value.map((photo, index) => ({ url: photo.url, name: `Фото товара ${index + 1}` })),
  ...uploads.value,
])
const current = ref(0)
const preview = ref<number | null>(null)
const warning = ref('')
const track = ref<HTMLElement>()

function addFiles(selection?: FileList | File[] | null) {
  if (!selection?.length || props.disabled) return
  const picked = [...selection]
  const valid = picked.filter(file => file.type.startsWith('image/') && file.size > 0 && file.size <= 10_000_000)
  if (slides.value.length + valid.length > 10 || !valid.length) {
    warning.value = 'Максимум 10 фото, не более 10 мб'
    return
  }
  const firstAdded = slides.value.length
  warning.value = picked.length === valid.length ? '' : 'Максимум 10 фото, не более 10 мб'
  uploads.value = [...uploads.value, ...valid.map(file => ({ name: file.name, url: URL.createObjectURL(file) }))]
  files.value = [...files.value, ...valid]
  nextTick(() => move(firstAdded, 'instant'))
}

function pickFiles(event: Event) {
  const input = event.target as HTMLInputElement
  addFiles(input.files)
  input.value = ''
}

function removePhoto(index: number) {
  if (index < existing.value.length) {
    existing.value = existing.value.filter((_, position) => position !== index)
  } else {
    const uploadIndex = index - existing.value.length
    const removed = uploads.value[uploadIndex]
    if (!removed) return
    URL.revokeObjectURL(removed.url)
    files.value = files.value.filter((_, position) => position !== uploadIndex)
    uploads.value = uploads.value.filter((_, position) => position !== uploadIndex)
  }
  warning.value = ''
  nextTick(() => move(Math.min(index, slides.value.length), 'instant'))
}

function pastePhoto(event: ClipboardEvent) {
  if (!props.pasteEnabled || props.disabled || preview.value !== null) return
  const image = [...(event.clipboardData?.items ?? [])].find(item => item.type.startsWith('image/'))?.getAsFile()
  if (!image) return
  addFiles([image])
}

function slideOffset(index: number) {
  return (track.value?.children[index] as HTMLElement | undefined)?.offsetLeft
}

function move(index: number, behavior: ScrollBehavior = 'smooth') {
  const next = Math.min(slides.value.length, Math.max(0, index))
  const left = slideOffset(next)
  if (left == null) return
  track.value?.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : behavior })
  current.value = next
}

function updateCurrent() {
  if (!track.value?.clientWidth) return
  const stride = slideOffset(1)
  current.value = stride ? Math.min(slides.value.length, Math.round(track.value.scrollLeft / stride)) : 0
}

function movePreview(by: number) {
  if (preview.value === null) return
  preview.value = Math.max(0, Math.min(slides.value.length - 1, preview.value + by))
  move(preview.value, 'instant')
}

onMounted(() => {
  uploads.value = files.value.map(file => ({ name: file.name, url: URL.createObjectURL(file) }))
  document.addEventListener('paste', pastePhoto)
})
onBeforeUnmount(() => {
  document.removeEventListener('paste', pastePhoto)
  for (const slide of uploads.value) URL.revokeObjectURL(slide.url)
})
</script>

<style scoped>
.photo-slider { position: relative; }
.photo-track { position: relative; display: flex; gap: 16px; overflow: auto hidden; scroll-snap-type: x mandatory; scrollbar-width: none; }
.photo-track::-webkit-scrollbar { display: none; }
.sell-photo, .photo-picker { position: relative; flex: 0 0 100%; aspect-ratio: 4 / 3; overflow: hidden; scroll-snap-align: start; background: var(--gray-5); }
.photo-preview, .photo-preview img { width: 100%; height: 100%; }
.photo-preview img { object-fit: cover; }
.photo-picker { display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 4px; color: var(--brand); cursor: pointer; }
.photo-picker:focus-within { outline: 2px solid var(--brand); outline-offset: -2px; }
.photo-picker.is-invalid { outline: 2px solid var(--red); outline-offset: -2px; }
.photo-picker.is-disabled { cursor: default; }
.photo-count, .photo-remove, .photo-arrow { position: absolute; z-index: 1; display: grid; place-items: center; border-radius: 999px; background: var(--bg-primary); }
.photo-count { top: 16px; right: 16px; min-width: 35px; height: 24px; padding: 2px 8px; font-size: 12px; font-weight: 600; }
.photo-remove { right: 16px; bottom: 16px; width: 36px; height: 36px; color: var(--gray-3); }
.photo-arrow { display: none; }
.photo-caption { margin-top: 8px; color: var(--gray-2); font-size: 12px; text-align: center; }
.photo-warning { margin-top: 8px; color: var(--red); }
.photo-full { width: 100%; max-height: 65dvh; object-fit: contain; }
.photo-preview-actions { display: flex; align-items: center; justify-content: space-between; }
@media (min-width: 720px) {
  .photo-count { top: 20px; right: 20px; min-width: 46px; height: 32px; }
  .photo-remove { right: 20px; bottom: 20px; width: 46px; height: 46px; }
  .photo-caption { margin-top: 12px; }
}
@media (min-width: 1024px) {
  .photo-track { border-radius: 8px; }
  .photo-caption { text-align: left; }
  .photo-arrow { top: 50%; display: grid; width: 46px; height: 46px; transform: translateY(-50%); }
  .photo-arrow.previous { left: 20px; }
  .photo-arrow.next { right: 20px; }
  .photo-arrow:hover, .photo-remove:hover { background: var(--btn); color: #fff; }
}
</style>
