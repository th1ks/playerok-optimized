import { createHash, randomUUID } from 'node:crypto'
import type { H3Event } from 'h3'
import { steamTopUpPrice, topUpProvidersForAmount, validTelegramUsername, validTopUpContact, type TopUpContact, type TopUpOrder, type TopUpProviderOption, type TopUpQuote } from '../../../shared/utils/topUpCheckout'
import { baseHeaders, expireAccountReads, gql, rateLimitError, rest, sessionToken, UPSTREAM, UpstreamGqlError } from '../../utils/upstream'
import { steamTopUpConfig } from '../../utils/steamTopUp'

interface StoredQuote extends TopUpQuote {
  owner: string
  expires: number
  order: TopUpOrder
  invoice?: { id: string; provider?: string }
  busy?: boolean
  codeSentAt?: number
}
const quotes = new Map<string, StoredQuote>()
const quoteLifetime = 5 * 60_000

function readOrder(order: TopUpOrder | undefined): TopUpOrder {
  if (order?.kind === 'steam' && typeof order.account === 'string' && order.account.trim().length <= 64 &&
      order.account.trim().length >= 1 && Number.isFinite(order.amount) && order.amount > 0 &&
      ['RUB', 'USD', 'KZT'].includes(order.currency) && (order.currency === 'USD' || Number.isInteger(order.amount))) {
    return { kind: 'steam', account: order.account.trim(), amount: order.amount, currency: order.currency, promoCode: typeof order.promoCode === 'string' ? order.promoCode.trim().toUpperCase() : undefined }
  }
  if (order?.kind === 'stars' || order?.kind === 'premium') {
    if (typeof order.username !== 'string' || !validTelegramUsername(order.username)) {
      throw createError({ statusCode: 422, message: 'Проверьте имя пользователя Telegram', data: { field: 'username' } })
    }
    if (order.kind === 'stars' && Number.isInteger(order.starsAmount)) return { kind: 'stars', username: order.username, starsAmount: order.starsAmount }
    if (order.kind === 'premium' && Number.isInteger(order.months)) return { kind: 'premium', username: order.username, months: order.months }
  }
  throw createError({ statusCode: 400, message: 'Проверьте данные для пополнения' })
}

