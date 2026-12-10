<template>
  <section class="container wallet-history" aria-label="История операций">
    <div class="history-content">
      <nav class="history-filters" aria-label="Фильтры операций">
        <button type="button" class="history-chip history-icon" aria-label="Все фильтры" @click="openFilter('all')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16M4 17h16" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="7" r="2" fill="var(--bg-tertiary)" stroke="currentColor" stroke-width="2"/><circle cx="15" cy="17" r="2" fill="var(--bg-tertiary)" stroke="currentColor" stroke-width="2"/></svg>
        </button>
        <button v-for="field in fields" :key="field.key" type="button" class="history-chip"
          :class="{ active: !!route.query[field.key] }" @click="openFilter(field.key)">{{ field.label }}</button>
      </nav>

      <div v-if="rows.length" class="history-list">
        <button v-for="transaction in rows" :key="transaction.id" type="button" class="history-row" @click="selected = transaction">
          <img :src="`/images/icons/${operation(transaction).icon}`" alt="" width="32" height="32" />
          <span class="history-main"><span>{{ operation(transaction).name }}</span><small>{{ method(transaction) }}</small></span>
          <span class="history-end"><strong>{{ signedValue(transaction) }}</strong>
            <small :class="statusClass(transaction)">{{ walletTransactionStatus(transaction) }}</small>
          </span>
        </button>
      </div>
      <div v-if="pending || (failed && !rows.length)" class="history-loading" role="status" aria-label="Загружаем операции">
        <div v-for="i in (rows.length ? 2 : 5)" :key="i" class="history-row">
          <span class="skeleton history-avatar-sk" /><span class="skeleton history-text-sk" /><span class="skeleton history-amount-sk" />
        </div>
      </div>
      <div v-else-if="!rows.length" class="history-empty">
        <img src="/images/icons/Sad.png" width="56" height="56" alt="" />
        <h2>{{ filtered ? 'Не найдено' : 'Нет операций' }}</h2>
        <p>{{ filtered ? 'Попробуйте изменить фильтры' : 'Пополните баланс' }}</p>
      </div>
      <div v-if="hasMore" ref="sentinel" class="history-sentinel" aria-hidden="true" />
    </div>
  </section>

  <AppModal :open="!!editing" :title="editingTitle" resettable @close="editing = null" @reset="resetEditing">
    <form v-if="editing" :id="filterForm" class="history-filter-form" @submit.prevent="applyFilters">
      <template v-for="field in shownFields" :key="field.key">
        <fieldset v-if="field.options">
          <legend v-if="editing === 'all'">{{ field.label }}</legend>
          <PaymentProviderList :model-value="draft[field.key]" :options="choiceOptions(field.options, field.key)"
            :name="`${filterForm}-${field.key}`" :label="field.label" :show-icons="field.key === 'operation'" clearable
            @update:model-value="selectOption(field.key, $event)" />
        </fieldset>
        <fieldset v-else-if="field.key === 'value'" class="history-range">
          <legend v-if="editing === 'all'">Сумма</legend>
          <label class="fi"><input v-model="draft.min" class="fi-input" placeholder="От" inputmode="decimal" /><span class="fi-label">От</span></label>
          <label class="fi"><input v-model="draft.max" class="fi-input" placeholder="До" inputmode="decimal" /><span class="fi-label">До</span></label>
        </fieldset>
      </template>
      <fieldset v-if="editing === 'all'" class="history-range">
        <legend>Дата</legend>
        <label class="fi float"><input v-model="draft.from" type="date" class="fi-input" /><span class="fi-label">От</span></label>
        <label class="fi float"><input v-model="draft.to" type="date" class="fi-input" /><span class="fi-label">До</span></label>
      </fieldset>
    </form>
    <template #footer><button class="btn btn-primary history-full" :form="filterForm" type="submit">Показать операции</button></template>
  </AppModal>

  <AppModal :open="!!selected" :title="selectedDate" @close="selected = null">
    <div v-if="selected" class="history-details">
      <div class="history-detail-head">
        <img :src="`/images/icons/${operation(selected).icon}`" alt="" width="56" height="56" class="history-detail-image" />
        <h3>{{ operation(selected).name }}</h3>
        <strong>{{ signedValue(selected) }}</strong>
      </div>
      <dl>
        <div v-if="method(selected)"><dt>Способ</dt><dd>{{ method(selected) }}</dd></div>
        <div><dt>Состояние</dt><dd :class="statusClass(selected)">{{ walletTransactionStatus(selected) }}</dd></div>
        <div v-if="selected.fee"><dt>Комиссия</dt><dd>{{ formatWalletMoney(selected.fee) }}</dd></div>
        <div v-if="selected.props?.userData?.account || selected.props?.fragmentUsername"><dt>Аккаунт</dt><dd>{{ selected.props?.userData?.account || selected.props?.fragmentUsername }}</dd></div>
        <div v-if="selected.statusDescription"><dt>Описание</dt><dd>{{ selected.statusDescription }}</dd></div>
      </dl>
    </div>
  </AppModal>
