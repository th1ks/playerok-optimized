<template>
  <div class="container sell">
    <header class="sell-head">
      <button v-if="game && !createdSlug" type="button" aria-label="Назад" @click="back"><Icon name="arrow-left" :size="24" /></button>
      <h1 class="sell-title-desktop">{{ editor ? 'Страница товара' : titles[step] }}</h1>
      <h1 class="sell-title-mobile">{{ titles[step] }}</h1>
      <button type="button" class="sell-close" aria-label="Закрыть" @click="closeOpen = true"><Icon name="close" :size="24" /></button>
    </header>
    <div v-if="!createdSlug && !blocked && !accessError" class="sell-progress" aria-hidden="true">
      <span v-for="index in progressParts" :key="index" :class="{ complete: index <= completedParts }" />
    </div>

    <section v-if="!checking && (blocked || accessError)" class="sell-panel sell-status">
      <h2>{{ blocked || 'Не удалось проверить возможность продажи' }}</h2>
      <a v-if="reasons?.length" :href="officialSellUrl" class="btn btn-primary">Продолжить на Playerok</a>
      <button v-else type="button" class="btn btn-primary" @click="checkAccess">Повторить</button>
    </section>

    <section v-else-if="createdSlug" class="sell-panel sell-status">
      <h2>Товар сохранён</h2>
      <NuxtLink :to="`/products/${createdSlug}`" class="btn btn-primary" replace>Открыть товар</NuxtLink>
    </section>

    <section v-else-if="checking || !game" class="sell-picker">
      <div class="sell-search">
        <Icon name="search" :size="24" />
        <input ref="searchInput" v-model.trim="search" type="search" aria-label="Поиск игр и приложений" placeholder="Поиск игр и приложений" :disabled="checking" />
        <button v-if="search" type="button" aria-label="Очистить поиск" @click="search = ''; searchInput?.focus()"><Icon name="close" :size="20" /></button>
      </div>
      <div v-if="!search" class="sell-types" aria-label="Тип раздела">
        <button v-for="type in gameTypes" :key="type.id" type="button" class="sell-type" :disabled="checking" :aria-pressed="gameType === type.id" @click="gameType = gameType === type.id ? '' : type.id">
          <img :src="`/images/emojis/${type.icon}.png`" width="18" height="18" alt="" />
          <span>{{ type.name }}</span>
          <span v-if="typeCounts[type.id] != null" class="sell-type-count">{{ typeCounts[type.id] }}</span>
        </button>
      </div>
      <div v-if="!checking" class="sell-reduced">
        <span id="sell-reduced-label" @click="reducedCommission = !reducedCommission">Сниженная комиссия</span>
        <span class="sell-fee-badge">10%</span>
        <UiSwitch v-model="reducedCommission" aria-labelledby="sell-reduced-label" />
      </div>
      <div v-else class="skeleton sell-reduced-skeleton" aria-hidden="true" />
      <p v-if="error && !checking" class="sell-error" role="alert">{{ error }} <button type="button" @click="loadGames(Boolean(cursor && games.length))">Повторить</button></p>
      <p v-else-if="!checking && !loading && !games.length">Разделы не найдены</p>
      <ul class="sell-games" :class="{ 'sell-games-reduced': hasLoadedGames ? displayedReducedCommission : reducedCommission }" :aria-busy="checking || loading">
        <li v-for="entry in checking ? [] : games" :key="entry.category?.id || entry.id">
          <button type="button" @click="chooseGame(entry.id, entry.category?.id)">
            <template v-if="entry.category">
              <span class="sell-reduced-logo">
                <PImg v-if="entry.logo?.url" :src="imgSize(entry.logo.url, 80)" width="40" height="40" />
                <small v-if="reducedFee(entry.category)" class="sell-fee-badge">{{ reducedFee(entry.category) }}%</small>
              </span>
              <span class="sell-reduced-labels">
                <strong>{{ entry.name }}</strong>
                <span>{{ entry.category.name }}</span>
              </span>
            </template>
            <template v-else>
              <PImg v-if="entry.logo?.url" :src="imgSize(entry.logo.url, 160)" width="80" height="80" class="sell-game-logo" />
              <span>{{ entry.name }}</span>
            </template>
          </button>
        </li>
        <li v-for="index in pickerSkeletons" :key="`sell-skeleton-${index}`" class="sell-game-skeleton" aria-hidden="true">
          <span class="skeleton sell-game-logo" />
          <span v-if="reducedCommission" class="sell-reduced-labels">
            <span class="skeleton sell-game-skeleton-label" />
            <span class="skeleton sell-game-skeleton-label" />
          </span>
          <span v-else class="skeleton sell-game-skeleton-label" />
        </li>
      </ul>
      <div v-if="cursor && !checking" ref="gamesEnd" class="sell-games-end" aria-hidden="true" />
    </section>

    <template v-else>
      <div class="sell-game" :class="{ 'sell-chooser': !editor }">
        <PImg v-if="game.logo?.url" :src="imgSize(game.logo.url, 80)" width="40" height="40" class="sell-choice-logo" eager />
        <div><strong>{{ game.name }}</strong><p v-if="category">{{ category.name }}</p></div>
        <span v-if="(method?.stockType ?? category?.stockType ?? 'MULTIPLE') === 'MULTIPLE'" class="sell-stock" title="Неограниченное количество"><Icon name="infinity" :size="20" /></span>
      </div>
      <section v-if="step === 'category' || step === 'method'" class="sell-chooser sell-choice">
        <label v-for="entry in step === 'category' ? game.categories : methods" :key="entry.id" class="sell-choice-row">
          <span class="sell-choice-name">
            {{ entry.name }}
            <small v-if="reducedFee(entry)" class="sell-fee-badge">{{ reducedFee(entry) }}%</small>
          </span>
          <input v-if="step === 'category'" v-model="categoryId" class="sell-radio-input" type="radio" name="category" :value="entry.id" />
          <input v-else v-model="methodId" class="sell-radio-input" type="radio" name="delivery" :value="entry.id" />
          <span class="sell-radio" aria-hidden="true" />
        </label>
        <button type="button" class="btn btn-primary sell-next" :disabled="detailsLoading || (step === 'category' ? !categoryId : !methodId)" @click="advance">Далее</button>
        <p v-if="error" class="sell-error" role="alert">
          {{ error }}
          <button type="button" class="c-brand" @click="step === 'method' ? loadFields() : loadCategory()">Повторить</button>
        </p>
      </section>

      <form v-else-if="editor" ref="editorForm" class="sell-editor" novalidate @submit.prevent="submitForm">
        <section class="sell-attachments sell-form-part" :class="{ current: step === 'photos' }">
          <SellPhotoUpload v-model="photos" :error="photoError" :disabled="saving" :paste-enabled="step === 'photos' || desktopEditor" />
        </section>

        <div class="sell-editor-main">
          <fieldset v-if="optionGroups.length" class="sell-fields sell-form-part" :class="{ current: step === 'attributes' }" :disabled="saving">
            <h2>Характеристики</h2>
            <div class="sell-options">
              <fieldset
                v-for="group in optionGroups"
                :key="group.name"
                class="sell-option-group"
                :class="{ 'sell-option-range': group.type === 'RANGE' }"
                :aria-invalid="attributeErrors.has(group.name) || undefined"
              >
                <template v-if="group.type === 'RANGE' || group.type === 'SWITCH'">
                  <label v-for="option in group.choices" :key="option.id" :class="group.type === 'RANGE' ? 'sell-field' : 'sell-toggle'">
                    <template v-if="option.type === 'RANGE'">
                      <span class="sell-option-title">{{ group.name }}</span>
                      <input v-model.number="attributes[option.field]" type="number" step="1" :min="option.valueRangeLimit?.min ?? undefined" :max="option.valueRangeLimit?.max ?? undefined" :placeholder="rangePlaceholder(option)" required :aria-invalid="Boolean(rangeErrors[option.field])" :aria-describedby="rangeErrors[option.field] ? `sale-option-error-${option.id}` : undefined" @input="touchedRanges.add(option.field)" @blur="touchedRanges.add(option.field)" />
                      <small v-if="rangeErrors[option.field]" :id="`sale-option-error-${option.id}`" class="sell-field-error" role="alert">{{ rangeErrors[option.field] }}</small>
                    </template>
                    <template v-else>
                      <span>{{ option.label }}</span>
                      <input v-model="attributes[option.field]" type="checkbox" />
                    </template>
                  </label>
                </template>
                <template v-else>
                  <legend class="sell-option-title">{{ group.name }}{{ group.choices[0]?.multiple ? ' (можно выбрать несколько)' : '' }}</legend>
                  <div class="sell-option-choices">
                    <label v-for="option in group.choices" :key="option.id" class="sell-option" :class="{ multi: option.multiple }">
                      <input
                        v-model="attributes[option.field]"
                        :type="option.multiple ? 'checkbox' : 'radio'"
                        :name="`attributes.${option.field}`"
                        :value="option.value"
                        class="sr-only"
                        @change="touchedGroups.add(group.name)"
                      />
                      <span>{{ option.label }}</span>
                    </label>
                  </div>
                  <p v-if="attributeErrors.has(group.name)" class="sell-option-error" role="alert">Выберите характеристику</p>
                </template>
              </fieldset>
            </div>
          </fieldset>
          <section class="sell-fields sell-form-part" :class="{ current: step === 'text' }">
            <h2>Описание</h2>
            <div class="sell-field">
              <ItemDescriptionEditor v-model="description" label="Описание товара" :disabled="saving" :invalid="Boolean(saleErrors.description)"
                :described-by="saleErrors.description ? 'sale-description-error' : undefined"
                @input="editSaleField('description')" @blur="touchedSaleFields.add('description')" />
              <small v-if="saleErrors.description" id="sale-description-error" class="sell-field-error" role="alert">{{ saleErrors.description }}</small>
            </div>
          </section>
          <fieldset class="sell-fields sell-form-part" :class="{ current: step === 'data' }" :disabled="saving">
            <h2>Данные товара</h2>
            <div v-if="method" class="sell-method"><strong>📦 Способ передачи</strong><p>{{ method.name }}</p><p v-if="method.description" class="sell-caption">{{ method.description }}</p></div>
            <template v-if="dataFields.length">
              <label v-for="field in dataFields" :key="field.id" class="sell-field">
                <span class="sr-only">{{ field.label }}</span>
                <textarea v-if="field.inputType === 'TEXTAREA'" v-model.trim="delivery[field.id]" rows="3" :placeholder="field.label" :required="field.required" :aria-invalid="Boolean(deliveryErrors[field.id])" :aria-describedby="deliveryErrors[field.id] ? `sale-data-error-${field.id}` : undefined" @input="editDeliveryField(field.id)" @blur="touchedData.add(field.id)" />
                <input v-else v-model.trim="delivery[field.id]" :placeholder="field.label" :type="field.hidden ? 'password' : 'text'" autocomplete="off" :required="field.required" :aria-invalid="Boolean(deliveryErrors[field.id])" :aria-describedby="deliveryErrors[field.id] ? `sale-data-error-${field.id}` : undefined" @input="editDeliveryField(field.id)" @blur="touchedData.add(field.id)" />
                <small v-if="deliveryErrors[field.id]" :id="`sale-data-error-${field.id}`" class="sell-field-error" role="alert">{{ deliveryErrors[field.id] }}</small>
              </label>
            </template>
            <label v-else class="sell-field">
              <span class="sr-only">Данные товара</span>
              <textarea v-model.trim="comment" rows="4" placeholder="Данные товара (логин, пароль, код, инструкция, комментарий, информация и др.)" required :aria-invalid="Boolean(commentError)" :aria-describedby="commentError ? 'sale-comment-error' : undefined" @input="touchedData.add('comment')" @blur="touchedData.add('comment')" />
              <small v-if="commentError" id="sale-comment-error" class="sell-field-error" role="alert">{{ commentError }}</small>
            </label>
            <p class="sell-caption">Данные товара будут доступны покупателю после оплаты</p>
            <button type="button" class="sell-protected" @click="protectedOpen = true">🔒 Данные защищены</button>
            <section v-if="obtainingFields.length" class="sell-guide sell-guide-obtaining">
              <div>
                <h3>📦 Покупатель укажет после оплаты</h3>
                <p class="sell-caption">Данные необходимые для выполнения заказа</p>
              </div>
              <ul class="sell-points">
                <li v-for="field in obtainingFields" :key="field.id">{{ field.label }}</li>
              </ul>
            </section>
            <section v-if="formReady" class="sell-guide">
              <h3>ℹ️ Инструкция после продажи</h3>
              <ul class="sell-points">
                <li v-for="entry in sellerInstructions" :key="entry.id">{{ entry.text }}</li>
              </ul>
              <div v-if="method?.instructionForSeller" class="sell-method-note">
                <p :class="{ 'is-truncated': !noteExpanded }">{{ method.instructionForSeller }}</p>
                <button type="button" class="c-brand" :aria-expanded="noteExpanded" @click="noteExpanded = !noteExpanded">{{ noteExpanded ? 'Свернуть' : 'Показать ещё' }}</button>
              </div>
            </section>
          </fieldset>
        </div>

        <div class="sell-aside">
          <div class="sell-form-part sell-fields" :class="{ current: step === 'price' }">
            <div class="sell-price">
              <label class="sell-field"><span>Цена товара</span><input v-model.number="price" type="number" :min="minimumPrice" max="100000" step="any" placeholder="₽" required :disabled="saving" :aria-invalid="Boolean(saleErrors.price && !editingIncome)" :aria-describedby="saleErrors.price ? 'sale-price-error' : undefined" @input="editingIncome = false; editSaleField('price')" @blur="touchedSaleFields.add('price')" /></label>
              <span aria-hidden="true">→</span>
              <label class="sell-field"><span>Доход</span><input :value="price ? Math.floor(price * (100 - fee) / 100) : ''" inputmode="numeric" placeholder="₽" :disabled="saving" :aria-invalid="Boolean(saleErrors.price && editingIncome)" :aria-describedby="saleErrors.price ? 'sale-price-error' : undefined" @input="changeIncome" /></label>
            </div>
            <p class="sell-caption">Комиссия {{ fee }}%</p>
            <p v-if="saleErrors.price" id="sale-price-error" class="sell-field-error" role="alert">{{ saleErrors.price }}</p>
          </div>
          <div class="sell-form-part" :class="{ current: step === 'text' }">
            <input v-model.trim="name" aria-label="Название товара" placeholder="Название товара" required :disabled="saving" :aria-invalid="Boolean(saleErrors.name)" :aria-describedby="saleErrors.name ? 'sale-name-error' : undefined" @input="editSaleField('name')" @blur="touchedSaleFields.add('name')" />
            <p v-if="saleErrors.name" id="sale-name-error" class="sell-field-error" role="alert">{{ saleErrors.name }}</p>
          </div>
          <button type="submit" class="btn btn-primary sell-desktop-save" :disabled="!canAdvanceEditor">{{ saving ? 'Сохраняем…' : 'Сохранить' }}</button>
        </div>
        <button type="submit" class="btn btn-primary sell-mobile-next" :disabled="!canAdvanceEditor">
          {{ saving ? 'Сохраняем…' : step === 'data' ? 'Сохранить' : 'Далее' }}
        </button>
        <p v-if="error" class="sell-error" role="alert">{{ error }}</p>
        <p v-else-if="detailsLoading" role="status">Загружаем параметры категории…</p>
      </form>
    </template>
    <AppModal :open="closeOpen" title="Завершить выставление?" @close="closeOpen = false">
      <p>Данные не будут сохранены</p>
      <template #footer>
        <button type="button" class="btn" @click="closeOpen = false">Отменить</button>
        <NuxtLink to="/seller" class="btn btn-primary">Завершить</NuxtLink>
      </template>
    </AppModal>
    <SellerConditionsModal :open="termsOpen" title="Условия продажи" :conditions="sellerTerms" @close="navigateTo('/seller')" @accept="confirmSaleTerms" />
    <SellerConditionsModal
      :open="Boolean(conditionScope)"
      :title="conditionScope === 'method' ? 'Условия способа передачи' : 'Условия категории'"
      :conditions="pendingConditions"
      :busy="acceptingConditions"
      :error="conditionError"
      @close="conditionScope = null"
      @accept="confirmConditions"
    />
    <AppModal :open="protectedOpen" title="Данные защищены" @close="protectedOpen = false">
      <p>Данные шифруются на стороне Playerok. Продавец получит данные после оплаты, чтобы выполнить заказ</p>
      <template #footer><button type="button" class="btn btn-primary" @click="protectedOpen = false">Понятно, спасибо</button></template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import SellPhotoUpload from '~/components/SellPhotoUpload.vue'
