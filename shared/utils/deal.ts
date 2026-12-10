import type { ChatAttachment, ChatParticipant } from './chat'

export interface DealReview {
  id: string
  rating: number
  text?: string | null
  status?: string
  createdAt?: string
  creatorId?: string
  creator?: ChatParticipant | null
}

export interface ChatDeal {
  id: string
  direction?: 'IN' | 'OUT' | null
  status?: string | null
  statusDescription?: string | null
  hasProblem?: boolean
  buyerId?: string
  sellerId?: string
  sellerType?: string
  confirmationRestriction?: boolean | string | null
  confirmation?: { payoutAvailableAt?: string | null } | null
  statusExpirationDate?: string | null
  testimonial?: DealReview | null
  item?: { slug?: string; name?: string; price?: number | null; rawPrice?: number | null; imageURL?: string | null } | null
}

export interface DealDetails extends ChatDeal {
  createdAt?: string
  chat?: { id: string }
  logs?: { id: string; event: string; createdAt: string; user?: ChatParticipant | null }[]
  reportProblemEnabled?: boolean
  user?: ChatParticipant
  transaction?: { value?: number; status?: string; operation?: string; statusExpirationDate?: string } | null
  item?: (NonNullable<ChatDeal['item']> & {
    id?: string
    category?: { id: string }
    sellerType?: string
    user?: ChatParticipant
    attachments?: ChatAttachment[]
    isAttachmentsForbidden?: boolean
    comment?: string | null
    dataFields?: { id: string; label: string; value?: string | null }[]
    obtainingType?: { id?: string; name: string; description?: string }
  }) | null
  commentFromBuyer?: string | null
  obtainingFields?: { id: string; label: string; value?: string | null }[]
}

export const dealActions = {
  fulfill: { label: 'Я выполнил', title: 'Подтверждение выполнения', description: 'Нажатие кнопки «Подтвердить» до передачи товара является нарушением и приведет к блокировке профиля!' },
  confirm: { label: 'Подтвердить получение', title: 'Подтверждение получения', description: 'Не подтверждайте получение товара\nесли вы его не получили' },
  refund: { label: 'Сделать возврат', title: 'Сделать возврат?', description: 'Оплата будет возвращена покупателю на баланс и сделка закрыта' },
  report: { label: 'Сообщить о проблеме', title: 'Сообщить о проблеме' },
  resolve: { label: 'Проблема решена', title: 'Проблема решена?', description: 'Жалоба будет снята.' },
  review: { label: 'Оставить отзыв', title: 'Оставить отзыв' },
  editReview: { label: 'Редактировать отзыв', title: 'Редактировать отзыв' },
} as const
export type DealAction = keyof typeof dealActions

export function availableDealActions(deal: DealDetails, viewerId: string): DealAction[] {
  const isViewer = (id?: string) => !!id && id.toLowerCase() === viewerId.toLowerCase()
  const seller = isViewer(deal.item?.user?.id ?? deal.sellerId)
  const buyer = !seller && isViewer(deal.user?.id ?? deal.buyerId)
  if (!seller && !buyer) return []
  if (buyer && ['CONFIRMED', 'ROLLED_BACK'].includes(deal.status ?? '')) {
    const actions: DealAction[] = []
    if (deal.status === 'CONFIRMED') actions.push(deal.testimonial ? 'editReview' : 'review')
    if (deal.reportProblemEnabled && !deal.hasProblem) actions.push('report')
    return actions
  }
  if (deal.status !== 'PAID' && deal.status !== 'SENT') return []
  const actions: DealAction[] = []
  if (seller && deal.status === 'PAID' && !deal.hasProblem) actions.push('fulfill')
  if (buyer && deal.status === 'SENT') actions.push('confirm')
  if (seller) actions.push('refund')
  if (buyer && deal.hasProblem) actions.push('resolve')
  if (buyer && !deal.hasProblem && deal.reportProblemEnabled) actions.push('report')
  return actions
}

export function chatDealStatus(deal: ChatDeal) {
  if (deal.hasProblem) return { text: 'Проблема', tone: 'red' }
  const buyer = deal.direction === 'IN'
  switch (deal.status) {
    case 'PENDING': return { text: 'Получить', tone: 'blue' }
    case 'PAID': return buyer ? { text: 'В процессе', tone: 'gray' } : { text: 'Выполните заказ', tone: 'blue' }
    case 'SENT':
      if (deal.confirmationRestriction) return { text: 'В процессе', tone: 'gray' }
      return buyer ? { text: 'Подтвердите получение', tone: 'blue' } : { text: 'Ожидание подтверждения', tone: 'gray' }
    case 'CONFIRMED':
      if (deal.testimonial?.rating) return { text: 'Отзыв оставлен', tone: 'blue' }
      return buyer ? { text: 'Оставьте отзыв', tone: 'blue' } : { text: 'Без отзыва', tone: 'gray' }
    case 'ROLLED_BACK': return { text: 'Возврат средств', tone: 'red' }
    case 'FAILED': return { text: 'Сделка отменена', tone: 'red' }
    default: return null
  }
}

export function dealCaption(deal: ChatDeal) {
  if (deal.hasProblem) return 'Возникла проблема'
  switch (deal.status) {
    case 'PENDING': return 'Ожидает оплаты'
    case 'PAID': return 'Выполнение заказа'
    case 'SENT': return 'Проверка товара'
    case 'CONFIRMED': return 'Сделка завершена'
    case 'ROLLED_BACK': return 'Возврат средств'
    case 'FAILED': return 'Сделка не состоялась'
    default: return 'Сделка'
  }
}
