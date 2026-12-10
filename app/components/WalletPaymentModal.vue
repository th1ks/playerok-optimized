<template>
  <AppModal :open="open" :title="codeRequested ? 'Введите код из почты' : withdraw ? 'Выплата' : 'Пополнение'"
    :back="codeRequested && !busy" @back="resetCode" @close="!busy && emit('close')">
    <div v-if="loading" class="wallet-methods-loading" role="status" aria-label="Загружаем способы оплаты">
      <div v-for="i in 3" :key="i" class="wallet-method-sk"><span class="skeleton" /><span class="skeleton" /><span class="skeleton" /></div>
    </div>
    <form v-else-if="provider" :id="formId" class="wallet-payment-form" novalidate @submit.prevent="submit">
      <template v-if="codeRequested">
        <p v-if="viewer?.email" class="c-secondary">Мы отправили письмо на {{ viewer.email }}</p>
        <label class="fi"><input v-model="code" class="fi-input" placeholder="Код из письма" inputmode="numeric"
          autocomplete="one-time-code" maxlength="6" /><span class="fi-label">Код из письма</span></label>
        <button type="button" class="wallet-resend c-brand" :disabled="busy || resendSeconds > 0" @click="sendCode">
          {{ resendSeconds > 0 ? `Отправить повторно через ${resendSeconds} сек.` : 'Отправить повторно' }}
        </button>
      </template>
      <template v-else>
        <PaymentProviderList v-model="providerId" :options="options" :name="formId" :disabled="busy" />
        <fieldset v-if="provider.methods.length" class="wallet-choice">
          <legend>Платёжная система</legend>
          <PaymentProviderList v-model="methodId" :options="provider.methods" :name="`${formId}-method`"
            label="Платёжная система" :show-icons="false" :disabled="busy" />
        </fieldset>

        <template v-if="withdraw">
          <div v-if="providerId === 'SBP'" class="wallet-bank">
            <button type="button" class="fi-trigger wallet-bank-trigger" :aria-expanded="bankPickerOpen" :disabled="busy || banksLoading"
              @click="bankPickerOpen = !bankPickerOpen">
              <span>{{ banksLoading ? 'Загружаем банки' : selectedBank?.name || 'Выберите банк' }}</span>
              <Icon name="chevron-right" :size="20" />
            </button>
            <div v-if="bankPickerOpen" class="wallet-bank-picker">
              <label class="fi"><input v-model.trim="bankSearch" class="fi-input" placeholder="Поиск банка" /><span class="fi-label">Поиск банка</span></label>
              <div v-if="filteredBanks.length" class="wallet-bank-list">
                <PaymentProviderList :model-value="bankId" :options="filteredBanks" :name="`${formId}-bank`" label="Банк"
                  :show-icons="false" :disabled="busy" @update:model-value="selectBank" />
              </div>
              <p v-else class="c-secondary">Банк не найден</p>
            </div>
          </div>
          <label class="fi">
            <input v-model.trim="account" class="fi-input" :placeholder="accountLabel" :inputmode="accountMode" autocomplete="off" :disabled="busy" />
            <span class="fi-label">{{ accountLabel }}</span>
          </label>
        </template>
        <template v-else>
          <label v-for="key in required" :key="key" class="fi">
            <input v-model.trim="userData[key]" class="fi-input" :placeholder="contactLabels[key]" :disabled="busy"
              :inputmode="key === 'email' ? 'email' : key === 'phoneNumber' ? 'tel' : 'numeric'" />
            <span class="fi-label">{{ contactLabels[key] }}</span>
          </label>
        </template>
      </template>
    </form>
    <p v-if="error" class="wallet-payment-error" role="alert">{{ error }}</p>
    <p v-else-if="!loading && !provider" role="status">Нет доступных способов {{ withdraw ? 'выплаты' : 'оплаты' }} для этой суммы</p>
    <template #footer>
      <PaymentCheckoutFooter v-if="provider" :amount="formatWalletMoney(receiveAmount)" :caption="withdraw ? 'К получению' : 'Пополнение'"
        :form="formId" :action="action" :busy="busy" :disabled="!canSubmit" />
      <button v-else-if="error" type="button" class="btn btn-primary wallet-full" @click="loadProviders">Повторить</button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { formatWalletMoney } from '~/utils/wallet'
import { topUpProvidersForAmount, validTopUpContact, type TopUpContact, type TopUpProviderOption } from '#shared/utils/topUpCheckout'
import { validWithdrawalAmount } from '#shared/utils/withdrawal'

interface WalletProvider extends Omit<TopUpProviderOption, 'limits' | 'paymentMethods'> {
  fee?: number
  minFeeAmount?: number
  account?: { value?: string; providerId?: string; paymentMethodId?: string } | null
  limits?: { incoming?: { min?: number; max?: number }; outgoing?: { min?: number; max?: number } }
  paymentMethods?: WalletProvider[]
}

