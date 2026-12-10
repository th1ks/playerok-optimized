<template>
  <AppModal :open="open" :title="paymentStep ? 'Оплата размещения' : 'Вариант размещения'" :back="paymentStep && !pendingPayment" @close="close" @back="back">
    <p v-if="pendingPayment" class="priority-note">Оплата статуса ещё не завершена.</p>
    <template v-else-if="paymentStep">
      <div v-if="paymentLoading" class="priority-loading" aria-label="Загружаем способы оплаты">
        <span v-for="index in 3" :key="index" class="skeleton priority-skeleton" />
      </div>
      <fieldset v-else-if="providers.length" class="priority-providers" aria-label="Способ оплаты" :disabled="busy">
        <label v-for="provider in providers" :key="provider.id" class="priority-provider">
          <img v-if="providerIcons[provider.id]" :src="providerIcons[provider.id]" width="28" height="28" alt="" />
          <img v-else src="/images/icons/Wallet.png" width="28" height="28" alt="" />
          <span>{{ provider.name }}</span>
          <input v-model="providerId" type="radio" name="priority-payment" :value="provider.id" :disabled="!providerAvailable(provider)" />
        </label>
        <select v-if="paymentMethods.length" v-model="paymentMethodId" class="priority-input" aria-label="Платёжная система">
          <option v-for="method in paymentMethods" :key="method.id" :value="method.id">{{ method.name }}</option>
        </select>
        <label v-for="field in requiredPaymentFields" :key="field.key" class="priority-payment-field">
          <span>{{ field.label }}</span>
          <input v-model.trim="userData[field.key]" class="priority-input" :inputmode="field.inputMode" :autocomplete="field.autocomplete" />
        </label>
      </fieldset>
    </template>
    <template v-else-if="loading">
      <div class="priority-loading" aria-label="Загружаем статусы">
        <p class="priority-note" role="status">Загружаем варианты размещения…</p>
        <span v-for="index in 2" :key="index" class="skeleton priority-skeleton" />
      </div>
    </template>
    <template v-else-if="options.length">
      <div class="priority-services">
        <div class="priority-preview">
          <div class="priority-preview-image">
            <PImg v-if="image" :src="imgSize(image, 360)" :alt="item.name" width="80" height="60" />
            <Icon v-else name="eye-off-filled" :size="24" />
          </div>
          <div class="priority-preview-copy">
            <strong class="priority-preview-name">{{ item.name }}</strong>
            <strong class="priority-price">{{ formatPrice(item.price) }}</strong>
          </div>
        </div>
        <fieldset class="priority-options" aria-label="Статус товара" :disabled="busy">
          <div v-for="option in options" :key="option.id" class="priority-option">
            <div v-if="optionIsCurrent(option)" class="priority-option-head">
              <strong>{{ option.name }}</strong><span class="priority-current">Текущий статус</span>
            </div>
            <label v-else class="priority-option-label">
              <span class="priority-option-head">
                <strong :class="{ 'priority-premium': option.type === 'PREMIUM' }"><img v-if="option.type === 'PREMIUM'" src="/images/icons/Rocket.png" width="20" height="20" alt="" />{{ option.name }}</strong>
                <span class="priority-amount">
                  <del v-if="originalPrice(option) > option.price">{{ formatPrice(originalPrice(option)) }}</del>
                  <strong class="priority-price">{{ option.price ? formatPrice(option.price) : 'Бесплатно' }}</strong>
                  <input v-model="selectedId" type="radio" name="item-priority" :value="option.id" />
                </span>
              </span>
              <span class="priority-note">{{ option.type === 'PREMIUM' ? 'Приоритетный показ в каталоге' : 'Обычное размещение в каталоге' }}</span>
            </label>
          </div>
          <label v-if="item.status === 'DRAFT'" class="priority-option priority-option-head">
            Выставить позже
            <input v-model="selectedId" type="radio" name="item-priority" value="" />
          </label>
        </fieldset>
      </div>
    </template>
    <div v-if="error" class="priority-error" role="alert">
      <p>{{ error }}</p>
      <button v-if="!paymentStep && !options.length" type="button" class="c-brand" @click="loadOptions">Повторить</button>
      <button v-if="paymentStep && !providers.length && !pendingPayment" type="button" class="c-brand" @click="loadPayment">Повторить</button>
    </div>

    <template #footer>
      <a v-if="pendingPayment" :href="pendingPayment" class="btn btn-primary priority-action">Перейти к оплате</a>
      <div v-else-if="paymentStep && selected" class="priority-pay-footer">
        <div><strong>{{ formatPrice(selected.price) }}</strong><span class="priority-note priority-pay-service"><img v-if="selected.type === 'PREMIUM'" src="/images/icons/Rocket.png" width="20" height="20" alt="" />{{ selected.name }}</span></div>
        <button type="button" class="btn btn-primary" :disabled="!canPay" @click="applyStatus(true)">
          {{ busy ? 'Обновляем…' : 'Перейти к оплате' }}
        </button>
      </div>
      <button v-else-if="options.length" type="button" class="btn priority-action" :class="{ 'btn-primary': selected?.price }" :disabled="busy || loading || (!selected && item.status !== 'DRAFT')" @click="chooseService">
        {{ busy ? 'Обновляем…' : actionLabel }}
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
interface PriorityItem {
  id: string
  slug: string
  name: string
  status: string
  price: number
  rawPrice?: number
  priority?: string | null
  isAttachmentsForbidden?: boolean
  attachments?: { url: string }[]
  game?: { id: string; name: string; logo?: { url: string } }
  category?: { id: string; name: string }
  obtainingType?: { id: string } | null
  statusPayment?: { status: string; props?: { paymentURL?: string } } | null
  comment?: unknown
  dataFields?: unknown
}
interface Priority { id: string; name: string; type: string; price: number }
type PaymentDataKey = 'email' | 'phoneNumber' | 'eripAccountNumber'
interface PaymentMethod {
  id: string
  name: string
  limits?: { incoming?: { min?: number; max?: number } }
  props?: { requiredUserData?: Partial<Record<PaymentDataKey, boolean>> }
}
interface Provider extends PaymentMethod { paymentMethods?: PaymentMethod[] }

