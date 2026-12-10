import { chatIdPattern } from '../../../shared/utils/chat'
import { availableDealActions, dealActions, type DealAction, type DealDetails, type DealReview } from '../../../shared/utils/deal'
import { requireChatSession } from '../../utils/chatService'
import { gql, UpstreamGqlError } from '../../utils/upstream'

const pending = new Set<string>()

export default defineEventHandler(async event => {
  requireChatSession(event)
  const body = await readBody<{ id?: string; action?: DealAction; text?: string; rating?: number; reasonId?: string }>(event)
  const { id, action, rating, reasonId } = body ?? {}
  if (typeof id !== 'string' || !chatIdPattern.test(id) || !action || !Object.hasOwn(dealActions, action)) {
    throw createError({ statusCode: 400, message: 'Некорректное действие по сделке' })
  }
  if (pending.has(id)) throw createError({ statusCode: 409, message: 'Действие по сделке уже выполняется' })
  pending.add(id)
  try {
    const [{ viewer }, { deal }] = await Promise.all([
      gql<{ viewer: { id: string } | null }>('viewer', {}, event),
      gql<{ deal: DealDetails | null }>('deal', { id }, event),
    ])
    if (!viewer) throw createError({ statusCode: 401 })
    if (!deal || !availableDealActions(deal, viewer.id).includes(action)) {
      throw createError({ statusCode: 403, message: 'Действие недоступно для этой сделки' })
    }

    const text = typeof body.text === 'string' ? body.text.trim() : ''
    let operation = 'updateDeal'
    let input: Record<string, unknown> = { id, status: { fulfill: 'SENT', confirm: 'CONFIRMED', refund: 'ROLLED_BACK' }[action as 'fulfill' | 'confirm' | 'refund'] }
    if (action === 'report') {
      if (text.length < 6 || text.length > 1000 || typeof reasonId !== 'string' || !chatIdPattern.test(reasonId)) {
        throw createError({ statusCode: 422, message: 'Выберите причину и опишите проблему от 6 до 1000 символов' })
      }
      operation = 'reportDealProblem'
      input = { dealId: id, description: text, problemTypeId: reasonId }
    }
    if (action === 'resolve' || (action === 'confirm' && deal.hasProblem)) {
      operation = 'resolveDealProblem'
      input = { dealId: id }
    }
    if (action === 'review' || action === 'editReview') {
      if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5 ||
        text.length > 200 || ((text || rating < 4) && text.length < 10)) {
        throw createError({ statusCode: 422, message: 'Выберите оценку от 1 до 5 и проверьте текст отзыва' })
      }
      operation = action === 'review' ? 'createTestimonial' : 'updateTestimonial'
      input = { ...(action === 'review' ? { dealId: id } : { id: deal.testimonial?.id }), rating, text: text || undefined }
      const data = await gql<Record<string, DealReview | undefined>>(operation, { input }, event)
      if (!data?.[operation]?.id) throw createError({ statusCode: 502, message: 'Playerok не подтвердил сохранение отзыва' })
      return { deal: { ...deal, testimonial: data[operation] } }
    }
    const data = await gql<Record<string, DealDetails | undefined>>(operation, { input }, event)
    if (data?.[operation]?.id !== id) throw createError({ statusCode: 502, message: 'Playerok не подтвердил изменение сделки' })
    return { deal: { ...deal, ...data[operation] } }
  } catch (error) {
    if (error instanceof UpstreamGqlError) throw createError({ statusCode: 422, message: error.message })
    throw error
  } finally {
    pending.delete(id)
  }
})
