<template>
  <div class="wallet-page">
    <header class="container wallet-head">
      <NuxtLink :to="viewer ? link(viewer.username) : '/profile'" aria-label="Назад"><Icon name="arrow-left" :size="24" /></NuxtLink>
      <h1>Баланс</h1>
    </header>

    <nav class="container wallet-tabs" aria-label="Разделы баланса">
      <NuxtLink :to="{ path: '/wallet/add', query: historyQuery }" class="wallet-chip" :class="{ active: !withdraw }" replace>Пополнение</NuxtLink>
      <NuxtLink :to="{ path: '/wallet/withdraw', query: historyQuery }" class="wallet-chip" :class="{ active: withdraw }" replace>Выплата</NuxtLink>
    </nav>

    <div class="container">
      <div class="wallet-narrow">
        <div class="wallet-balances">
          <div v-if="!balance" class="skeleton wallet-balance" role="status" aria-label="Загружаем баланс" />
          <button v-else-if="withdraw" class="wallet-balance" type="button" @click="info = 'withdrawable'">
            <img src="/images/icons/MoneyBag.png" alt="" width="32" height="32" />
            <span><small>Доступно к выплате <span class="wallet-i" aria-hidden="true">ⓘ</span></small><strong class="wallet-green">{{ formatWalletMoney(balance.withdrawable) }}</strong></span>
          </button>
          <template v-else>
            <component :is="viewer?.hasFrozenBalance ? 'button' : 'div'" class="wallet-balance" @click="viewer?.hasFrozenBalance && (info = 'blocked')">
              <img src="/images/icons/Wallet.png" alt="" width="32" height="32" />
              <span><small>Баланс</small><strong :class="{ 'wallet-red': viewer?.hasFrozenBalance }">{{ formatWalletMoney(balance.available) }}</strong></span>
            </component>
            <button v-if="balance.pendingIncome > 0" class="wallet-balance" type="button" @click="info = 'pending'">
              <img src="/images/icons/Lock.png" alt="" width="32" height="32" />
              <span><small>В заморозке <span class="wallet-i" aria-hidden="true">ⓘ</span></small><strong class="c-secondary">{{ formatWalletMoney(balance.pendingIncome) }}</strong></span>
            </button>
          </template>
        </div>

        <form class="wallet-form" novalidate @submit.prevent="openPayment">
          <label class="fi" :class="{ invalid: amountError }">
            <input v-model="amount" class="fi-input" inputmode="numeric" :placeholder="amountLabel" :aria-invalid="!!amountError"
              :aria-describedby="amountError || withdraw ? 'wallet-amount-message' : undefined"
              @input="amount = amount.replace(/\D/g, '').slice(0, 9)" />
            <span class="fi-label">{{ amountLabel }}</span>
            <span class="wallet-currency" aria-hidden="true">₽</span>
          </label>
          <p v-if="amountError || withdraw" id="wallet-amount-message" :class="amountError ? 'wallet-red' : 'c-secondary'"
            :role="amountError ? 'alert' : undefined">{{ amountError || `Минимум ${formatWalletMoney(minimumWithdrawalAmount)}` }}</p>
          <button type="submit" class="btn btn-primary" :disabled="!amount || !!amountError || (withdraw && !balance)">{{ withdraw ? 'Создать выплату' : 'Пополнить баланс' }}</button>
        </form>

      </div>
    </div>

    <WalletHistory v-if="viewer" :user-id="viewer.id" :refresh-key="historyVersion" />
    <section v-else class="container wallet-history-placeholder" role="status" aria-label="Загружаем историю операций">
      <div v-for="i in 3" :key="i" class="skeleton" />
    </section>

    <LazyWalletPaymentModal v-if="payment" :open="true" :withdraw="payment.withdraw" :amount="payment.amount"
      @close="payment = null" @completed="completeWithdrawal" />

    <AppModal :open="!!info" title="" @close="info = null">
      <div v-if="info" class="wallet-info">
        <img :src="`/images/icons/${infoContent[info].icon}`" alt="" width="56" height="56" />
        <h2>{{ infoContent[info].title }}</h2>
        <p>{{ infoContent[info].caption }}</p>
        <NuxtLink v-if="info !== 'blocked'" class="wallet-info-link"
          :to="{ path: route.path, query: info === 'pending' ? { operation: 'SELL', status: 'PROCESSING' } : { operation: 'SELL' } }"
          @click="info = null">{{ info === 'pending' ? 'Операции в заморозке' : 'Операции продажи товаров' }}</NuxtLink>
      </div>
      <template #footer><button type="button" class="btn btn-primary wallet-full" @click="info = null">Понятно, спасибо</button></template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { formatWalletMoney, type WalletBalance } from '~/utils/wallet'
