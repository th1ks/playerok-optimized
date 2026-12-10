/** GET /api/auth/identities — linked sign-in methods of the session (sapi.playerok.com/auth/v1/viewer/identities). */
export default defineEventHandler(async (event) => {
  if (!sessionToken(event)) throw createError({ statusCode: 401, statusMessage: 'no session' })
  setHeader(event, 'cache-control', 'private, no-store')
  return cachedAccountRead(event, 'auth:identities', 20_000, async () => {
    const res = await fetch('https://sapi.playerok.com/auth/v1/viewer/identities', { headers: baseHeaders(event, { accept: 'application/json' }) })
    if (res.status === 429) throw rateLimitError(res)
    const json: any = await res.json().catch(() => null)
    if (!res.ok || !json) throw createError({ statusCode: res.status || 502, statusMessage: json?.message || 'identities failed' })
    const items: any[] = Array.isArray(json) ? json : Array.isArray(json.items) ? json.items : []
    return items.map((e) => ({ id: String(e.id ?? ''), provider: String(e.provider ?? ''), remoteId: typeof e.remoteId === 'string' ? e.remoteId : null, displayName: typeof e.displayName === 'string' ? e.displayName : null }))
  })
})