const props = defineProps<{ open: boolean; withdraw: boolean; amount: number }>()
const emit = defineEmits<{ close: []; completed: [] }>()
const { gql } = useApi()
const { viewer } = useViewer()
const { methods, loadMethods } = useCheckoutMethods()
const formId = useId()
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const outProviders = shallowRef<WalletProvider[]>([])
const providerId = ref('')
const methodId = ref('')
const account = ref('')
const bankId = ref('')
const bankPickerOpen = ref(false)
const bankSearch = ref('')
const banks = shallowRef<{ id: string; name: string }[]>([])
const selectedBank = computed(() => banks.value.find(bank => bank.id === bankId.value))
const filteredBanks = computed(() => banks.value.filter(bank => bank.name.toLocaleLowerCase('ru').includes(bankSearch.value.toLocaleLowerCase('ru'))))
const banksLoading = ref(false)
const codeRequested = ref(false)
const code = ref('')
const resendAt = ref(0)
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | undefined
const userData = reactive<Record<TopUpContact, string>>({ email: viewer.value?.email ?? '', phoneNumber: '', eripAccountNumber: '' })
const contactLabels = { email: 'Электронная почта', phoneNumber: 'Номер телефона', eripAccountNumber: 'Номер счёта ЕРИП' }
const fitsPayout = (provider: WalletProvider) => {
  const limits = provider.limits?.outgoing
  return (limits?.min == null || props.amount >= limits.min) && (limits?.max == null || props.amount <= limits.max)
}
const options = computed(() => {
  if (!props.withdraw) return topUpProvidersForAmount((methods.value.BALANCE ?? []).filter(option => option.id !== 'LOCAL'), props.amount, 0)
  if (!validWithdrawalAmount(props.amount)) return []
  return outProviders.value.filter(option => option.id !== 'LOCAL' && option.id !== 'PENDING_INCOME').flatMap(option => {
    const methods = (option.paymentMethods ?? []).filter(fitsPayout)
    if (!fitsPayout(option) || (option.paymentMethods?.length && !methods.length)) return []
    return [{ ...option, methods }]
  })
})
const provider = computed(() => options.value.find(item => item.id === providerId.value))
const payoutProvider = computed(() => outProviders.value.find(item => item.id === providerId.value))
const payoutMethod = computed(() => payoutProvider.value?.paymentMethods?.find(item => item.id === methodId.value))
const paymentOption = computed(() => provider.value?.methods.find(item => item.id === methodId.value) ?? provider.value)
const required = computed<TopUpContact[]>(() => {
  const fields = paymentOption.value
  return fields && 'required' in fields ? fields.required : []
})
const phone = computed(() => ['SBP', 'YMONEY', 'MOBILE'].includes(providerId.value))
const isCard = computed(() => providerId.value.startsWith('BANK_CARD'))
const accountLabel = computed(() => phone.value ? 'Номер телефона' : isCard.value ? 'Номер карты' : 'Адрес кошелька')
const accountMode = computed(() => phone.value ? 'tel' : isCard.value ? 'numeric' : 'text')
const recipient = computed(() => (phone.value || isCard.value) ? account.value.replace(/[^\d+]/g, '') : account.value)
const validRecipient = computed(() => phone.value ? /^\+?\d{10,15}$/.test(recipient.value)
  : isCard.value ? /^\d{13,19}$/.test(recipient.value) : recipient.value.length >= 5 && recipient.value.length <= 160)
const needsCode = computed(() => {
  if (!props.withdraw || !viewer.value?.isFundsProtectionActive) return false
  const saved = payoutMethod.value?.account ?? payoutProvider.value?.account
  return !saved?.value || saved.value !== recipient.value || (!!saved.paymentMethodId && saved.paymentMethodId !== methodId.value)
})
const resendSeconds = computed(() => Math.max(0, Math.ceil((resendAt.value - now.value) / 1000)))
const receiveAmount = computed(() => {
  if (!props.withdraw || providerId.value === 'USDT') return props.amount
  const fee = payoutMethod.value?.fee ?? payoutProvider.value?.fee ?? 0
  const minimum = payoutMethod.value?.minFeeAmount ?? payoutProvider.value?.minFeeAmount ?? 0
  return Math.max(0, props.amount - Math.max(minimum, props.amount * fee / 100))
})
const action = computed(() => !props.withdraw ? 'Перейти к оплате' : needsCode.value && !codeRequested.value ? 'Получить код' : 'Создать выплату')
const canSubmit = computed(() => !!provider.value && !busy.value && !loading.value &&
  (!provider.value.methods.length || !!methodId.value) &&
  (props.withdraw ? validRecipient.value && (providerId.value !== 'SBP' || !!bankId.value) && (!codeRequested.value || /^\d{6}$/.test(code.value)) :
    required.value.every(key => validTopUpContact(key, userData[key]))))