import SellerConditionsModal from '~/components/SellerConditionsModal.vue'
import UiSwitch from '~/components/UiSwitch.vue'
import { sellerTerms } from '~/composables/useSellerAccess'
import { validateSaleFields, type SaleField, type SaleFieldErrors } from '#shared/utils/saleFields'
definePageMeta({
  layout: 'sell',
  middleware: (to) => {
    if (!useCookie('pl_token').value) return navigateTo({ path: '/profile/auth', query: { returnUrl: to.fullPath } })
  },
})
useSeoMeta({ title: 'Выставить товар на Playerok', robots: 'noindex' })

interface Game { id: string; name: string; logo?: { url: string }; category?: Category }
interface Category { id: string; name: string; stockType?: string; feeMultiplier?: number | null; obtainingTypeWithMinimalFee?: { feeMultiplier?: number | null } | null; props?: { minTestimonialsForSeller?: number } }
interface Agreement { id: string; description: string; iconType?: string }
interface Method extends Category { description?: string; instructionForSeller?: string; agreements?: Agreement[] }
interface Field { id: string; label: string; inputType: string; required: boolean; hidden: boolean; validationRules?: { minLength?: number; maxLength?: number; regExp?: string | null } }
interface Option { id: string; group: string; label: string; field: string; type: string; value: string; multiple: boolean; valueRangeLimit?: { min?: number; max?: number } }
interface Connection<T> { edges: Array<{ node: T }>; pageInfo: { hasNextPage: boolean; endCursor: string } }
interface CreatedItem { id: string; slug: string; user?: { id: string }; comment?: unknown; dataFields?: unknown }

