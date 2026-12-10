import { baseHeaders, expireAccountReads, rateLimitError, sessionToken, UPSTREAM } from '../../utils/upstream'

const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i
const providers = new Set(['LOCAL', 'SBP', 'BANK_CARD_RU', 'BANK_CARD', 'BANK_CARD_BY', 'CRYPTO'])

export default defineEventHandler(async event => {
  if (!sessionToken(event)) throw createError({ statusCode: 401 })
  const origin = getHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) throw createError({ statusCode: 403 })
  setHeader(event, 'cache-control', 'private, no-store')
  const input = await readBody<{
    itemId?: string
    transactionProviderId?: string
    automated?: boolean
    fields?: { code?: string; fieldId?: string; value?: string }[]
    confirmationCode?: string
  }>(event)
  const { itemId, transactionProviderId, automated, fields, confirmationCode } = input ?? {}
  const local = transactionProviderId === 'LOCAL'
  if (typeof itemId !== 'string' || !uuid.test(itemId) || !providers.has(transactionProviderId ?? '') ||
      typeof automated !== 'boolean' || !Array.isArray(fields) || fields.length > 24 ||
      (confirmationCode !== undefined && (!local || typeof confirmationCode !== 'string' || !/^\d{4,8}$/.test(confirmationCode))) ||
      fields.some(field => !field || typeof field.value !== 'string' || !field.value.trim() || field.value.length > 2048 ||
        (automated ? typeof field.code !== 'string' || !field.code || field.code.length > 128 :
          typeof field.fieldId !== 'string' || !uuid.test(field.fieldId)))) {
    throw createError({ statusCode: 400, message: 'Проверьте данные для покупки' })
  }
  const response = await fetch(`${UPSTREAM.rest}/deals/create`, {
    method: 'POST',
    headers: baseHeaders(event, { accept: 'application/json', 'content-type': 'application/json' }),
    body: JSON.stringify({
      itemId, transactionProviderId, confirmationCode,
      ...(automated
        ? { automationObtainingFields: fields.map(({ code, value }) => ({ code, value })) }
        : { obtainingFields: fields.map(({ fieldId, value }) => ({ fieldId, value })) }),
    }),
    signal: AbortSignal.timeout(20_000),
  })
  if (response.status === 429) throw rateLimitError(response)
  const result = await response.json().catch(() => null)
  if (!response.ok) {
    throw createError({ statusCode: response.status, message: typeof result?.message === 'string' ? result.message : 'Не удалось начать оплату' })
  }
  if (!result?.transaction?.props) throw createError({ statusCode: 502, message: 'Playerok не вернул данные оплаты' })
  const { paymentURL, dealId } = result.transaction.props
  expireAccountReads(event)
  return {
    props: {
      paymentURL: typeof paymentURL === 'string' && /^https:\/\//i.test(paymentURL) ? paymentURL : undefined,
      dealId: typeof dealId === 'string' && uuid.test(dealId) ? dealId : undefined,
    },
  }
})
