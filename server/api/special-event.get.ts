import { parseSpecialEvent } from '../../shared/utils/specialEvent'
import { baseHeaders, cached, rateLimitError, UPSTREAM } from '../utils/upstream'

export default defineEventHandler(event => {
  const agent = getHeader(event, 'user-agent') || ''
  const browser = /Edg\//.test(agent) ? 'Edge' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : null
  const os = /Android/.test(agent) ? 'Android' : /iPhone|iPad/.test(agent) ? 'iOS' : /Windows/.test(agent) ? 'Windows' : /Macintosh/.test(agent) ? 'Mac OS' : /Linux/.test(agent) ? 'Linux' : null
  const device = /iPad|Android(?!.*Mobile)/.test(agent) ? 'tablet' : /Mobile|iPhone/.test(agent) ? 'mobile' : 'desktop'
  const entityContext = { environment: 'production', browser, os, device }
  return cached(`special-event:${browser}:${os}:${device}`, 5 * 60_000, async () => {
    const response = await fetch(`${UPSTREAM.web}/rest-api/feature-flags`, {
      method: 'POST',
      headers: baseHeaders(null, { 'content-type': 'application/json' }),
      body: JSON.stringify({ entityContext, flagKeys: ['special-event'] }),
      signal: AbortSignal.timeout(3_000),
    })
    if (response.status === 429) throw rateLimitError(response)
    if (!response.ok) throw createError({ statusCode: 502, statusMessage: 'Feature flag unavailable' })
    const result = await response.json()
    return { event: parseSpecialEvent(result?.evaluationResults?.['special-event']?.variantAttachment) }
  }, event)
})
