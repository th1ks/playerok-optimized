<template>
  <div class="container listing-edit">
    <header class="edit-header">
      <NuxtLink :to="productLink" class="edit-back" aria-label="Назад к товару"><Icon name="arrow-left" :size="24" /></NuxtLink>
      <h1>Редактировать</h1>
      <button v-if="item" type="button" class="edit-delete" :disabled="saving" @click="removeOpen = true">Удалить</button>
    </header>

    <form v-if="item" class="edit-form" novalidate @submit.prevent="save">
      <div class="edit-category">
        <img v-if="item.game?.logo?.url" :src="imgSize(item.game.logo.url, 80, 80)" alt="" width="40" height="40" />
        <div><strong>{{ item.game?.name }}</strong><p>{{ item.category.name }}</p></div>
      </div>
      <fieldset class="edit-grid" :disabled="saving">
        <SellPhotoUpload v-model="files" v-model:existing="photos" class="edit-gallery" :disabled="saving" paste-enabled :error="errors.photos" />
        <aside class="edit-summary">
          <div class="edit-prices">
            <label v-if="official" class="edit-field edit-price-input">
              <span>Цена товара</span>
              <input v-model.number="rawPrice" type="number" inputmode="decimal" :aria-invalid="!!errors.rawPrice" />
              <small v-if="errors.rawPrice">{{ errors.rawPrice }}</small>
            </label>
            <div v-else class="edit-amount">
              <span>Цена товара</span>
              <strong :class="{ 'edit-crossed': discount > 0 }">{{ formatPrice(basePrice) }}</strong>
            </div>
            <label v-if="maxDiscountPrice > minPrice || price !== ''" class="edit-field edit-price-input">
              <span>По скидке</span>
              <input v-model.number="price" type="number" inputmode="decimal" placeholder="₽" :aria-invalid="!!errors.price" />
              <small v-if="errors.price">{{ errors.price }}</small>
              <b v-else-if="discount" class="edit-discount">−{{ discount }}%</b>
            </label>
            <div v-if="!errors.price && !errors.rawPrice" class="edit-amount">
              <span>Доход</span>
              <strong class="edit-income">{{ formatPrice(income) }}</strong>
            </div>
          </div>
          <p v-if="!official" class="edit-fee">Платеж {{ Math.round(fee * 100) }}%</p>
          <label class="edit-field edit-title">
            <input v-model="name" placeholder="Название товара" aria-label="Название товара" maxlength="72" :aria-invalid="!!errors.name" />
            <small v-if="errors.name">{{ errors.name }}</small>
          </label>
          <div class="edit-actions edit-actions-desktop">
            <button type="submit" class="btn btn-primary edit-save" :disabled="!canSave">{{ saving ? 'Сохраняем…' : 'Сохранить' }}</button>
            <p v-if="saveError" class="edit-error" role="alert">{{ saveError }}</p>
          </div>
        </aside>
        <div class="edit-main">
          <section v-if="groups.length" class="edit-fields">
            <h2>Характеристики</h2>
            <fieldset v-for="group in groups" :key="group.field" class="edit-option">
              <legend>{{ group.group }}</legend>
              <template v-if="group.type === 'RANGE'">
                <input v-model.number="attributes[group.field]" type="number" step="1" :aria-label="group.group"
                  :min="group.valueRangeLimit?.min" :max="group.valueRangeLimit?.max" :aria-invalid="!!errors[group.field]" />
                <small v-if="errors[group.field]">{{ errors[group.field] }}</small>
              </template>
              <label v-else-if="group.type === 'SWITCH'" class="edit-switch">
                <UiSwitch v-model="attributes[group.field]" />
                <span>{{ group.label }}</span>
              </label>
              <div v-else class="edit-choices">
                <label v-for="choice in group.choices" :key="choice.id" class="edit-choice">
                  <input v-model="attributes[group.field]" class="sr-only" :type="group.multiple ? 'checkbox' : 'radio'" :name="group.field" :value="choice.value" />
                  <span>{{ choice.label }}</span>
                </label>
              </div>
            </fieldset>
          </section>
          <section class="edit-fields">
            <h2>Описание</h2>
            <div class="edit-field">
              <ItemDescriptionEditor v-model="description" label="Подробное описание" :disabled="saving" :invalid="!!errors.description"
                :described-by="errors.description ? 'edit-description-error' : undefined" />
              <small v-if="errors.description" id="edit-description-error">{{ errors.description }}</small>
            </div>
          </section>
          <section class="edit-fields">
            <h2>Данные товара</h2>
            <div v-if="item.obtainingType" class="edit-method">
              <div><img src="/images/emojis/box.png" alt="" width="20" height="20" /> <strong>Способ получения</strong></div>
              <p>{{ item.obtainingType.name }}</p>
              <p v-if="item.obtainingType.description" class="edit-note">{{ item.obtainingType.description }}</p>
            </div>
            <template v-if="fields.length">
              <label v-for="field in fields" :key="field.id" class="edit-field">
                <span>{{ field.label }}</span>
                <textarea v-if="field.inputType === 'TEXTAREA'" v-model="delivery[field.id]" rows="3" :aria-invalid="!!errors[field.id]" autocomplete="off" />
                <input v-else v-model="delivery[field.id]" :type="field.hidden ? 'password' : 'text'" :aria-invalid="!!errors[field.id]" autocomplete="off" />
                <small v-if="errors[field.id]">{{ errors[field.id] }}</small>
              </label>
            </template>
            <label v-else class="edit-field">
              <span class="sr-only">Данные товара</span>
              <textarea v-model="comment" rows="4" placeholder="Данные товара (логин, пароль, код, инструкция, комментарий, информация и др.)" autocomplete="off" />
            </label>
          </section>
          <section v-if="instructions.length" class="edit-fields">
            <h2>ℹ️ Инструкция после продажи</h2>
            <p v-for="instruction in instructions" :key="instruction" class="edit-instruction">{{ instruction }}</p>
          </section>
        </div>
        <div class="edit-actions edit-actions-mobile">
          <button type="submit" class="btn btn-primary edit-save" :disabled="!canSave">{{ saving ? 'Сохраняем…' : 'Сохранить' }}</button>
          <p v-if="saveError" class="edit-error" role="alert">{{ saveError }}</p>
        </div>
      </fieldset>
    </form>

    <div v-else-if="loadError" class="edit-field">
      <p role="alert">{{ loadError }}</p>
      <button v-if="canRetry" type="button" class="btn" @click="load">Повторить</button>
    </div>
    <div v-else class="edit-grid" aria-busy="true">
      <div class="skeleton edit-photo-skeleton" />
      <div class="edit-fields"><div class="skeleton edit-data-skeleton" /><div class="skeleton edit-data-skeleton" /></div>
    </div>
    <AppModal :open="removeOpen" title="Удалить товар?" @close="!removing && (removeOpen = false)">
      <div class="edit-remove-message">
        <p>Товар будет безвозвратно удалён</p>
        <p v-if="removeError" class="edit-error" role="alert">{{ removeError }}</p>
      </div>
      <template #footer>
        <div class="edit-remove-actions">
          <button type="button" class="btn" :disabled="removing" @click="removeOpen = false">Отменить</button>
          <button type="button" class="btn edit-remove-confirm" :disabled="removing" @click="removeItem">Удалить</button>
        </div>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { maxListingDiscountPrice, validateListingChanges, type EditableListing, type ListingChanges, type ListingField, type ListingOption, type ListingPhoto } from '#shared/utils/editListing'

