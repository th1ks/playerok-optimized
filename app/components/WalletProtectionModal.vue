<template>
  <AppModal :open="open" :title="sent ? 'Введите код из почты' : ''" :back="sent" @back="!busy && reset()" @close="!busy && emit('close')">
    <div v-if="!sent" class="protection-intro">
      <img src="/images/icons/Lock.png" alt="" width="56" height="56" />
      <h2>Защита средств</h2>
      <p>Если функция включена, то будет запрашиваться код с почты при создании выплаты на новые реквизиты и оплате с баланса, кроме оплаты премиумов</p>
    </div>
    <form v-else :id="formId" class="protection-form" @submit.prevent="confirm">
      <p v-if="viewer?.email" class="c-secondary">Мы отправили письмо на {{ viewer.email }}</p>
      <label class="fi"><input v-model="code" class="fi-input" placeholder="Код из письма" inputmode="numeric" autocomplete="one-time-code" maxlength="6" /><span class="fi-label">Код из письма</span></label>
      <button type="button" class="c-brand" :disabled="busy || remaining > 0" @click="send">
        {{ remaining ? `Отправить повторно через ${remaining} сек.` : 'Отправить повторно' }}
      </button>
    </form>
    <p v-if="error" class="protection-error" role="alert">{{ error }}</p>
    <template #footer>
      <button v-if="sent" class="btn btn-primary protection-full" type="submit" :form="formId" :disabled="busy || !/^\d{6}$/.test(code)">Подтвердить</button>
      <button v-else type="button" class="btn protection-full" :class="active ? 'protection-disable' : 'btn-primary'" :disabled="busy || !viewer?.email" @click="send">
        {{ active ? 'Отключить' : 'Включить' }}
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const formId = useId()
const { gql } = useApi()
const { viewer, load } = useViewer()
const active = computed(() => !!viewer.value?.isFundsProtectionActive)
const target = ref(!active.value)
const sent = ref(false)
const busy = ref(false)
const code = ref('')
const error = ref('')
const delayUntil = ref(0)
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | undefined
const remaining = computed(() => Math.max(0, Math.ceil((delayUntil.value - now.value) / 1000)))

function reset() { sent.value = false; error.value = ''; code.value = '' }
async function send() {
  if (busy.value || !viewer.value?.email) return
  if (!sent.value) target.value = !active.value
  busy.value = true
  error.value = ''
  try {
    const data = await gql<{ sendFundsProtectionEmailCode: boolean }>('sendFundsProtectionEmailCode', { input: { type: target.value ? 'ENABLE' : 'DISABLE' } })
    if (!data.sendFundsProtectionEmailCode) throw new Error('Не удалось отправить код')
    sent.value = true
    now.value = Date.now()
    delayUntil.value = now.value + 60_000
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Не удалось отправить код' }
  finally { busy.value = false }
}
async function confirm() {
  if (busy.value || !/^\d{6}$/.test(code.value)) return
  busy.value = true
  error.value = ''
  try {
    const data = await gql<{ setFundsProtectionActive: boolean }>('setFundsProtectionActive', { input: { isFundsProtectionActive: target.value, confirmationCode: code.value } })
    if (data.setFundsProtectionActive !== target.value) throw new Error('Не удалось обновить защиту средств')
    if (viewer.value) viewer.value = { ...viewer.value, isFundsProtectionActive: target.value }
    void load(true)
    emit('close')
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Не удалось обновить защиту средств' }
  finally { busy.value = false }
}
onMounted(() => { clock = setInterval(() => { now.value = Date.now() }, 1000) })
onBeforeUnmount(() => clearInterval(clock))
</script>

<style scoped>
.protection-intro, .protection-form { display: grid; gap: 12px; }
.protection-intro { justify-items: center; padding-top: 16px; text-align: center; }
.protection-intro h2 { font-size: 22px; }
.protection-intro p { font-size: 14px; color: var(--text-secondary); }
.protection-error, .protection-disable { color: var(--red); }
.protection-full { width: 100%; }
.protection-form button:disabled { color: var(--text-secondary); }
</style>