const props = defineProps<{ open: boolean; item: PriorityItem; relisting: boolean; pendingPayment: string }>()
const emit = defineEmits<{ close: []; updated: [item: Omit<PriorityItem, 'comment' | 'dataFields'>, previousId: string] }>()
const { gql } = useApi()
const { viewer, wallet, loadWallet } = useViewer()
const { methods, loadMethods } = useCheckoutMethods()
const { show: showErrorToast } = useErrorToast()
const options = shallowRef<Priority[]>([])
const originalPrices = shallowRef<Priority[]>([])
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const selectedId = ref('')
const selected = computed(() => options.value.find(option => option.id === selectedId.value))
const image = computed(() => props.item.isAttachmentsForbidden ? '' : props.item.attachments?.[0]?.url)
const actionLabel = computed(() => {
  const option = selected.value
  if (!option) return 'Выставить позже'
  if (!option.price) return 'Выставить бесплатно'
  const action = props.relisting ? 'Выставить' : props.item.priority === option.type ? 'Обновить' : 'Повысить до'
  return `${action} ${option.name} за ${formatPrice(option.price)}`
})
const paying = ref(false)
const paymentStep = computed(() => paying.value || Boolean(props.pendingPayment))
const paymentLoading = ref(false)
const providers = computed<Provider[]>(() => (methods.value.PREMIUM ?? []).filter(provider =>
  provider.id !== 'LOCAL' || providerAvailable(provider),
))
const providerId = ref('')
const paymentMethodId = ref('')
const userData = reactive<Record<PaymentDataKey, string>>({ email: '', phoneNumber: '', eripAccountNumber: '' })
const providerIcons: Record<string, string> = {
  SBP: '/images/icons/SBP.svg', BANK_CARD_RU: '/images/icons/card-ru.svg', BANK_CARD: '/images/icons/card.png',
  BANK_CARD_BY: '/images/icons/card-by.svg', CRYPTO: '/images/icons/Cryptocurrency.svg',
}
const activeProvider = computed(() => providers.value.find(provider => provider.id === providerId.value))
const paymentMethods = computed(() => activeProvider.value?.paymentMethods?.filter(withinLimit) ?? [])
const activeMethod = computed(() => paymentMethods.value.find(method => method.id === paymentMethodId.value))
const paymentFields = [
  { key: 'email', label: 'Электронная почта', inputMode: 'email', autocomplete: 'email' },
  { key: 'phoneNumber', label: 'Номер телефона', inputMode: 'tel', autocomplete: 'tel' },
  { key: 'eripAccountNumber', label: 'Номер счёта ЕРИП', inputMode: 'numeric', autocomplete: 'off' },
] as const
const requiredPaymentFields = computed(() => {
  const required = { ...activeProvider.value?.props?.requiredUserData, ...activeMethod.value?.props?.requiredUserData }
  return paymentFields.filter(field => required[field.key])
})
const canPay = computed(() => !busy.value && !paymentLoading.value && activeProvider.value &&
  providerAvailable(activeProvider.value) && (!paymentMethods.value.length || activeMethod.value) &&
  requiredPaymentFields.value.every(field => field.key === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userData.email) : Boolean(userData[field.key])))

