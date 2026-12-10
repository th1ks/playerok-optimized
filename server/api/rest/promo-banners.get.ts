import { rest } from '../../utils/upstream'

/** Home banners live on the BFF host (the main host answers 404 for this path). */
export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'public, max-age=60')
  const response = await rest<{ items: { url?: string; name?: string }[] }>('/promo-banners?format=webp', event, 'bff', undefined, 5 * 60_000)
  const items = (response.items ?? []).filter(banner =>
    !/(?:^|[-_/])(?:giveaways?|lottery|raffle)(?:[-_/?#.]|$)/i.test(banner.url ?? '') &&
    !/розыгрыш|лотере/i.test(banner.name ?? ''),
  )
  return { ...response, items }
})