const route = useRoute()
const { gql } = useApi()
const { show: showErrorToast } = useErrorToast()
const pickerRetry = useReadRetry('sell-catalog')
pickerRetry.refreshWhenReady(() => { if (!game.value) return loadGames() })
const { viewer, load } = useViewer()
const sellerAccess = useSellerAccess()
const gameTypes = [
  { id: 'GAME', name: 'Игры', icon: 'Gamepad' },
  { id: 'MOBILE_GAME', name: 'Мобильные игры', icon: 'MobilePhone' },
  { id: 'APPLICATION', name: 'Приложения', icon: 'Apps' },
]
const search = ref('')
const searchInput = ref<HTMLInputElement>()
const gameType = ref('')
const typeCounts = shallowRef<Record<string, number>>({})
const reducedCommission = ref(false)
const games = shallowRef<Game[]>([])
const hasLoadedGames = ref(false)
const displayedReducedCommission = ref(false)
const cursor = ref('')
const gamesEnd = ref<HTMLElement>()
const game = shallowRef<(Game & { categories: Category[] }) | null>(null)
const categoryId = ref('')
const methodId = ref('')
const methods = shallowRef<Method[]>([])
const categoryAgreements = shallowRef<Agreement[]>([])
const options = shallowRef<Option[]>([])
const dataFields = shallowRef<Field[]>([])
const obtainingFields = shallowRef<Field[]>([])
const instructions = shallowRef<Array<{ id: string; text: string }>>([])
const defaultInstructions = [
  'Удержание средств: средства удерживаются на стороне площадки для безопасности сделки.',
  'Выполнение заказа: просмотрите чат вашей сделки и выполните заказ. У вас есть 24 часа чтобы предоставить товар. Нажмите кнопку “Я выполнил” в том случае, если товар был предоставлен покупателю. После нажатия, сделка перейдет на этап подтверждения покупателем.',
  'Проверка товара: если все в порядке, покупатель подтвердит получение. В ином случае, после выполнения заказа Playerok автоматически подтвердит получение по истечению таймера на странице сделки.',
  'Решение проблемы: помогите покупателю, если у него возникла проблема с получением товара. Если покупатель сообщит о проблеме — администрация вмешается в сделку. Сделка не завершится, пока проблема не будет решена.',
  'Завершение сделки: после подтверждения получения вам будет перечислена оплата. Для безопасности сделки средства будут находиться 🔒 В Заморозке. Их можно использовать только для оплаты Премиум-статусов. Через 48 часов средства размораживаются и доступны к выплате.',
].map((text, index) => ({ id: `fallback-${index}`, text }))
const sellerInstructions = computed(() => instructions.value.length ? instructions.value : defaultInstructions)
const readyFor = ref('')
const loading = ref(false)
const detailsLoading = ref(false)
const checking = ref(true)
const pickerSkeletons = computed(() => checking.value || (loading.value && !hasLoadedGames.value) ? 24 : 0)
const accessError = ref(false)
const reasons = ref<string[] | null>(null)
const error = ref('')
const saving = ref(false)
const name = ref('')
const description = ref('')
const price = ref<number | ''>('')
const editingIncome = ref(false)
const touchedSaleFields = reactive(new Set<SaleField>())
const serverSaleErrors = ref<SaleFieldErrors>({})
const comment = ref('')
const delivery = ref<Record<string, string>>({})
const touchedData = reactive(new Set<string>())
const serverDeliveryErrors = ref<Record<string, string>>({})
const attributes = ref<Record<string, unknown>>({})
const touchedGroups = reactive(new Set<string>())
const touchedRanges = reactive(new Set<string>())
const acceptedIds = ref(new Set<string>())
const photos = shallowRef<File[]>([])
const photosTouched = ref(false)
const desktopEditor = ref(false)
const createdSlug = ref('')
const steps = ['game', 'category', 'method', 'attributes', 'photos', 'text', 'price', 'data'] as const
type Step = typeof steps[number]
const step = ref<Step>('game')
const editorForm = ref<HTMLFormElement>()
const closeOpen = ref(false)
const termsOpen = ref(false)
const conditionScope = ref<'category' | 'method' | null>(null)
const acceptingConditions = ref(false)
const conditionError = ref('')
const protectedOpen = ref(false)
const noteExpanded = ref(false)
const titles = computed<Record<Step, string>>(() => ({
  game: 'Выберите раздел товаров',
  category: 'Выберите категорию',
  method: 'Способ передачи',
  attributes: 'Характеристики',
  photos: `Фото ${photos.value.length}/10`,
  text: 'О товаре',
  price: 'Цена',
  data: 'Данные товара',
}))
const editor = computed(() => (['attributes', 'photos', 'text', 'price', 'data'] as Step[]).includes(step.value))
const progressParts = computed(() => {
  if (!desktopEditor.value) return steps.length
  return editor.value && optionGroups.value.length ? 10 : 9
})
const completedParts = computed(() => {
  if (!desktopEditor.value || !editor.value) return steps.indexOf(step.value) + 1
  const completed = [photos.value.length > 0, typeof price.value === 'number', name.value.length >= 10, !saleValidation.value.description, Boolean(comment.value || Object.values(delivery.value).some(Boolean))]
  if (optionGroups.value.length) completed.push(Object.values(attributes.value).every(value => value !== '' && (!Array.isArray(value) || value.length > 0)))
  return 4 + completed.filter(Boolean).length
})