definePageMeta({
  key: route => route.path,
  layout: 'sell',
  middleware: (to) => {
    if (!useCookie('pl_token').value) return navigateTo({ path: '/profile/auth', query: { returnUrl: to.fullPath } })
  },
})
useSeoMeta({ title: 'Редактировать товар', robots: 'noindex' })

const slug = String(useRoute().params.slug)
const productLink = `/products/${encodeURIComponent(slug)}`
const api = useApi()
const itemNav = useItemNav()
const { token } = useViewer()
const item = shallowRef<EditableListing>()
const name = ref('')
const description = ref('')
const price = ref<number | string>('')
const rawPrice = ref<number | string>('')
const attributes = ref<Record<string, any>>({})
const fields = shallowRef<ListingField[]>([])
const instructions = shallowRef<string[]>([])
const delivery = ref<Record<string, string>>({})
const comment = ref('')
const photos = ref<ListingPhoto[]>([])
const files = shallowRef<File[]>([])
const loadError = ref('')
const canRetry = ref(false)
const saving = ref(false)
const saveError = ref('')
const removeOpen = ref(false)
const removing = ref(false)
const removeError = ref('')

const official = computed(() => item.value?.sellerType === 'OFFICIAL')
const minPrice = computed(() => official.value ? 10 : 90)
const basePrice = computed(() => Number(official.value ? rawPrice.value : item.value?.rawPrice ?? item.value?.price ?? 0))
const maxDiscountPrice = computed(() => maxListingDiscountPrice(basePrice.value))
const effectivePrice = computed(() => price.value === '' ? basePrice.value : Number(price.value))
const discount = computed(() => discountPercent(effectivePrice.value, basePrice.value))
const fee = computed(() => item.value?.obtainingType?.feeMultiplier ?? item.value?.feeMultiplier ?? item.value?.category.feeMultiplier ?? .2)
const income = computed(() => Math.floor(effectivePrice.value * (1 - fee.value) + 1e-8))
const originalFields = computed(() => (item.value?.dataFields ?? []).filter(field => field.type === 'ITEM_DATA' || !field.type))
const groups = computed(() => {
  const grouped = new Map<string, ListingOption & { choices: ListingOption[] }>()
  for (const option of item.value?.category.options ?? []) {
    const group = grouped.get(option.field)
    if (group) group.choices.push(option)
    else grouped.set(option.field, { ...option, choices: [option] })
  }
  return [...grouped.values()]
})

