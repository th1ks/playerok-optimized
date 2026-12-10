/**
 * GET /api/auth/me — the auth service's view of the session (sapi.playerok.com/auth/v1/viewer).
 * The original merges its `avatarUrl` over the GraphQL `viewer.profile.avatarURL`, which can point at a stale temp upload.
 */
import { authHeaders, cachedAccountRead, gql, rateLimitError, sessionToken } from '../../utils/upstream'

interface AuthViewer {
  id: string
  username?: string
  email?: string | null
  role?: string
  avatarUrl?: string | null
}

interface ViewerProfile {
  id: string
  username?: string
  email?: string | null
  role?: string
  avatarURL?: string | null
  profile?: { avatarURL?: string | null } | null
}

export default defineEventHandler(async (event) => {
  if (!sessionToken(event)) throw createError({ statusCode: 401, statusMessage: 'no session' })
  setHeader(event, 'cache-control', 'private, no-store')
  return cachedAccountRead(event, 'auth:me', 20_000, async () => {
    const res = await fetch('https://sapi.playerok.com/auth/v1/viewer', {
      headers: authHeaders(event), signal: AbortSignal.timeout(2_500),
    }).catch(() => null)
    if (res?.status === 429) throw rateLimitError(res)
    const auth = res?.ok ? await res.json().catch(() => null) as AuthViewer | null : null
    if (auth?.id && auth.avatarUrl) return {
      id: String(auth.id), username: auth.username ?? null, email: auth.email ?? null,
      role: auth.role ?? null, avatarUrl: auth.avatarUrl,
    }

    // A legacy GraphQL session can be valid even when the auth service rejects it.
    const { viewer } = await gql<{ viewer: ViewerProfile | null }>('viewer', {}, event).catch((error: unknown) => {
      if (auth?.id) return { viewer: null }
      throw error
    })
    const id = viewer?.id ?? auth?.id
    if (!id) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
    let avatarUrl = viewer?.profile?.avatarURL || viewer?.avatarURL || null
    if (viewer && !auth?.avatarUrl) {
      const profile = await gql<{ user: ViewerProfile | null }>('user', { id, hasSupportAccess: false }, event).catch(() => null)
      avatarUrl = profile?.user?.avatarURL || profile?.user?.profile?.avatarURL || avatarUrl
    }
    return {
      id: String(id),
      username: viewer?.username ?? auth?.username ?? null,
      email: auth?.email ?? viewer?.email ?? null,
      role: viewer?.role ?? auth?.role ?? null,
      avatarUrl,
    }
  })
})