const category = computed(() => game.value?.categories.find(entry => entry.id === categoryId.value))
const method = computed(() => methods.value.find(entry => entry.id === methodId.value))
const pendingConditions = computed(() => (conditionScope.value === 'method' ? method.value?.agreements ?? [] : categoryAgreements.value)
  .filter(entry => !acceptedIds.value.has(entry.id)))
const optionGroups = computed(() => {
  const groups = new Map<string, { name: string; type: string; choices: Option[] }>()
  for (const option of options.value) {
    const name = option.group || option.label
    const group = groups.get(name)
    if (group) group.choices.push(option)
    else groups.set(name, { name, type: option.type, choices: [option] })
  }
  return [...groups.values()]
})
const detailsKey = computed(() => `${categoryId.value}:${methodId.value}`)
const formReady = computed(() => Boolean(category.value && !detailsLoading.value && readyFor.value === detailsKey.value))
const minimumPrice = computed(() => viewer.value?.role === 'OFFICIAL_SELLER' ? 10 : 90)
const saleValidation = computed(() => ({
  ...validateSaleFields({ gameCategoryId: categoryId.value, name: name.value, description: description.value, price: price.value }, minimumPrice.value),
  ...serverSaleErrors.value,
}))
const saleErrors = computed(() => ({
  name: touchedSaleFields.has('name') || serverSaleErrors.value.name ? saleValidation.value.name : undefined,
  description: touchedSaleFields.has('description') || serverSaleErrors.value.description ? saleValidation.value.description : undefined,
  price: touchedSaleFields.has('price') || serverSaleErrors.value.price ? saleValidation.value.price : undefined,
}))
const optionValidation = computed(validateOptions)
const rangeErrors = computed(() => Object.fromEntries(Object.entries(optionValidation.value.ranges).filter(([field]) => touchedRanges.has(field))))
const attributeErrors = computed(() => new Set([...optionValidation.value.groups].filter(group => touchedGroups.has(group))))
const deliveryValidation = computed(() => {
  const errors = { ...serverDeliveryErrors.value }
  for (const field of dataFields.value) {
    const message = dataValueError(delivery.value[field.id] ?? '', field)
    if (message) errors[field.id] = message
  }
  return errors
})
const deliveryErrors = computed(() => Object.fromEntries(Object.entries(deliveryValidation.value)
  .filter(([id]) => touchedData.has(id) || serverDeliveryErrors.value[id])))
const commentValidation = computed(() => dataFields.value.length ? '' : dataValueError(comment.value))
const commentError = computed(() => touchedData.has('comment') ? commentValidation.value : '')
const photoError = computed(() => photosTouched.value && !photos.value.length ? 'Добавьте фото товара' : '')
const stepValidity = computed<Partial<Record<Step, boolean>>>(() => ({
  attributes: !optionValidation.value.groups.size && !Object.keys(optionValidation.value.ranges).length,
  photos: photos.value.length > 0,
  text: !saleValidation.value.name && !saleValidation.value.description,
  price: !saleValidation.value.price,
  data: !commentValidation.value && !Object.keys(deliveryValidation.value).length,
}))
const canAdvanceEditor = computed(() => {
  if (saving.value || !formReady.value) return false
  if (desktopEditor.value || step.value === 'data') {
    return !saleValidation.value.gameCategoryId && Object.values(stepValidity.value).every(Boolean)
  }
  return stepValidity.value[step.value] === true
})
const fee = computed(() => Math.round((method.value?.feeMultiplier ?? category.value?.feeMultiplier ?? .2) * 100))
const blocked = computed(() => {
  if (reasons.value?.includes('EMAIL_DOMAIN_NOT_WHITELISTED')) return 'Недопустимый домен почты'
  if (reasons.value?.includes('PHONE_NOT_VERIFIED')) return 'Подтвердите номер телефона'
  return reasons.value?.length ? 'Продажа недоступна для этого аккаунта' : ''
})
const officialSellUrl = computed(() => `https://playerok.com${route.fullPath}`)
const presetId = (value: unknown) => typeof value === 'string' && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value) ? value : ''
const message = (cause: unknown, fallback: string) => {
  const failure = cause as { data?: { statusMessage?: string }; message?: string }
  return failure?.data?.statusMessage || failure?.message || fallback
}

let searchTimer: ReturnType<typeof setTimeout> | undefined
let gamesRequest: AbortController | undefined
let gamesVersion = 0
let gameVersion = 0
let categoryVersion = 0
let fieldVersion = 0
let gamesObserver: IntersectionObserver | undefined

async function checkAccess() {
  checking.value = true
  accessError.value = false
  const gameId = presetId(route.query.gameId)
  if (!gameId && !game.value && !games.value.length && !loading.value) {
    void loadGames()
    void loadTypeCounts()
  }
  try {
    const account = await load()
    if (!account) throw new Error('Проверка продавца недоступна')
    const eligibility = await sellerAccess.check(account.id)
    reasons.value = eligibility.publishBlockReasons
    if (reasons.value.every(reason => reason === 'PHONE_NOT_VERIFIED') && sellerAccess.needsTerms(account)) {
      termsOpen.value = true
      return
    }
    if (!reasons.value.length && gameId && !game.value) await startForm()
  } catch {
    accessError.value = true
  } finally {
    checking.value = false
  }
}

async function startForm() {
  const gameId = presetId(route.query.gameId)
  if (gameId && !game.value) await chooseGame(gameId, presetId(route.query.gameCategoryId))
  else if (!game.value && !games.value.length && !loading.value && !error.value) {
    void loadGames()
    void loadTypeCounts()
  }
}

function confirmSaleTerms() {
  if (!viewer.value) return
  sellerAccess.acceptTerms(viewer.value.id)
  termsOpen.value = false
  if (!reasons.value?.length) void startForm()
}