async function fragmentPost<T>(event: H3Event, path: string, body: object): Promise<T> {
  const response = await fetch(UPSTREAM.rest + path, {
    method: 'POST',
    headers: baseHeaders(event, { accept: 'application/json', 'content-type': 'application/json' }),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  if (response.status === 429) throw rateLimitError(response)
  const result = await response.json().catch(() => null)
  if (!response.ok || result?.success === false || result?.data == null) {
    throw createError({ statusCode: response.ok ? 502 : response.status, message: typeof result?.message === 'string' ? result.message : 'Telegram не вернул данные оплаты' })
  }
  return result.data as T
}

async function quoteAmount(order: TopUpOrder, event: H3Event) {
  if (order.kind === 'steam') {
    const config = await steamTopUpConfig(event)
    const rate = config.rates[order.currency]
    if (!config.available || !rate) throw createError({ statusCode: 503, message: 'Пополнение Steam временно недоступно' })
    if (order.promoCode) await validatePromo(order.promoCode, event)
    const amount = steamTopUpPrice(order.amount, rate, order.promoCode)
    const base = Math.round(amount / (order.promoCode ? 1 : 1.05))
    if (base < config.limits.min || base > config.limits.max) {
      throw createError({ statusCode: 422, message: `Сумма пополнения должна быть от ${config.limits.min} до ${config.limits.max} ₽ в эквиваленте` })
    }
    const { checkPaymentPossibility: check } = await gql<{ checkPaymentPossibility?: { status: string; invoiceId?: string | number; message?: string; provider?: string } }>(
      'SteamCheckPaymentPossibility', { input: { account: order.account, amount, currency: order.currency, promocode: order.promoCode || undefined } }, event, UPSTREAM.steam + '/graphql',
    ).catch((error: unknown) => {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw createError({ statusCode: 504, message: 'Steam не ответил вовремя. Попробуйте ещё раз' })
      }
      throw error
    })
    if (check?.status !== 'SUCCESS' || !check.invoiceId) {
      throw createError({ statusCode: 422, message: check?.message || 'Не удалось проверить логин Steam' })
    }
    return { amount, invoice: { id: String(check.invoiceId), provider: check.provider } }
  }
  const result = await rest<{ data?: { isAvailable: boolean; pricePerStar: number; minStars: number; maxStars: number; premium?: { enabled: boolean; items: { months: number; rubPrice: number }[] } } }>('/fragment/config', event)
  const config = result.data
  if (!config?.isAvailable) throw createError({ statusCode: 503, message: 'Пополнение Telegram временно недоступно' })
  const amount = order.kind === 'stars' && order.starsAmount >= config.minStars && order.starsAmount <= config.maxStars
    ? Number((order.starsAmount * config.pricePerStar).toFixed(2))
    : order.kind === 'premium' && config.premium?.enabled ? config.premium.items.find(item => item.months === order.months)?.rubPrice : 0
  if (!amount || !Number.isFinite(amount) || amount < 0) throw createError({ statusCode: 422, message: 'Выберите доступное количество звёзд или срок Premium' })
  const validation = await fragmentPost<{ isValid: boolean }>(event, '/fragment/validate-username', { username: order.username })
  if (validation.isValid === false) {
    throw createError({ statusCode: 422, message: 'Проверьте имя пользователя Telegram', data: { field: 'username' } })
  }
  if (validation.isValid !== true) throw createError({ statusCode: 502, message: 'Не удалось проверить имя пользователя Telegram' })
  return { amount, invoice: undefined }
}

async function validatePromo(code: string, event: H3Event) {
  if (!code || code.length > 16) throw createError({ statusCode: 422, message: 'Введите промокод' })
  type PromoValidation = { success: boolean; errorMessage?: string | null }
  let validation: PromoValidation | null | undefined
  try {
    const result = await gql<{ checkPromocode?: PromoValidation | null }>('CheckPromoCode', { input: { promocode: code } }, event)
    validation = result?.checkPromocode
  } catch (error) {
    const rejected = error instanceof UpstreamGqlError && error.errors.find(entry =>
      entry.path?.[0] === 'checkPromocode' && entry.extensions?.code === 'BAD_REQUEST',
    )
    if (rejected) throw createError({ statusCode: 422, message: rejected.message || 'Недействительный промокод' })
    if ((error as { statusCode?: number }).statusCode === 429) throw error
    throw createError({ statusCode: 502, message: 'Не удалось проверить промокод. Попробуйте ещё раз' })
  }
  if (validation?.success === true) return
  if (validation?.success === false) {
    throw createError({ statusCode: 422, message: validation.errorMessage || 'Недействительный промокод' })
  }
  throw createError({ statusCode: 502, message: 'Не удалось проверить промокод. Попробуйте ещё раз' })
}

export default defineEventHandler(async event => {
  const token = sessionToken(event)
  const origin = getHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) throw createError({ statusCode: 403 })
  setHeader(event, 'cache-control', 'private, no-store')
  const input = await readBody<{
    action?: string; order?: TopUpOrder; quoteId?: string; providerId?: string; paymentMethodId?: string
    userData?: Partial<Record<TopUpContact, string>>; confirmationCode?: string; pathname?: string; promoCode?: string
  }>(event)
  try {
    if (input?.action === 'promo') {
      await validatePromo(typeof input.promoCode === 'string' ? input.promoCode.trim().toUpperCase() : '', event)
      return { applied: true }
    }
    if (!token) throw createError({ statusCode: 401 })
    const owner = createHash('sha256').update(token).digest('hex')
    if (input?.action === 'prepare') {
      const order = readOrder(input.order)
      const [{ amount, invoice }, result, account] = await Promise.all([
        quoteAmount(order, event),
        gql<{ transactionProviders: TopUpProviderOption[] }>('transactionProviders', {
          filter: { direction: 'IN', transactionForm: order.kind === 'steam' ? 'STEAM_TOP_UP' : 'FRAGMENT_TOP_UP' },
        }, event),
        gql<{ viewer: { balance?: { available?: number }; hasFrozenBalance?: boolean; isFundsProtectionActive?: boolean } | null }>('viewer', {}, event),
      ])
      if (!account.viewer) throw createError({ statusCode: 401 })
      const balance = account.viewer.hasFrozenBalance ? 0 : account.viewer.balance?.available ?? 0
      const providers = topUpProvidersForAmount(result.transactionProviders, amount, balance)
      const quote: TopUpQuote = { id: randomUUID(), amount, providers, balance, protectedBalance: !!account.viewer.isFundsProtectionActive }
      for (const [id, value] of quotes) if (value.expires <= Date.now() && !value.busy) quotes.delete(id)
      if (quotes.size >= 256) {
        const oldest = [...quotes].find(([, value]) => !value.busy)
        if (oldest) quotes.delete(oldest[0])
        else throw createError({ statusCode: 503, message: 'Попробуйте ещё раз через несколько секунд' })
      }
      quotes.set(quote.id, { ...quote, owner, expires: Date.now() + quoteLifetime, order, invoice })
      return quote
    }
    const quote = typeof input?.quoteId === 'string' ? quotes.get(input.quoteId) : undefined
    if (!quote || quote.owner !== owner || quote.expires <= Date.now()) {
      throw createError({ statusCode: 410, message: 'Обновите данные для оплаты' })
    }
    if (quote.busy) throw createError({ statusCode: 409, message: 'Оплата уже обрабатывается' })
    const local = input.providerId === 'LOCAL'
    const provider = quote.providers.find(option => option.id === input.providerId)
    if (!provider || (local && quote.balance < quote.amount)) throw createError({ statusCode: 422, message: 'Способ оплаты недоступен' })
    const order = quote.order
    quote.busy = true
    try {
      if (input.action === 'send-code' && local && quote.protectedBalance) {
        if (quote.codeSentAt && Date.now() - quote.codeSentAt < 60_000) throw createError({ statusCode: 429, message: 'Повторный код можно запросить через минуту' })
        const result = await gql<{ sendFundsProtectionEmailCode: boolean }>('sendFundsProtectionEmailCode', {
          input: { type: order.kind === 'steam' ? 'STEAM_TOP_UP' : 'FRAGMENT_STARS' },
        }, event)
        if (!result.sendFundsProtectionEmailCode) throw createError({ statusCode: 502, message: 'Не удалось отправить код' })
        quote.codeSentAt = Date.now()
        return { sent: true }
      }
      if (input.action !== 'pay') throw createError({ statusCode: 400 })
      const method = provider.methods.find(option => option.id === input.paymentMethodId)
      if (provider.methods.length && !method) throw createError({ statusCode: 422, message: 'Выберите платёжную систему' })
      const userData: Partial<Record<TopUpContact, string>> = {}
      for (const key of (method ?? provider).required) {
        const value = input.userData?.[key]
        if (typeof value !== 'string' || !validTopUpContact(key, value.trim())) throw createError({ statusCode: 422, message: 'Проверьте контактные данные' })
        userData[key] = value.trim()
      }
      const confirmationCode = local && quote.protectedBalance ? input.confirmationCode : undefined
      if (local && quote.protectedBalance && (typeof confirmationCode !== 'string' || !/^\d{4,8}$/.test(confirmationCode))) {
        throw createError({ statusCode: 422, message: 'Введите код из письма' })
      }
      const operationPathname = typeof input.pathname === 'string' && /^\/(?!\/)[^\\?#]{0,255}$/.test(input.pathname) ? input.pathname : '/'
      const providerData = method ? { paymentMethodId: method.id } : {}
      let result: { status?: string; id?: string } | string
      if (order.kind === 'steam') {
        const variables = { input: {
          operation: 'STEAM_DEPOSIT', value: quote.amount, baseAmount: order.amount, currency: order.currency,
          invoiceId: quote.invoice?.id, steamProvider: quote.invoice?.provider, provider: provider.id, providerData, promocode: order.promoCode || undefined,
          userData: { ...userData, account: order.account }, confirmationCode, ...(local ? {} : { operationPathname }),
        } }
        result = local
          ? (await gql<{ createSteamDepositTransactionFromBalance: { id?: string; status?: string } }>('createSteamDepositTransactionFromBalance', variables, event)).createSteamDepositTransactionFromBalance
          : (await gql<{ createPaymentURL: string }>('createPaymentURL', variables, event)).createPaymentURL
      } else {
        const telegram = order.kind === 'stars' ? { starsAmount: order.starsAmount } : { months: order.months }
        const path = order.kind === 'stars' ? '/fragment/buy' : '/fragment/premium/buy'
        result = await fragmentPost(event, local ? path : path + '-external', {
          username: order.username, ...telegram,
          ...(local ? { confirmationCode } : { providerId: provider.id, providerData, userData, operationPathname }),
        })
      }
      if (!result) throw createError({ statusCode: 502, message: 'Playerok не вернул данные оплаты' })
      quotes.delete(quote.id)
      expireAccountReads(event)
      if (typeof result === 'string' && /^https:\/\//i.test(result)) return { url: result }
      if (local && typeof result !== 'string') return { status: result.status, id: result.id }
      throw createError({ statusCode: 502, message: 'Playerok не вернул ссылку на оплату' })
    } finally {
      quote.busy = false
    }
  } catch (error) {
    if (error instanceof UpstreamGqlError) {
      const unauthorized = error.errors.some(entry => entry.extensions?.code === 'UNAUTHENTICATED' || entry.extensions?.http?.status === 401)
      throw createError({ statusCode: unauthorized ? 401 : 422, message: error.message })
    }
    throw error
  }
})
