import type { H3Event } from 'h3'
import { isSupportChat, isSystemChat, type ChatAttachment, type ChatMessage, type ChatParticipant, type ChatThread } from '../../shared/utils/chat'
import type { ChatDeal } from '../../shared/utils/deal'
import { authHeaders, rateLimitError, sessionToken, supportAuthorProfiles } from './upstream'

export function requireChatSession(event: H3Event) {
  const token = sessionToken(event)
  if (!token) throw createError({ statusCode: 401 })
  const origin = getHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) throw createError({ statusCode: 403 })
  setHeader(event, 'cache-control', 'private, no-store')
  return token
}

export async function chatService<T>(event: H3Event, path: string, method: 'GET' | 'POST' = 'GET', query?: URLSearchParams) {
  const base = useRuntimeConfig(event).upstream.chatApi
  const response = await fetch(`${base}${path}${query?.size ? `?${query}` : ''}`, {
    method, headers: authHeaders(event), cache: 'no-store', signal: AbortSignal.timeout(8000),
  }).catch(() => null)
  if (response?.status === 429) {
    const error = rateLimitError(response)
    setHeader(event, 'retry-after', String(Math.max(1, Math.ceil((error.data.retryAt - Date.now()) / 1000))))
    throw error
  }
  if (!response?.ok) throw createError({ statusCode: response?.status ?? 504, message: 'Сервис чатов не ответил на запрос' })
  return await response.json() as T
}

type ServiceMessage = ChatMessage & {
  author?: ChatParticipant | null
  authorId?: string | null
  agentId?: string | null
  eventByUserId?: string | null
  eventToUserId?: string | null
  refs?: { dealId?: string }
  attachments?: ({ fileId: string; kind: string } & Partial<Omit<ChatAttachment, 'id'>>)[]
}
type ServiceChat = {
  id: string
  type: string
  ownerUserId?: string
  participantIds?: string[]
  lastMessage?: ServiceMessage | null
  lastActivityAt?: string
  previewVersion?: number
  viewerIsParticipant?: boolean
  unread?: { count: number; version: number }
}
type Cards = {
  users?: Record<string, ChatParticipant>
  chats?: Record<string, { isTextingAllowed?: boolean; bookmarked?: boolean; status?: string; dealIds?: string[] }>
  deals?: Record<string, ChatDeal>
}

export async function loadChatCards(event: H3Event, chats: ServiceChat[], messages: ServiceMessage[] = []): Promise<Cards> {
  if (!chats.length && !messages.length) return {}
  const users = new Set(chats.flatMap(chat => chat.participantIds ?? []))
  const pageMessages = [...messages, ...chats.flatMap(chat => chat.lastMessage ?? [])]
  for (const message of pageMessages) {
    const authorId = message.author?.id || message.authorId || message.user?.id
    const agentId = message.agent?.id || message.agentId
    const actorId = message.eventByUser?.id || message.eventByUserId
    const recipientId = message.eventToUser?.id || message.eventToUserId
    if (authorId) users.add(authorId)
    if (agentId) users.add(agentId)
    if (actorId) users.add(actorId)
    if (recipientId) users.add(recipientId)
  }
  const query = new URLSearchParams()
  const supportHistory = chats.length === 1 && isSupportChat(chats[0]?.type) && messages.length > 0
  if (supportHistory) query.set('messageIds', [...new Set(messages.map(message => message.id))].join(','))
  if (chats.length) {
    const ids = chats.map(chat => chat.id).join(',')
    query.set('chatIds', ids)
    if (chats.length === 1 && !isSystemChat(chats[0]?.type)) query.set('dealsForChatIds', ids)
  }
  const deals = [...new Set([...messages, ...chats.flatMap(chat => isSystemChat(chat.type) ? [] : chat.lastMessage ?? [])]
    .flatMap(message => message.refs?.dealId ? [message.refs.dealId] : []))]
  if (deals.length) query.set('dealIds', deals.join(','))
  if (users.size) query.set('userIds', [...users].join(','))
  const params = [...query].map(([key, value]) => `${key}=${value.split(',').map(encodeURIComponent).join(',')}`).join('&')
  if (!params) return {}
  const response = await fetch(`${useRuntimeConfig(event).upstream.rest}/chat-cards?${params}`, {
    headers: authHeaders(event), signal: AbortSignal.timeout(4000),
  }).catch(() => null)
  const cards: Cards = response?.ok ? await response.json().catch(() => ({})) : {}
  if (cards.users) cards.users = Object.fromEntries(Object.entries(cards.users)
    .filter(([, user]) => !!user).map(([id, user]) => [id.toLowerCase(), user]))
  if (supportHistory && ![401, 403, 429].includes(response?.status ?? 0)) {
    const unresolved = new Set<string>()
    for (const message of messages) {
      const { user, agent, eventByUser, eventToUser } = messageParticipants(message, cards)
      for (const participant of [agent || user, eventByUser, eventToUser]) {
        if (participant?.id && !participant.username) unresolved.add(participant.id.toLowerCase())
      }
    }
    if (unresolved.size) {
      const profiles = await supportAuthorProfiles(event, [...unresolved])
      cards.users = { ...cards.users, ...profiles }
    }
  }
  return cards
}

