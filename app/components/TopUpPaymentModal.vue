<template>
  <AppModal :open="open" title="Оплата" @close="!busy && emit('close')">
    <div v-if="loading && !payment" class="topup-loading" role="status" aria-label="Загружаем способы оплаты">
      <div v-for="index in 3" :key="index" class="topup-skeleton-row" aria-hidden="true">
        <span class="skeleton topup-skeleton-icon" />
        <span class="skeleton topup-skeleton-name" />
        <span class="skeleton topup-skeleton-icon" />
      </div>
    </div>
    <p v-else-if="completed" role="status">{{ completed }}</p>
    <form v-else-if="payment" :id="formId" :aria-busy="loading" @submit.prevent="pay">
      <PaymentProviderList v-model="providerId" :options="providerOptions" name="topup-provider" :disabled="busy" />
      <div v-if="provider?.methods.length || required.length || (showCode && needsCode)" class="topup-fields">
        <label v-if="provider?.methods.length" class="fi float">
          <select v-model="methodId" class="fi-trigger" :disabled="busy">
            <option v-for="method in provider.methods" :key="method.id" :value="method.id">{{ method.name }}</option>
          </select>
          <span class="fi-label">Платёжная система</span>
        </label>
        <label v-for="key in required" :key="key" class="fi">
          <input v-model.trim="userData[key]" class="fi-input" :placeholder="contacts[key].label"
            :inputmode="contacts[key].mode" :autocomplete="contacts[key].autocomplete" :disabled="busy" />
          <span class="fi-label">{{ contacts[key].label }}</span>
        </label>
        <label v-if="showCode && needsCode" class="fi">
          <input v-model.trim="code" class="fi-input" placeholder="Код из письма" inputmode="numeric"
            autocomplete="one-time-code" maxlength="8" :disabled="busy" />
          <span class="fi-label">Код из письма</span>
        </label>
      </div>
    </form>
    <p v-if="error" class="topup-error" role="alert">{{ error }}</p>
    <template #footer>
      <button v-if="completed" type="button" class="btn btn-primary topup-action" @click="emit('close')">Готово</button>
      <button v-else-if="!quote && !loading" type="button" class="btn btn-primary topup-action" @click="prepare">Повторить</button>
      <PaymentCheckoutFooter v-else-if="payment" :amount="formatTopUpAmount(payment.amount)" :caption="caption"
        :form="formId" :action="payLabel" :busy="busy || loading" :disabled="!canPay" />
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import PaymentCheckoutFooter from './PaymentCheckoutFooter.vue'
import PaymentProviderList from './PaymentProviderList.vue'
import { formatTopUpAmount, validTopUpContact, type TopUpContact, type TopUpOrder, type TopUpPaymentSummary, type TopUpQuote } from '#shared/utils/topUpCheckout'

const props = defineProps<{ open: boolean; order: TopUpOrder; initialQuote?: TopUpQuote; preview?: TopUpPaymentSummary }>()
const emit = defineEmits<{ close: []; invalidUsername: [username: string] }>()
const formId = useId()
const route = useRoute()
const router = useRouter()
const { viewer, load, clearSession } = useViewer()
const quote = shallowRef<TopUpQuote | null>(null)
const providerId = ref('')
const methodId = ref('')
const loading = ref(false)
const payment = computed(() => quote.value ?? props.preview)
const busy = ref(false)
const error = ref('')
const completed = ref('')
const showCode = ref(false)
const code = ref('')
const userData = reactive<Record<TopUpContact, string>>({ email: '', phoneNumber: '', eripAccountNumber: '' })
const contacts = {
  email: { label: 'Электронная почта', mode: 'email', autocomplete: 'email' },
  phoneNumber: { label: 'Номер телефона', mode: 'tel', autocomplete: 'tel' },
  eripAccountNumber: { label: 'Номер счёта ЕРИП', mode: 'numeric', autocomplete: 'off' },
} as const
const caption = computed(() => props.order.kind === 'steam' ? 'Пополнение Steam' : props.order.kind === 'stars' ? 'Звёзды Telegram' : 'Telegram Premium')
const providerOptions = computed(() => {
  const summary = payment.value
  if (!summary) return []
  return summary.providers.map(option => option.id === 'LOCAL' ? {
    ...option,
    detail: formatTopUpAmount(summary.balance),
  } : option)
})
const provider = computed(() => payment.value?.providers.find(option => option.id === providerId.value))
const method = computed(() => provider.value?.methods.find(option => option.id === methodId.value))
const required = computed(() => (method.value ?? provider.value)?.required ?? [])
const needsCode = computed(() => providerId.value === 'LOCAL' && !!payment.value?.protectedBalance)
const payLabel = computed(() => needsCode.value && !showCode.value ? 'Получить код' :
  providerId.value === 'LOCAL' ? 'Оплатить с баланса' : 'Перейти к оплате')
