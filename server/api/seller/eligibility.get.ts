import { rest, sessionToken } from '../../utils/upstream'

export default defineEventHandler(event => {
  if (!sessionToken(event)) throw createError({ statusCode: 401 })
  setHeader(event, 'cache-control', 'private, no-store')
  return rest<{ publishBlockReasons: string[] }>(
    '/user/publish-block-reason', event, 'rest', AbortSignal.timeout(8_000),
  )
})
