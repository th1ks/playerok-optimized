export interface Viewer {
  id: string
  username: string
  email: string | null
  lastItemCreatedAt?: string | null
  role: string
  unreadChatsCounter: number
  balance: { value: number; available?: number; pendingIncome?: number } | null
  hasFrozenBalance?: boolean
  isFundsProtectionActive?: boolean
  profile: { id: string; avatarURL: string | null; fallbackAvatarURL?: string | null; alternateAvatarURLs?: string[]; testimonialCounter: number } | null
  supportChatId?: string | null
  systemChatId?: string | null
  hasEnabledNotifications?: boolean | null
}

interface Snap { i: string; u: string; a: string | null; af?: string | null; aa?: string[]; c: number; r?: string }
const toSnap = (v: Viewer): Snap => ({ i: v.id, u: v.username, a: v.profile?.avatarURL ?? null, af: v.profile?.fallbackAvatarURL, aa: v.profile?.alternateAvatarURLs, c: v.unreadChatsCounter ?? 0, r: v.role })
const fromSnap = (s: Snap): Viewer => ({ id: s.i, username: s.u, email: null, role: s.r || 'USER', unreadChatsCounter: s.c || 0, balance: null, profile: { id: s.i, avatarURL: s.a, fallbackAvatarURL: s.af, alternateAvatarURLs: s.aa, testimonialCounter: 0 } })
type AuthViewer = { id: string; username: string | null; email: string | null; role: string | null; avatarUrl: string | null }

export function viewerAvatarURLs(profile: Viewer['profile'] | undefined) {
  return [profile?.avatarURL, profile?.fallbackAvatarURL, ...(profile?.alternateAvatarURLs ?? [])].filter((url): url is string => !!url)
}

function mergeViewer(account: Viewer, previous: Viewer | null, auth?: AuthViewer) {
  const old = previous?.id === account.id ? previous.profile : null
  const profile = account.profile ?? old ?? { id: account.id, avatarURL: null, testimonialCounter: 0 }
  const urls = [...new Set([auth?.avatarUrl, ...viewerAvatarURLs(account.profile), ...viewerAvatarURLs(old)].filter((url): url is string => !!url))].slice(0, 4)
  const [avatarURL = null, fallbackAvatarURL, ...alternateAvatarURLs] = urls
  return { ...account, email: account.email || auth?.email || null, profile: { ...profile, avatarURL, fallbackAvatarURL, alternateAvatarURLs } }
}