</template>

<script setup lang="ts">
import { formatWalletMoney, walletOperations, walletProviders, walletStatuses, walletTransactionStatus, type WalletTransaction } from '~/utils/wallet'

const props = defineProps<{ userId: string; refreshKey: number }>()
const route = useRoute()
const router = useRouter()
const retry = useReadRetry('wallet-transactions')
const { gql } = useApi()
const rows = shallowRef<WalletTransaction[]>([])
const pending = ref(true)
const failed = ref(false)
const hasMore = ref(false)
const cursor = ref('')
const sentinel = ref<HTMLElement | null>(null)
const selected = shallowRef<WalletTransaction | null>(null)
const detailDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeStyle: 'short' })
const selectedDate = computed(() => {
  const timestamp = Date.parse(selected.value?.createdAt ?? '')
  return Number.isFinite(timestamp) ? detailDate.format(timestamp) : selected.value ? operation(selected.value).name : ''
})
const filterForm = useId()
const fields = [
  { key: 'operation', label: 'Операция', options: Object.fromEntries(
    ['DEPOSIT', 'BUY', 'ITEM_PREMIUM_PRIORITY', 'ITEM_CUSTOM_PRIORITY', 'SELL', 'WITHDRAW', 'MANUAL_BALANCE_INCREASE', 'MANUAL_BALANCE_DECREASE', 'REFERRAL_BONUS', 'STEAM_DEPOSIT']
      .map(key => [key, walletOperations[key].name]),
  ) },
  { key: 'value', label: 'Сумма', options: undefined },
  { key: 'providerId', label: 'Способ', options: walletProviders },
  { key: 'status', label: 'Состояние', options: { ...walletStatuses, PROCESSING: '🔒 В заморозке' } },
] as const
type Field = typeof fields[number]['key']
const editing = ref<Field | 'all' | null>(null)
const draft = reactive({ operation: '', providerId: '', status: '', min: '', max: '', from: '', to: '' })
const shownFields = computed(() => fields.filter(field => editing.value === 'all' || field.key === editing.value))
const editingTitle = computed(() => fields.find(field => field.key === editing.value)?.label ?? 'Фильтры')
const queryValue = (key: string) => {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}
const pair = (key: string) => queryValue(key).split(',')
const numeric = (value?: string) => value && /^\d{1,9}(?:[.,]\d{1,2})?$/.test(value) ? Number(value.replace(',', '.')) : undefined
const asDate = (value: string | undefined, end = false) => value && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
  ? new Date(`${value}T${end ? '23:59:59.999' : '00:00:00.000'}`).toISOString()
  : undefined
