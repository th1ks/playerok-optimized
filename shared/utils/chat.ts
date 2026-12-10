import type { ChatDeal } from './deal'

export const chatIdPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i
export const chatTextLimit = 1000
export const chatImageLimit = 10_000_000

export function isNotificationChat(type?: string) {
  return type === 'NOTIFICATIONS' || type === 'SYSTEM'
}

export function isSupportChat(type?: string) {
  return type === 'SUPPORT'
}

export function isSystemChat(type?: string) {
  return isSupportChat(type) || isNotificationChat(type)
}

const eventLabels: Record<string, string> = {
  ITEM_PAID: 'Покупка оплачена',
  OFFICIAL_ITEM_PAID: 'Покупка оплачена',
  ITEM_SENT: 'Заказ выполнен',
  ITEM_SENT_AUTOMATICALLY: 'Заказ выполнен автоматически',
  DEAL_CONFIRMED: 'Получение подтверждено',
  DEAL_CONFIRMED_AFTER_PROBLEM: 'Получение подтверждено',
  DEAL_CONFIRMED_AUTOMATICALLY: 'Получение подтверждено автоматически',
  DEAL_ROLLED_BACK: 'Средства возвращены',
  DEAL_HAS_PROBLEM: 'Сообщение о проблеме',
  DEAL_PROBLEM_RESOLVED: 'Проблема решена',
  CHAT_STARTED: 'Чат открыт',
  CHAT_FINISHED: 'Чат завершён',
  CHAT_REASSIGNMENT: 'Назначен другой специалист',
  ASK_FOR_EXTERNAL_REVIEW: 'Оставить отзыв',
  INVITE_FRIEND: 'Пригласить друга',
}

type TemplatedMessage = Pick<ChatMessage, 'text' | 'event' | 'templateCode'>

export function chatTemplateCode(message: TemplatedMessage) {
  const template = message.text?.match(/\{\{\s*([A-Z][A-Z0-9_]*)\s*\}\}/)?.[1]
  return message.templateCode || template || message.event || ''
}

export function chatEventLabel(message: TemplatedMessage) {
  const text = message.text?.trim()
  const template = chatTemplateCode(message)
  for (const code of [message.templateCode, template, message.event]) {
    if (code && Object.hasOwn(eventLabels, code)) return eventLabels[code]
  }
  if (message.templateCode || (!text && message.event) || /^\{\{.*\}\}$/.test(text ?? '')) return 'Системное сообщение'
  return ''
}

const dealVerbs: Record<string, readonly [string, string, string]> = {
  ITEM_PAID: ['оплатил', 'покупку', 'IN'],
  OFFICIAL_ITEM_PAID: ['начал', 'сделку', 'IN'],
  ITEM_SENT: ['выполнил', 'заказ', 'OUT'],
  DEAL_CONFIRMED: ['подтвердил', 'получение', 'IN'],
  DEAL_CONFIRMED_AFTER_PROBLEM: ['подтвердил', 'получение', 'IN'],
  DEAL_ROLLED_BACK: ['сделал', 'возврат средств', 'OUT'],
  DEAL_HAS_PROBLEM: ['сообщил', 'о проблеме', 'IN'],
  DEAL_PROBLEM_RESOLVED: ['решил', 'проблему', 'IN'],
}

const supportVerbs: Record<string, readonly [string, string]> = {
  CHAT_STARTED: ['открыл', 'чат'],
  CHAT_FINISHED: ['завершил', 'чат'],
  CHAT_REASSIGNMENT: ['передал', 'чат'],
}