const changes = computed<ListingChanges>(() => {
  const original = item.value
  if (!original) return {}
  const result: ListingChanges = {}
  if (name.value.trim() !== original.name) result.name = name.value.trim()
  if (description.value !== (original.description ?? '')) result.description = description.value
  if (effectivePrice.value !== original.price) result.price = effectivePrice.value
  if (official.value && rawPrice.value !== original.rawPrice) result.rawPrice = rawPrice.value === '' ? 0 : Number(rawPrice.value)
  if (JSON.stringify(attributes.value) !== JSON.stringify(original.attributes ?? {})) result.attributes = attributes.value
  if (fields.value.length) {
    const values = fields.value.map(field => ({ fieldId: field.id, value: delivery.value[field.id]?.trim() ?? '' }))
    const originalValues = new Map(originalFields.value.map(field => [field.id, field.value ?? '']))
    if (values.some(field => field.value !== (originalValues.get(field.fieldId) ?? ''))) {
      result.dataFields = values.filter(field => field.value || originalValues.get(field.fieldId))
    }
  } else if (comment.value.trim() !== (original.comment ?? '')) {
    result.comment = comment.value.trim()
  }
  const retained = new Set(photos.value.map(photo => photo.id))
  const removed = (original.attachments ?? []).filter(photo => !retained.has(photo.id)).map(photo => photo.id)
  if (removed.length) result.removedAttachments = removed
  return result
})
const dirty = computed(() => Object.keys(changes.value).length > 0 || files.value.length > 0)
const errors = computed(() => {
  if (!item.value) return {}
  const result = validateListingChanges(changes.value, item.value)
  if (changes.value.removedAttachments?.length && !photos.value.length && !files.value.length) result.photos = 'Оставьте хотя бы одно фото'
  if (changes.value.dataFields) {
    for (const field of fields.value) {
      if (field.required && !delivery.value[field.id]?.trim()) result[field.id] = 'Заполните это поле'
    }
  }
  for (const group of groups.value) {
    if (group.type !== 'RANGE' || !changes.value.attributes) continue
    const value = Number(attributes.value[group.field])
    const min = group.valueRangeLimit?.min ?? -Infinity
    const max = group.valueRangeLimit?.max ?? Infinity
    if (!Number.isInteger(value) || value < min || value > max) result[group.field] = 'Введите число в допустимом диапазоне'
  }
  return result
})
const canSave = computed(() => dirty.value && !Object.keys(errors.value).length && !saving.value && !removing.value)

async function load() {
  loadError.value = ''
  try {
    const listing = await $fetch<EditableListing>('/api/seller/editable-item', { query: { slug } })
    name.value = listing.name
    description.value = listing.description ?? ''
    rawPrice.value = listing.rawPrice ?? listing.price
    price.value = listing.price === rawPrice.value ? '' : listing.price
    attributes.value = { ...listing.attributes }
    photos.value = (listing.attachments ?? []).slice()
    comment.value = listing.comment ?? ''
    item.value = listing
    fields.value = originalFields.value
    delivery.value = Object.fromEntries(fields.value.map(field => [field.id, field.value ?? '']))
    void loadInstructions(listing)
  } catch (error: any) {
    const code = error.statusCode ?? error.data?.statusCode
    if (code === 401) {
      await navigateTo({ path: '/profile/auth', query: { returnUrl: `${productLink}/edit` } }, { replace: true })
      return
    }
    canRetry.value = ![403, 404].includes(code)
    loadError.value = error.data?.message || 'Не удалось загрузить товар'
  }
}