async function loadGames(append = false) {
  if (append && (!cursor.value || loading.value)) return
  clearTimeout(searchTimer)
  gamesRequest?.abort()
  const request = new AbortController()
  gamesRequest = request
  const version = ++gamesVersion
  const previousCursor = append ? cursor.value : ''
  if (!append) cursor.value = ''
  const reduced = reducedCommission.value
  loading.value = true
  error.value = ''
  try {
    const pagination = { first: reduced ? 20 : 24, ...(append ? { after: previousCursor } : {}) }
    let nodes: Game[]
    let pageInfo: Connection<Game>['pageInfo']
    if (reduced) {
      const { gameCategories } = await gql<{ gameCategories: Connection<{ game: Game; gameCategory: Category }> }>('extendedGameCategories', {
        pagination,
        filter: { feeMultiplierIn: [.1], ...(search.value ? { gameName: search.value } : gameType.value ? { gameType: gameType.value } : {}) },
      }, pickerRetry.onResponse, request.signal)
      nodes = gameCategories.edges.map(({ node }) => ({ ...node.game, category: node.gameCategory }))
      pageInfo = gameCategories.pageInfo
    } else {
      const { games: result } = await gql<{ games: Connection<Game> }>('SellGames', {
        filter: search.value ? { name: search.value } : gameType.value ? { type: gameType.value } : {},
        pagination,
      }, pickerRetry.onResponse, request.signal)
      nodes = result.edges.map(({ node }) => node)
      pageInfo = result.pageInfo
    }
    if (version !== gamesVersion) return
    const seen = new Set(games.value.map(entry => entry.category?.id ?? entry.id))
    games.value = append ? [...games.value, ...nodes.filter(entry => !seen.has(entry.category?.id ?? entry.id))] : nodes
    displayedReducedCommission.value = reduced
    hasLoadedGames.value = true
    cursor.value = pageInfo.hasNextPage && pageInfo.endCursor !== previousCursor ? pageInfo.endCursor : ''
  } catch (cause) {
    if (version === gamesVersion) error.value = message(cause, 'Не удалось загрузить разделы')
  } finally {
    if (version === gamesVersion) {
      gamesRequest = undefined
      loading.value = false
    }
  }
}

async function loadTypeCounts() {
  if (Object.keys(typeCounts.value).length) return
  const counts = await Promise.all(gameTypes.map(async ({ id }) => {
    const result = await gql<{ countGames: number }>('countGames', { filter: { type: id } }).catch(() => null)
    return [id, result?.countGames] as const
  }))
  typeCounts.value = Object.fromEntries(counts.filter((entry): entry is readonly [string, number] => typeof entry[1] === 'number'))
}

function reducedFee(entry: Category) {
  const percent = Math.round(Math.min(entry.feeMultiplier ?? .2, entry.obtainingTypeWithMinimalFee?.feeMultiplier ?? .2) * 100)
  return percent < 20 ? percent : null
}

async function chooseGame(id: string, categoryPreset = '') {
  const version = ++gameVersion
  error.value = ''
  try {
    const result = await gql<{ game: (Game & { categories: Category[] }) | null }>('gameWithCategories', { id })
    if (version !== gameVersion) return
    if (!result.game) throw new Error('Раздел недоступен')
    game.value = result.game
    step.value = 'category'
    categoryId.value = result.game.categories.some(entry => entry.id === categoryPreset) ? categoryPreset : ''
  } catch (cause) {
    if (version !== gameVersion) return
    if (!games.value.length) await loadGames()
    error.value = message(cause, 'Не удалось открыть раздел')
  }
}

function changeGame() {
  gameVersion++
  game.value = null
  step.value = 'game'
  categoryId.value = ''
  if (!games.value.length) void loadGames()
  void loadTypeCounts()
}

async function loadCategory() {
  const version = ++categoryVersion
  const id = categoryId.value
  readyFor.value = ''
  error.value = ''
  methods.value = []
  options.value = []
  categoryAgreements.value = []
  methodId.value = ''
  attributes.value = {}
  touchedGroups.clear()
  touchedRanges.clear()
  delete serverSaleErrors.value.gameCategoryId
  fieldVersion++
  detailsLoading.value = Boolean(id)
  if (!id) return
  const min = category.value?.props?.minTestimonialsForSeller ?? 0
  if ((viewer.value?.profile?.testimonialCounter ?? 0) < min) {
    error.value = `Для продажи в этой категории требуется не менее ${min} отзывов`
    detailsLoading.value = false
    return
  }
  try {
    const [a, b, c] = await Promise.all([
      gql<{ gameCategory: { options: Option[] } }>('gameCategoryOptions', { id }),
      gql<{ gameCategoryObtainingTypes: Connection<Method> }>('gameCategoryObtainingTypes', { pagination: { first: 24 }, filter: { gameCategoryId: id } }),
      gql<{ gameCategoryAgreements: Connection<Agreement> }>('gameCategoryAgreements', { pagination: { first: 20 }, filter: { gameCategoryId: id, userId: viewer.value?.id } }),
    ])
    if (version !== categoryVersion) return
    options.value = a.gameCategory.options ?? []
    methods.value = b.gameCategoryObtainingTypes.edges.map(({ node }) => node)
    categoryAgreements.value = c.gameCategoryAgreements.edges.map(({ node }) => node)
    for (const option of options.value) attributes.value[option.field] = option.multiple ? [] : option.type === 'SWITCH' ? false : ''
    if (!methods.value.length) await loadFields()
    else detailsLoading.value = false
  } catch (cause) {
    if (version !== categoryVersion) return
    error.value = message(cause, 'Не удалось загрузить параметры категории')
    detailsLoading.value = false
  }
}

async function loadFields() {
  const version = ++fieldVersion
  const key = detailsKey.value
  const filter = { gameCategoryId: categoryId.value, obtainingTypeId: methodId.value || null }
  readyFor.value = ''
  delivery.value = {}
  serverDeliveryErrors.value = {}
  comment.value = ''
  touchedData.clear()
  obtainingFields.value = []
  instructions.value = []
  noteExpanded.value = false
  detailsLoading.value = true
  error.value = ''
  try {
    const [fields, obtaining, guidance] = await Promise.all([
      gql<{ gameCategoryDataFields: Connection<Field> }>('gameCategoryDataFields', { pagination: { first: 24 }, filter: { ...filter, type: 'ITEM_DATA' } }),
      gql<{ gameCategoryDataFields: Connection<Field> }>('gameCategoryDataFields', { pagination: { first: 24 }, filter: { ...filter, type: 'OBTAINING_DATA' } }).catch(() => null),
      gql<{ gameCategoryInstructions: Connection<{ id: string; text: string }> }>('gameCategoryInstructions', { pagination: { first: 24 }, filter: { ...filter, type: 'FOR_SELLER' } }).catch(() => null),
    ])
    if (version !== fieldVersion || key !== detailsKey.value) return
    dataFields.value = fields.gameCategoryDataFields.edges.map(({ node }) => node)
    obtainingFields.value = obtaining?.gameCategoryDataFields.edges.map(({ node }) => node) ?? []
    instructions.value = guidance?.gameCategoryInstructions.edges.map(({ node }) => node) ?? []
    readyFor.value = key
  } catch (cause) {
    if (version === fieldVersion) error.value = message(cause, 'Не удалось загрузить данные товара')
  } finally {
    if (version === fieldVersion) detailsLoading.value = false
  }
}

function changeIncome(event: Event) {
  const value = Number((event.target as HTMLInputElement).value.replace(/\D/g, ''))
  price.value = value ? Math.ceil(value * 100 / (100 - fee.value)) : ''
  editingIncome.value = true
  editSaleField('price')
}

function go(next: Step) {
  step.value = next
  window.scrollTo(0, 0)
}

