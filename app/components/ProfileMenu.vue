<template>
  <AppModal :open="open && !protectionOpen" :title="section === 'notifications' ? 'Уведомления' : 'Меню'" :back="section === 'notifications'" full @close="close" @back="section = 'main'">
    <Transition name="pm-sec" mode="out-in">
    <div v-if="viewer && section === 'main'" class="pm" key="main">
      <!-- user card: avatar xl + linked sign-in methods -->
      <section class="pm-sec pm-user">
        <UserAvatar :name="viewer.username" :src="imgSize(viewer.profile?.avatarURL, 240, 240)"
          :fallback-src="viewerAvatarURLs(viewer.profile).slice(1).map(url => imgSize(url, 240, 240))" :size="120" class="pm-ava" />
        <div class="pm-ids">
          <div v-if="viewer.email" class="pm-id">
            <img src="/images/icons/Inbox.png" width="32" height="32" alt="" />
            <span class="pm-id-col"><span class="pm-id-title">Адрес электронной почты</span><span class="pm-id-value">{{ viewer.email }}</span></span>
          </div>
          <template v-for="idn in identities" :key="idn.id">
            <div v-if="idn.provider === 'GOOGLE'" class="pm-id"><img src="/images/icons/Google.svg" width="32" height="32" alt="" /><span class="pm-id-text">Вы вошли через Google</span></div>
            <a v-else-if="idn.provider === 'VKONTAKTE'" :href="idn.remoteId ? `https://vk.com/id${idn.remoteId}` : undefined" target="_blank" rel="noopener" class="pm-id"><img src="/images/icons/VK.svg" width="32" height="32" alt="" /><span class="pm-id-text">Вы вошли с VK ID</span></a>
            <div v-else-if="idn.provider === 'PHONE' || idn.provider === 'TELEGRAM'" class="pm-id"><img src="/images/icons/phone-confirmation.png" width="32" height="32" alt="" /><span class="pm-id-text">Номер телефона привязан</span></div>
          </template>
        </div>
      </section>

      <!-- settings rows -->
      <section class="pm-sec pm-list">
        <button type="button" class="pm-row" @click="openNotifications">
          <img src="/images/icons/Bell.png" width="32" height="32" alt="" class="pm-row-ico" />
          <span class="pm-row-col"><span class="pm-row-name">Уведомления</span><span class="pm-row-cap">Новые сообщения</span></span>
          <span class="pm-pill" :class="{ on: notificationsOn }">{{ notificationsOn ? 'Вкл.' : 'Выкл.' }}</span>
          <Icon name="chevron-right" :size="24" class="pm-chev" />
        </button>
        <button v-if="viewer.email" type="button" class="pm-row" @click="protectionOpen = true">
          <img src="/images/icons/Lock.png" width="32" height="32" alt="" class="pm-row-ico" />
          <span class="pm-row-col"><span class="pm-row-name">Защита средств</span></span>
          <span class="pm-pill" :class="{ on: viewer.isFundsProtectionActive }">{{ viewer.isFundsProtectionActive ? 'Вкл.' : 'Выкл.' }}</span>
          <Icon name="chevron-right" :size="24" class="pm-chev" />
        </button>
      </section>

      <!-- support + sign out -->
      <section class="pm-sec pm-list">
        <NuxtLink v-if="viewer.supportChatId" :to="`/chats/${viewer.supportChatId}`" class="pm-row pm-row-blue" @click="close">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true" class="pm-row-ico"><path d="M12.0404 11L9.86327 13.714L11.1063 19.3079L8.70711 21.7071L7 21V18H5L4 17V8L5 7H19L19.9762 8.21693L19.3577 11H12.0404Z" fill="currentColor" /><path d="M27 13L28 14V23L27 24H25V27L23.2929 27.7071L19.5858 24H15L14.0238 23.2169L12.0238 14.2169L13 13H27Z" fill="currentColor" /></svg>
          <span class="pm-row-col"><span class="pm-row-name">Написать в поддержку</span></span>
        </NuxtLink>
        <button type="button" class="pm-row pm-row-red" @click="confirmOpen = true">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true" class="pm-row-ico"><path d="M8.09054 4.00391L7 4.9998V26.9998L8.09054 27.9957L19.0905 26.9957L20 25.9998V16.9998H19H18H11V14.9998H18H19H20V5.9998L19.0905 5.00391L8.09054 4.00391Z" fill="currentColor" /><path d="M23.2929 19.2927L24.7071 20.7069L29.4142 15.9998L24.7071 11.2927L23.2929 12.7069L25.5858 14.9998H20V16.9998H25.5858L23.2929 19.2927Z" fill="currentColor" /></svg>
          <span class="pm-row-col"><span class="pm-row-name">Выйти из профиля</span></span>
        </button>
      </section>

      <!-- socials -->
      <section class="pm-sec pm-social">
        <span class="pm-social-title">Наши социальные сети</span>
        <div class="pm-social-row">
          <a v-for="s in SOCIALS" :key="s.id" :href="s.url" target="_blank" rel="noopener noreferrer" class="pm-social-link"><img :src="s.logo" :alt="s.name" width="40" height="40" /></a>
        </div>
      </section>
    </div>

    <!-- notifications section: providers with switches, as the original -->
    <div v-else-if="viewer" class="pm pm-notif" key="notifications">
      <div class="pm-banner">
        <img src="/images/icons/Bell.png" width="24" height="24" alt="" />
        <span>Будем уведомлять о новых сообщениях</span>
      </div>
      <section v-if="provLoading" class="pm-sec pm-list" role="status" aria-label="Загружаем уведомления">
        <div v-for="row in 4" :key="row" class="pm-row pm-prov" aria-hidden="true">
          <span class="skeleton pm-row-ico" />
          <span class="pm-row-col">
            <span class="skeleton pm-prov-title-sk" />
            <span class="skeleton pm-prov-caption-sk" />
          </span>
          <span class="skeleton pm-prov-toggle-sk" />
        </div>
      </section>
      <section v-else class="pm-sec pm-list">
        <div v-for="p in providers" :key="p.id" class="pm-row pm-prov">
          <img :src="p.icon" width="32" height="32" alt="" class="pm-row-ico" />
          <span class="pm-row-col">
            <span class="pm-row-name">{{ p.name }}</span>
            <span v-if="p.disabledFor" class="pm-row-cap red">{{ p.disabledFor }}</span>
            <span v-else-if="p.caption" class="pm-row-cap">{{ p.caption }}<button v-if="p.id === 'TELEGRAM' && p.props?.subscribeURL" type="button" class="pm-change" :disabled="busyId === p.id" @click="relink(p)">Изменить</button></span>
            <span v-if="p.description" class="pm-row-desc">{{ p.description }}</span>
          </span>
          <UiSwitch v-if="!p.disabled" :model-value="busyId === p.id ? !p.enabled : p.enabled" :class="{ busy: busyId === p.id }" @update:model-value="toggle(p)" />
        </div>
      </section>
      <p v-if="provError" class="pm-error" role="status">{{ provError }}</p>
    </div>
    </Transition>
  </AppModal>

  <LazyWalletProtectionModal v-if="protectionOpen" :open="open" @close="protectionOpen = false" />

  <AppModal :open="confirmOpen" title="" @close="confirmOpen = false">
    <section class="pm-alert">
      <h3 class="pm-alert-title">Выйти из профиля?</h3>
      <p class="pm-alert-caption">Для авторизации нужно будет войти повторно</p>
    </section>
    <template #footer>
      <div class="pm-alert-btns">
        <button type="button" class="btn pm-alert-btn" @click="confirmOpen = false">Отменить</button>
        <button type="button" class="btn pm-alert-btn red" :disabled="busy" @click="signOut">Выйти</button>
      </div>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
