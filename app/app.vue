<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <ErrorToasts />
</template>

<script setup lang="ts">
import type { SpecialEvent } from '#shared/utils/specialEvent'

useHead({
  titleTemplate: (t) => (t ? `${t} – Playerok` : 'Маркетплейс игровых товаров и услуг - Playerok'),
})

const { event } = useSpecialEvent()
const route = useRoute()
const usesCheckout = computed(() => route.path !== '/profile' && !route.path.startsWith('/profile/'))
const { token, wallet, loadWallet, refreshUnreadChats } = useViewer()
const { methods, loadAllMethods } = useCheckoutMethods()
const retry = useReadRetry('special-event')
const requestFetch = useRequestFetch()
const config = useState<SpecialEvent | null>('special-event-config', () => null)
const loaded = useState('special-event-loaded', () => false)
let transition: ReturnType<typeof setTimeout> | undefined
let refreshTimer: ReturnType<typeof setInterval> | undefined
let unreadTimer: ReturnType<typeof setInterval> | undefined
let pending = false
let stopped = false

function syncEvent() {
  clearTimeout(transition)
  const now = Date.now()
  const current = config.value
  event.value = current && now >= current.start && now < current.end ? current : null
  const next = current && (now < current.start ? current.start : now < current.end ? current.end : null)
  if (import.meta.client && next) transition = setTimeout(syncEvent, Math.min(next - now, 2_147_483_647))
}

async function loadEvent() {
  if (pending || retry.waiting.value) return
  pending = true
  try {
    const result = await requestFetch<{ event: SpecialEvent | null }>('/api/special-event', { onResponse: retry.onResponse, retry: 0 })
    if (!stopped) {
      config.value = result.event
      loaded.value = true
      syncEvent()
    }
  } catch {
    // Keep the last config until its own end date if revalidation fails.
  } finally {
    pending = false
  }
}

retry.refreshWhenReady(loadEvent)
function refreshUnreadWhenVisible() {
  if (!document.hidden && navigator.onLine) void refreshUnreadChats()
}
onMounted(() => {
  syncEvent()
  if (!loaded.value) void loadEvent()
  watch([token, usesCheckout], ([session, checkout], [previousSession]) => {
    if (previousSession !== undefined && session !== previousSession) methods.value = {}
    if (!session || !checkout) return
    void loadAllMethods()
    if (!wallet.value) void loadWallet()
  }, { immediate: true })
  refreshTimer = setInterval(loadEvent, 5 * 60_000)
  unreadTimer = setInterval(refreshUnreadWhenVisible, 30_000)
  document.addEventListener('visibilitychange', refreshUnreadWhenVisible)
})
onBeforeUnmount(() => {
  stopped = true
  clearTimeout(transition)
  clearInterval(refreshTimer)
  clearInterval(unreadTimer)
  if (import.meta.client) document.removeEventListener('visibilitychange', refreshUnreadWhenVisible)
})

function preloadCheckout() {
  const signal = AbortSignal.timeout(300)
  const deadline = new Promise<void>(resolve => signal.addEventListener('abort', () => resolve(), { once: true }))
  return Promise.race([Promise.all([loadWallet(signal), loadAllMethods(signal)]), deadline])
}

if (import.meta.server) {
  if (token.value) {
    const cacheControl = useResponseHeader('cache-control')
    cacheControl.value = 'private, no-store'
    if (usesCheckout.value) await Promise.all([loadEvent(), preloadCheckout()])
    else await loadEvent()
  } else {
    await loadEvent()
  }
}
</script>