function enterEditor() {
  if (!formReady.value) return
  go(optionGroups.value.length ? 'attributes' : 'photos')
}

function advance() {
  const scope = step.value === 'method' ? 'method' : 'category'
  const conditions = scope === 'method' ? method.value?.agreements ?? [] : categoryAgreements.value
  if (conditions.some(entry => !acceptedIds.value.has(entry.id))) {
    conditionError.value = ''
    conditionScope.value = scope
  } else if (scope === 'category' && methods.value.length) go('method')
  else enterEditor()
}

function back() {
  if (step.value === 'category') return changeGame()
  if (step.value === 'method') return go('category')
  if (matchMedia('(min-width: 1024px)').matches) return go(methods.value.length ? 'method' : 'category')
  const previous: Partial<Record<Step, Step>> = {
    attributes: methods.value.length ? 'method' : 'category',
    photos: optionGroups.value.length ? 'attributes' : methods.value.length ? 'method' : 'category',
    text: 'photos',
    price: 'text',
    data: 'price',
  }
  go(previous[step.value] ?? 'category')
}

function rangePlaceholder(option: Option) {
  const min = option.valueRangeLimit?.min
  const max = option.valueRangeLimit?.max
  if (min != null && max != null) return `от ${min} до ${max}`
  if (min != null) return `от ${min}`
  return max != null ? `до ${max}` : ''
}

function validateOptions() {
  const groups = new Set<string>()
  const ranges: Record<string, string> = {}
  for (const group of optionGroups.value) {
    if (group.type === 'SWITCH') continue
    if (group.type === 'RANGE') {
      for (const option of group.choices) {
        const value = attributes.value[option.field]
        const { min, max } = option.valueRangeLimit ?? {}
        if (value === '' || value == null) ranges[option.field] = 'Обязательное поле'
        else if (typeof value !== 'number' || !Number.isInteger(value)) ranges[option.field] = 'Введите целое число'
        else if ((min != null && value < min) || (max != null && value > max)) {
          ranges[option.field] = `Введите число ${rangePlaceholder(option)}`
        }
      }
      continue
    }
    const fields = new Set(group.choices.map(option => option.field))
    for (const field of fields) {
      const value = attributes.value[field]
      if (!group.choices.some(option => option.field === field && (Array.isArray(value) ? value.includes(option.value) : value === option.value))) {
        groups.add(group.name)
      }
    }
  }
  return { groups, ranges }
}

function dataValueError(value: string, field?: Field) {
  if (!value) return !field || field.required ? 'Обязательное поле' : ''
  const { minLength, maxLength, regExp } = field?.validationRules ?? {}
  const min = minLength ?? 2
  const max = maxLength ?? 2048
  if (value.length < min) return `Введите данные товара от ${min} символов`
  if (value.length > max) return `Введите данные товара до ${max} символов`
  if (regExp) {
    try {
      if (!new RegExp(regExp).test(value)) return 'Некорректный формат'
    } catch {
      // The server can validate patterns that JavaScript does not support.
    }
  }
  return ''
}

function editSaleField(field: SaleField) {
  touchedSaleFields.add(field)
  delete serverSaleErrors.value[field]
}

function editDeliveryField(id: string) {
  touchedData.add(id)
  delete serverDeliveryErrors.value[id]
}

function focusInvalidField() {
  nextTick(() => {
    const inputs = editorForm.value?.querySelectorAll<HTMLElement>('input[aria-invalid=true], textarea[aria-invalid=true], [contenteditable][aria-invalid=true], fieldset[aria-invalid=true] input')
    Array.from(inputs ?? []).find(input => input.getClientRects().length)?.focus()
  })
}

function submitForm() {
  if (!canAdvanceEditor.value) return
  if (!desktopEditor.value && step.value !== 'data') {
    go(steps[steps.indexOf(step.value) + 1]!)
    return
  }
  void save()
}

async function confirmConditions() {
  const account = viewer.value
  const scope = conditionScope.value
  if (!account || !scope || acceptingConditions.value) return
  const selected = pendingConditions.value
  const agreement = [...selected].sort((a, b) => b.id.localeCompare(a.id))[0]
  if (!agreement) return
  acceptingConditions.value = true
  conditionError.value = ''
  try {
    const result = await gql<{ acceptGameCategoryAgreement?: { id: string } }>('acceptGameCategoryAgreement', { input: { agreementId: agreement.id, userId: account.id } })
    if (!result?.acceptGameCategoryAgreement?.id) throw new Error('Не удалось принять условия')
    for (const entry of selected) acceptedIds.value.add(entry.id)
    if (conditionScope.value !== scope) return
    conditionScope.value = null
    advance()
  } catch (cause) {
    conditionError.value = message(cause, 'Не удалось принять условия')
  } finally {
    acceptingConditions.value = false
  }
}

async function save() {
  if (saving.value || createdSlug.value || !formReady.value || !viewer.value) return
  saving.value = true
  error.value = ''
  try {
    const itemDataFields = dataFields.value
      .filter(field => delivery.value[field.id])
      .map(field => ({ fieldId: field.id, value: delivery.value[field.id] }))
    const input = {
      gameCategoryId: categoryId.value,
      obtainingTypeId: methodId.value || null,
      name: name.value,
      description: description.value,
      price: price.value,
      attributes: attributes.value,
      ...(dataFields.value.length ? { dataFields: itemDataFields } : { comment: comment.value }),
    }
    const body = new FormData()
    body.set('input', JSON.stringify(input))
    for (const photo of photos.value) body.append('photos', photo)
    const result = await $fetch<{ data?: { createItem: CreatedItem }; errors?: Array<{ message: string }> }>('/api/seller/create-item', {
      method: 'POST', body, retry: 0, timeout: 55_000,
    })
    if (!result.data?.createItem?.id) {
      for (const { message } of result.errors ?? []) {
        const fieldIndex = message.match(/at "input\.dataFields\[(\d+)\]\.value"/)?.[1]
        const field = fieldIndex !== undefined && itemDataFields[Number(fieldIndex)]
        if (field) serverDeliveryErrors.value[field.fieldId] = 'Проверьте значение поля'
      }
      if (Object.keys(serverDeliveryErrors.value).length) {
        focusInvalidField()
        return
      }
      const message = result.errors?.[0]?.message
      throw new Error(message && !message.startsWith('Variable "$input"') ? message : 'Не удалось сохранить товар. Проверьте данные.')
    }
    const item = result.data.createItem
    createdSlug.value = item.slug
    rememberLoadedItem(item)
    await navigateTo(`/products/${item.slug}`, { replace: true })
  } catch (cause) {
    const fields = (cause as { data?: { data?: { fields?: SaleFieldErrors } } })?.data?.data?.fields
    if (fields) {
      serverSaleErrors.value = fields
      if (fields.gameCategoryId) error.value = fields.gameCategoryId
      if (!desktopEditor.value && (fields.name || fields.description)) go('text')
      else if (!desktopEditor.value && fields.price) go('price')
      focusInvalidField()
    } else showErrorToast(message(cause, 'Не удалось сохранить товар'))
  } finally {
    saving.value = false
  }
}