const filters = computed(() => {
  const result: Record<string, unknown> = {}
  for (const field of fields) {
    const value = queryValue(field.key)
    if (field.options && Object.hasOwn(field.options, value)) result[field.key] = [value]
  }
  const [minimum, maximum] = pair('value')
  const min = numeric(minimum), max = numeric(maximum)
  if (min !== undefined || max !== undefined) result.value = { min, max }
  const [beginning, ending] = pair('dateRange')
  const from = asDate(beginning), to = asDate(ending, true)
  if (from || to) result.dateRange = { from, to }
  return result
})
const filtered = computed(() => Object.keys(filters.value).length > 0)
const filterKey = computed(() => JSON.stringify([props.userId, props.refreshKey, filters.value]))
let requestVersion = 0
let retryTimer: ReturnType<typeof setTimeout> | undefined
let observer: IntersectionObserver | undefined

function openFilter(field: Field | 'all') {
  const [min = '', max = ''] = pair('value')
  const [from = '', to = ''] = pair('dateRange')
  Object.assign(draft, { operation: queryValue('operation'), providerId: queryValue('providerId'), status: queryValue('status'), min, max, from, to })
  editing.value = field
}
function selectOption(field: Exclude<Field, 'value'>, value: string) {
  draft[field] = draft[field] === value ? '' : value
  if (editing.value !== 'all') void applyFilters()
}
function resetEditing() {
  const field = editing.value
  if (field === 'all') Object.assign(draft, { operation: '', providerId: '', status: '', min: '', max: '', from: '', to: '' })
  else if (field === 'value') { draft.min = ''; draft.max = '' }
  else if (field) draft[field] = ''
  void applyFilters()
}
async function applyFilters() {
  const query = { ...route.query }
  for (const field of shownFields.value) {
    const value = field.key === 'value' ? [numeric(draft.min) ?? '', numeric(draft.max) ?? ''].join(',') : draft[field.key]
    query[field.key] = value && value !== ',' ? String(value) : undefined
  }
  if (editing.value === 'all') query.dateRange = draft.from || draft.to ? [draft.from, draft.to].join(',') : undefined
  editing.value = null
  await router.replace({ path: route.path, query })
}
function choiceOptions(options: Record<string, string>, field: Field) {
  return Object.entries(options).map(([id, name]) => ({
    id,
    name,
    icon: field === 'operation' ? `/images/icons/${walletOperations[id].icon}` : undefined,
  }))
}

async function fetchPage(after?: string) {
  clearTimeout(retryTimer)
  const version = ++requestVersion
  pending.value = true
  failed.value = false
  try {
    const { transactions } = await gql<{ transactions: {
      edges: { node: WalletTransaction }[]
      pageInfo: { endCursor?: string; hasNextPage: boolean }
    } }>('transactions', { filter: { userId: props.userId, ...filters.value }, pagination: { first: 12, after }, hasSupportAccess: false }, retry.onResponse)
    if (version !== requestVersion) return
    const results = [...(after ? rows.value : []), ...transactions.edges.map(edge => edge.node).filter(Boolean)]
    rows.value = [...new Map(results.map(transaction => [transaction.id, transaction])).values()]
    cursor.value = transactions.pageInfo.endCursor ?? ''
    hasMore.value = transactions.pageInfo.hasNextPage && !!cursor.value && cursor.value !== after
  } catch {
    if (version === requestVersion) {
      failed.value = true
      if (!retry.waiting.value) retryTimer = setTimeout(() => void fetchPage(after), 5_000)
    }
  } finally { if (version === requestVersion) pending.value = false }
}
function reset() {
  rows.value = []
  cursor.value = ''
  hasMore.value = false
  void fetchPage()
}
function operation(transaction: WalletTransaction) {
  return walletOperations[transaction.operation] ?? { name: 'Операция', icon: 'Wallet.png' }
}
function method(transaction: WalletTransaction) {
  return transaction.provider?.name || walletProviders[transaction.providerId ?? ''] || ''
}
function signedValue(transaction: WalletTransaction) {
  return `${transaction.direction === 'OUT' ? '−' : '+'}${formatWalletMoney(Math.abs(transaction.value))}`
}
function statusClass(transaction: WalletTransaction) {
  return ['FAILED', 'ROLLED_BACK'].includes(transaction.status) ? 'history-red'
    : ['PENDING', 'PROCESSING'].includes(transaction.status) ? 'c-brand' : ''
}
retry.refreshWhenReady(() => fetchPage(failed.value ? cursor.value || undefined : undefined))
onMounted(() => {
  watch(filterKey, reset, { immediate: true })
  observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting) && hasMore.value && !pending.value && !failed.value) void fetchPage(cursor.value)
  }, { rootMargin: '250px' })
  watch([sentinel, pending], ([element, busy], [previous]) => {
    if (previous) observer?.unobserve(previous)
    if (element && !busy) observer?.observe(element)
  })
})
onBeforeUnmount(() => { requestVersion++; clearTimeout(retryTimer); observer?.disconnect() })
</script>