/** The profile's burger menu after the original's "Меню" modal: identities, notifications section, support, sign out, socials. */
interface Provider { id: string; name: string; description: string | null; enabled: boolean; props: Record<string, any> | null; icon: string; caption: string | null; disabled: boolean; disabledFor: string | null }
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()
const { viewer, logout } = useViewer()
const { gql } = useApi()
const router = useRouter()
const SOCIALS = [
  { id: 'TELEGRAM', name: 'Telegram', url: 'https://telegram.me/+wv9S1KUZfNphOTli', logo: '/images/icons/socials/Telegram.svg' },
  { id: 'VK', name: 'VK', url: 'https://vk.com/playerokcom', logo: '/images/icons/socials/VK.svg' },
  { id: 'YOUTUBE', name: 'Youtube', url: 'https://youtube.com/@playerok-yt?si=cdS8q3xeurmBAeZV', logo: '/images/icons/socials/YouTube.svg' },
  { id: 'TIK_TOK', name: 'TikTok', url: 'https://www.tiktok.com/@playerok_com', logo: '/images/icons/socials/TikTok.svg' },
  { id: 'RUTUBE', name: 'Rutube', url: 'https://rutube.ru/channel/75583753/', logo: '/images/icons/socials/Rutube.svg' },
]
const ICONS: Record<string, string> = { VK: '/images/icons/VK.svg', TELEGRAM: '/images/icons/Telegram.svg', PUSH: '/images/icons/Push.svg' }
const section = ref<'main' | 'notifications'>('main')
const identities = ref<{ id: string; provider: string; remoteId: string | null }[]>([])
const confirmOpen = ref(false)
const protectionOpen = ref(false)
const busy = ref(false)
let fetched = false
watch(() => props.open, async (o) => {
  if (!o) { section.value = 'main'; protectionOpen.value = false; return }
  if (fetched) return
  fetched = true
  identities.value = await $fetch<typeof identities.value>('/api/auth/identities').catch(() => [])
})
function close() { emit('close') }

