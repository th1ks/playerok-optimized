import { rest } from '../../../utils/upstream'

export default defineEventHandler(async (event) => {
  const username = getQuery(event).username
  const names = Array.isArray(username) ? username : username === undefined ? [] : [username]
  if (names.length > 24 || names.some(name => typeof name !== 'string' || !name.trim() || name.length > 64)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid seller usernames' })
  }
  if (!names.length) return { items: [] }

  const query = names.map(name => `username=${encodeURIComponent(String(name))}`).join('&')
  const path = `/seller-landing/sellers?${query}`
  setHeader(event, 'cache-control', 'public, max-age=60')
  return rest(path, event, 'rest', AbortSignal.timeout(15_000), 5 * 60_000)
})