<style scoped>
.wallet-history { margin-top: 28px; }
.history-content { max-width: 810px; }
.history-filters { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; margin-bottom: 20px; }
.history-chip { flex: none; height: 36px; border-radius: 8px; padding: 0 16px; background: var(--bg-tertiary); font-size: 14px; }
.history-chip:hover { background: var(--bg-tertiary-hover); }
.history-chip.active { background: var(--btn); color: #fff; }
.history-icon { display: grid; place-items: center; padding: 0; width: 40px; }
.history-row { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 0; min-height: 60px; text-align: left; }
.history-row + .history-row { border-top: 1px solid var(--border-tertiary); }
button.history-row:hover .history-main > span { color: var(--brand); }
.history-row > img { flex: none; }
.history-main, .history-end { display: grid; min-width: 0; }
.history-main { flex: 1; }
.history-end { text-align: right; }
.history-main small, .history-end small { font-size: 12px; }
.history-main small { color: var(--text-secondary); }
.history-red { color: var(--red); }
.history-empty { display: grid; justify-items: center; gap: 8px; padding: 28px 0; text-align: center; }
.history-empty h2 { font-size: 20px; }
.history-empty p { color: var(--text-secondary); }
.history-avatar-sk { width: 32px; height: 32px; border-radius: 50%; }
.history-text-sk { width: 132px; height: 18px; }
.history-amount-sk { margin-left: auto; width: 70px; height: 18px; }
.history-sentinel { height: 1px; }
.history-filter-form { display: grid; gap: 16px; }
.history-filter-form fieldset { margin: 0; padding: 0; min-width: 0; border: 0; }
.history-filter-form legend { font-size: 13px; color: var(--text-secondary); padding: 0; margin-bottom: 8px; }
.history-range { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.history-full { width: 100%; }
.history-detail-head { display: grid; justify-items: center; text-align: center; }
.history-detail-image { width: 56px; height: 56px; object-fit: contain; margin-bottom: 12px; }
.history-detail-head h3 { font-size: 16px; font-weight: 400; }
.history-detail-head strong { font-size: 20px; font-weight: 700; }
.history-details dl { display: grid; gap: 14px; margin: 20px 0; text-align: left; }
.history-details dl div { display: flex; justify-content: space-between; gap: 16px; }
.history-details dd { margin: 0; text-align: right; }
.history-details dt { color: var(--text-secondary); }
@media (min-width: 720px) {
  .wallet-history { margin-top: 40px; }
  .history-chip { padding-inline: 20px; height: 44px; }
  .history-icon { width: 44px; padding: 0; }
  .history-filters { margin-bottom: 24px; }
  .history-row { gap: 16px; padding: 16px 0; }
  .history-detail-image { margin-bottom: 16px; }
}
@media (min-width: 1024px) { .history-content { max-width: 689px; } }
@media (min-width: 1280px) { .history-content { max-width: 810px; } }
</style>