import { minimumWithdrawalAmount, minimumWithdrawalMessage, validWithdrawalAmount } from '#shared/utils/withdrawal'

const props = defineProps<{ withdraw?: boolean }>()
useSeoMeta({ title: 'Баланс на Playerok', robots: 'noindex, nofollow' })
const route = useRoute()
const { token, viewer, wallet, load, loadWallet } = useViewer()
const { link } = useProfile()
const { gql } = useApi()
const { methods, loadMethods } = useCheckoutMethods()
const retry = useReadRetry('wallet-balance')
if (import.meta.server) useResponseHeader('cache-control').value = 'private, no-store'
if (!token.value) await navigateTo({ path: '/login', query: { returnUrl: route.fullPath } }, { replace: true })

const withdraw = computed(() => !!props.withdraw)
const historyQuery = computed(() => {
  const { operation, status, providerId, value, dateRange } = route.query
  return { operation, status, providerId, value, dateRange }
})
const amount = ref('')
const amountLabel = computed(() => withdraw.value ? 'Сумма выплаты' : 'Сумма пополнения')
const balanceData = shallowRef<WalletBalance | null>(null)
const balance = computed(() => balanceData.value ?? (!withdraw.value && wallet.value ? {
  available: wallet.value.available, withdrawable: 0, pendingIncome: wallet.value.pendingIncome,
} : null))
const payment = ref<{ amount: number; withdraw: boolean } | null>(null)
const historyVersion = ref(0)
const info = ref<'pending' | 'withdrawable' | 'blocked' | null>(null)
const infoContent = {
  pending: { icon: 'Lock.png', title: 'В заморозке', caption: 'В целях безопасности доход с продажи доступен к выплате через 48 часов после завершения сделки. Средства в заморозке можно тратить на оплату Премиум статуса.' },
  withdrawable: { icon: 'MoneyBag.png', title: 'К выплате', caption: 'Для продавцов доступен вывод средств, полученных в результате продажи товаров. Доход с продажи зачисляется на баланс, после чего вы можете оплачивать покупки или создать выплату.' },
  blocked: { icon: 'Blocked.png', title: 'Баланс заморожен', caption: 'Расходные операции заблокированы. Вы не можете тратить средства с баланса.' },
}
const amountError = computed(() => {
  if (!amount.value) return ''
  const value = Number(amount.value)
  if (withdraw.value && !validWithdrawalAmount(value)) return minimumWithdrawalMessage
  if (value <= 0) return 'Введите сумму больше нуля'
  if (withdraw.value && viewer.value?.hasFrozenBalance) return 'Баланс заморожен'
  if (withdraw.value && balance.value && value > balance.value.withdrawable) return 'Недостаточно средств к выплате'
  if (!withdraw.value) {
    const options = (methods.value.BALANCE ?? []).filter(option => option.id !== 'LOCAL')
      .flatMap(option => option.paymentMethods?.length ? option.paymentMethods : [option])
    const limits = options.map(option => option.limits?.incoming)
    if (limits.length && limits.every(limit => limit?.min != null && limit.max != null)) {
      const min = Math.min(...limits.map(limit => limit!.min!))
      const max = Math.max(...limits.map(limit => limit!.max!))
      if (value < min || value > max) return `Введите сумму от ${formatWalletMoney(min)} до ${formatWalletMoney(max)}`
    }
  }
  return ''
})

