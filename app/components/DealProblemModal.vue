<template>
  <AppModal :open="open" :title="choice || details ? 'Сообщить о проблеме' : ''" :back="details" @back="step = 'choose'" @close="close">
    <div v-if="open && notice" class="report-notice">
      <img :src="notice.image" alt="" width="88" height="88" />
      <h2>{{ notice.title }}</h2>
      <p>{{ notice.caption }}</p>
    </div>
    <div v-else-if="open && choice" class="report-choices">
      <p>Выберите причину</p>
      <button v-for="reason in reasons" :key="reason.id" type="button" class="report-choice" @click="select(reason)">
        <span>{{ reason.title }}</span><Icon name="chevron-right" :size="20" />
      </button>
      <span v-for="n in loading ? 4 : 0" :key="n" class="skeleton report-skeleton" />
      <button v-if="loadError" type="button" class="report-choice" @click="loadReasons">{{ loadError }}</button>
      <div v-if="cursor" ref="sentinel" aria-hidden="true" />
    </div>
    <form v-else-if="open && details && selected" id="deal-problem-form" class="report-form" @submit.prevent="submit">
      <h2>{{ selected.title }}</h2>
      <p v-if="selected.text">{{ selected.text }}</p>
      <textarea v-model="description" rows="5" maxlength="1000" placeholder="Опишите проблему" aria-label="Опишите проблему"
        :aria-invalid="!!validation || !!submitError" />
      <p v-if="validation || submitError" class="report-error" role="alert">{{ validation || submitError }}</p>
    </form>
    <template v-if="!choice" #footer>
      <div class="report-footer">
        <button v-if="details" type="submit" form="deal-problem-form" class="btn report-submit" :disabled="saving">Отправить</button>
        <button v-else-if="step === 'finished'" type="button" class="btn report-submit" @click="showReasons">Продолжить</button>
        <button v-else type="button" class="btn report-submit" @click="close">{{ step === 'success' ? 'Хорошо' : 'Понятно, спасибо' }}</button>
        <NuxtLink v-if="step === 'early' && deal.chat?.id" :to="`/chats/${deal.chat.id}`" @click="close">Продавец не отвечает</NuxtLink>
      </div>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import type { DealDetails } from '#shared/utils/deal'

type Step = 'early' | 'finished' | 'cooldown' | 'choose' | 'details' | 'success'
type Reason = { id: string; title: string; text?: string }
type ReasonsPage = { edges: { node: Reason | null }[]; pageInfo?: { endCursor?: string; hasNextPage?: boolean } }
const props = defineProps<{ open: boolean; deal: DealDetails }>()
const emit = defineEmits<{ close: []; updated: [deal: DealDetails] }>()
const { gql } = useApi()
const step = ref<Step>('choose')
const choice = computed(() => step.value === 'choose')
const details = computed(() => step.value === 'details')
const reasons = shallowRef<Reason[]>([])
const selected = shallowRef<Reason>()
const description = ref('')
const validation = ref('')
const loadError = ref('')
const submitError = ref('')
const loading = ref(false)
const saving = ref(false)
const cursor = ref<string>()
const sentinel = ref<HTMLElement>()
let reasonsRequest: AbortController | undefined
const notices = {
  early: { image: '/images/emojis/FoldedHands.png', title: 'Прошло менее 24 ч.', caption: 'Мы не можем вмешаться в сделку в первые 24 ч. Решите проблему с продавцом в чате' },
  finished: { image: '/images/emojis/CrossMark.png', title: 'Сделка завершена', caption: 'Мы постараемся помочь, но не гарантируем решение проблемы' },
  cooldown: { image: '/images/emojis/FoldedHands.png', title: 'Слишком часто', caption: 'Проблема была решена менее часа назад. Попробуйте позже' },
  success: { image: '/images/icons/SuccessRed.svg', title: 'Вы сообщили о проблеме', caption: 'Сделка отправлена на проверку' },
}
const notice = computed(() => step.value === 'choose' || step.value === 'details' ? undefined : notices[step.value])

function showReasons() {
  step.value = 'choose'
  if (!reasons.value.length) void loadReasons()
}

