export const ITEM_STATUS_ACTIVE = ['APPROVED', 'PENDING_MODERATION', 'PENDING_APPROVAL']
export { ITEM_STATUS_FINISHED } from '#shared/utils/profileStatuses'

const labels: Record<string, { label: string; tone: 'neutral' | 'info' | 'error' }> = {
  DRAFT: { label: 'Черновик', tone: 'info' },
  APPROVED: { label: 'В продаже', tone: 'neutral' },
  PENDING_MODERATION: { label: 'На модерации', tone: 'info' },
  PENDING_APPROVAL: { label: 'В обработке', tone: 'info' },
  PENDING_STATUS_PAYMENT: { label: 'Ожидает оплаты', tone: 'info' },
  DISCONTINUED: { label: 'Снят с продажи', tone: 'neutral' },
  SOLD: { label: 'Продан', tone: 'neutral' },
  EXPIRED: { label: 'Истёк срок выставления', tone: 'neutral' },
  BLOCKED: { label: 'Заблокирован', tone: 'error' },
  DECLINED: { label: 'Отклонён', tone: 'error' },
  REMOVED: { label: 'Удалён', tone: 'error' },
}

export function itemStatus(status?: string | null) {
  return status ? labels[status] : undefined
}