export function supportDisplayName(name: string) {
  return name.replace(/[#*0-9]\uFE0F?\u20E3|[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0E\uFE0F\u{E0020}-\u{E007F}]+/gu, ' ').replace(/\s+/gu, ' ').trim()
}

export function chatActionTitle(message: ChatMessage, viewerId?: string, thread?: Pick<ChatThread, 'type' | 'participants'>, code = chatTemplateCode(message)) {
  const verb = supportVerbs[code] || dealVerbs[code]
  if (!verb) return ''
  const ownId = viewerId?.toLowerCase()
  const senderIsViewer = !!ownId && message.user?.id.toLowerCase() === ownId
  const actor = message.eventByUser ?? (senderIsViewer ? message.user : message.agent ?? message.user)
  if (!actor) return ''
  if (actor.id.toLowerCase() === ownId) return `Вы ${verb[0]}и ${verb[1]}`
  const participant = thread?.participants.find(person => person.id.toLowerCase() === actor.id.toLowerCase())
  const username = actor.username?.trim() || participant?.username || ''
  const staff = isSupportChat(thread?.type) || actor.id === message.agent?.id || /ADMIN|MODERATOR|SUPPORT|STAFF/.test(actor.role || participant?.role || '')
  const name = staff ? supportDisplayName(username) : username
  return name ? `${name} ${verb[0]} ${verb[1]}` : ''
}

export function chatDealEvent(message: ChatMessage, deal: ChatDeal, counterpart?: string, viewerId?: string) {
  const code = chatTemplateCode(message)
  const paid = code === 'ITEM_PAID' || code === 'OFFICIAL_ITEM_PAID'
  const sent = code === 'ITEM_SENT' || code === 'ITEM_SENT_AUTOMATICALLY'
  const confirmed = ['DEAL_CONFIRMED', 'DEAL_CONFIRMED_AFTER_PROBLEM', 'DEAL_CONFIRMED_AUTOMATICALLY'].includes(code)
  const refund = code === 'DEAL_ROLLED_BACK'
  const buyer = deal.direction === 'IN'
  const role = message.user?.role
  const staff = !!role && /ADMIN|MODERATOR|SUPPORT|STAFF/.test(role)
  let title = chatEventLabel(message)
  const action = paid && deal.sellerType === 'SYSTEM' ? 'OFFICIAL_ITEM_PAID' : code
  const verb = dealVerbs[action]
  const attributed = chatActionTitle(message, viewerId, undefined, action)
  if (attributed) title = attributed
  else if (!message.eventByUser && !message.agent && verb && (deal.direction || staff) && (code !== 'DEAL_PROBLEM_RESOLVED' || staff)) {
    const own = deal.direction === verb[2]
    if (staff) title = `Поддержка ${verb[0]}а ${verb[1]}`
    else if (own) title = `Вы ${verb[0]}и ${verb[1]}`
    else if (counterpart || message.user?.username) title = `${counterpart || message.user?.username} ${verb[0]} ${verb[1]}`
  }
  let caption = ''
  if (deal.direction) {
    if (paid) caption = buyer ? (deal.sellerType === 'SYSTEM' ? 'Playerok выполняет заказ' : 'Подтвердите после того, как получите товар') : 'Вы получите оплату после того, как передадите товар'
    if (sent) caption = buyer ? (deal.confirmationRestriction ? 'Проверьте товар, покупка автоматически подтвердится по истечении таймера' : 'Проверьте товар и подтвердите получение') :
      (deal.confirmationRestriction ? 'Вы получите оплату по истечении таймера' : 'Ожидайте подтверждение получения от покупателя')
    if (confirmed && buyer) caption = 'Спасибо за покупку! Расскажите друзьям о Playerok'
    if (confirmed && !buyer && !['ROLLED_BACK', 'FAILED'].includes(deal.status ?? '')) caption = 'Оплата зачислена на ваш баланс и доступна к выплате'
    if (refund) caption = buyer ? 'Средства возвращены на ваш баланс, вы можете потратить их на покупки на сайте' : 'Средства возвращены покупателю на баланс'
    if (code === 'DEAL_HAS_PROBLEM') caption = buyer ? 'Решите проблему с продавцом' : 'Решите проблему с покупателем'
  }
  return { title, caption, paid, confirmed, refund }
}

export interface ChatParticipant {
  id: string
  username: string
  role?: string
  avatarURL?: string | null
  isOnline?: boolean
  rating?: number | null
  testimonialCounter?: number
}

export interface ChatAttachment {
  id: string
  url: string
  previewUrl?: string | null
  width?: number | null
  height?: number | null
}

export interface ChatMessage {
  id: string
  text?: string | null
  createdAt: string
  deletedAt?: string | null
  isRead?: boolean
  version?: number
  event?: string | null
  templateCode?: string | null
  user?: ChatParticipant | null
  agent?: ChatParticipant | null
  eventByUser?: ChatParticipant | null
  eventToUser?: ChatParticipant | null
  images?: ChatAttachment[] | null
  file?: ChatAttachment | null
  deal?: ChatDeal | null
}

export interface ChatThread {
  id: string
  type: string
  status?: string
  unreadMessagesCounter: number
  bookmarked?: boolean
  isTextingAllowed?: boolean
  participants: ChatParticipant[]
  lastMessage?: ChatMessage | null
  deals?: ChatDeal[]
  lastActivityAt?: string
  previewVersion?: number
  unreadVersion?: number
  viewerIsParticipant?: boolean
}

export interface ChatPage<T> {
  items: T[]
  cursor: string | null
}

export interface ChatRealtimeChange {
  chatId: string
  type: string
  messageId?: string
  version?: number
  ownUnread?: { count: number; version: number; lastReadMessageId?: string }
}