// ---- notifications
const raw = ref<any[]>([])
const provLoading = ref(false)
const provError = ref<string | null>(null)
const busyId = ref<string | null>(null)
const notificationsOn = computed(() => raw.value.length ? raw.value.some((p) => p.enabled) : !!viewer.value?.hasEnabledNotifications)
const providers = computed<Provider[]>(() => raw.value.map((p) => {
  const id = String(p.id)
  let disabled = false
  let disabledFor: string | null = null
  let caption: string | null = null
  if (id === 'PUSH') {
    const ok = import.meta.client && 'Notification' in window
    disabled = true
    disabledFor = ok ? (Notification.permission === 'denied' ? 'Вы отказались получать Push-уведомления' : null) : 'Ваш браузер не поддерживает отправку Push-уведомлений'
  } else if (id === 'EMAIL') {
    if (viewer.value?.email) caption = viewer.value.email
    else { disabled = true; disabledFor = 'Не выполнен вход через почту' }
  } else if (id === 'VK') {
    if (!identities.value.some((i) => i.provider === 'VKONTAKTE')) { disabled = true; disabledFor = 'Не выполнен вход через Вконтакте' }
    else caption = p.props?.identityName ?? null
  } else if (id === 'TELEGRAM') {
    caption = p.props?.identityName ?? null
  }
  return { id, name: p.name, description: p.description ?? null, enabled: !!p.enabled, props: p.props ?? null, icon: ICONS[id] ?? '/images/icons/Mail.svg', caption, disabled, disabledFor }
}))
let loadedFor: string | undefined
watch([() => props.open, section, () => viewer.value?.id], ([open, page, userId], [, , previousId], onCleanup) => {
  if (userId !== previousId) {
    raw.value = []
    loadedFor = undefined
  }
  if (!open || page !== 'notifications' || !userId || loadedFor === userId) return

  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => {
    controller.abort()
    clearTimeout(timer)
    provLoading.value = false
  })
  provLoading.value = !raw.value.length
  provError.value = null

  async function loadProviders(attempt: number) {
    let retryAfter = 0
    let stale = false
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5_000)])
      const result = await gql<{ notificationProviders: any[] }>('notificationProviders', { userId }, ({ response }) => {
        stale = response.headers.get('x-playerok-cache') === 'stale'
        if (stale || response.status === 429) retryAfter = Number(response.headers.get('retry-after')) || 0
      }, signal)
      if (controller.signal.aborted) return
      if (!Array.isArray(result?.notificationProviders)) throw new Error('Invalid notification providers response')
      raw.value = result.notificationProviders
      loadedFor = stale ? undefined : userId
      provLoading.value = false
      if (!stale) return
    } catch {
      if (controller.signal.aborted) return
    }

    const delay = Math.min(2_147_483_647, Math.max(retryAfter * 1_000, 500 * 2 ** Math.min(attempt, 4)))
    timer = setTimeout(() => { void loadProviders(attempt + 1) }, delay)
  }

  void loadProviders(0)
}, { immediate: true })
function openNotifications() { section.value = 'notifications' }
function applyProvider(p: any) {
  if (!p) return
  raw.value = raw.value.map((x) => (x.id === p.id ? { ...x, ...p } : x))
  if (viewer.value) viewer.value.hasEnabledNotifications = raw.value.some((x) => x.enabled)
}
async function toggle(p: Provider) {
  if (!viewer.value || busyId.value) return
  busyId.value = p.id
  provError.value = null
  try {
    const input = { userId: viewer.value.id, providerId: p.id }
    if (p.enabled) {
      const d = await gql<{ disableNotificationProvider: any }>('disableNotificationProvider', { input })
      applyProvider(d.disableNotificationProvider)
    } else {
      const d = await gql<{ enableNotificationProvider: any }>('enableNotificationProvider', { input })
      const r = d.enableNotificationProvider
      applyProvider(r)
      // Telegram / VK: the bot link has to be opened to finish the subscription
      if ((p.id === 'TELEGRAM' || p.id === 'VK') && r?.props?.subscribeURL && !r?.props?.identityId) window.open(r.props.subscribeURL, '_blank', 'noopener')
    }
  } catch (e: any) { provError.value = e?.data?.statusMessage || e?.message || 'Ошибка' } finally { busyId.value = null }
}
async function relink(p: Provider) {
  if (!viewer.value || busyId.value) return
  busyId.value = p.id
  try {
    const d = await gql<{ enableNotificationProvider: any }>('enableNotificationProvider', { input: { userId: viewer.value.id, providerId: 'TELEGRAM' } })
    const url = d.enableNotificationProvider?.props?.subscribeURL
    if (url) window.open(url, '_blank', 'noopener')
  } catch (e: any) { provError.value = e?.data?.statusMessage || e?.message || 'Ошибка' } finally { busyId.value = null }
}

