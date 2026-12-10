import { UPSTREAM, operation, baseHeaders } from '../../utils/upstream'

/**
 * Step 2 of the e-mail login. Playerok answers with the viewer and a `token` cookie for its own
 * domain; we copy that token into our `pl_token` cookie, which every proxied request then sends upstream.
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<{ email?: string; code?: string }>(event)
  const email = String(body?.email || '').trim().toLowerCase()
  const code = String(body?.code || '').replace(/\D/g, '')
  if (!email || code.length !== 6) throw createError({ statusCode: 400, statusMessage: 'invalid_code' })

  const op = operation('checkEmailAuthCode')
  const res = await fetch(UPSTREAM.graphql, {
    method: 'POST',
    headers: baseHeaders(event, { 'content-type': 'application/json', 'apollo-require-preflight': 'true', 'apollographql-client-name': 'web', 'x-gql-op': 'checkEmailAuthCode', 'x-gql-path': '/profile/auth', 'x-timezone-offset': '-180' }),
    body: JSON.stringify({ operationName: 'checkEmailAuthCode', query: op.body, variables: { input: { email, code } } }),
  })
  const json: any = await res.json().catch(() => null)
  const viewer = json?.data?.checkEmailAuthCode
  if (!viewer) {
    const msg: string = json?.errors?.[0]?.message || 'Не удалось выполнить вход. Попробуйте снова.'
    return { ok: false, error: msg }
  }

  // token=...; from Set-Cookie (several cookies may be set)
  const cookies: string[] = typeof (res.headers as any).getSetCookie === 'function' ? (res.headers as any).getSetCookie() : [res.headers.get('set-cookie') || '']
  let token: string | null = null
  for (const c of cookies) { const m = /(?:^|,\s*)token=([^;]+)/.exec(c); if (m) token = decodeURIComponent(m[1]!) }
  if (!token) return { ok: false, error: 'Сервер не выдал сессию. Попробуйте ещё раз.' }

  setCookie(event, 'pl_token', token, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', secure: !import.meta.dev })
  return { ok: true, viewer }
})