async function loadProviders() {
  loading.value = true
  error.value = ''
  try {
    if (props.withdraw) {
      const { transactionProviders } = await gql<{ transactionProviders: WalletProvider[] }>('transactionProviders', { filter: { direction: 'OUT' } })
      outProviders.value = transactionProviders
    } else await loadMethods('BALANCE')
  } catch {
    error.value = 'Не удалось загрузить способы оплаты'
  } finally { loading.value = false }
}
function resetCode() { code.value = ''; codeRequested.value = false; error.value = '' }
function selectBank(id: string) {
  bankId.value = id
  bankPickerOpen.value = false
  bankSearch.value = ''
}
async function sendCode() {
  busy.value = true
  error.value = ''
  try {
    const reply = await gql<{ sendFundsProtectionEmailCode: boolean }>('sendFundsProtectionEmailCode', { input: { type: 'WITHDRAW' } })
    if (!reply.sendFundsProtectionEmailCode) throw new Error('Не удалось отправить код')
    codeRequested.value = true
    now.value = Date.now()
    resendAt.value = now.value + 60_000
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Не удалось отправить код' }
  finally { busy.value = false }
}
async function submit() {
  if (!canSubmit.value) return
  if (needsCode.value && !codeRequested.value) return sendCode()
  busy.value = true
  error.value = ''
  const input = {
    provider: providerId.value,
    value: props.amount,
    providerData: { paymentMethodId: methodId.value || undefined, sbpBankMemberId: props.withdraw && providerId.value === 'SBP' ? bankId.value : undefined },
  }
  try {
    if (props.withdraw) {
      const data = await gql<{ requestWithdrawal: { id: string } | null }>('requestWithdrawal', {
        input: { ...input, account: recipient.value, confirmationCode: code.value || undefined },
      })
      if (!data.requestWithdrawal?.id) throw new Error('Не удалось создать выплату')
      emit('completed')
    } else {
      const data = await gql<{ createPaymentURL: string | null }>('createPaymentURL', {
        input: { ...input, userData: Object.fromEntries(required.value.map(key => [key, userData[key]])) },
      })
      if (!data.createPaymentURL || !/^https:\/\//.test(data.createPaymentURL)) throw new Error('Не удалось открыть страницу оплаты')
      window.location.assign(data.createPaymentURL)
    }
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Не удалось выполнить операцию' }
  finally { busy.value = false }
}
watch(options, value => {
  if (!value.some(option => option.id === providerId.value)) providerId.value = value[0]?.id ?? ''
}, { immediate: true })
watch(providerId, async id => {
  methodId.value = provider.value?.methods[0]?.id ?? ''
  bankPickerOpen.value = false
  bankSearch.value = ''
  const saved = payoutProvider.value?.account?.value
  account.value = saved && !saved.includes('*') ? saved : ''
  resetCode()
  if (id !== 'SBP' || !props.withdraw || banks.value.length || banksLoading.value) return
  banksLoading.value = true
  try {
    const data = await gql<{ sbpBankMembers: { id: string; name: string }[] }>('SbpBankMembers')
    banks.value = data.sbpBankMembers
  } catch { if (providerId.value === 'SBP') error.value = 'Не удалось загрузить список банков' }
  finally { banksLoading.value = false }
}, { immediate: true })
onMounted(() => {
  void loadProviders()
  clock = setInterval(() => { now.value = Date.now() }, 1000)
})
onBeforeUnmount(() => clearInterval(clock))
</script>

<style scoped>
.wallet-payment-form, .wallet-methods-loading { display: grid; gap: 12px; }
.wallet-payment-error { color: var(--red); font-size: 14px; }
.wallet-full { width: 100%; }
.wallet-method-sk { display: grid; grid-template-columns: 32px 1fr 32px; align-items: center; gap: 16px; height: 56px; }
.wallet-method-sk span { width: 32px; height: 32px; border-radius: 50%; }
.wallet-method-sk span:nth-child(2) { width: min(170px, 100%); height: 18px; border-radius: 4px; }
.wallet-resend { text-align: left; }
.wallet-resend:disabled { color: var(--text-secondary); }
.wallet-choice { min-width: 0; margin: 0; padding: 0; border: 0; }
.wallet-choice legend { margin-bottom: 4px; padding: 0; color: var(--text-secondary); font-size: 14px; }
.wallet-bank { display: grid; gap: 8px; }
.wallet-bank-trigger { align-items: center; justify-content: space-between; gap: 8px; padding: 0 12px; text-align: left; }
.wallet-bank-trigger[aria-expanded="true"] svg { transform: rotate(90deg); }
.wallet-bank-picker { display: grid; gap: 8px; }
.wallet-bank-list { max-height: 220px; overflow: auto; overscroll-behavior: contain; }
.wallet-bank-list :deep(.payment-providers) { margin: 0; }
</style>