const canPay = computed(() => !!quote.value && !busy.value && !loading.value && !!provider.value &&
  (!provider.value.methods.length || !!method.value) &&
  (providerId.value !== 'LOCAL' || quote.value.balance >= quote.value.amount) &&
  required.value.every(key => validTopUpContact(key, userData[key])) &&
  (!needsCode.value || !showCode.value || /^\d{4,8}$/.test(code.value)))

let version = 0
function applyQuote(result: TopUpQuote) {
  quote.value = result
  if (!result.providers.length) error.value = 'Доступных способов оплаты нет'
}

function goToLogin(expired = false) {
  if (expired) clearSession()
  emit('close')
  return router.push({ path: '/login', query: { returnUrl: route.fullPath } })
}

async function prepare() {
  const request = ++version
  quote.value = null
  completed.value = ''
  error.value = ''
  loading.value = true
  try {
    if (!viewer.value) await load()
    if (request !== version) return
    if (!viewer.value) { await goToLogin(); return }
    userData.email = viewer.value.email ?? ''
    const result = await $fetch<TopUpQuote>('/api/quick-deal/top-up', { method: 'POST', body: { action: 'prepare', order: props.order }, retry: 0 })
    if (request !== version) return
    applyQuote(result)
  } catch (cause) {
    if (request === version) {
      const response = cause as { statusCode?: number; data?: { data?: { field?: string } } }
      if (response.statusCode === 401) await goToLogin(true)
      else if (props.order.kind !== 'steam' && response.statusCode === 422 && response.data?.data?.field === 'username') {
        emit('invalidUsername', props.order.username)
        emit('close')
      } else error.value = checkoutError(cause)
    }
  } finally {
    if (request === version) loading.value = false
  }
}

async function pay() {
  if (!canPay.value || !quote.value) return
  const sending = needsCode.value && !showCode.value
  busy.value = true
  error.value = ''
  try {
    const result = await $fetch<{ url?: string; sent?: boolean; id?: string; status?: string }>('/api/quick-deal/top-up', {
      method: 'POST',
      body: { action: sending ? 'send-code' : 'pay', quoteId: quote.value.id, providerId: providerId.value, paymentMethodId: methodId.value, userData, confirmationCode: code.value, pathname: route.path },
      retry: 0,
    })
    if (result.url) { window.location.assign(result.url); return }
    if (result.sent) { showCode.value = true; return }
    completed.value = result.status === 'FAILED' ? 'Пополнение не выполнено. Проверьте статус операции в покупках.' :
      result.status === 'CONFIRMED' || result.status === 'COMPLETED' ? 'Пополнение выполнено.' : 'Пополнение принято в обработку.'
    void load(true)
  } catch (cause) {
    const status = (cause as { statusCode?: number }).statusCode
    if (status === 401) await goToLogin(true)
    else {
      error.value = checkoutError(cause)
      if (status === 410) quote.value = null
    }
  } finally {
    busy.value = false
  }
}

function checkoutError(cause: unknown) {
  const error = cause as { data?: { message?: string; statusMessage?: string } }
  return error.data?.message || error.data?.statusMessage || 'Не удалось подготовить оплату. Повторите попытку.'
}

watch(() => payment.value?.providers, (providers) => {
  if (providers?.some(option => option.id === providerId.value)) return
  providerId.value = providers?.[0]?.id ?? ''
}, { immediate: true, flush: 'sync' })
watch(() => provider.value?.methods, (methods) => {
  if (methods?.some(option => option.id === methodId.value)) return
  methodId.value = methods?.[0]?.id ?? ''
}, { immediate: true, flush: 'sync' })
watch(() => props.open, (open) => {
  version++
  if (open) {
    code.value = ''
    showCode.value = false
    const firstProvider = (props.initialQuote ?? props.preview)?.providers[0]
    providerId.value = firstProvider?.id ?? ''
    methodId.value = firstProvider?.methods[0]?.id ?? ''
    if (props.initialQuote) {
      completed.value = ''
      error.value = ''
      loading.value = false
      userData.email = viewer.value?.email ?? ''
      applyQuote(props.initialQuote)
    } else {
      void prepare()
    }
  }
}, { immediate: true })
onScopeDispose(() => { version++ })
</script>

<style scoped>
.topup-loading { display: grid; }
.topup-skeleton-row { display: flex; align-items: center; gap: 12px; min-height: 56px; }
.topup-skeleton-row + .topup-skeleton-row { border-top: 1px solid var(--border-tertiary); }
.topup-skeleton-icon { flex: none; width: 28px; height: 28px; border-radius: 50%; }
.topup-skeleton-name { width: 42%; height: 16px; margin-right: auto; }
.topup-fields { display: grid; gap: 12px; margin-top: 16px; }
.topup-fields select { padding-right: 28px; }
.topup-error { font-size: 14px; color: var(--red); }
.topup-action { width: 100%; }
@media (min-width: 720px) {
  .topup-skeleton-row { gap: 16px; min-height: 64px; }
  .topup-skeleton-icon { width: 32px; height: 32px; }
}
</style>
