import { baseHeaders, cached, rateLimitError, UPSTREAM } from '../../utils/upstream'

interface Provider {
  id: string
  name: string
}

const operationName = 'transactionProviders'
const query = new URLSearchParams({
  operationName,
  variables: JSON.stringify({ filter: { direction: 'OUT' } }),
  extensions: JSON.stringify({
    persistedQuery: { version: 1, sha256Hash: '31960e5dd929834c1f85bc685db80657ff576373076f016b2578c0a34e6e9f42' },
  }),
})

export default defineEventHandler(async (event) => cached('seller-payout-methods', 5 * 60_000, async () => {
  const response = await fetch(`${UPSTREAM.graphql}?${query}`, {
    headers: baseHeaders(null, {
      accept: 'application/json',
      'apollo-require-preflight': 'true',
      'apollographql-client-name': 'web',
      'x-gql-op': operationName,
      'x-gql-path': '/seller',
    }),
    signal: AbortSignal.timeout(8_000),
  })
  if (response.status === 429) throw rateLimitError(response)
  const result = await response.json() as { data?: { transactionProviders?: Provider[] } }
  const providers = result.data?.transactionProviders
  if (!response.ok || !Array.isArray(providers)) {
    throw createError({ statusCode: 502, statusMessage: 'Playerok payout methods unavailable' })
  }
  return providers.map(({ id, name }) => ({ id, name }))
}, event))
