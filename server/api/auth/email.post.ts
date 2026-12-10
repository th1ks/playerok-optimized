import { gql, UpstreamGqlError } from '../../utils/upstream'

/** Step 1 of the e-mail login: Playerok sends a 6-digit code to the address. */
export default defineEventHandler(async (event) => {
  const body = await readBody<{ email?: string }>(event)
  const email = String(body?.email || '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw createError({ statusCode: 400, statusMessage: 'invalid_email' })
  try {
    const d = await gql<{ getEmailAuthCode: boolean }>('getEmailAuthCode', { email }, event)
    return { ok: !!d?.getEmailAuthCode }
  } catch (e: any) {
    if (e instanceof UpstreamGqlError) return { ok: false, error: e.errors?.[0]?.message || 'error' }
    throw e
  }
})
