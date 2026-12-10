import { rest } from '../../utils/upstream'

const ALLOW = /^(quick-deal-widgets(\/home)?|games\/[0-9a-f-]+\/categories\/[0-9a-f-]+\/stat|fragment\/config|user-geo|promo-banners)$/

export default defineEventHandler(async (event) => {
  const path = getRouterParam(event, 'path') || ''
  if (!ALLOW.test(path)) throw createError({ statusCode: 404 })
  const qs = getQuery(event)
  const q = new URLSearchParams(qs as Record<string, string>).toString()
  const full = '/' + path + (q ? '?' + q : '')
  return rest(full, event)
})
