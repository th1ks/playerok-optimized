export const PROFILE_ITEM_STATUS_ACTIVE = ['APPROVED', 'PENDING_MODERATION', 'PENDING_APPROVAL', 'PENDING_STATUS_PAYMENT']
export const ITEM_STATUS_FINISHED = ['DECLINED', 'BLOCKED', 'EXPIRED', 'SOLD', 'DRAFT', 'DISCONTINUED']

export const OPEN_DEAL_PROBLEM = { slug: 'problem', name: 'С открытой проблемой' } as const
export const SALE_GROUPS = { active: ['PAID', 'SENT'], completed: ['CONFIRMED', 'ROLLED_BACK'] } as const
export const SALE_STATUSES = [
  { status: 'PAID', slug: 'paid', name: 'Выполнение' },
  { status: 'SENT', slug: 'sent', name: 'Подтверждение' },
  { status: 'CONFIRMED', slug: 'confirmed', name: 'Завершено' },
  { status: 'ROLLED_BACK', slug: 'rolled-back', name: 'Возврат средств' },
] as const

