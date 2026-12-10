/**
 * Shared setup of the /profile/:username/* pages: loads the user lazily (skeleton on client navigation, full render on SSR),
 * 404s when there is no such user, and sends strangers away from owner-only pages.
 */
export async function useProfilePage(opts: { ownOnly?: boolean } = {}) {
  const route = useRoute()
  const param = computed(() => String(route.params.username || ''))
  const name = computed(() => param.value.replace(/-/g, ' '))
  const { loadUser, peekUser, link } = useProfile()
  const { token, viewer, loadWallet } = useViewer()
  const nuxtApp = useNuxtApp()
  const retry = useReadRetry(`profile-user:${param.value}`)

  // tabs of one profile are separate pages: reuse the cached user so the head does not fall back to a skeleton between them
  const profile = useAsyncData(() => `profile:${param.value}`, () => loadUser(param.value, retry.onResponse), {
    lazy: true,
    getCachedData: (key, app, { cause }) => {
      if (app.isHydrating && Object.hasOwn(app.payload.data, key)) return app.payload.data[key]
      if (cause === 'initial' || app.isHydrating) return peekUser(param.value)
    },
  })
  const refreshProfile = () => profile.refresh()
  retry.refreshWhenReady(refreshProfile)
  const [{ data: user, status, error }] = await Promise.all([
    profile,
    token.value && !viewer.value ? loadWallet() : null,
  ])
  const loading = computed(() => status.value === 'pending' || status.value === 'idle')
  const profileError = computed(() => {
    if (loading.value || status.value !== 'error') return ''
    return error.value?.statusCode === 429 && retry.waiting.value ? 'Что-то пошло не так. Повторим запрос автоматически.' :
      'Что-то пошло не так'
  })
  const isOwn = computed(() => !!viewer.value && !!user.value && viewer.value.id === user.value.id)
  const notFound = () => createError({ statusCode: 404, statusMessage: 'Пользователь не найден', fatal: true })

  if (status.value === 'success' && !user.value) throw notFound()
  // lazy on the client: the user resolves after navigation
  if (import.meta.client) watch(status, (s) => { if (s === 'success' && !user.value) nuxtApp.runWithContext(() => showError(notFound())) })

  if (opts.ownOnly) {
    // after the await above the Nuxt context has to be restored by hand
    const away = () => nuxtApp.runWithContext(() => navigateTo(link(user.value!.username), { replace: true }))
    if (user.value && !isOwn.value) await away()
    if (import.meta.client) watch(user, (u) => { if (u && !isOwn.value) away() })
  }
  return { param, name, user, loading, isOwn, link, profileError, refreshProfile }
}
