import { chatIdPattern } from '../../../shared/utils/chat'
import { refundBounds, type RefundRequest } from '../../../shared/utils/supportRefunds'
import { requireChatSession } from '../../utils/chatService'
import { previewRefunds, refundDatabase, refundProgress, sendRefundPreview, stopRefunds } from '../../utils/supportRefunds'
import { authHeaders, gql, UPSTREAM } from '../../utils/upstream'

export default defineEventHandler(async event => {
  const token = requireChatSession(event)
  assertMethod(event, ['GET', 'POST'])
  const { viewer } = await gql<{ viewer: { id: string; supportChatId?: string } | null }>('viewer', {}, event)
  if (!viewer?.id) throw createError({ statusCode: 401 })
  const db = refundDatabase(useRuntimeConfig(event).supportRefundsDirectory)
  if (getMethod(event) === 'POST') {
    const body = await readBody<RefundRequest & { action?: string; run?: string }>(event)
    if (!body || typeof body !== 'object') throw createError({ statusCode: 422, message: 'Укажите период для сбора сделок' })
    if (body.action === 'stop') {
      if (body.run !== undefined && (typeof body.run !== 'string' || !chatIdPattern.test(body.run))) throw createError({ statusCode: 422, message: 'Некорректное задание' })
      stopRefunds(db, viewer.id, body.run)
      return refundProgress(db, viewer.id)
    }
    if (body.action === 'preview' || !body.action) {
      const bounds = refundBounds(body)
      if (!bounds) throw createError({ statusCode: 422, message: 'Проверьте период для сбора сделок' })
      const selection = body.period === 'custom' ? { period: body.period, from: body.from, to: body.to } : { period: body.period }
      previewRefunds(db, viewer.id, token, selection, bounds)
      return refundProgress(db, viewer.id)
    }
    if (body.action !== 'send' || !body.run || !chatIdPattern.test(body.run)) throw createError({ statusCode: 422, message: 'Сначала выберите период' })
    let support = viewer.supportChatId
    if (!support) {
      const response = await fetch(`${UPSTREAM.bff}/viewer`, { headers: authHeaders(event), signal: AbortSignal.timeout(6000) })
      if (response.ok) {
        const account = await response.json() as { id?: string; supportChatId?: string }
        if (!account.id || account.id === viewer.id) support = account.supportChatId
      }
    }
    if (!support || !chatIdPattern.test(support)) throw createError({ statusCode: 422, message: 'Не удалось определить чат поддержки аккаунта' })
    sendRefundPreview(db, viewer.id, support, token, body.run)
  }
  return refundProgress(db, viewer.id)
})