async function loadInstructions(listing: EditableListing) {
  const response = await api.gql<{ gameCategoryInstructions: { edges: { node: { text: string } }[] } }>(
    'gameCategoryInstructions', {
      pagination: { first: 24 },
      filter: { gameCategoryId: listing.category.id, obtainingTypeId: listing.obtainingType?.id ?? null, type: 'FOR_SELLER' },
    },
  ).catch(() => null)
  const fallback = listing.obtainingType?.instructionForSeller || listing.category.instructionForSeller
  const texts = response?.gameCategoryInstructions?.edges.map(({ node }) => node.text) ?? []
  instructions.value = texts.length ? texts : fallback ? [fallback] : []
}

onMounted(load)

async function save() {
  const previous = item.value
  if (!previous || !canSave.value) return
  saving.value = true
  saveError.value = ''
  try {
    const session = token.value
    const body = new FormData()
    body.set('input', JSON.stringify({ slug, changes: changes.value }))
    for (const file of files.value) body.append('photos', file)
    const updated = await $fetch<EditableListing>('/api/seller/update-item', { method: 'POST', body, retry: 0 })
    if (token.value !== session) return
    const updatedSlug = updated.slug || slug
    itemNav.applyEdit({ ...updated, slug: updatedSlug, user: updated.user ?? previous.user }, previous)
    await navigateTo(`/products/${encodeURIComponent(updatedSlug)}`, { replace: true })
  } catch (error: any) {
    saveError.value = Object.values(error.data?.data?.fields ?? {}).join(' · ') || error.data?.message || 'Не удалось сохранить товар'
  } finally {
    saving.value = false
  }
}

async function removeItem() {
  if (!removeOpen.value || removing.value || saving.value) return
  removing.value = true
  removeError.value = ''
  try {
    const { username, userId } = await $fetch('/api/seller/remove-item', { method: 'POST', body: { slug }, retry: 0 })
    forgetLoadedItem(slug, userId)
    clearProfileItemsCache()
    clearNuxtData(key => key === `item:${userId}:${slug}` || key.startsWith(`profile-items:${userId}:`))
    removeOpen.value = false
    await navigateTo(username ? `/profile/${encodeURIComponent(username)}/products` : '/profile', { replace: true })
  } catch (error: any) {
    removeError.value = error.data?.message || 'Не удалось удалить товар'
  } finally {
    removing.value = false
  }
}
</script>