watch([search, gameType, reducedCommission], () => {
  clearTimeout(searchTimer)
  gamesVersion++
  gamesRequest?.abort()
  gamesRequest = undefined
  cursor.value = ''
  loading.value = true
  error.value = ''
  searchTimer = setTimeout(() => void loadGames(), search.value ? 500 : 0)
})
watch([gamesEnd, loading], ([target, pending]) => {
  gamesObserver?.disconnect()
  if (!target || pending || error.value || !('IntersectionObserver' in window)) return
  gamesObserver = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting) && !error.value) void loadGames(true)
  }, { rootMargin: '600px 0px' })
  gamesObserver.observe(target)
}, { flush: 'post' })
watch(categoryId, () => void loadCategory())
watch(methodId, id => { if (id) void loadFields() })
watch(photos, () => { photosTouched.value = true })
let desktopQuery: MediaQueryList | undefined
const syncDesktop = () => { desktopEditor.value = desktopQuery?.matches ?? false }
onMounted(() => {
  desktopQuery = matchMedia('(min-width: 1024px)')
  syncDesktop()
  desktopQuery.addEventListener('change', syncDesktop)
  void checkAccess()
})
onBeforeUnmount(() => {
  clearTimeout(searchTimer)
  gamesRequest?.abort()
  gamesVersion++
  gameVersion++
  categoryVersion++
  fieldVersion++
  gamesObserver?.disconnect()
  desktopQuery?.removeEventListener('change', syncDesktop)
})
</script>

