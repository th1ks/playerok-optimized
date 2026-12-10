<template>
  <button type="button" class="refund-trigger" aria-label="Возвраты за Premium" title="Возвраты за Premium"
    aria-haspopup="dialog" :aria-expanded="open" @click="toggle(true)"><Icon name="refresh-circle" :size="24" /></button>
  <AppModal :open="open" title="Возвраты за Premium" @close="toggle(false)">
    <fieldset class="refund-periods" :disabled="restoring || writing || sending">
      <legend>Период</legend>
      <div class="refund-choices">
        <button v-for="(label, value) in refundPeriods" :key="value" type="button"
          :aria-pressed="selection.period === value" @click="choose(value)">{{ label }}</button>
      </div>
      <div v-if="selection.period === 'custom'" class="refund-dates">
        <label>С<input type="date" :value="selection.from" :max="selection.to || undefined" @input="dateChanged('from', $event)" /></label>
        <label>По<input type="date" :value="selection.to" :min="selection.from || undefined" @input="dateChanged('to', $event)" /></label>
      </div>
    </fieldset>
    <div class="refund-counts" role="status" aria-live="polite">
      <div><span>Сделок за период</span><strong>{{ count }}</strong></div>
      <div v-if="matches && progress?.phase === 'ready' && progress.total !== progress.found">
        <span>К отправке</span><strong>{{ progress.total }}</strong>
      </div>
      <p v-if="statusText">{{ statusText }}</p>
      <p v-if="matches && progress?.uncertain && !sending">Проверьте историю чата. Есть ссылки без подтверждения доставки.</p>
    </div>
    <template #footer>
      <div class="refund-actions">
        <button v-if="busyJob" type="button" class="btn" :disabled="writing || progress?.phase === 'stopping'" @click="act('stop')">Остановить</button>
        <template v-else>
          <button type="button" class="btn refund-recheck" aria-label="Обновить количество сделок" title="Обновить количество сделок"
            :disabled="restoring || preparing || writing || !valid" @click="preview"><Icon name="refresh-circle" :size="22" /></button>
          <button v-if="matches && (progress?.phase === 'done' || (progress?.phase === 'ready' && !progress.total))"
            type="button" class="btn btn-primary" @click="toggle(false)">Закрыть</button>
          <button v-else type="button" class="btn btn-primary" :disabled="!canSend" @click="act('send')">Отправить в поддержку</button>
        </template>
      </div>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { refundBounds, refundPeriods, type RefundPeriod, type RefundProgress, type RefundRequest } from '#shared/utils/supportRefunds'

const emit = defineEmits<{ sent: [] }>()
const route = useRoute()
const router = useRouter()
const { viewer } = useViewer()
const open = computed(() => route.query.refunds === '1')
function toggle(show: boolean) {
  const query = { ...route.query }
  if (show) query.refunds = '1'
  else delete query.refunds
  void router.replace({ path: route.path, query, hash: route.hash })
}

const selection = ref<RefundRequest>({ period: 'all' })
const progress = ref<RefundProgress>()
const restoring = ref(true)
const preparing = ref(false)
const writing = ref(false)
const errorText = ref('')
const valid = computed(() => !!refundBounds(selection.value))
function samePeriod(a: RefundRequest | null | undefined, b: RefundRequest) {
  return a?.period === b.period && (b.period !== 'custom' || (a.from === b.from && a.to === b.to))
}
const matches = computed(() => !restoring.value && !preparing.value && valid.value && samePeriod(progress.value?.selection, selection.value))
const sending = computed(() => progress.value?.phase === 'sending' || progress.value?.phase === 'stopping')
const busyJob = computed(() => sending.value || (matches.value && progress.value?.phase === 'collecting'))
const canSend = computed(() => matches.value && !writing.value && !errorText.value && progress.value?.phase === 'ready' && progress.value.total > 0)
const count = computed(() => {
  const p = progress.value
  if (!matches.value || !p || (p.phase === 'collecting' && !p.found)) return '—'
  return p.found
})
const statusText = computed(() => {
  if (errorText.value) return errorText.value
  if (!valid.value) return 'Укажите начало и конец периода.'
  if (restoring.value || preparing.value || progress.value?.phase === 'collecting') return 'Ищем сделки…'
  if (progress.value?.phase === 'sending') return 'Отправляем ссылки в поддержку…'
  if (progress.value?.phase === 'stopping') return 'Останавливаем…'
  if (progress.value?.phase === 'stopped') return 'Остановлено'
  if (progress.value?.phase === 'done') return 'Готово'
  if (progress.value?.phase === 'error') return progress.value.error
  return ''
})

const endpoint = '/api/chats/support-refunds'
const draftKey = computed(() => `support-refund-period:${viewer.value?.id ?? ''}`)
function rememberDraft(value: RefundRequest | null) {
  try {
    if (value) sessionStorage.setItem(draftKey.value, JSON.stringify(value))
    else sessionStorage.removeItem(draftKey.value)
  } catch {}
}
function readDraft(): RefundRequest | undefined {
  try {
    const stored = JSON.parse(sessionStorage.getItem(draftKey.value) ?? 'null')
    if (stored && Object.hasOwn(refundPeriods, stored.period)) return stored
  } catch {}
}

