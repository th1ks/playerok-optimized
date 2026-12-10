export function useReadRetry(key: string) {
  const retryAt = useState(`upstream-retry:${key}`, () => 0)
  function onResponse({ response }: { response: Response }) {
    if (response.status !== 429 && response.headers.get('x-playerok-cache') !== 'stale') return
    const seconds = Number(response.headers.get('retry-after'))
    if (Number.isFinite(seconds) && seconds > 0) retryAt.value = Date.now() + seconds * 1000
  }
  function refreshWhenReady(refresh: () => void | Promise<unknown>) {
    let timer: ReturnType<typeof setTimeout> | undefined
    onMounted(() => watch(retryAt, (time) => {
      clearTimeout(timer)
      if (!time) return
      timer = setTimeout(() => {
        retryAt.value = 0
        void refresh()
      }, Math.min(2_147_483_647, Math.max(time - Date.now(), 0)))
    }, { immediate: true }))
    onScopeDispose(() => clearTimeout(timer))
  }
  return { onResponse, refreshWhenReady, waiting: computed(() => retryAt.value > 0) }
}