<style scoped>
.sell { padding-bottom: 24px; }
.sell-head { position: relative; display: flex; align-items: center; justify-content: center; min-height: 64px; }
.sell-head button { position: absolute; left: 0; display: grid; width: 40px; height: 40px; place-items: center; border-radius: 8px; }
.sell-head button:hover { background: var(--bg-tertiary); }
.sell-head .sell-close { right: 0; left: auto; }
.sell-head h1 { font-size: 16px; line-height: 24px; }
.sell-title-desktop, .sell-desktop-save { display: none; }
.sell-progress { display: flex; height: 6px; margin-bottom: 16px; overflow: hidden; border-radius: 999px; background: var(--gray-4); }
.sell-progress span { flex: 1; }
.sell-progress .complete { background: var(--btn); }
.sell h2 { font-size: 20px; line-height: 28px; }
.sell-status, .sell-picker, .sell-fields { display: grid; gap: 16px; }
.sell-panel { min-width: 0; margin: 0; padding: 20px; border: 0; border-radius: 16px; background: var(--bg-secondary); }
.sell-status { max-width: 620px; justify-items: start; }
.sell-field { display: grid; gap: 8px; }
.sell-field > span { font-size: 14px; font-weight: 600; }
.sell-editor :is(input:not([type=checkbox], [type=radio], [type=file]), textarea, select) {
  width: 100%; min-width: 0; padding: 12px 16px; border: 1px solid transparent;
  border-radius: 8px; background: var(--bg-tertiary); color: var(--text-primary);
}
.sell-editor textarea { resize: vertical; }
.sell-field input[type=checkbox], .sell-choice input { accent-color: var(--brand); }
.sell-options { display: flex; flex-wrap: wrap; gap: 20px 16px; }
.sell-option-group { flex: 0 0 100%; }
.sell-option-range { flex-basis: calc(50% - 8px); }
.sell-option-title, .sell-field > .sell-option-title {
  color: var(--gray-2);
  font-size: 12px;
  line-height: 18px;
  font-weight: 400;
}
.sell-option-choices { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.sell-option { position: relative; }
.sell-option > span {
  display: flex;
  align-items: center;
  height: 36px;
  padding-inline: 16px;
  border-radius: 80px;
  background: var(--gray-5);
  color: var(--text-primary);
  font-size: 14px;
  line-height: 20px;
  cursor: pointer;
  user-select: none;
}
.sell-option.multi > span { border-radius: 8px; }
.sell-option input:focus-visible + span { outline: 2px solid var(--brand); outline-offset: 2px; }
.sell-option input:checked + span { background: var(--btn); color: #fff; font-weight: 600; }
.sell-option-group[aria-invalid=true] .sell-option > span { box-shadow: inset 0 0 0 1px var(--red); }
.sell-option-error { margin-top: 8px; color: var(--red); font-size: 14px; }
.sell-toggle { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-block: 8px; }
.sell-types { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; }
.sell-type { display: flex; flex: 0 0 auto; align-items: center; gap: 5.5px; height: 40px; padding-inline: 20px; border-radius: 80px; white-space: nowrap; background: var(--gray-5); }
.sell-type[aria-pressed=true] { color: #fff; background: var(--btn); font-weight: 600; }
.sell-type-count { margin-left: 1px; color: var(--gray-2); font-size: 14px; }
.sell-type[aria-pressed=true] .sell-type-count { color: inherit; }
.sell-reduced { display: flex; align-items: center; gap: 6px; font-size: 14px; }
.sell-reduced .sw { margin-left: 10px; }
.sell-fee-badge { display: inline-flex; min-width: 41px; height: 26px; align-items: center; justify-content: center; padding-inline: 7px; border-radius: 8px; background: #64c896; color: #073820; font-size: 12px; font-weight: 400; white-space: nowrap; }
.sell-search { display: flex; align-items: center; gap: 12px; max-width: 449px; min-height: 40px; padding: 7px 12px; border-radius: 8px; background: var(--gray-5); color: var(--text-tertiary); }
.sell-search input { width: 100%; padding: 0; color: var(--text-primary); border: 0; background: transparent; }
.sell-search input::placeholder { color: var(--gray-2); }
.sell-search input::-webkit-search-cancel-button { display: none; }
.sell-games-end { height: 1px; }
.sell-game-skeleton { display: grid; align-content: start; justify-items: center; gap: 8px; }
.sell-game-skeleton-label { width: 64px; max-width: 90%; height: 14px; border-radius: 6px; }
.sell-reduced-skeleton { width: 140px; height: 28px; }
.sell-games { display: grid; grid-template-columns: repeat(4, minmax(60px, 1fr)); gap: 16px; }
.sell-games button { display: grid; align-content: start; justify-items: center; gap: 8px; width: 100%; font-size: 14px; }
.sell-game-logo { width: 80px; height: 80px; border-radius: 20%; }
.sell-games-reduced { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 20px; }
.sell-games-reduced button,
.sell-games-reduced .sell-game-skeleton {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  justify-items: stretch;
  gap: 8px;
  padding-top: 16px;
  text-align: left;
}
.sell-games-reduced button:focus-visible { outline-offset: -1px; }
.sell-reduced-logo,
.sell-games-reduced .sell-game-logo {
  width: 36px;
  height: 36px;
  border-radius: 8px;
}
.sell-reduced-logo { position: relative; background: var(--bg-tertiary); }
.sell-reduced-logo .sell-fee-badge {
  position: absolute;
  top: -12px;
  right: -6px;
  min-width: 32px;
  height: 22px;
  border: 1px solid var(--bg-primary);
}
.sell-reduced-labels { display: grid; gap: 2px; min-width: 0; overflow: hidden; white-space: nowrap; line-height: 18px; }
.sell-reduced-labels strong { font-weight: 600; }
.sell-reduced-labels > span { font-size: 12px; }
.sell-reduced-labels .sell-game-skeleton-label { width: 96px; height: 12px; }
.sell-reduced-labels .sell-game-skeleton-label:last-child { width: 56px; }
.sell-game { display: flex; align-items: center; gap: 8px; min-height: 36px; margin-bottom: 4px; }
.sell-game p { color: var(--text-tertiary); font-size: 14px; }
.sell-choice-logo { width: 36px; height: 36px; border-radius: 8px; }
.sell-stock { display: grid; width: 22px; height: 22px; place-items: center; border-radius: 6px; background: #512300; color: #ff881f; }
.sell-stock .icon { width: 16px; height: 16px; }
.sell-choice { display: grid; align-content: start; }
.sell-choice-row { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 49px; padding-block: 12px; border-bottom: 1px solid var(--gray-5); cursor: pointer; }
.sell-choice-name { display: flex; align-items: center; gap: 6px; }
.sell-radio-input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.sell-radio { flex: none; width: 24px; height: 24px; border-radius: 50%; background: var(--gray-4); }
.sell-radio-input:checked + .sell-radio { background: var(--btn) url('/images/icons/Check.svg') center / 16px no-repeat; }
.sell-radio-input:focus-visible + .sell-radio { outline: 2px solid var(--brand); outline-offset: 3px; }
.sell-next { width: 100%; margin-top: 20px; }
.sell-next:disabled { background: var(--btn); color: #fff; cursor: default; }
.sell-editor { display: flex; flex-direction: column; gap: 16px; min-width: 0; min-height: calc(100dvh - 180px); }
.sell-editor-main, .sell-aside { display: contents; }
.sell-editor fieldset { margin: 0; padding: 0; border: 0; min-width: 0; }
.sell-aside > .sell-form-part:nth-child(2) { order: -1; }
.sell-mobile-next { margin-top: auto; order: 2; }
.sell-price { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: end; gap: 10px; }
.sell-price > span { align-self: end; padding-bottom: 12px; color: var(--text-tertiary); }
.sell-method { display: grid; gap: 2px; padding: 12px 16px; border-radius: 8px; background: var(--bg-secondary); }
.sell-protected { justify-self: start; color: var(--text-secondary); font-size: 14px; }
.sell-protected:hover { color: var(--brand); }
.sell-guide { display: grid; gap: 16px; }
.sell-guide h3 { font-size: 20px; line-height: 28px; }
.sell-guide-obtaining p { margin-top: 8px; }
.sell-points { display: grid; gap: 4px; }
.sell-points li { display: grid; grid-template-columns: 16px minmax(0, 1fr); column-gap: 8px; font-size: 16px; line-height: 24px; }
.sell-points li::before {
  content: '';
  width: 6px;
  height: 6px;
  margin-top: 9px;
  justify-self: center;
  border-radius: 50%;
  background: var(--btn);
}
.sell-method-note { display: grid; gap: 8px; justify-items: start; white-space: pre-line; }
.sell-method-note .is-truncated { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 5; overflow: hidden; }
.sell-caption { color: var(--text-secondary); font-size: 14px; }
.sell-error { color: var(--red); }
.sell-field-error { color: var(--red); font-size: 14px; }
.sell-editor [aria-invalid=true]:is(input, textarea) { border-color: var(--red); }
.sell-aside > .sell-form-part > .sell-field-error { margin-top: 6px; }
@media (max-width: 1023px) {
  .sell-form-part:not(.current), .sell-editor-main h2 { display: none; }
}
@media (min-width: 720px) {
  .sell-head { min-height: 84px; }
  .sell-head h1 { font-size: 18px; line-height: 28px; }
  .sell-types { gap: 12px; }
  .sell-type { height: 52px; padding-inline: 28px; font-size: 18px; line-height: 28px; }
  .sell-type-count { margin-left: 2px; font-size: 16px; }
  .sell-reduced { font-size: 16px; }
  .sell-reduced-skeleton { height: 32px; }
  .sell-fee-badge { height: 28px; }
  .sell-search { min-height: 52px; font-size: 18px; padding-inline: 16px; }
  .sell-game { gap: 12px; min-height: 40px; }
  .sell-choice-logo { width: 40px; height: 40px; }
  .sell-stock { width: 28px; height: 28px; border-radius: 8px; }
  .sell-stock .icon { width: 20px; height: 20px; }
  .sell-choice-row { min-height: 65px; padding-block: 16px; font-size: 18px; line-height: 28px; }
  .sell-radio { width: 32px; height: 32px; }
  .sell-radio-input:checked + .sell-radio { background-size: 20px; }
  .sell-games { grid-template-columns: repeat(6, minmax(80px, 1fr)); gap: 20px; }
  .sell-games-reduced { grid-template-columns: repeat(4, minmax(0, 1fr)); row-gap: 5px; }
  .sell-games-reduced button,
  .sell-games-reduced .sell-game-skeleton { gap: 12px; padding-top: 24px; }
  .sell-reduced-logo,
  .sell-games-reduced .sell-game-logo { width: 40px; height: 40px; }
  .sell-reduced-logo .sell-fee-badge { top: -16px; right: -8px; min-width: 42px; height: 28px; }
  .sell-reduced-labels { font-size: 16px; line-height: 20px; }
  .sell-reduced-labels > span { font-size: 14px; line-height: 18px; }
  .sell-options { gap: 24px 20px; }
  .sell-option-range { flex-basis: calc(50% - 10px); }
  .sell-option-choices { gap: 12px; margin-top: 16px; }
  .sell-option > span { height: 44px; padding-inline: 20px; }
  .sell-guide { gap: 20px; }
  .sell-guide h3 { font-size: 22px; line-height: 32px; }
  .sell-guide-obtaining p { margin-top: 12px; }
  .sell-points { gap: 6px; }
  .sell-points li { column-gap: 12px; font-size: 18px; line-height: 28px; }
  .sell-points li::before { width: 8px; height: 8px; margin-top: 10px; }
}
@media (min-width: 1024px) {
  .sell { padding-bottom: 80px; }
  .sell-head { min-height: 56px; justify-content: flex-start; gap: 20px; margin-bottom: 10px; }
  .sell-head button { position: static; }
  .sell-head .sell-close, .sell-title-mobile, .sell-mobile-next { display: none; }
  .sell-title-desktop { display: block; }
  .sell-progress { margin-bottom: 20px; }
  .sell-search { width: 412px; padding-block: 12px; }
  .sell-reduced { margin-top: 16px; }
  .sell-reduced-skeleton { margin-top: 16px; }
  .sell-type:hover { background: var(--gray-4); }
  .sell-type[aria-pressed=true]:hover { background: var(--btn-hover); }
  .sell-games { grid-template-columns: repeat(auto-fill, minmax(87px, 1fr)); }
  .sell-games-reduced { grid-template-columns: repeat(auto-fill, minmax(148px, 1fr)); margin-top: 8px; }
  .sell-chooser { width: 398px; }
  .sell-editor { display: grid; grid-template: "slider aside" auto "details aside" auto / minmax(0, 1fr) 398px; gap: 40px 20px; margin-top: 24px; align-items: start; }
  .sell-attachments { grid-area: slider; min-width: 0; }
  .sell-editor-main { display: grid; grid-area: details; gap: 40px; }
  .sell-option:hover > span { background: var(--gray-4); }
  .sell-option input:checked + span { background: var(--btn); }
  .sell-guide { margin-top: 16px; }
  .sell-aside { display: flex; grid-area: aside; flex-direction: column; gap: 32px; position: sticky; top: 24px; }
  .sell-aside > .sell-form-part:nth-child(2) { order: 0; }
  .sell-desktop-save { display: inline-flex; }
  .sell-error { grid-column: 1 / -1; }
}
@media (min-width: 1440px) {
  .sell-search { width: 449px; }
  .sell-games-reduced { grid-template-columns: repeat(auto-fill, minmax(155px, 1fr)); }
  .sell-chooser { width: 638px; }
  .sell-editor { grid-template-columns: minmax(0, 1fr) 441px; column-gap: 84px; }
  .sell-option-range { flex-basis: calc(25% - 15px); }
}
</style>
