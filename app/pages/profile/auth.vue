<template>
  <div class="au container">
    <!-- already signed in -->
    <template v-if="viewer">
      <div class="au-head"><h1 class="au-title">Профиль</h1></div>
      <div class="au-col">
        <div class="au-me">
          <UserAvatar :name="viewer.username" :src="imgSize(viewer.profile?.avatarURL, 112, 112)"
            :fallback-src="viewerAvatarURLs(viewer.profile).slice(1).map(url => imgSize(url, 112, 112))" :size="56" eager />
          <span class="au-me-meta"><span class="au-me-name">{{ viewer.username }}</span><span class="au-me-sub">{{ viewer.email || '' }}</span></span>
        </div>
        <NuxtLink v-if="returnUrl" :to="returnUrl" class="au-submit au-link">{{ returnUrl.split('?')[0] === '/sell' ? 'Перейти к созданию товара' : 'Вернуться к покупке' }}</NuxtLink>
        <button type="button" class="au-provider au-logout" @click="onLogout"><Icon name="log-out" :size="24" /><span>Выйти</span></button>
      </div>
    </template>

    <!-- step 1: providers + e-mail -->
    <template v-else>
      <div class="au-head"><h1 class="au-title">Вход или регистрация</h1></div>
      <section class="au-col">
        <ul class="au-providers">
          <li><a :href="oauth('vk')" class="au-provider"><img src="/images/icons/VK.svg" alt="" width="32" height="32" /><span>Войти с VK ID</span></a></li>
          <li><a :href="oauth('google')" class="au-provider"><img src="/images/icons/Google.svg" alt="" width="32" height="32" /><span>Войти через Google</span></a></li>
        </ul>
        <form class="au-form" novalidate @submit.prevent="sendCode()">
          <label class="au-field" :class="{ filled: !!email, invalid: !!emailError }">
            <input v-model="email" type="email" name="email" inputmode="email" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" :disabled="busy" @input="emailError = ''" />
            <span class="au-label">Адрес электронной почты</span>
          </label>
          <p v-if="emailError" class="au-error">{{ emailError }}</p>
          <button type="submit" class="au-submit" :class="{ idle: !email.trim() }" :disabled="busy" :aria-busy="busy">
            <span v-if="busy" class="skeleton skeleton-action" aria-hidden="true" />
            <span :class="{ 'sr-only': busy }">Получить код</span>
          </button>
        </form>
        <p class="au-terms">Продолжая регистрацию или вход, вы принимаете условия <NuxtLink to="/agreement">Пользовательского соглашения</NuxtLink> и <NuxtLink to="/privacy">Политики конфиденциальности</NuxtLink></p>
      </section>
    </template>

    <!-- step 2: code from the e-mail, in the "Вход" dialog like the original -->
    <AppModal :open="step === 'code'" title="Вход" full @close="closeCode">
      <section class="au-code">
        <img src="/images/icons/Key.png" alt="" width="56" height="56" class="au-key" />
        <h3 class="au-code-title">Введите код из почты</h3>
        <p class="au-code-caption">Мы отправили письмо на {{ email }}</p>
        <div class="au-otp" :class="{ invalid: !!codeError, busy }" @paste.prevent="onPaste">
          <input v-for="i in 6" :key="i" :ref="(el) => (otpEls[i - 1] = el as HTMLInputElement)" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" class="au-otp-box" :value="digits[i - 1]" :disabled="busy" @input="onDigit(i - 1, $event)" @keydown="onOtpKey(i - 1, $event)" @focus="($event.target as HTMLInputElement).select()" />
        </div>
        <p v-if="codeError" class="au-error au-error-c">{{ codeError }}</p>
        <button v-if="resendIn <= 0" type="button" class="au-resend" :disabled="busy" @click="sendCode(true)">Отправить повторно</button>
        <p v-else class="au-timer">Отправить повторно через {{ resendIn }} с.</p>
      </section>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import type { Viewer } from '~/composables/useViewer'
/** /profile/auth — e-mail code login like the original. OAuth buttons lead to Playerok's providers. */
definePageMeta({ layout: 'game', alias: '/login' })
useSeoMeta({ title: 'Вход или регистрация на Playerok' })

const route = useRoute()
const router = useRouter()
const { viewer, load, logout, acceptLogin } = useViewer()
const returnUrl = computed(() => { const r = route.query.returnUrl; return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : '' })
function oauth(p: 'vk' | 'google') { return `https://sapi.playerok.com/auth/v1/auth/providers/${p}/start?referer=${encodeURIComponent(returnUrl.value || '/')}` }

const step = ref<'email' | 'code'>('email')
const email = ref('')
const emailError = ref('')
const codeError = ref('')
const busy = ref(false)
const emailValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()))

const RESEND = 60
const resendIn = ref(0)
let tick: ReturnType<typeof setInterval> | undefined
function startTimer() { resendIn.value = RESEND; clearInterval(tick); tick = setInterval(() => { if (--resendIn.value <= 0) clearInterval(tick) }, 1000) }
onBeforeUnmount(() => clearInterval(tick))