watch(() => props.open, (open) => {
  if (!open) {
    reasonsRequest?.abort()
    reasonsRequest = undefined
    loading.value = false
    return
  }
  reasons.value = []
  cursor.value = undefined
  selected.value = undefined
  description.value = ''
  validation.value = ''
  loadError.value = ''
  submitError.value = ''
  const now = Date.now()
  const created = props.deal.createdAt ? Date.parse(props.deal.createdAt) : NaN
  if (props.deal.logs?.some(log => log.event === 'PROBLEM_RESOLVED' && Date.parse(log.createdAt) > now - 3600_000)) step.value = 'cooldown'
  else if (['CONFIRMED', 'ROLLED_BACK'].includes(props.deal.status ?? '')) step.value = 'finished'
  else if (props.deal.status === 'PAID' && created > now - 86_400_000) step.value = 'early'
  else showReasons()
}, { immediate: true })

async function loadReasons() {
  if (loading.value || !props.open) return
  const controller = new AbortController()
  reasonsRequest = controller
  loading.value = true
  loadError.value = ''
  const after = cursor.value
  try {
    const active = ['PAID', 'SENT'].includes(props.deal.status ?? '')
    const { messageTemplates } = await gql<{ messageTemplates: ReasonsPage }>('messageTemplates', {
      pagination: { first: 24, after }, filter: { type: active ? 'ACTIVE_DEAL_PROBLEM' : 'FINISHED_DEAL_PROBLEM' },
    }, undefined, controller.signal)
    if (reasonsRequest !== controller) return
    const known = new Set(reasons.value.map(reason => reason.id))
    reasons.value = [...reasons.value, ...messageTemplates.edges.flatMap(({ node }) => node && !known.has(node.id) ? [node] : [])]
    const next = messageTemplates.pageInfo?.endCursor
    cursor.value = messageTemplates.pageInfo?.hasNextPage && next !== after ? next : undefined
    if (!reasons.value.length) loadError.value = 'Повторить загрузку причин'
  } catch {
    if (!controller.signal.aborted) loadError.value = 'Повторить загрузку причин'
  } finally {
    if (reasonsRequest === controller) { reasonsRequest = undefined; loading.value = false }
  }
}

watch([sentinel, loading], ([element, busy], _, onCleanup) => {
  if (!element || busy || loadError.value) return
  const observer = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) void loadReasons() }, { rootMargin: '80px' })
  observer.observe(element)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })
onBeforeUnmount(() => reasonsRequest?.abort())

function select(reason: Reason) {
  selected.value = reason
  description.value = ''
  validation.value = ''
  submitError.value = ''
  step.value = 'details'
}

function close() { if (!saving.value) emit('close') }

async function submit() {
  if (saving.value || !selected.value) return
  const text = description.value.trim()
  validation.value = !text ? 'Обязательное поле' : text.length < 6 || text.length > 1000 ? 'Введите проблему от 6 до 1000' : ''
  if (validation.value) return
  submitError.value = ''
  saving.value = true
  try {
    const { deal } = await $fetch<{ deal: DealDetails }>('/api/deals/action', {
      method: 'POST', body: { id: props.deal.id, action: 'report', text, reasonId: selected.value.id }, retry: 0,
    })
    step.value = 'success'
    emit('updated', deal)
  } catch (error: any) {
    submitError.value = error?.data?.message || 'Не удалось сообщить о проблеме'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.report-choices > p { margin: 0 0 4px; color: var(--text-secondary); font-size: 12px; }
.report-choice { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-block: 16px; border-bottom: 1px solid var(--divider); text-align: left; }
.report-choice:last-of-type { border-bottom-color: transparent; }
.report-choice .icon { flex: none; color: var(--text-secondary); }
.report-choice:hover { color: var(--brand); }
.report-skeleton { height: 45px; margin-block: 6px; }
.report-form { display: grid; gap: 12px; }
.report-form h2, .report-notice h2 { font-size: 20px; }
.report-form p, .report-notice p { font-size: 14px; white-space: pre-wrap; }
.report-form textarea { width: 100%; min-height: 140px; padding: 10px 12px; border: 0; border-radius: 8px; background: var(--gray-5); color: var(--text-primary); font-size: 16px; resize: none; }
.report-form textarea[aria-invalid=true] { outline: 1px solid var(--red); }
.report-error { color: var(--red); }
.report-notice, .report-footer { display: grid; justify-items: center; gap: 12px; text-align: center; }
.report-notice { padding-top: 16px; }
.report-notice p { color: var(--text-secondary); }
.report-submit { width: 100%; color: white; background: var(--red-badge); }
.report-submit:hover:not(:disabled) { background: var(--red); }
.report-footer a { color: var(--brand); font-size: 14px; }
</style>