async function loadBalance() {
  const session = token.value
  if (!session) return
  try {
    const data = await gql<{ viewer: { id: string; balance: WalletBalance | null } | null }>('viewerBalance', {}, retry.onResponse)
    if (session === token.value && data.viewer?.balance) balanceData.value = data.viewer.balance
  } catch {
    // Keep the last confirmed balance until the next background refresh.
  }
}
function openPayment() {
  if (!amount.value || amountError.value || (withdraw.value && !balance.value)) return
  payment.value = { amount: Number(amount.value), withdraw: withdraw.value }
}
function completeWithdrawal() {
  payment.value = null
  amount.value = ''
  historyVersion.value++
  void loadBalance()
  void loadWallet()
}
watch(withdraw, () => { amount.value = ''; payment.value = null })
watch(token, session => {
  balanceData.value = null
  if (!session) void navigateTo({ path: '/login', query: { returnUrl: route.fullPath } }, { replace: true })
  else void loadBalance()
})
retry.refreshWhenReady(loadBalance)
let refreshTimer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  if (!token.value) return
  void load()
  void loadBalance()
  void loadMethods('BALANCE').catch(() => undefined)
  refreshTimer = setInterval(() => { if (!document.hidden && !retry.waiting.value) void loadBalance() }, 20_000)
  const initial = route.query[withdraw.value ? 'amount' : 'depositValue']
  if (typeof initial === 'string' && /^[1-9]\d{0,8}$/.test(initial)) {
    amount.value = initial
    if (!withdraw.value) openPayment()
  }
})
onBeforeUnmount(() => clearInterval(refreshTimer))
</script>

<style scoped>
.wallet-page { padding-bottom: 40px; }
.wallet-head { position: relative; display: flex; align-items: center; justify-content: center; min-height: 64px; margin-bottom: 8px; }
.wallet-head a { position: absolute; left: 16px; }
.wallet-head h1 { font-size: 16px; font-weight: 700; }
.wallet-tabs { display: flex; gap: 8px; margin-bottom: 24px; }
.wallet-chip { display: inline-flex; align-items: center; justify-content: center; height: 40px; padding: 0 20px; border-radius: 80px; background: var(--bg-tertiary); }
.wallet-chip.active { background: var(--btn); color: #fff; font-weight: 600; }
.wallet-narrow { max-width: 770px; }
.wallet-balances { display: flex; gap: 12px; margin-bottom: 12px; }
.wallet-balance { display: flex; align-items: center; flex: 1 1 0; min-width: 0; gap: 12px; height: 60px; padding: 0 16px; border-radius: 8px; background: var(--bg-tertiary); text-align: left; }
button.wallet-balance:hover, .wallet-chip:not(.active):hover { background: var(--bg-tertiary-hover); }
.wallet-balance img { flex: none; }
.wallet-balance small, .wallet-balance strong { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wallet-balance > span { min-width: 0; }
.wallet-balance small { color: var(--gray-2); font-size: 12px; }
.wallet-balance strong { font-size: 16px; }
.wallet-green { color: var(--green); }
.wallet-red { color: var(--red); }
.wallet-form { display: grid; gap: 12px; }
.wallet-form .fi-input { padding-right: 42px; }
.wallet-form .invalid .fi-input { box-shadow: inset 0 0 0 1px var(--red); }
.wallet-form .fi { position: relative; }
.wallet-currency { position: absolute; top: 50%; right: 16px; transform: translateY(-50%); pointer-events: none; color: var(--text-secondary); }
.wallet-form p { font-size: 13px; }
.wallet-i { color: var(--gray-3); }
.wallet-info { display: grid; justify-items: center; gap: 12px; padding-top: 16px; text-align: center; }
.wallet-info h2 { font-size: 22px; }
.wallet-info p { color: var(--text-secondary); font-size: 14px; }
.wallet-info-link { width: 100%; padding: 12px 0; margin-top: 12px; color: var(--brand); }
.wallet-full { width: 100%; }
.wallet-history-placeholder { display: grid; gap: 12px; padding-top: 28px; }
.wallet-history-placeholder div { height: 48px; }
@media (min-width: 720px) {
  .wallet-page { padding-bottom: 56px; }
  .wallet-head a { left: 20px; }
  .wallet-tabs { margin-bottom: 32px; gap: 12px; }
  .wallet-chip { height: 52px; padding: 0 28px; font-size: 18px; }
  .wallet-balances { gap: 16px; margin-bottom: 16px; }
  .wallet-balance { height: 76px; gap: 16px; padding-inline: 20px; }
  .wallet-form { gap: 16px; }
  .wallet-form .fi-input { height: 76px; }
}
@media (min-width: 1024px) {
  .wallet-head { justify-content: start; gap: 20px; min-height: 56px; }
  .wallet-head a { position: static; }
  .wallet-narrow { max-width: 649px; }
}
@media (min-width: 1280px) { .wallet-narrow { max-width: 770px; } }
</style>
