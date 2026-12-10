import { createHash } from 'node:crypto'
import { Centrifuge, UnauthorizedError } from 'centrifuge'
import WebSocket from 'ws'
import type { H3Event } from 'h3'
import type { ChatRealtimeChange } from '../../shared/utils/chat'
import { authHeaders, UPSTREAM } from './upstream'

type Listener = (name: 'ready' | 'offline' | 'change', data?: ChatRealtimeChange) => void
interface Channel {
  client: Centrifuge
  listeners: Set<Listener>
  ready: boolean
  stop?: ReturnType<typeof setTimeout>
}

const channels = new Map<string, Channel>()
const events = new Set(['message.created', 'message.updated', 'message.deleted', 'chat.updated', 'chat.added', 'chat.removed', 'read.updated', 'peer.read'])

export function listenToChats(event: H3Event, token: string, userId: string, listener: Listener) {
  const key = createHash('sha256').update(token).update(userId).digest('hex')
  let channel = channels.get(key)
  if (!channel) {
    const config = useRuntimeConfig(event).upstream
    const headers = authHeaders(event)
    class ChatSocket extends WebSocket {
      constructor(url: string) { super(url, { origin: UPSTREAM.web, handshakeTimeout: 8000, maxPayload: 512 * 1024 }) }
    }
    const client = new Centrifuge(config.chatSocket, {
      websocket: ChatSocket,
      minReconnectDelay: 500,
      maxReconnectDelay: 20_000,
      timeout: 8000,
      getToken: async () => {
        const result = await fetch(`${config.chatApi}/realtime/connection-token`, {
          method: 'POST', headers, signal: AbortSignal.timeout(6000),
        })
        if (result.status === 401 || result.status === 403) throw new UnauthorizedError()
        if (!result.ok) throw new Error('Сервис чатов не выдал токен подключения')
        const { token } = await result.json()
        if (typeof token !== 'string' || !token) throw new Error('Пустой токен подключения')
        return token
      },
    })
    const connection: Channel = { client, listeners: new Set(), ready: false }
    const seen = new Set<string>()
    const subscription = client.newSubscription(`chats:user#${userId.toLowerCase()}`)
    const offline = () => {
      if (!connection.ready) return
      connection.ready = false
      for (const send of connection.listeners) send('offline')
    }
    client.on('connecting', offline)
    client.on('disconnected', offline)
    subscription.on('subscribing', offline)
    subscription.on('unsubscribed', offline)
    subscription.on('subscribed', () => {
      connection.ready = true
      // Re-read REST after every resubscribe, even if the server recovered the stream.
      for (const send of connection.listeners) send('ready')
    })
    subscription.on('publication', ({ data }) => {
      if (data?.v !== 1 || typeof data.id !== 'string' || typeof data.chatId !== 'string' || !events.has(data.type) || seen.has(data.id)) return
      seen.add(data.id)
      if (seen.size > 500) seen.delete(seen.values().next().value!)
      const { chatId, type } = data
      const messageId = data.data?.messageId
      const version = data.data?.version
      const unread = data.data?.unread
      const lastReadId = data.data?.myLastReadMessageId
      const ownUnread = type === 'read.updated' && data.audience !== 'view' &&
        Number.isSafeInteger(unread?.count) && unread.count >= 0 && Number.isSafeInteger(unread.version) && unread.version >= 0
        ? { count: unread.count as number, version: unread.version as number, lastReadMessageId: typeof lastReadId === 'string' ? lastReadId : undefined }
        : undefined
      for (const send of connection.listeners) send('change', { chatId, type, messageId, version, ownUnread })
    })
    channels.set(key, connection)
    subscription.subscribe()
    client.connect()
    channel = connection
  }

  const current = channel
  clearTimeout(current.stop)
  current.listeners.add(listener)
  listener(current.ready ? 'ready' : 'offline')
  return () => {
    current.listeners.delete(listener)
    if (!current.listeners.size) current.stop = setTimeout(() => {
      if (current.listeners.size) return
      current.client.disconnect()
      channels.delete(key)
    }, 5000)
  }
}
