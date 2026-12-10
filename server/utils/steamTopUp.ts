import type { H3Event } from 'h3'
import type { SteamTopUpConfig } from '../../shared/utils/topUpCheckout'
import { baseHeaders, cached, gql, rateLimitError, UPSTREAM } from './upstream'

export async function steamTopUpConfig(event: H3Event): Promise<SteamTopUpConfig> {
  const [status, limits, usd, kzt] = await Promise.all([
    gql<{ steamServiceDisabled: boolean }>('SteamServiceDisabled', {}, null),
    cached('steam:deposit-limits', 3 * 60_000, async () => {
      const response = await fetch(UPSTREAM.steam + '/rest-api/steam/deposit-limits', {
        headers: baseHeaders(null, { accept: 'application/json' }), signal: AbortSignal.timeout(7000),
      })
      if (response.status === 429) throw rateLimitError(response)
      if (!response.ok) throw createError({ statusCode: 502, message: 'Не удалось загрузить лимиты Steam' })
      return await response.json() as { min: number; max: number }
    }, event),
    currencyRate('USD'),
    currencyRate('KZT'),
  ])
  return {
    available: status.steamServiceDisabled === false,
    limits,
    rates: { RUB: 1, ...(usd && kzt ? { USD: usd, KZT: kzt } : {}) },
  }
}

async function currencyRate(to: 'USD' | 'KZT') {
  const result = await gql<{ convertCurrency: number }>('ConvertCurrency', { input: { from: 'RUB', to, amount: 1 } }, null).catch(() => null)
  const rate = result?.convertCurrency
  return typeof rate === 'number' && rate > 0 && rate !== 1 ? rate : null
}