async function sendCode(again = false) {
  if (busy.value) return
  if (!email.value.trim()) { emailError.value = 'Обязательное поле'; return }
  if (!emailValid.value) { emailError.value = 'Некорректный адрес электронной почты'; return }
  busy.value = true
  try {
    const r = await $fetch<{ ok: boolean; error?: string }>('/api/auth/email', { method: 'POST', body: { email: email.value.trim().toLowerCase() } })
    if (!r.ok) { (again ? codeError : emailError).value = r.error || 'Не удалось отправить код. Попробуйте снова.'; return }
    step.value = 'code'
    digits.value = ['', '', '', '', '', '']
    codeError.value = ''
    startTimer()
    setTimeout(() => otpEls[0]?.focus(), 300)
  } catch {
    (again ? codeError : emailError).value = 'Не удалось отправить код. Попробуйте снова.'
  } finally {
    busy.value = false
  }
}

/* six-box code input */
const digits = ref<string[]>(['', '', '', '', '', ''])
const otpEls: HTMLInputElement[] = []
function setDigit(i: number, v: string) { const d = [...digits.value]; d[i] = v; digits.value = d }
function onDigit(i: number, e: Event) {
  const el = e.target as HTMLInputElement
  const v = el.value.replace(/\D/g, '')
  if (!v) { setDigit(i, ''); el.value = ''; return }
  // several digits at once (autofill, fast typing) spread over the boxes
  const chars = v.split('')
  for (let k = 0; k < chars.length && i + k < 6; k++) setDigit(i + k, chars[k]!)
  el.value = digits.value[i] ?? ''
  otpEls[Math.min(5, i + chars.length)]?.focus()
  codeError.value = ''
  maybeSubmit()
}
function onOtpKey(i: number, e: KeyboardEvent) {
  if (e.key === 'Backspace' && !digits.value[i] && i > 0) { setDigit(i - 1, ''); otpEls[i - 1]?.focus(); e.preventDefault() }
  else if (e.key === 'ArrowLeft' && i > 0) otpEls[i - 1]?.focus()
  else if (e.key === 'ArrowRight' && i < 5) otpEls[i + 1]?.focus()
}
function onPaste(e: ClipboardEvent) {
  const v = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6)
  if (!v) return
  digits.value = Array.from({ length: 6 }, (_, k) => v[k] ?? '')
  otpEls[Math.min(5, v.length)]?.focus()
  maybeSubmit()
}
function maybeSubmit() { if (digits.value.join('').length === 6) confirm() }

async function confirm() {
  if (busy.value) return
  busy.value = true
  try {
    const r = await $fetch<{ ok: boolean; error?: string; viewer?: Viewer }>('/api/auth/code', { method: 'POST', body: { email: email.value.trim().toLowerCase(), code: digits.value.join('') } })
    if (!r.ok) { codeError.value = r.error || 'Неверный код'; digits.value = ['', '', '', '', '', '']; nextTick(() => otpEls[0]?.focus()); return }
    if (r.viewer) acceptLogin(r.viewer)
    else await load(true)
    router.replace(returnUrl.value || '/')
  } catch {
    codeError.value = 'Не удалось выполнить вход. Попробуйте снова.'
  } finally {
    busy.value = false
  }
}
function closeCode() { step.value = 'email'; codeError.value = ''; clearInterval(tick); resendIn.value = 0 }
async function onLogout() { await logout(); step.value = 'email' }
onMounted(() => { load() })
</script>

<style scoped>
.au { display: flex; flex-direction: column; padding-bottom: 40px; }
.au-head { padding: 20px 0; }
.au-title { margin: 0; font-size: 20px; line-height: 140%; font-weight: 700; }
.au-col { width: 100%; }

/* providers */
.au-providers { display: flex; flex-direction: column; gap: 12px; margin: 0 0 32px; padding: 0; }
.au-provider { display: flex; align-items: center; width: 100%; padding: 14px 16px; border-radius: 12px; background: var(--bg-tertiary); color: var(--brand); font-size: 16px; line-height: 160%; transition: background-color .15s var(--ease-default); }
.au-provider:hover { background: var(--bg-tertiary-hover); }
.au-provider img, .au-provider :deep(svg) { flex-shrink: 0; width: 32px; height: 32px; }
.au-provider span { margin-left: 12px; }
html.light .au-provider { background: var(--bg-tertiary); }
html.light .au-provider:hover { background: var(--bg-tertiary-hover); }