/** Current session (token cookie issued by playerok, stored as pl_token on our origin). */
export function useViewer() {
  const token = useCookie<string | null>('pl_token', { default: () => null, maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  /** Small snapshot of the session (name, avatar, unread chats) so the header paints it on the very first SSR frame. */
  const snap = useCookie<Snap | null>('pl_me', { default: () => null, maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  const viewer = useState<Viewer | null>('viewer', () => (token.value && snap.value ? fromSnap(snap.value) : null))
  const wallet = useState<{ available: number; pendingIncome: number; frozen: boolean; protectedBalance: boolean } | null>('viewer-wallet', () => null)
  const loaded = useState<boolean>('viewer-loaded', () => false)
  const unreadRequest = useState('viewer-unread-request', () => 0)
  const pendingUnreadReads = useState<{ accountId: string; chatIds: string[] } | null>('pending-unread-reads', () => null)
  const clickedUnreadReads = useState<{ accountId: string; chatIds: string[]; count: number } | null>('clicked-unread-reads', () => null)
  const pendingUnreadChats = computed(() => {
    const pending = pendingUnreadReads.value
    return token.value && pending && pending.accountId === viewer.value?.id ? pending.chatIds : []
  })
  const unreadProjection = computed(() => {
    const clicked = clickedUnreadReads.value
    return token.value && clicked?.accountId === viewer.value?.id ? clicked : null
  })
  const unreadChatsCounter = computed(() => Math.max(0, (unreadProjection.value?.count ?? viewer.value?.unreadChatsCounter ?? 0) - pendingUnreadChats.value.length))
  const { gql } = useApi()
  const requestFetch = useRequestFetch()
  const nuxtApp = useNuxtApp()

  function saveWallet(account: Viewer | null) {
    wallet.value = account ? {
      available: account.balance?.available ?? 0,
      pendingIncome: account.balance?.pendingIncome ?? 0,
      frozen: !!account.hasFrozenBalance,
      protectedBalance: !!account.isFundsProtectionActive,
    } : null
  }

  async function loadWallet(signal?: AbortSignal) {
    const session = token.value
    if (!session) return null
    try {
      const { viewer: account } = await gql<{ viewer: Viewer | null }>('viewer', {}, undefined, signal)
      if (!signal?.aborted && token.value === session) {
        saveWallet(account)
        if (!viewer.value && account) viewer.value = account
      }
    } catch {
      // Keep the last confirmed balance if the read fails.
    }
    return wallet.value
  }

  async function load(force = false) {
    const session = token.value
    if (!session) { viewer.value = null; wallet.value = null; loaded.value = true; return null }
    if (loaded.value && !force) return viewer.value
    const unreadRevision = unreadRequest.value
    function saveAccount(account: Viewer, auth?: AuthViewer) {
      const current = viewer.value
      const preserveUnread = current?.id === account.id && (unreadRevision !== unreadRequest.value || pendingUnreadChats.value.length > 0)
      const updated = preserveUnread ? { ...account, unreadChatsCounter: current.unreadChatsCounter } : account
      viewer.value = mergeViewer(updated, current, auth)
      snap.value = toSnap(viewer.value)
    }
    const auth = requestFetch<AuthViewer>('/api/auth/me', { retry: 0 }).catch(() => null)
    const { viewer: account } = await gql<{ viewer: Viewer | null }>('viewer').catch(() => ({ viewer: null }))
    if (token.value !== session) return null
    if (account) {
      saveWallet(account)
      saveAccount(account)
    }
    const me = await auth
    if (token.value !== session) return null
    const sameAccount = viewer.value?.id === me?.id ? viewer.value : null
    if (me?.id && (!account || account.id === me.id)) {
      const base = account ?? sameAccount ?? (me.username ? fromSnap({ i: me.id, u: me.username, a: null, c: 0, r: me.role ?? undefined }) : null)
      if (base) saveAccount(base, me)
    }
    loaded.value = !!(account || me?.id)
    return viewer.value
  }
  async function refreshUnreadChats() {
    const session = token.value
    const accountId = viewer.value?.id
    // A total cannot tell which clicked dialogs it still includes.
    if (!session || !accountId || pendingUnreadChats.value.length || unreadProjection.value) return
    const request = ++unreadRequest.value
    try {
      const { viewer: account } = await gql<{ viewer: Pick<Viewer, 'id' | 'unreadChatsCounter'> | null }>('viewer')
      const current = viewer.value
      if (unreadRequest.value !== request || token.value !== session || current?.id !== accountId || account?.id !== accountId ||
        !Number.isSafeInteger(account.unreadChatsCounter) || account.unreadChatsCounter < 0 ||
        account.unreadChatsCounter === current.unreadChatsCounter) return
      viewer.value = { ...current, unreadChatsCounter: account.unreadChatsCounter }
      snap.value = toSnap(viewer.value)
    } catch {
      // Keep the most recent count when the service is unavailable.
    }
  }
  function removePendingUnread(chatId: string, accountId: string) {
    const chatIds = pendingUnreadChats.value.filter(id => id !== chatId)
    pendingUnreadReads.value = chatIds.length ? { accountId, chatIds } : null
  }
  function isUnreadClickLatched(chatId: string) {
    return unreadProjection.value?.chatIds.includes(chatId) ?? false
  }
  function latchUnreadClick(chatId: string) {
    const current = viewer.value
    const projection = unreadProjection.value
    if (!token.value || !current || projection?.chatIds.includes(chatId)) return
    unreadRequest.value++
    removePendingUnread(chatId, current.id)
    clickedUnreadReads.value = {
      accountId: current.id,
      chatIds: [...(projection?.chatIds ?? []), chatId],
      count: Math.max(0, (projection?.count ?? current.unreadChatsCounter ?? 0) - 1),
    }
  }
  function releaseUnreadClick(chatId: string) {
    const projection = unreadProjection.value
    if (!projection?.chatIds.includes(chatId)) return
    unreadRequest.value++
    clickedUnreadReads.value = { ...projection, chatIds: projection.chatIds.filter(id => id !== chatId), count: projection.count + 1 }
  }
  function noteUnreadArrival(chatId: string) {
    const projection = unreadProjection.value
    if (!projection || projection.chatIds.includes(chatId) || pendingUnreadChats.value.includes(chatId)) return
    unreadRequest.value++
    clickedUnreadReads.value = { ...projection, count: projection.count + 1 }
  }
  function beginUnreadRead(chatId: string) {
    const session = token.value
    const accountId = viewer.value?.id
    if (!session || !accountId) return
    if (isUnreadClickLatched(chatId)) return (_confirmed: boolean) => {}
    if (pendingUnreadChats.value.includes(chatId)) return
    unreadRequest.value++
    pendingUnreadReads.value = { accountId, chatIds: [...pendingUnreadChats.value, chatId] }

    let settled = false
    return (confirmed: boolean) => {
      if (settled) return
      settled = true
      const current = viewer.value
      if (token.value !== session || current?.id !== accountId || !pendingUnreadChats.value.includes(chatId)) return
      unreadRequest.value++
      removePendingUnread(chatId, accountId)
      if (confirmed) {
        const projection = unreadProjection.value
        if (projection) clickedUnreadReads.value = { ...projection, count: Math.max(0, projection.count - 1) }
        else {
          viewer.value = { ...current, unreadChatsCounter: Math.max(0, current.unreadChatsCounter - 1) }
          snap.value = toSnap(viewer.value)
        }
      }
    }
  }
  function acceptLogin(account: Viewer) {
    const currentToken = nuxtApp.runWithContext(() => useCookie<string | null>('pl_token').value)
    if ((currentToken && currentToken !== token.value) || account.id !== viewer.value?.id) {
      pendingUnreadReads.value = null
      clickedUnreadReads.value = null
    }
    if (currentToken) token.value = currentToken
    viewer.value = account
    snap.value = toSnap(account)
    saveWallet(account)
    void load(true)
  }
  function rememberAvatar(id: string, url: string) {
    const account = viewer.value
    if (!account || account.id !== id || viewerAvatarURLs(account.profile).includes(url)) return
    const profile = account.profile ?? { id, avatarURL: null, testimonialCounter: 0 }
    const [avatarURL, fallbackAvatarURL, ...alternateAvatarURLs] = [profile.avatarURL, url, ...viewerAvatarURLs(profile).slice(1)]
      .filter((source): source is string => !!source).slice(0, 4)
    viewer.value = { ...account, profile: { ...profile, avatarURL: avatarURL ?? null, fallbackAvatarURL, alternateAvatarURLs } }
    snap.value = toSnap(viewer.value)
  }
  function clearSession() {
    token.value = null
    snap.value = null
    viewer.value = null
    pendingUnreadReads.value = null
    clickedUnreadReads.value = null
    wallet.value = null
    loaded.value = true
  }
  async function logout() {
    try { await gql('logOut') } catch {}
    clearSession()
  }
  function setToken(t: string | null) {
    const next = t && t.trim() ? t.trim() : null
    if (next !== token.value) {
      wallet.value = null
      pendingUnreadReads.value = null
      clickedUnreadReads.value = null
    }
    token.value = next
    loaded.value = false
    return load(true)
  }
  return { token, viewer, wallet, loaded, unreadChatsCounter, load, loadWallet, refreshUnreadChats, beginUnreadRead,
    isUnreadClickLatched, latchUnreadClick, releaseUnreadClick, noteUnreadArrival,
    acceptLogin, rememberAvatar, setToken, logout, clearSession }
}
