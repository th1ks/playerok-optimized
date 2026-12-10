import type { Ref } from 'vue'
import { isSystemChat, type ChatAttachment, type ChatMessage, type ChatPage, type ChatParticipant, type ChatRealtimeChange, type ChatThread } from '#shared/utils/chat'

type ImageDimensions = Pick<ChatAttachment, 'width' | 'height'>
export type ChatDelivery = {
  id: string
  chatId: string
  text: string
  image?: File
  imageDimensions?: ImageDimensions
  at: number
  state: 'sending' | 'unknown' | 'failed'
  error?: string
}
type TimelineMessage = ChatMessage & { uploadedImageDimensions?: ImageDimensions }

function retainParticipantName(incoming?: ChatParticipant | null, current?: ChatParticipant | null) {
  if (!incoming || !current?.username || incoming.username || incoming.id.toLowerCase() !== current.id.toLowerCase()) return incoming
  return { ...incoming, username: current.username, role: incoming.role || current.role }
}
type ThreadPage = ChatPage<ChatMessage> & { thread?: ChatThread }
type CachedThread = { thread: ChatThread; messages: TimelineMessage[]; older: string | null }
type ReadBoundary = { at: number; seen: ReadonlySet<string>; version: number }
type PendingRead = ReadBoundary & { confirmed?: boolean; settle: (confirmed: boolean) => void }
type ClickRead = { at: number; clickedAt: number; attempted?: boolean }
export type ChatInboxFilter = 'all' | 'unread' | 'problems'
const unreadEvents = new Set(['message.created', 'message.deleted', 'chat.added', 'chat.removed', 'read.updated'])

function createList() {
  return {
    chats: shallowRef<ChatThread[]>([]), cursor: ref<string | null>(null), cursors: new Set<string>(),
    loading: ref(true), more: ref(false), busy: ref(false), error: ref(''), request: undefined as AbortController | undefined,
  }
}