/* e-mail field with a floating label */
.au-form { margin-bottom: 16px; }
.au-field { position: relative; display: flex; margin-bottom: 20px; padding: 27px 12px 7px; border-radius: 8px; background: var(--bg-tertiary); cursor: text; transition: background-color .15s var(--ease-default), box-shadow .15s var(--ease-default); }
.au-field:hover { background: var(--bg-tertiary-hover); }
.au-field:focus-within { background: var(--bg-tertiary); box-shadow: inset 0 0 0 1px var(--brand); }
.au-field.invalid { box-shadow: inset 0 0 0 1px var(--red); background: var(--red-bg); }
.au-field.invalid .au-label { color: var(--red); }
.au-field input { width: 100%; padding: 0; border: 0; outline: 0; background: transparent; color: var(--text-primary); font-size: 16px; line-height: 160%; }
.au-label { position: absolute; left: 0; top: 0; max-width: calc(100% - 24px); transform: translate(12px, 17px); transform-origin: left top; color: var(--gray-2); font-size: 16px; line-height: 160%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: transform .2s var(--ease-out), font-size .2s var(--ease-out); pointer-events: none; }
.au-field:focus-within .au-label, .au-field.filled .au-label { transform: translate(12px, 7px); font-size: 12px; line-height: 170%; }
.au-error { margin: -12px 0 16px; color: var(--red); font-size: 14px; line-height: 170%; }
.au-submit { display: flex; align-items: center; justify-content: center; width: 100%; padding: 6px 20px 8px; border-radius: 8px; background: var(--btn); color: #fff; font-size: 16px; line-height: 160%; font-weight: 700; box-shadow: inset 0 -2px 0 var(--btn-shadow); transition: background-color .15s var(--ease-default); }
.au-submit:hover { background: var(--btn-hover); }
.au-submit:disabled { cursor: progress; }
.au-submit.idle { background: var(--gray-3); color: #fff; box-shadow: none; }
.au-submit.idle:hover { background: var(--gray-3); }
.au-terms { margin: 0; color: var(--text-secondary); font-size: 12px; line-height: 1.7; }
.au-terms a { color: var(--brand); }
.au-terms a:hover { color: var(--brand-hover); }

/* code step (inside the dialog) */
.au-code { display: flex; flex-direction: column; align-items: center; text-align: center; }
.au-key { width: 56px; height: 56px; margin-top: 14px; }
.au-code-title { margin: 12px 0 0; font-size: 20px; line-height: 140%; font-weight: 700; }
.au-code-caption { margin: 6px 0 0; color: var(--text-secondary); font-size: 14px; line-height: 170%; word-break: break-all; }
.au-otp { display: flex; gap: 8px; width: 100%; margin-top: 24px; }
.au-otp-box { flex: 1 1 0; min-width: 0; height: 56px; padding: 0; border: 0; border-radius: 8px; background: var(--bg-tertiary); color: var(--text-primary); font-size: 20px; line-height: 1.5; font-weight: 700; text-align: center; outline: 0; caret-color: var(--brand); transition: color .15s var(--ease-default); }
.au-otp-box:focus { color: var(--brand); }
.au-otp.invalid .au-otp-box { box-shadow: inset 0 0 0 1px var(--red); animation: au-shake .3s var(--ease-out); }
.au-otp.busy .au-otp-box { opacity: .6; }
@keyframes au-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
.au-error-c { margin: 12px 0 0; }
.au-resend { margin-top: 24px; color: var(--brand); font-size: 14px; line-height: 170%; }
.au-resend:hover { color: var(--brand-hover); }
.au-timer { margin: 24px 0 0; color: var(--gray-2); font-size: 14px; line-height: 170%; }

/* signed-in view */
.au-me { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
.au-me-meta { display: flex; flex-direction: column; min-width: 0; }
.au-me-name { font-size: 18px; font-weight: 600; }
.au-me-sub { color: var(--text-secondary); font-size: 14px; }
.au-link { margin-bottom: 16px; }
.au-logout { color: var(--text-primary); }

@media (min-width: 720px) {
  .au-head { padding: 26px 0; }
  .au-title { font-size: 24px; line-height: 135%; }
  .au-providers { gap: 16px; margin-bottom: 32px; }
  .au-provider { padding: 20px 22px; font-size: 18px; line-height: 155%; }
  .au-field { margin-bottom: 24px; padding: 35px 20px 13px; }
  .au-field input { font-size: 18px; line-height: 155%; }
  .au-label { transform: translate(20px, 23px); font-size: 18px; line-height: 155%; }
  .au-field:focus-within .au-label, .au-field.filled .au-label { transform: translate(20px, 13px); font-size: 14px; line-height: 170%; }
  .au-submit { padding: 11px 20px 13px; font-size: 18px; line-height: 155%; }
  .au-terms { font-size: 14px; }
}
@media (min-width: 1024px) {
  .au-key { margin-top: 12px; }
  .au-code-title { margin-top: 16px; font-size: 24px; line-height: 135%; }
  .au-code-caption { margin-top: 12px; font-size: 16px; line-height: 160%; }
  .au-otp { gap: 12px; margin-top: 32px; }
  .au-otp-box { flex: 0 0 76px; height: 76px; font-size: 24px; }
  .au-resend, .au-timer { margin-top: 32px; font-size: 16px; }
}
@media (min-width: 1024px) { .au-col { width: 398px; } .au-providers { margin-bottom: 40px; } }
@media (min-width: 1440px) { .au-col { width: 507px; } }
</style>