function optionIsCurrent(option: Priority) {
  return !props.relisting && option.type === props.item.priority && option.price === 0
}

function originalPrice(option: Priority) {
  return originalPrices.value.find(entry => entry.type === option.type)?.price ?? 0
}

function withinLimit(option: PaymentMethod) {
  const price = selected.value?.price ?? 0
  const { min, max } = option.limits?.incoming ?? {}
  return (min == null || price >= min) && (max == null || price <= max)
}

function providerAvailable(provider: Provider) {
  if (provider.id === 'LOCAL') {
    const price = selected.value?.price ?? 0
    const balance = wallet.value
    return !!balance && Math.max(balance.frozen ? 0 : balance.available, balance.pendingIncome) >= price
  }
  return provider.paymentMethods?.length ? provider.paymentMethods.some(withinLimit) : withinLimit(provider)
}

let optionsVersion = 0
let paymentVersion = 0
async function loadOptions() {
  const version = ++optionsVersion
  const { id, rawPrice, price } = props.item
  const itemPrice = rawPrice ?? price
  loading.value = true
  error.value = ''
  try {
    const [result, original] = await Promise.all([
      gql<{ itemPriorityStatuses: Priority[] }>('itemPriorityStatuses', { price: itemPrice, itemId: id }),
      props.relisting ? null : gql<{ itemPriorityStatuses: Priority[] }>('itemPriorityStatuses', { price: itemPrice }).catch(() => null),
    ])
    if (version !== optionsVersion) return
    options.value = result.itemPriorityStatuses ?? []
    originalPrices.value = original?.itemPriorityStatuses ?? []
    if (!options.value.length) error.value = 'Варианты размещения недоступны'
    const previous = props.relisting && props.item.status !== 'DRAFT' && props.item.priority
    selectedId.value = (previous ? options.value.find(option => option.type === previous) :
      options.value.find(option => !optionIsCurrent(option)))?.id ?? ''
  } catch (cause) {
    if (version === optionsVersion) error.value = errorMessage(cause, 'Не удалось загрузить варианты размещения')
  } finally {
    if (version === optionsVersion) loading.value = false
  }
}

async function loadPayment() {
  const version = ++paymentVersion
  paymentLoading.value = true
  error.value = ''
  try {
    if (!methods.value.PREMIUM || !wallet.value) {
      await Promise.all([
        loadMethods('PREMIUM'),
        wallet.value ? null : loadWallet(),
      ])
    }
    if (version !== paymentVersion) return
    providerId.value = providers.value.find(providerAvailable)?.id ?? ''
    if (!providerId.value) error.value = 'Доступных способов оплаты нет'
  } catch (cause) {
    if (version === paymentVersion) error.value = errorMessage(cause, 'Не удалось загрузить способы оплаты')
  } finally {
    if (version === paymentVersion) paymentLoading.value = false
  }
}

function chooseService() {
  if (!selected.value) return close()
  if (selected.value.price === 0) return applyStatus(false)
  paying.value = true
  userData.email = viewer.value?.email ?? ''
  void loadPayment()
}