function messageParticipant(id: string | null | undefined, local: ChatParticipant | null | undefined, cards?: Cards): ChatParticipant | undefined {
  if (!id) return undefined
  const card = cards?.users?.[id.toLowerCase()]
  return { id, username: local?.username?.trim() || card?.username?.trim() || '', role: local?.role || card?.role }
}

function messageParticipants(message: ServiceMessage, cards?: Cards) {
  const authorId = message.author?.id || message.authorId || message.user?.id
  let author = message.author
  if (!author?.username?.trim() && message.user?.id && message.user.id.toLowerCase() === authorId?.toLowerCase()) author = message.user
  return {
    user: messageParticipant(authorId, author, cards) ?? null,
    agent: messageParticipant(message.agent?.id || message.agentId, message.agent, cards),
    eventByUser: messageParticipant(message.eventByUser?.id || message.eventByUserId, message.eventByUser, cards),
    eventToUser: messageParticipant(message.eventToUser?.id || message.eventToUserId, message.eventToUser, cards),
  }
}

export function normalizeChatMessage(message: ServiceMessage, cards?: Cards): ChatMessage {
  const attachments = message.attachments?.flatMap(attachment => {
    const url = attachment.url || attachment.previewUrl
    return url ? [{ id: attachment.fileId, url, previewUrl: attachment.previewUrl, width: attachment.width, height: attachment.height }] : []
  }) ?? []
  return {
    id: message.id, text: message.text, createdAt: message.createdAt, deletedAt: message.deletedAt,
    isRead: message.isRead, version: message.version, event: message.event, templateCode: message.templateCode,
    ...messageParticipants(message, cards),
    images: [...attachments, ...(message.images ?? [])].filter((image, index, list) => list.findIndex(entry => entry.id === image.id) === index),
    file: message.file,
    deal: message.refs?.dealId ? { ...cards?.deals?.[message.refs.dealId], id: message.refs.dealId } : message.deal,
  }
}

export function normalizeChatThread(chat: ServiceChat, cards: Cards): ChatThread {
  const card = cards.chats?.[chat.id]
  const system = isSystemChat(chat.type)
  return {
    id: chat.id, type: chat.type, status: card?.status, bookmarked: card?.bookmarked,
    isTextingAllowed: card?.isTextingAllowed, viewerIsParticipant: chat.viewerIsParticipant,
    lastActivityAt: chat.lastActivityAt, previewVersion: chat.previewVersion,
    unreadMessagesCounter: chat.unread?.count ?? 0, unreadVersion: chat.unread?.version,
    participants: (chat.participantIds ?? []).map(id => cards.users?.[id.toLowerCase()] ?? { id, username: '' }),
    lastMessage: chat.lastMessage ? normalizeChatMessage(system ? { ...chat.lastMessage, refs: undefined, deal: undefined } : chat.lastMessage, cards) : null,
    deals: system ? [] : (card?.dealIds ?? []).map(id => ({ ...cards.deals?.[id], id })),
  }
}

export type { ServiceChat, ServiceMessage }