let version = 0
let timer: ReturnType<typeof setTimeout>
let queue = Promise.resolve()
let disposed = false
function apply(data: RefundProgress) {
  if (data.sent > 0 && (progress.value?.run !== data.run || data.sent > (progress.value?.sent ?? 0))) emit('sent')
  progress.value = data
}
function observe() {
  clearTimeout(timer)
  if (busyJob.value) timer = setTimeout(() => void load(false), 1000)
}
async function load(restore: boolean) {
  const revision = ++version
  clearTimeout(timer)
  if (restore) { restoring.value = true; preparing.value = false }
  try {
    await queue
    if (disposed || revision !== version) return
    const data = await $fetch<RefundProgress>(endpoint, { retry: 0 })
    if (disposed || revision !== version) return
    apply(data)
    errorText.value = ''
    restoring.value = false
    if (restore) {
      selection.value = (sending.value ? data.selection : readDraft()) ?? data.selection ?? { period: 'all' }
      if (open.value && !sending.value && valid.value && (!samePeriod(data.selection, selection.value) ||
          ((data.phase === 'ready' || data.phase === 'done') && Date.now() - data.updated > 60_000))) { preview(); return }
    } else if (data.selection) selection.value = data.selection
    observe()
  } catch {
    if (disposed || revision !== version) return
    restoring.value = false
    errorText.value = 'Не удалось загрузить состояние. Обновите количество сделок.'
    if (busyJob.value) timer = setTimeout(() => void load(false), 3000)
  }
}
function preview() {
  if (sending.value || writing.value) return
  const revision = ++version
  clearTimeout(timer)
  const choice = { ...selection.value }
  rememberDraft(choice)
  errorText.value = ''
  preparing.value = valid.value
  if (!valid.value) return
  // Keep rapid period changes in order, even when the previous POST is still in flight.
  queue = queue.then(async () => {
    if (disposed || revision !== version) return
    try {
      const data = await $fetch<RefundProgress>(endpoint, { method: 'POST', body: { action: 'preview', ...choice }, keepalive: true, retry: 0 })
      if (disposed || revision !== version) return
      apply(data)
      if (data.selection) selection.value = data.selection
      rememberDraft(null)
      preparing.value = false
      observe()
    } catch {
      if (disposed || revision !== version) return
      preparing.value = false
      errorText.value = 'Не удалось посчитать сделки. Попробуйте ещё раз.'
    }
  })
}
function choose(period: RefundPeriod) {
  if (selection.value.period === period) return
  selection.value = { period }
  preview()
}
function dateChanged(field: 'from' | 'to', event: Event) {
  selection.value = { ...selection.value, [field]: (event.target as HTMLInputElement).value }
  preview()
}
async function act(action: 'send' | 'stop') {
  if (writing.value || (action === 'send' && !canSend.value)) return
  const revision = ++version
  clearTimeout(timer)
  writing.value = true
  errorText.value = ''
  try {
    const data = await $fetch<RefundProgress>(endpoint, { method: 'POST', body: { action, run: progress.value?.run }, keepalive: true, retry: 0 })
    if (disposed || revision !== version) return
    apply(data)
    observe()
  } catch (error: any) {
    if (disposed || revision !== version) return
    errorText.value = error.data?.message || 'Не удалось получить состояние отправки'
    timer = setTimeout(() => void load(false), 1500)
  } finally { writing.value = false }
}
onMounted(() => watch(open, show => { if (show) void load(true) }, { immediate: true }))
onBeforeUnmount(() => { disposed = true; clearTimeout(timer) })
</script>

<style scoped>
.refund-trigger { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; color: var(--text-secondary); }
.refund-trigger:hover, .refund-trigger:focus-visible { background: var(--bg-tertiary); color: var(--brand); }
.refund-periods { min-width: 0; margin: 0; padding: 0; border: 0; }
.refund-periods legend { margin-bottom: 10px; font-size: 14px; font-weight: 600; }
.refund-choices { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.refund-choices button, .refund-dates input { min-height: 40px; padding: 8px; border-radius: 8px; color: var(--text-primary); background: var(--bg-tertiary); font: inherit; font-size: 14px; }
.refund-choices button[aria-pressed=true] { color: #fff; background: var(--btn); }
.refund-dates { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
.refund-dates label { display: grid; gap: 4px; min-width: 0; color: var(--text-secondary); font-size: 13px; }
.refund-dates input { width: 100%; min-width: 0; border: 0; }
.refund-counts { display: grid; gap: 8px; }
.refund-counts > div { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
.refund-counts strong { font-variant-numeric: tabular-nums; }
.refund-counts p { margin: 0; color: var(--text-secondary); font-size: 14px; }
.refund-actions { display: flex; gap: 8px; }
.refund-actions .btn { flex: 1; }
.refund-actions .refund-recheck { flex: 0 0 48px; }
</style>