<style scoped>
.edit-remove-message { text-align: center; }
.listing-edit { padding: 0 0 24px; }
.edit-header, .edit-category { display: flex; align-items: center; gap: 12px; padding-inline: var(--edit-gutter); }
.listing-edit { --edit-gutter: 16px; }
.edit-header { position: sticky; top: 0; z-index: 3; min-height: 56px; justify-content: center; background: var(--bg-primary); }
.edit-header h1 { padding-inline: 64px; font-size: 16px; line-height: 24px; }
.edit-back { position: absolute; left: var(--edit-gutter); display: grid; width: 32px; height: 40px; place-items: center; }
.edit-delete { position: absolute; right: var(--edit-gutter); padding-block: 8px; color: var(--red); font-size: 14px; }
.edit-category { margin: 4px 0 18px; font-size: 16px; }
.edit-category img { border-radius: 8px; }
.edit-category p, .edit-note { color: var(--text-secondary); font-size: 14px; line-height: 22px; }
.edit-main, .edit-summary, .edit-fields, .edit-field, .edit-actions { display: grid; min-width: 0; gap: 16px; }
.edit-main, .edit-summary { padding-inline: var(--edit-gutter); }
.edit-main { gap: 32px; padding-block: 20px 24px; }
.edit-summary { padding-top: 10px; grid-template-columns: minmax(0, 1fr); gap: 8px; }
.edit-gallery { min-width: 0; }
.edit-prices { display: flex; align-items: flex-start; gap: 16px; }
.edit-amount { display: grid; align-content: start; gap: 3px; flex: 1 1 75px; max-width: 100px; padding: 8px 0; }
.edit-amount span, .edit-price-input > span { color: var(--text-secondary); font-size: 12px; line-height: 18px; white-space: nowrap; }
.edit-amount strong { font-size: 18px; line-height: 28px; }
.edit-crossed { color: var(--text-secondary); text-decoration: line-through; }
.edit-price-input { position: relative; flex: 0 1 148px; }
.edit-price-input > span { position: absolute; z-index: 1; top: 8px; left: 12px; pointer-events: none; }
.edit-price-input input { min-height: 60px; padding: 27px 48px 9px 12px; font-weight: 700; appearance: textfield; }
.edit-price-input input::-webkit-inner-spin-button { appearance: none; }
.edit-discount { position: absolute; top: 24px; right: 8px; padding: 2px 6px; border-radius: 999px; background: var(--red); color: #fff; font-size: 12px; }
.edit-income { color: var(--green); }
.edit-fee { color: var(--text-secondary); font-size: 12px; line-height: 18px; }
.edit-title { margin-top: 12px; }
.edit-title input { min-height: 60px; }
.edit-method { display: grid; gap: 2px; padding: 12px 16px; border-radius: 8px; background: var(--bg-tertiary); }
.edit-method > div { display: flex; align-items: center; gap: 4px; }
.edit-instruction { line-height: 1.55; white-space: pre-line; }
.edit-grid, .edit-option { min-width: 0; border: 0; padding: 0; margin: 0; }
.edit-field { gap: 6px; }
.edit-fields h2 { font-size: 20px; line-height: 28px; }
.edit-field input, .edit-field textarea, .edit-option input[type=number] {
  width: 100%; min-width: 0; padding: 12px; border: 1px solid transparent; border-radius: 12px; background: var(--bg-tertiary); color: inherit;
}
.edit-field.edit-price-input input { padding: 27px 36px 9px 12px; }
.edit-field textarea { resize: vertical; }
.edit-field input[aria-invalid=true], .edit-field textarea[aria-invalid=true], .edit-option input[aria-invalid=true] { border-color: var(--red); }
.edit-field small, .edit-option small, .edit-error { color: var(--red); }
.edit-option legend { margin-bottom: 8px; }
.edit-choices { display: flex; flex-wrap: wrap; gap: 8px; }
.edit-choice span { display: block; padding: 8px 12px; border-radius: 8px; background: var(--bg-secondary); cursor: pointer; }
.edit-choice input:checked + span { background: var(--btn); color: white; }
.edit-choice input:focus-visible + span { outline: 2px solid var(--brand); }
.edit-switch { display: flex; align-items: center; gap: 8px; }
.edit-actions { gap: 8px; }
.edit-actions-desktop { display: none; }
.edit-actions-mobile { position: sticky; z-index: 2; bottom: 0; padding: 12px var(--edit-gutter) max(12px, env(safe-area-inset-bottom)); background: var(--bg-primary); }
.edit-save { width: 100%; }
.edit-remove-actions { display: flex; gap: 12px; }
.edit-remove-actions > button { flex: 1; }
.edit-remove-actions > .edit-remove-confirm { background: var(--red); color: #fff; }
.edit-photo-skeleton { aspect-ratio: 4 / 3; }
.edit-data-skeleton { min-height: 52px; }
@media (min-width: 720px) {
  .listing-edit { --edit-gutter: 20px; }
  .edit-category { margin-bottom: 20px; }
  .edit-main { gap: 40px; }
  .edit-fields { gap: 20px; }
  .edit-prices { gap: 20px; }
  .edit-price-input input, .edit-title input { min-height: 74px; }
  .edit-amount { padding-block: 11px; }
  .edit-price-input > span { top: 11px; left: 20px; }
  .edit-field.edit-price-input input { padding-left: 20px; }
  .edit-discount { top: 30px; }
}
@media (min-width: 1024px) {
  .listing-edit { padding-bottom: 80px; }
  .edit-header { position: static; justify-content: flex-start; min-height: 48px; margin-bottom: 20px; }
  .edit-header h1 { padding: 0; }
  .edit-back, .edit-delete { position: static; }
  .edit-delete { margin-left: auto; }
  .edit-category { margin-top: 0; }
  .edit-grid { display: grid; grid-template-columns: minmax(0, 1fr) 398px; column-gap: 84px; padding-inline: var(--edit-gutter); }
  .edit-gallery { grid-column: 1; grid-row: 1; margin-bottom: 32px; }
  .edit-summary { position: sticky; top: 0; grid-column: 2; grid-row: 1 / span 2; align-self: start; padding: 0; }
  .edit-main { grid-column: 1; grid-row: 2; padding: 0; }
  .edit-fields { gap: 24px; }
  .edit-title { margin-top: 24px; }
  .edit-actions-desktop { display: grid; margin-top: 24px; }
  .edit-actions-mobile { display: none; }
  .edit-price-input { flex-basis: 172px; }
}
@media (min-width: 1440px) {
  .edit-grid { grid-template-columns: minmax(0, 1fr) 449px; }
  .edit-gallery { margin-bottom: 52px; }
  .edit-main { gap: 52px; }
}
</style>