export function useChatInbox(activeId: Ref<string>, filter: Ref<ChatInboxFilter>) {
  const { gql } = useApi()
  const { viewer, token, refreshUnreadChats, beginUnreadRead, isUnreadClickLatched, latchUnreadClick, releaseUnreadClick, noteUnreadArrival } = useViewer()
  const allChats = createList()
  const unreadChats = createList()
  const problemChats = createList()
  const byFilter = { all: allChats, unread: unreadChats, problems: problemChats }
  const lists = Object.values(byFilter)
  const pendingReads = shallowReactive(new Map<string, PendingRead>())
  const clickReads = useState<{ accountId: string; chats: Record<string, ClickRead> } | null>('inbox-click-reads', () => null)
  const currentList = computed(() => byFilter[filter.value])
  const chats = computed(() => currentList.value.chats.value.map(row => {
    const pending = pendingReads.get(row.id)
    return row.unreadMessagesCounter > 0 && (clickRead(row.id) || pending && readCovers(row, pending))
      ? { ...row, unreadMessagesCounter: 0 }
      : row
  }))
  const listLoading = computed(() => currentList.value.loading.value)
  const loadingMore = computed(() => currentList.value.more.value)
  const listBusy = computed(() => currentList.value.busy.value)
  const listError = computed(() => currentList.value.error.value)
  const nextCursor = computed(() => currentList.value.cursor.value)
  const thread = shallowRef<ChatThread>()
  const activeUnreadCount = computed(() => Math.max(0, ...chatRows(activeId.value).map(row => row.unreadMessagesCounter)))
  const messages = shallowRef<TimelineMessage[]>([])
  const deliveries = shallowRef<ChatDelivery[]>([])
  const threadLoading = ref(false)
  const loadingOlder = ref(false)
  const historyBusy = ref(false)
  const rateLimited = ref(false)
  const threadError = ref('')
  const olderCursor = ref<string | null>(null)
  const connection = ref<'connecting' | 'live' | 'fallback' | 'offline'>('connecting')
  const historyCache = new Map<string, CachedThread>()
  const warmPages = new Map<string, { page: ThreadPage; expires: number }>()
  const prefetches = new Map<string, { controller: AbortController; page: Promise<ThreadPage | undefined> }>()
  const removed = new Map<string, number>()
  const readThrough = new Map<string, string>()
  const unreadCleared = new Map<string, ReadBoundary>()
  const lastUnreadArrival = new Map<string, number>()
  let stream: EventSource | undefined
  let reconnect: ReturnType<typeof setTimeout> | undefined
  let refreshTimer: ReturnType<typeof setTimeout> | undefined
  let health: ReturnType<typeof setInterval> | undefined
  let retryLimitTimer: ReturnType<typeof setTimeout> | undefined
  let signalAt = 0
  let failures = 0
  let blockedUntil = 0
  let mounted = false
  let queued = false
  let threadRequest: AbortController | undefined
  let unreadRefreshPending = false

  function chatRows(chatId: string) {
    return [...lists.flatMap(list => list.chats.value.find(item => item.id === chatId) ?? []),
      ...(thread.value?.id === chatId ? [thread.value] : [])]
  }
  function clickRead(chatId: string) {
    const account = clickReads.value
    return account && account.accountId === viewer.value?.id && isUnreadClickLatched(chatId) ? account.chats[chatId] : undefined
  }
  function readOnOpen(chat: ChatThread) {
    const accountId = viewer.value?.id
    if (!accountId || !token.value || !chat.unreadMessagesCounter || clickRead(chat.id)) return
    const previews = [chat, ...chatRows(chat.id)].flatMap(row => row.lastMessage ? [Date.parse(row.lastMessage.createdAt)] : [])
    const clickedAt = Date.now()
    if (clickReads.value?.accountId !== accountId) clickReads.value = { accountId, chats: {} }
    clickReads.value.chats[chat.id] = { at: Math.max(-Infinity, ...previews.filter(Number.isFinite)), clickedAt }
    latchUnreadClick(chat.id)
  }
  function releaseOnNewIncoming(chat: ChatThread, messages: readonly ChatMessage[]) {
    const read = clickRead(chat.id)
    if (!read || !chat.unreadMessagesCounter) return
    const at = read.attempted ? read.at : Math.max(read.at, read.clickedAt)
    if (messages.some(message => Date.parse(message.createdAt) > at && isIncoming(chat, message))) {
      delete clickReads.value!.chats[chat.id]
      releaseUnreadClick(chat.id)
    }
  }
  function isIncoming(chat: ChatThread, message: ChatMessage) {
    const accountId = viewer.value?.id
    if (!accountId || message.deletedAt) return false
    return message.user?.id ? message.user.id.toLowerCase() !== accountId.toLowerCase() : isSystemChat(chat.type)
  }
  function noteKnownArrival(before: ChatThread | undefined, row: ChatThread) {
    const latest = row.lastMessage
    if (!latest || row.unreadMessagesCounter <= 0 || !isIncoming(row, latest)) return
    const known = [...chatRows(row.id), ...(before ? [before] : [])]
    if (known.some(chat => chat.unreadMessagesCounter > 0)) return
    const knownTimes = known.map(chat => Date.parse(chat.lastMessage?.createdAt ?? '')).filter(Number.isFinite)
    if (!knownTimes.length) return
    const at = Date.parse(latest.createdAt)
    if (!(at > Math.max(...knownTimes, lastUnreadArrival.get(row.id) ?? -Infinity))) return
    lastUnreadArrival.set(row.id, at)
    noteUnreadArrival(row.id)
  }
  function readCoversPreview(row: ChatThread, read: ReadBoundary) {
    const latest = row.lastMessage
    return !latest || read.seen.has(latest.id) || Date.parse(latest.createdAt) < read.at
  }
  function readCovers(row: ChatThread, read: ReadBoundary) {
    return (row.unreadVersion ?? 0) <= read.version && readCoversPreview(row, read)
  }
  function rememberUnreadClear(chatId: string, boundary: ReadBoundary) {
    const previous = unreadCleared.get(chatId)
    unreadCleared.set(chatId, {
      at: Math.max(previous?.at ?? -Infinity, boundary.at),
      // The legacy list may show a different preview from the loaded thread.
      seen: new Set([...(previous?.seen ?? []), ...boundary.seen].slice(-12)),
      version: Math.max(previous?.version ?? 0, boundary.version),
    })
  }
  watchEffect(() => {
    for (const [chatId, pending] of pendingReads) {
      const hasNewUnread = chatRows(chatId).some(row => row.unreadMessagesCounter > 0 && !readCovers(row, pending))
      if (hasNewUnread) pending.settle(false)
    }
  })

  function onResponse({ response }: { response: Response }) {
    if (response.status !== 429) return
    const seconds = Number(response.headers.get('retry-after'))
    blockedUntil = Date.now() + (seconds > 0 ? seconds : 8) * 1000
    rateLimited.value = true
    clearTimeout(retryLimitTimer)
    retryLimitTimer = setTimeout(() => { rateLimited.value = false }, blockedUntil - Date.now())
  }
  function sorted(items: TimelineMessage[]) {
    return items.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id))
  }
  function mergeMessage(current: TimelineMessage | undefined, incoming: TimelineMessage): TimelineMessage {
    const uploadedImageDimensions = incoming.uploadedImageDimensions ?? current?.uploadedImageDimensions
    if (current && (incoming.version ?? 0) < (current.version ?? 0)) {
      // Realtime history can arrive before the send acknowledgement. Keep the newer message and the local photo size.
      return uploadedImageDimensions === current.uploadedImageDimensions ? current : { ...current, uploadedImageDimensions }
    }
    return {
      ...incoming, uploadedImageDimensions,
      user: retainParticipantName(incoming.user, current?.user),
      agent: retainParticipantName(incoming.agent === undefined ? current?.agent : incoming.agent, current?.agent),
      eventByUser: retainParticipantName(incoming.eventByUser, current?.eventByUser),
      eventToUser: retainParticipantName(incoming.eventToUser, current?.eventToUser),
      deal: incoming.deal ? { ...current?.deal, ...incoming.deal } : current?.deal,
    }
  }
  function mergeMessages(items: TimelineMessage[]) {
    const known = new Map(messages.value.map(item => [item.id, item]))
    for (const item of items) {
      if (removed.has(item.id) && (item.version ?? 0) <= removed.get(item.id)!) continue
      known.set(item.id, mergeMessage(known.get(item.id), item))
    }
    messages.value = sorted([...known.values()])
  }
  function applyUnreadSnapshot(row: ChatThread, before?: ChatThread) {
    if (before?.unreadVersion !== undefined && (row.unreadVersion === undefined
      ? before.lastMessage?.id && before.lastMessage.id === row.lastMessage?.id
      : before.unreadVersion > row.unreadVersion)) {
      row.unreadVersion = before.unreadVersion
      row.unreadMessagesCounter = before.unreadMessagesCounter
    }
    const cleared = unreadCleared.get(row.id)
    if (!cleared) return
    const alreadyRead = row.unreadVersion === undefined ? readCoversPreview(row, cleared) : cleared.version >= row.unreadVersion
    if (alreadyRead) row.unreadMessagesCounter = 0
  }
  function applyReadUpdate(chatId: string, snapshot: NonNullable<ChatRealtimeChange['ownUnread']>) {
    const cleared = unreadCleared.get(chatId)
    if (cleared && (snapshot.version < cleared.version ||
      (snapshot.version === cleared.version && snapshot.count > 0))) return
    const pending = pendingReads.get(chatId)
    if (snapshot.count === 0) {
      const readId = snapshot.lastReadMessageId
      const preview = readId ? chatRows(chatId).find(row => row.lastMessage?.id === readId)?.lastMessage : undefined
      const at = preview ? Date.parse(preview.createdAt) : -Infinity
      const local = pending && snapshot.version >= pending.version ? pending : undefined
      rememberUnreadClear(chatId, {
        at: Math.max(Number.isFinite(at) ? at : -Infinity, local?.at ?? -Infinity),
        seen: new Set([...(local?.seen ?? []), ...(readId ? [readId] : [])]),
        version: snapshot.version,
      })
      if (local) local.confirmed = true
    }
    const update = (item: ChatThread) => item.id === chatId && (item.unreadVersion ?? 0) <= snapshot.version
      ? { ...item, unreadVersion: snapshot.version, unreadMessagesCounter: snapshot.count }
      : item
    for (const list of lists) list.chats.value = list.chats.value.map(update)
    if (thread.value) thread.value = update(thread.value)
    const saved = historyCache.get(chatId)
    if (saved) saved.thread = update(saved.thread)
  }
  function mergeChats(target: ReturnType<typeof createList>, items: ChatThread[], replace: boolean) {
    const previous = new Map(target.chats.value.map(chat => [chat.id, chat]))
    const rows = replace ? new Map<string, ChatThread>() : new Map(previous)
    for (const item of items) {
      const before = rows.get(item.id) ?? previous.get(item.id)
      const wasClicked = !!clickRead(item.id)
      if (item.lastMessage) releaseOnNewIncoming(item, [item.lastMessage])
      const read = pendingReads.get(item.id) ?? unreadCleared.get(item.id)
      if (before && read && item.unreadVersion === undefined && before.unreadMessagesCounter > 0 &&
        readCoversPreview(item, read) && !readCovers(before, read)) {
        rows.set(item.id, before)
        continue
      }
      const row = { ...before, ...item, unreadVersion: item.unreadVersion }
      if ((before?.previewVersion ?? 0) > (item.previewVersion ?? 0)) {
        row.lastActivityAt = before!.lastActivityAt
        row.lastMessage = before!.lastMessage
        row.previewVersion = before!.previewVersion
      }
      applyUnreadSnapshot(row, before)
      if (!wasClicked) noteKnownArrival(before, row)
      const warmed = warmPages.get(item.id)?.page.thread
      if (warmed && (item.previewVersion ?? 0) > (warmed.previewVersion ?? 0)) warmPages.delete(item.id)
      rows.set(item.id, row)
    }
    target.chats.value = [...rows.values()].sort((a, b) =>
      (Date.parse(b.lastActivityAt ?? b.lastMessage?.createdAt ?? '') || 0) -
      (Date.parse(a.lastActivityAt ?? a.lastMessage?.createdAt ?? '') || 0))
  }
  function postpone(delay = connection.value === 'live' ? 45_000 : 6000) {
    if (!mounted || !token.value) return
    clearTimeout(refreshTimer)
    refreshTimer = setTimeout(() => { void refresh() }, Math.max(delay, blockedUntil - Date.now()))
  }
  function readInbox<T>(query: Record<string, string | undefined>, signal?: AbortSignal) {
    return $fetch<T>('/api/chats/inbox', { query, signal, timeout: 5000, retry: 0, onResponse })
  }
  function rememberThread(id: string, value: CachedThread) {
    historyCache.delete(id)
    historyCache.set(id, value)
    if (historyCache.size > 12) historyCache.delete(historyCache.keys().next().value!)
  }
  function cancelPrefetch(id: string) {
    prefetches.get(id)?.controller.abort()
    prefetches.delete(id)
  }
  function prefetchThread(id: string) {
    if (!mounted || !token.value || !id || id === activeId.value || document.hidden || !navigator.onLine ||
      blockedUntil > Date.now() || prefetches.has(id) || (warmPages.get(id)?.expires ?? 0) > Date.now()) return
    for (const pendingId of prefetches.keys()) {
      if (pendingId !== activeId.value) cancelPrefetch(pendingId)
    }

    const controller = new AbortController()
    const page = readInbox<ThreadPage>({ chatId: id, thread: '1' }, controller.signal).then(result => {
      if (controller.signal.aborted) return
      if (activeId.value !== id && result.thread) {
        warmPages.delete(id)
        warmPages.set(id, { page: result, expires: Date.now() + 15_000 })
        if (warmPages.size > 12) warmPages.delete(warmPages.keys().next().value!)
      }
      return result
    }).catch(() => undefined).finally(() => {
      if (prefetches.get(id)?.controller === controller) prefetches.delete(id)
    })
    prefetches.set(id, { controller, page })
  }
  function takeWarmPage(id: string) {
    const warm = warmPages.get(id)
    warmPages.delete(id)
    return warm && warm.expires > Date.now() ? warm.page : undefined
  }
  function isTransient(error: { status?: number; statusCode?: number }) {
    const status = error.statusCode ?? error.status
    return !status || status === 408 || status === 429 || status >= 500
  }

  async function loadList(more = false) {
    const target = currentList.value
    if (target.request || (more && !target.cursor.value) || blockedUntil > Date.now() || !navigator.onLine) return
    const problems = target === problemChats ? '1' : undefined
    const unread = target === unreadChats ? '1' : undefined
    const filtered = target !== allChats
    const controller = new AbortController()
    target.request = controller
    target.busy.value = true
    if (more) target.more.value = true
    let retrying = false
    try {
      let cursor = more ? target.cursor.value ?? undefined : undefined
      const replacing = filtered && !more
      const cursors = new Set(replacing ? [] : target.cursors)
      // Recheck loaded pages so read chats and resolved problems disappear at the current scroll depth.
      const pages = replacing ? target.cursors.size + 1 : 1
      const items: ChatThread[] = []
      for (let index = 0; index < pages; index++) {
        const page = await readInbox<ChatPage<ChatThread>>({ cursor, problems, unread }, controller.signal)
        if (controller.signal.aborted) return
        items.push(...page.items)
        if (cursor) cursors.add(cursor)
        cursor = page.cursor && !cursors.has(page.cursor) ? page.cursor : undefined
        if (!cursor) break
      }
      mergeChats(target, items, replacing)
      if (replacing || more || !target.cursors.size) target.cursor.value = cursor ?? null
      target.cursors = cursors
      target.error.value = ''
    } catch (error: any) {
      if (!controller.signal.aborted) {
        retrying = isTransient(error)
        if (retrying && !filtered) queued = true
        if (!retrying || filtered) target.error.value = error.data?.message || 'Не удалось загрузить чаты'
      }
    } finally {
      if (target.request === controller) {
        if (!controller.signal.aborted) target.loading.value = retrying && !target.chats.value.length && !target.error.value
        target.more.value = false
        target.request = undefined
        target.busy.value = false
      }
    }
  }

  async function loadThread(older = false, beforePrepend?: () => void, background = false) {
    const chatId = activeId.value
    if (!chatId || threadRequest || (older && !olderCursor.value) || blockedUntil > Date.now() || !navigator.onLine) return
    const controller = new AbortController()
    threadRequest = controller
    historyBusy.value = true
    if (older && !background) loadingOlder.value = true
    const currentIds = new Set(messages.value.map(item => item.id))
    let retrying = false
    try {
      let cursor = older ? olderCursor.value ?? undefined : undefined
      const seen = new Set<string | undefined>()
      let firstPage = true
      if (!older && !thread.value) threadLoading.value = true
      do {
        seen.add(cursor)
        const prefetched = !older && firstPage ? (takeWarmPage(chatId) ?? await prefetches.get(chatId)?.page) : undefined
        if (controller.signal.aborted) return
        const page = prefetched ?? await readInbox<ThreadPage>({ chatId, cursor, thread: !older && firstPage ? '1' : undefined }, controller.signal)
        if (controller.signal.aborted || chatId !== activeId.value) return
        if (!older && page.thread) releaseOnNewIncoming(page.thread, page.items)
        if (page.thread) {
          const current = thread.value
          const updated = { ...page.thread, deals: page.thread.deals?.length ? page.thread.deals : current?.deals }
          applyUnreadSnapshot(updated, current)
          thread.value = updated
        }
        if (older && page.items.length) beforePrepend?.()
        mergeMessages(page.items)
        cursor = page.cursor ?? undefined
        if (older || !currentIds.size) olderCursor.value = cursor ?? null
        // After a gap walk backwards from the head until it overlaps the loaded timeline.
        if (older || !currentIds.size || page.items.some(item => currentIds.has(item.id))) break
        if (!cursor) olderCursor.value = null
        firstPage = false
      } while (cursor && !seen.has(cursor))
      if (older && cursor && seen.has(cursor)) olderCursor.value = null
      threadError.value = ''
      return true
    } catch (error: any) {
      if (!controller.signal.aborted) {
        if (isTransient(error)) { retrying = true; queued = true }
        else threadError.value = error.data?.message || 'Не удалось загрузить сообщения'
      }
    } finally {
      if (threadRequest === controller) {
        threadRequest = undefined
        threadLoading.value = retrying && !thread.value && !messages.value.length
        loadingOlder.value = false
        historyBusy.value = false
      }
    }
  }

  async function refresh() {
    if (!mounted || !token.value) return
    if (!navigator.onLine || document.hidden) { postpone(); return }
    if (blockedUntil > Date.now()) { postpone(); return }
    if (currentList.value.request || threadRequest) { queued = true; postpone(350); return }
    queued = false
    if (unreadRefreshPending) {
      unreadRefreshPending = false
      void refreshUnreadChats()
    }
    await Promise.all([loadList(), loadThread()])
    postpone(queued ? 1200 : undefined)
  }

  function connect() {
    if (!mounted || !token.value || !navigator.onLine || stream) return
    clearTimeout(reconnect)
    const next = new EventSource('/api/chats/stream')
    stream = next
    signalAt = Date.now()
    function receive() { signalAt = Date.now() }
    next.addEventListener('heartbeat', receive)
    next.addEventListener('ready', () => {
      receive()
      failures = 0
      connection.value = 'live'
      unreadRefreshPending = true
      postpone(0)
    })
    next.addEventListener('offline', () => {
      receive()
      connection.value = 'fallback'
      postpone(0)
    })
    next.addEventListener('change', event => {
      receive()
      let payload: ChatRealtimeChange
      try { payload = JSON.parse((event as MessageEvent).data) } catch { return }
      if (payload.type === 'read.updated' && payload.ownUnread) applyReadUpdate(payload.chatId, payload.ownUnread)
      if (unreadEvents.has(payload.type)) unreadRefreshPending = true
      warmPages.delete(payload.chatId)
      cancelPrefetch(payload.chatId)
      if (payload.type === 'message.deleted' && payload.chatId === activeId.value && typeof payload.messageId === 'string') {
        removed.set(payload.messageId, Number(payload.version) || Number.MAX_SAFE_INTEGER)
        if (removed.size > 500) removed.delete(removed.keys().next().value!)
        messages.value = messages.value.filter(item => item.id !== payload.messageId)
      }
      if (payload.type === 'chat.removed') {
        for (const list of lists) list.chats.value = list.chats.value.filter(item => item.id !== payload.chatId)
      }
      postpone(180)
    })
    next.onerror = () => {
      if (stream !== next) return
      closeStream()
      connection.value = navigator.onLine ? 'fallback' : 'offline'
      if (mounted && navigator.onLine) reconnect = setTimeout(connect, Math.min(20_000, 900 * 2 ** failures++) + Math.random() * 400)
      postpone(0)
    }
  }

  function closeStream() {
    stream?.close()
    stream = undefined
    clearTimeout(reconnect)
  }
  function online() {
    connection.value = 'connecting'
    connect()
    postpone(0)
  }
  function offline() {
    connection.value = 'offline'
    closeStream()
  }
  function resume() {
    if (document.hidden) return
    connect()
    postpone(0)
  }

  watch(activeId, (id, prior) => {
    if (prior && thread.value) {
      rememberThread(prior, { thread: thread.value, messages: messages.value, older: olderCursor.value })
    }
    threadRequest?.abort()
    threadRequest = undefined
    historyBusy.value = false
    const saved = historyCache.get(id)
    const warm = saved ? undefined : takeWarmPage(id)
    thread.value = saved?.thread ?? warm?.thread
    messages.value = saved?.messages ?? (warm ? sorted(warm.items) : [])
    olderCursor.value = saved?.older ?? warm?.cursor ?? null
    loadingOlder.value = false
    threadError.value = ''
    threadLoading.value = !!id && !thread.value
    if (mounted && id && !warm) void loadThread()
  }, { immediate: true })

  watch(currentList, (_active, previous) => {
    previous.request?.abort()
    postpone(0)
  })

  watch(token, () => {
    closeStream()
    for (const list of lists) {
      list.request?.abort()
      list.request = undefined
      list.chats.value = []
      list.cursor.value = null
      list.cursors.clear()
      list.busy.value = false
      list.more.value = false
      list.loading.value = true
      list.error.value = ''
    }
    threadRequest?.abort()
    for (const id of prefetches.keys()) cancelPrefetch(id)
    warmPages.clear()
    threadRequest = undefined
    historyCache.clear()
    removed.clear()
    readThrough.clear()
    unreadCleared.clear()
    lastUnreadArrival.clear()
    pendingReads.clear()
    clickReads.value = null
    unreadRefreshPending = false
    thread.value = undefined
    messages.value = []
    deliveries.value = []
    blockedUntil = 0
    clearTimeout(retryLimitTimer)
    rateLimited.value = false
    historyBusy.value = false
    olderCursor.value = null
    if (mounted && token.value) online()
  })

  onMounted(() => {
    mounted = true
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    document.addEventListener('visibilitychange', resume)
    health = setInterval(() => {
      if (stream && Date.now() - signalAt > 40_000) {
        closeStream()
        connection.value = 'fallback'
        connect()
        postpone(0)
      }
    }, 15_000)
    if (navigator.onLine) online()
    else offline()
  })
  onBeforeUnmount(() => {
    mounted = false
    closeStream()
    clearInterval(health)
    clearTimeout(refreshTimer)
    clearTimeout(retryLimitTimer)
    for (const list of lists) list.request?.abort()
    threadRequest?.abort()
    for (const id of prefetches.keys()) cancelPrefetch(id)
    window.removeEventListener('online', online)
    window.removeEventListener('offline', offline)
    document.removeEventListener('visibilitychange', resume)
  })

  async function deliver(item: ChatDelivery) {
    const currentSession = token.value
    deliveries.value = [...deliveries.value.filter(entry => entry.id !== item.id), { ...item, state: 'sending' }]
    const body = new FormData()
    body.set('chatId', item.chatId)
    body.set('requestId', item.id)
    body.set('text', item.text)
    if (item.image) body.set('image', item.image)
    try {
      const { message } = await $fetch<{ message: ChatMessage }>('/api/chats/send', { method: 'POST', body, retry: 0, onResponse })
      if (token.value !== currentSession) return
      const acknowledged = { ...message, uploadedImageDimensions: item.imageDimensions }
      deliveries.value = deliveries.value.filter(entry => entry.id !== item.id)
      if (activeId.value === item.chatId) mergeMessages([acknowledged])
      else if (historyCache.has(item.chatId)) {
        const saved = historyCache.get(item.chatId)!
        const current = saved.messages.find(entry => entry.id === message.id)
        saved.messages = sorted([...saved.messages.filter(entry => entry.id !== message.id), mergeMessage(current, acknowledged)])
      }
      postpone(0)
      return message.id
    } catch (error: any) {
      if (token.value !== currentSession) return
      const status = error.statusCode ?? error.data?.statusCode
      const unknown = !status || status === 408 || status >= 500
      deliveries.value = deliveries.value.map(entry => entry.id === item.id ? {
        ...entry, state: unknown ? 'unknown' : 'failed', error: error.data?.message || 'Не удалось подтвердить отправку',
      } : entry)
      postpone(0)
    }
  }

  async function markRead() {
    const chatId = activeId.value
    const accountId = viewer.value?.id
    if (!chatId || !accountId || pendingReads.has(chatId) || document.hidden || !navigator.onLine) return
    const rows = chatRows(chatId)
    const clicked = clickRead(chatId)
    if (clicked?.attempted || !clicked && !rows.some(row => row.unreadMessagesCounter > 0)) return
    const newest = messages.value.at(-1)
    if (!newest || readThrough.get(chatId) === newest.id) return
    const readAt = Date.parse(newest.createdAt)
    if (rows.some(row => row.lastMessage && Date.parse(row.lastMessage.createdAt) > readAt)) return
    const session = token.value
    const settle = beginUnreadRead(chatId)
    if (!settle) return
    if (clicked) {
      clicked.at = Math.max(clicked.at, Number.isFinite(readAt) ? readAt : -Infinity)
      clicked.attempted = true
    }
    const pending: PendingRead = {
      at: readAt, seen: new Set([newest.id, ...rows.flatMap(row => row.lastMessage ? [row.lastMessage.id] : [])]),
      version: Math.max(0, ...rows.map(row => row.unreadVersion ?? 0)), settle,
    }
    pendingReads.set(chatId, pending)
    try {
      const { markChatAsRead: marked } = await gql<{ markChatAsRead: Pick<ChatThread, 'unreadMessagesCounter'> | null }>(
        'markChatAsRead', { input: { chatId } }, onResponse,
      )
      if (token.value !== session || viewer.value?.id !== accountId || !marked) return
      const count = marked.unreadMessagesCounter
      if (!Number.isSafeInteger(count) || count < 0) return
      readThrough.set(chatId, newest.id)
      if (count === 0) rememberUnreadClear(chatId, pending)
      const stillUnread = chatRows(chatId).some(row => row.unreadMessagesCounter > 0 && !readCovers(row, pending))
      settle(count === 0 && !stillUnread)
      const update = (item: ChatThread) => item.id === chatId && readCovers(item, pending)
        ? { ...item, unreadMessagesCounter: count }
        : item
      for (const list of lists) list.chats.value = list.chats.value.map(update)
      if (thread.value?.id === chatId) thread.value = update(thread.value)
      const saved = historyCache.get(chatId)
      if (saved) saved.thread = update(saved.thread)
      return true
    } catch {
      // The next inbox refresh keeps the unread marker available for another attempt.
    } finally {
      settle(!!pending.confirmed)
      if (pendingReads.get(chatId) === pending) pendingReads.delete(chatId)
      if (token.value === session && viewer.value?.id === accountId) void refreshUnreadChats()
    }
  }

  return {
    chats, thread, messages, deliveries, listLoading, threadLoading, loadingMore, loadingOlder, activeUnreadCount,
    listError, threadError, nextCursor, olderCursor, connection, listBusy, historyBusy, rateLimited,
    refresh, loadList, loadThread, prefetchThread, deliver, markRead, readOnOpen,
    dismissDelivery: (id: string) => { deliveries.value = deliveries.value.filter(item => item.id !== id) },
  }
}