async function signOut() {
  busy.value = true
  try { await logout() } finally { busy.value = false }
  confirmOpen.value = false
  close()
  router.push('/profile/auth')
}
</script>

<style scoped>
.pm { display: flex; flex-direction: column; margin: 0 -16px; }
.pm-sec { padding: 0 16px; }
.pm-sec + .pm-sec { border-top: 8px solid var(--bg-tertiary); }
.pm-user { display: flex; flex-direction: column; align-items: center; padding-top: 4px; padding-bottom: 16px; }
.pm-ava { width: 100px !important; height: 100px !important; font-size: 40px !important; }
.pm-ids { display: flex; flex-direction: column; gap: 24px; width: 100%; margin-top: 24px; }
.pm-ids:empty { display: none; }
.pm-id { display: flex; align-items: center; gap: 16px; color: var(--text-primary); transition: opacity .15s var(--ease-default); }
a.pm-id:hover { opacity: .8; }
.pm-id img { flex-shrink: 0; width: 32px; height: 32px; }
.pm-id-col { display: flex; flex-direction: column; min-width: 0; }
.pm-id-title { color: var(--text-secondary); font-size: 12px; line-height: 170%; }
.pm-id-value { font-size: 16px; line-height: 155%; word-break: break-all; }
.pm-id-text { font-size: 16px; line-height: 160%; }
.pm-list { display: flex; flex-direction: column; }
.pm-row { display: flex; align-items: center; width: 100%; padding: 12px 0; color: var(--text-primary); text-align: left; transition: color .15s var(--ease-default), opacity .15s var(--ease-default); }
button.pm-row:hover, a.pm-row:hover { opacity: .8; }
.pm-sec-enter-active, .pm-sec-leave-active { transition: opacity .18s var(--ease-out), transform .18s var(--ease-out); }
.pm-sec-enter-from { opacity: 0; transform: translateX(16px); }
.pm-sec-leave-to { opacity: 0; transform: translateX(-16px); }
.pm-row + .pm-row { border-top: 1px solid var(--border-tertiary); }
.pm-row-ico { flex-shrink: 0; width: 32px; height: 32px; }
.pm-row-col { display: flex; flex: 1; flex-direction: column; min-width: 0; margin-left: 16px; }
.pm-row-name { font-size: 16px; line-height: 160%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pm-row-cap { color: var(--text-secondary); font-size: 12px; line-height: 170%; }
.pm-row-cap.red { color: var(--red); }
.pm-row-desc { margin-top: 6px; color: var(--gray-2); font-size: 12px; line-height: 170%; }
.pm-change { margin-left: 6px; color: var(--brand); font-size: inherit; }
.pm-change:hover { color: var(--brand-light, var(--brand)); }
.pm-row-blue { color: var(--brand); }
.pm-row-red { color: var(--red); }
.pm-pill { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; margin-right: 12px; padding: 6px 16px; border-radius: 28px; background: var(--bg-tertiary); font-size: 14px; line-height: 170%; transition: background-color .2s var(--ease-default), color .2s var(--ease-default); }
.pm-pill.on { background: var(--btn); color: #fff; }
.pm-chev { flex-shrink: 0; color: var(--text-primary); }
.pm-social { display: flex; flex-direction: column; align-items: center; gap: 8px; padding-top: 20px; padding-bottom: 20px; text-align: center; }
.pm-social-title { color: var(--gray-2); font-size: 12px; line-height: 170%; }
.pm-social-row { display: flex; gap: 12px; }
.pm-social-link { display: flex; width: 36px; height: 36px; transition: transform .2s var(--ease-default), opacity .2s var(--ease-default); }
.pm-social-link:hover { transform: translateY(-2px); opacity: .85; }
.pm-social-link img { width: 100%; height: 100%; object-fit: cover; }

.pm.pm-notif { width: calc(100% - 24px); max-width: 460px; margin: 0 auto; }
.pm-notif .pm-sec { padding: 0; }
.pm-banner { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; padding: 12px 16px; border-radius: 8px; background: var(--bg-tertiary); font-size: 14px; line-height: 170%; }
.pm-banner img { flex-shrink: 0; }
.pm-notif .pm-prov { align-items: flex-start; padding-inline: 8px; }
.pm-prov .pm-row-ico { margin-top: 2px; }
.pm-prov :deep(.sw) { flex-shrink: 0; margin-top: 4px; margin-left: 12px; }
.pm-prov :deep(.sw.busy) { opacity: .6; pointer-events: none; }
.pm-prov-title-sk, .pm-prov-caption-sk { width: min(60%, 128px); height: 14px; }
.pm-prov-caption-sk { width: min(80%, 200px); height: 12px; margin-top: 6px; }
.pm-prov-toggle-sk { flex: none; width: 44px; height: 26px; margin-left: 12px; border-radius: 999px; }
@media (min-width: 720px) { .pm-notif .pm-prov { padding-inline: 12px; } }
.pm-error { margin: 12px 0 0; color: var(--red); font-size: 14px; line-height: 170%; }

.pm-alert { padding-top: 8px; text-align: center; }
.pm-alert-title { margin: 0; font-size: 20px; line-height: 140%; font-weight: 700; }
.pm-alert-caption { margin: 6px 0 0; color: var(--gray-2); font-size: 14px; line-height: 170%; }
.pm-alert-btns { display: flex; gap: 12px; }
.pm-alert-btn { flex: 1; }
.pm-alert-btn.red { background: var(--red); color: #fff; font-weight: 700; }

@media (min-width: 720px) {
  .pm { margin: 0 -20px; }
  .pm-sec { padding: 0 20px; }
  .pm-user { padding-bottom: 20px; }
  .pm-ava { width: 120px !important; height: 120px !important; font-size: 48px !important; }
  .pm-id { gap: 18px; }
  .pm-id-title { font-size: 14px; }
  .pm-id-value { font-size: 18px; }
  .pm-row { padding: 16px 0; }
  .pm-row-col { margin-left: 18px; }
  .pm-row-cap { font-size: 14px; }
  .pm-pill { margin-right: 16px; padding: 9px 20px; }
  .pm-social { padding-top: 24px; }
  .pm-social-row { gap: 16px; }
  .pm-social-link { width: 40px; height: 40px; }
  .pm-banner { margin-bottom: 16px; padding: 16px 20px; gap: 16px; }
  .pm-alert-title { font-size: 24px; line-height: 135%; }
  .pm-alert-caption { margin-top: 12px; font-size: 16px; }
}
@media (min-width: 1024px) {
  .pm-user { padding-bottom: 24px; }
  .pm-social { padding-bottom: 32px; }
  .pm-sec + .pm-sec.pm-social { border-top-width: 1px; }
}
</style>