async function applyStatus(withPayment: boolean) {
  const option = selected.value
  const item = props.item
  if (!option || busy.value || (withPayment && !canPay.value)) return
  busy.value = true
  error.value = ''
  try {
    const { validateItemData } = await gql<{ validateItemData: boolean }>('validateItemData', {
      input: { itemId: item.id, obtainingTypeId: item.obtainingType?.id ?? null },
    })
    if (!validateItemData) {
      error.value = 'Проверьте данные товара перед размещением'
      return
    }
    const operation = props.relisting ? 'publishItem' : 'increaseItemPriorityStatus'
    const data = await gql<Record<string, PriorityItem | null>>(operation, { input: {
      itemId: item.id,
      priorityStatuses: [option.id],
      transactionProviderId: withPayment ? providerId.value : 'LOCAL',
      ...(withPayment && paymentMethodId.value ? { transactionProviderData: { paymentMethodId: paymentMethodId.value } } : {}),
      ...(withPayment && requiredPaymentFields.value.length ? {
        userData: Object.fromEntries(requiredPaymentFields.value.map(({ key }) => [key, userData[key]])),
      } : {}),
    } })
    const updated = data?.[operation]
    if (!updated?.id) throw new Error('Не удалось изменить статус товара')
    const { comment, dataFields, ...display } = updated
    if (withPayment && providerId.value === 'LOCAL') void loadWallet()
    emit('updated', display, item.id)
    emit('close')
    const payment = updated.statusPayment
    const url = payment?.props?.paymentURL
    if (payment?.status !== 'CONFIRMED' && url && /^https:\/\//i.test(url)) window.location.assign(url)
  } catch (cause) {
    showErrorToast(errorMessage(cause, 'Не удалось изменить статус товара'))
  } finally {
    busy.value = false
  }
}

function errorMessage(cause: unknown, fallback: string) {
  return cause instanceof Error && cause.message ? cause.message : fallback
}

function close() {
  if (!busy.value) emit('close')
}

function back() {
  if (busy.value) return
  paymentVersion++
  paying.value = false
  error.value = ''
}

watch(providerId, () => { paymentMethodId.value = paymentMethods.value[0]?.id ?? '' })
watch([() => props.open, () => props.item.id], ([open]) => {
  optionsVersion++
  paymentVersion++
  paying.value = false
  if (!open || props.pendingPayment) return
  options.value = []
  void loadOptions()
}, { immediate: true })
</script>

<style scoped>
.priority-services { display: grid; gap: 5px; background: var(--bg-secondary); }
.priority-preview { display: grid; grid-template-columns: 80px minmax(0, 1fr); align-items: center; gap: 12px; padding-bottom: 16px; background: var(--bg-primary); }
.priority-preview-copy { display: grid; gap: 4px; overflow-wrap: anywhere; }
.priority-preview-image { display: grid; place-items: center; width: 100%; aspect-ratio: 4 / 3; overflow: hidden; border-radius: 8px; background-color: var(--bg-tertiary); color: var(--text-tertiary); }
.priority-preview-name { font-size: 14px; }
.priority-options, .priority-loading { display: grid; gap: 5px; }
.priority-loading { gap: 12px; }
.priority-skeleton { height: 65px; border-radius: 16px; }
.priority-option { padding: 16px; border-radius: 16px; background: var(--bg-primary); }
.priority-option-label { display: grid; gap: 8px; cursor: pointer; }
.priority-option-head, .priority-amount { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.priority-amount { flex-shrink: 0; }
.priority-amount del, .priority-current, .priority-note { color: var(--text-secondary); font-size: 14px; }
.priority-price { color: var(--green); }
.priority-premium { display: inline-flex; align-items: center; gap: 5px; padding: 4px 8px; border-radius: 6px; background: var(--btn-disabled); color: var(--brand); }
.priority-option input[type=radio], .priority-providers input[type=radio] { appearance: none; flex: 0 0 auto; width: 24px; height: 24px; border-radius: 50%; background: var(--gray-4); cursor: pointer; }
.priority-option input[type=radio]:checked, .priority-providers input[type=radio]:checked { background: var(--btn) url('/images/icons/Check.svg') center / 16px no-repeat; }
.priority-option input[type=radio]:disabled, .priority-providers input[type=radio]:disabled { opacity: .5; cursor: default; }
.priority-error { display: flex; flex-wrap: wrap; gap: 8px; color: var(--red); font-size: 14px; }
.priority-providers { display: grid; min-width: 0; }
.priority-provider { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--border-tertiary); cursor: pointer; }
.priority-provider small { display: block; color: var(--text-secondary); font-size: 12px; }
.priority-payment-field { display: grid; gap: 6px; margin-top: 12px; font-size: 14px; }
.priority-input { width: 100%; min-width: 0; padding: 10px 12px; border: 0; border-radius: 8px; background: var(--bg-tertiary); color: var(--text-primary); }
select.priority-input { margin-top: 12px; }
.priority-action { display: flex; width: 100%; }
.priority-pay-footer { display: grid; grid-template-columns: 1fr minmax(0, 2fr); align-items: center; gap: 12px; }
.priority-pay-footer > div { display: grid; }
.priority-pay-service { display: flex; align-items: center; gap: 6px; }
@media (min-width: 720px) {
  .priority-preview { gap: 20px; }
  .priority-option { padding: 20px; }
  .priority-option input[type=radio], .priority-providers input[type=radio] { width: 32px; height: 32px; }
}
@media (min-width: 1024px) {
  .priority-option { padding: 24px; border-radius: 24px; }
}
</style>
