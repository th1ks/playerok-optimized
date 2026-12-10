import type { H3Event } from 'h3'
import { getCookie, getHeader, getResponseHeader, setHeader } from 'h3'
import { createHash } from 'node:crypto'
import { catalogPosition, needsListingPlacement } from '../../shared/utils/catalogPosition'
import { chatIdPattern, type ChatParticipant } from '../../shared/utils/chat'
import operations from '../data/operations.json'
import { latestListing, reconcileListing, reconcileProfileListings, trackListingTransition, type ListingSnapshot } from './listingTransitions'

type Op = { kind: 'query' | 'mutation' | 'subscription'; body: string }
const OPS = operations as Record<string, Op>
const chatReads = new Set(['chats', 'chat', 'chatMessages', 'deal', 'dealProblemChats'])
const chatWrites = new Set(['createChatMessage', 'markChatAsRead', 'toggleChatBookmark'])

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:154.0) Gecko/20100101 Firefox/154.0'

export const UPSTREAM = {
  web: 'https://playerok.com',
  graphql: 'https://playerok.com/graphql',
  catalog: 'https://api.playerok.com',
  rest: 'https://playerok.com/rest-api/public',
  bff: 'https://bff.playerok.com/rest-api/public',
  steam: 'https://steam.playerok.com',
}

export function operation(name: string): Op {
  const op = OPS[name]
  if (!op) throw createError({ statusCode: 400, statusMessage: `Unknown operation ${name}` })
  return op
}

export class UpstreamGqlError extends Error {
  constructor(public errors: any[]) {
    super(errors?.[0]?.message || 'GraphQL error')
  }
}

async function retryRead<T>(request: () => Promise<T>, retryWindow = Infinity): Promise<T> {
  const started = Date.now()
  try {
    return await request()
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    const transient = error instanceof UpstreamGqlError
      ? error.errors.some(entry => ['INTERNAL_SERVER_ERROR', 'SERVICE_UNAVAILABLE'].includes(entry.extensions?.code) ||
        [500, 502, 503, 504].includes(entry.extensions?.statusCode ?? entry.extensions?.http?.status))
      : [408, 500, 502, 503, 504].includes(status ?? 0) || error instanceof TypeError ||
        (error instanceof Error && error.name === 'TimeoutError')
    if (!transient || Date.now() - started > retryWindow) throw error
    await new Promise(resolve => setTimeout(resolve, 350))
    return request()
  }
}

/** Session cookie of the visitor (token issued by playerok). */
export function sessionToken(event?: H3Event | null): string | undefined {
  if (!event) return undefined
  return getCookie(event, 'pl_token') || undefined
}

function cacheScope(event?: H3Event | null) {
  const token = sessionToken(event)
  return token ? createHash('sha256').update(token).digest('hex') : 'public'
}

function isSteamPaymentMethods(name: string, variables: Record<string, any>) {
  return name === 'transactionProviders' && variables.filter?.direction === 'IN' &&
    variables.filter?.transactionForm === 'STEAM_TOP_UP'
}

export function expireAccountReads(event: H3Event) {
  const scope = `${cacheScope(event)}:`
  for (const [key, entry] of memo) {
    if (key.startsWith(scope) && !key.startsWith(`${scope}gql:steam-payment-methods:`)) {
      entry.exp = 0
      entry.pending = undefined
    }
  }
}

function expireChatReads(event: H3Event) {
  const prefix = `${cacheScope(event)}:gql:`
  for (const [key, entry] of memo) {
    if (key.startsWith(prefix) && [...chatReads, 'viewer'].some(name => key.startsWith(`${prefix}${name}:`))) {
      entry.exp = 0
      entry.pending = undefined
    }
  }
}

export function rememberItemStatus(event: H3Event, itemId: string, patch: object, ttl = 0) {
  const prefix = `${cacheScope(event)}:gql:item:`
  for (const [key, entry] of memo) {
    if (!key.startsWith(prefix)) continue
    const data = entry.data as { item?: { id: string } } | undefined
    if (data?.item?.id !== itemId) continue
    entry.data = { ...data, item: { ...data.item, ...patch } }
    if (ttl) entry.exp = Date.now() + ttl
  }
}

export function listingBeforeWrite(event: H3Event, itemId: string) {
  const scope = cacheScope(event)
  const recent = latestListing(scope, itemId)
  if (recent) return recent
  for (const [key, entry] of memo) {
    if (!key.startsWith(`${scope}:gql:item:`)) continue
    const item = (entry.data as { item?: ListingSnapshot } | undefined)?.item
    if (item?.id === itemId) return item
  }
}

export function rememberListingTransition(event: H3Event, item: ListingSnapshot, previousStatus?: string) {
  if (!sessionToken(event)) return
  trackListingTransition(cacheScope(event), item, previousStatus)
}

function markListingReadBehind(event?: H3Event | null) {
  if (!event) return
  setHeader(event, 'x-playerok-cache', 'stale')
  if (!getResponseHeader(event, 'retry-after')) setHeader(event, 'retry-after', '8')
}

export function cachedAccountRead<T>(event: H3Event, key: string, ttl: number | ((data: T) => number), fn: () => Promise<T>) {
  return cached(`${cacheScope(event)}:${key}`, ttl, fn, event)
}

export function rateLimitError(response: Response) {
  const retryAfter = response.headers.get('retry-after')
  const reset = response.headers.get('x-ratelimit-reset')
  const now = Date.now()
  const seconds = Number(reset)
  const retryAt = retryAfter && /^\d+$/.test(retryAfter) ? now + Number(retryAfter) * 1000
    : retryAfter && Number.isFinite(Date.parse(retryAfter)) ? Date.parse(retryAfter)
      : reset && Number.isFinite(seconds) ? (seconds >= 1e9 ? seconds * 1000 : now + seconds * 1000)
        : now + 30_000
  return createError({ statusCode: 429, statusMessage: 'Playerok ограничил частоту запросов', data: { retryAt: Math.max(now + 1000, retryAt) } })
}

export function baseHeaders(event?: H3Event | null, extra: Record<string, string> = {}) {
  const h: Record<string, string> = {
    accept: '*/*',
    'accept-language': 'ru-RU,ru;q=0.9,en;q=0.8',
    origin: UPSTREAM.web,
    referer: UPSTREAM.web + '/',
    'user-agent': UA,
    ...extra,
  }
  const token = sessionToken(event)
  if (token) h.cookie = `token=${token}`
  if (event) {
    const tz = getHeader(event, 'x-timezone-offset')
    if (tz) h['x-timezone-offset'] = tz
  }
  return h
}

export function authHeaders(event: H3Event) {
  const token = sessionToken(event)
  return baseHeaders(event, {
    accept: 'application/json',
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  })
}

async function requestGql<T>(endpoint: string, name: string, query: string, variables: Record<string, unknown>, event?: H3Event | null, timeout?: number, token?: string): Promise<T> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: baseHeaders(event, {
      ...(token ? { cookie: `token=${token}` } : {}),
      'content-type': 'application/json',
      'apollo-require-preflight': 'true',
      'apollographql-client-name': 'web',
      'x-gql-op': name,
      'x-gql-path': '/',
      'x-timezone-offset': '-180',
    }),
    body: JSON.stringify({ operationName: name, query, variables }),
    signal: timeout ? AbortSignal.timeout(timeout) : undefined,
  })
  if (res.status === 429) throw rateLimitError(res)
  const text = await res.text()
  let json: any
  try {
    json = JSON.parse(text)
  } catch {
    throw createError({ statusCode: 502, statusMessage: `Upstream ${res.status}: ${text.slice(0, 200)}` })
  }
  const failed = !json.data || (name === 'user' && json.data.user == null) || (token && json.data[name] == null)
  if (failed && json.errors?.some((error: any) => error.extensions?.http?.status === 429 || error.extensions?.code === 'TOO_MANY_REQUESTS')) {
    throw rateLimitError(res)
  }
  if (json.errors?.length && failed) throw new UpstreamGqlError(json.errors)
  if (!res.ok) throw createError({ statusCode: res.status, statusMessage: 'Playerok API error' })
  return json.data as T
}

export function listingWorkerGql<T>(token: string, name: 'item' | 'itemPriorityStatuses' | 'validateItemData' | 'publishItem', variables: Record<string, unknown>) {
  const body = name === 'item' ? `query item($id: UUID!) {
    item(id: $id) { __typename id status price rawPrice user { id } obtainingType { id }
      ... on MyItem { priority updatedAt deletedAt mayBePublished } }
  }` : operation(name).body
  return requestGql<T>(UPSTREAM.graphql, name, body, {
    ...(body.includes('$hasSupportAccess') ? { hasSupportAccess: false } : {}),
    ...(body.includes('$showForbiddenImage') ? { showForbiddenImage: false } : {}), ...variables,
  }, null, name === 'publishItem' ? 18_000 : 8_000, token)
}

export function refundDealsPage(token: string, userId: string, after?: string) {
  const query = `query deals($filter: ItemDealFilter!, $pagination: Pagination, $sort: Sort) {
    deals(filter: $filter, pagination: $pagination, sort: $sort) {
      edges { node { id status direction createdAt } } pageInfo { endCursor hasNextPage }
    }
  }`
  type Deal = { id: string; status: string; direction: string; createdAt: string }
  type Page = { edges: { node: Deal | null }[]; pageInfo: { endCursor: string | null; hasNextPage: boolean } }
  return requestGql<{ deals: Page }>(UPSTREAM.graphql, 'deals', query, {
    filter: { userId, direction: 'OUT', status: ['ROLLED_BACK'] }, pagination: { first: 24, after }, sort: { field: 'createdAt', direction: 'DESC' },
  }, null, 8_000, token)
}

export function sendRefundLinks(token: string, chatId: string, text: string) {
  const query = 'mutation createChatMessage($input: CreateChatMessageInput!) { createChatMessage(input: $input) { id } }'
  return requestGql<{ createChatMessage: { id: string } | null }>(UPSTREAM.graphql, 'createChatMessage', query,
    { input: { chatId, text } }, null, 18_000, token)
}

/**
 * Executes a named GraphQL operation (bodies extracted from the public web client).
 * Variables the real client always sends get filled in when the operation declares them.
 */
export async function gql<T = any>(name: string, variables: Record<string, any> = {}, event?: H3Event | null, endpoint = UPSTREAM.graphql): Promise<T> {
  const op = operation(name)
  const vars = { ...variables }
  const steamMethods = endpoint === UPSTREAM.graphql && isSteamPaymentMethods(name, vars)
  if (/\$hasSupportAccess\s*:/.test(op.body) && vars.hasSupportAccess === undefined) vars.hasSupportAccess = false
  if (/\$showForbiddenImage\s*:/.test(op.body) && vars.showForbiddenImage === undefined) vars.showForbiddenImage = false

  const timeout = name === 'notificationProviders' ? 4_500 :
    name === 'viewer' || name === 'transactionProviders' ? 5_000 :
    op.kind === 'query' || name === 'SteamCheckPaymentPossibility' ? 8_000 : chatWrites.has(name) ? 18_000 : undefined
  const request = () => requestGql<T>(endpoint, name, op.body, vars, event, timeout)
  if (op.kind !== 'query') {
    const result = await request()
    if (event && op.kind === 'mutation' && name !== 'CheckPromoCode') {
      if (chatWrites.has(name)) expireChatReads(event)
      else expireAccountReads(event)
      if (['createItem', 'publishItem', 'increaseItemPriorityStatus', 'removeItem'].includes(name)) {
        const item = (result as Record<string, ListingSnapshot> | null)?.[name]
        if (item?.id) {
          const previous = listingBeforeWrite(event, item.id)
          rememberListingTransition(event, {
            ...previous,
            pauseAvailable: undefined,
            republishAvailable: undefined,
            ...item,
            ...(name === 'removeItem' ? { status: 'REMOVED' } : {}),
          }, previous?.status)
        }
      }
    }
    return result
  }
  if (name === 'SteamCheckPaymentPossibility') return request()
  const ttl = name === 'item' ? (data: T) => {
    const item = (data as { item?: ListingSnapshot & { statusPayment?: { status?: string } } } | undefined)?.item
    if (item && 'sequence' in item && (needsListingPlacement(item) || item.status === 'PENDING_APPROVAL')) return 2_000
    return item?.status === 'PENDING_STATUS_PAYMENT' || ['PENDING', 'PAID'].includes(item?.statusPayment?.status ?? '') ? 2_000 : 8_000
  }
    : chatReads.has(name) ? 0
    : name === 'transactionProviders' ? (steamMethods ? 3 * 60_000 : 60_000)
    : ['games', 'gameWithCategories', 'GamePage', 'GamePageCategory', 'banners'].includes(name) ? 5 * 60_000
      : 20_000
  const cacheName = steamMethods ? 'steam-payment-methods' : endpoint === UPSTREAM.graphql ? name : `${endpoint}:${name}`
  const retryWindow = name === 'viewer' || name === 'transactionProviders' ? 1_500 : undefined
  const load = name === 'notificationProviders' ? request : () => retryRead(request, retryWindow)
  const scope = cacheScope(event)
  const data = await cached(`${scope}:gql:${cacheName}:${JSON.stringify(vars)}`, ttl, load, event).catch((error: unknown) => {
    const failure = error as { statusCode?: number; name?: string }
    if (scope !== 'public' && name === 'item' && (failure.statusCode === 429 || Number(failure.statusCode) >= 500 || failure.name === 'TimeoutError')) {
      const item = reconcileListing(scope, vars)
      if (item) {
        markListingReadBehind(event)
        return { item } as T
      }
    }
    throw error
  })
  if (scope === 'public' || !data) return data
  if (name === 'item') {
    const result = data as { item?: ListingSnapshot | null }
    const item = reconcileListing(scope, vars, result.item)
    if (item !== result.item) markListingReadBehind(event)
    return { ...result, item } as T
  }
  if (name === 'profileItems' || name === 'profileCompletedItems') {
    const result = data as { items?: Parameters<typeof reconcileProfileListings>[3] }
    if (result.items) {
      const items = reconcileProfileListings(scope, vars.filter, vars.pagination?.after, result.items)
      if (items !== result.items && !vars.pagination?.after) markListingReadBehind(event)
      return { ...result, items } as T
    }
  }
  return data
}

type ListingPosition = Pick<ListingSnapshot, 'id' | 'status' | 'user' | 'sequence' | 'statusExpirationDate' | 'deletedAt'>
type ProfilePositionsPage = { items?: { edges: { node: ListingPosition | null }[] } }

export async function fillProfileItemPositions<T extends ProfilePositionsPage>(event: H3Event, ownerId: string, page: T): Promise<T> {
  if (!page.items) return page
  const { edges } = page.items
  const ids = [...new Set(edges.flatMap(({ node }) =>
    node?.id && node.user?.id === ownerId && !node.deletedAt && needsListingPlacement(node) ? [node.id] : [],
  ))].slice(0, 24)
  if (!ids.length) return page

  // A newly published row can reach the list before its placement details do.
  const variables = Object.fromEntries(ids.map((id, index) => [`item${index}`, id]))
  const aliases = Object.keys(variables)
  const query = `query profileItemPositions(${aliases.map(alias => `$${alias}: UUID!`).join(', ')}) {
    ${aliases.map(alias => `${alias}: item(id: $${alias}) { ... on MyItem { id status user { id } sequence statusExpirationDate deletedAt } }`).join('\n')}
  }`
  const data = await cachedAccountRead<Record<string, ListingPosition | null>>(event, `gql:profileItemPositions:${JSON.stringify(ids)}`,
    result => aliases.some(alias => !result[alias] || needsListingPlacement(result[alias])) ? 2_000 : 8_000,
    () => requestGql(UPSTREAM.graphql, 'profileItemPositions', query, variables, event, 2_500),
  ).catch(() => null)
  if (!data) return page

  const placements = new Map<string, ListingPosition>()
  for (const [alias, id] of Object.entries(variables)) {
    const item = data[alias]
    if (item?.id === id && item.user?.id === ownerId && item.status === 'APPROVED' && !item.deletedAt) placements.set(id, item)
  }
  return { ...page, items: { ...page.items, edges: edges.map(edge => {
    const node = edge.node
    const placement = node && placements.get(node.id)
    if (!node || !placement) return edge
    return { ...edge, node: { ...node,
      sequence: catalogPosition(placement.sequence) ?? node.sequence,
      statusExpirationDate: Date.parse(placement.statusExpirationDate ?? '') > Date.now() ? placement.statusExpirationDate : node.statusExpirationDate,
    } }
  }) } }
}

/** Resolve only the public display names of authors already referenced in this support history. */
export async function supportAuthorProfiles(event: H3Event, authorIds: string[]): Promise<Record<string, ChatParticipant>> {
  const ids = authorIds.filter(id => chatIdPattern.test(id))
  const query = 'query supportAuthorProfile($id: UUID!) { user(id: $id) { ... on UserFragment { id username role } } }'
  const profiles: Record<string, ChatParticipant> = {}
  for (let index = 0; index < ids.length; index += 4) {
    await Promise.all(ids.slice(index, index + 4).map(async id => {
      const data = await cachedAccountRead(event, `support-author-profile:${id}`, 60_000, () =>
        requestGql<{ user: ChatParticipant | null }>(UPSTREAM.graphql, 'supportAuthorProfile', query, { id }, event, 2500),
      ).catch(() => null)
      if (data?.user?.id.toLowerCase() === id && data.user.username?.trim()) profiles[id] = data.user
    }))
  }
  return profiles
}

/** Client-facing catalog service (REST). kind: '' | 'top' | 'official' */
export type CatalogKind = '' | 'top' | 'official' | 'category-feed' | 'home-feed' | 'similar' | 'count'
export const CATALOG_KINDS: readonly CatalogKind[] = ['', 'top', 'official', 'category-feed', 'home-feed', 'similar', 'count']

/** REST catalog. `count` takes no page; `category-feed` pages by `groups` + `seed` and also returns totalCount / hasOfficial. */
export async function catalog<T = any>(kind: CatalogKind, filter: Record<string, any>, page: Record<string, any> | null, event?: H3Event | null): Promise<T> {
  const path = '/v1/catalog/items' + (kind ? '/' + kind : '')
  const body = JSON.stringify(page ? { filter, page } : { filter })
  return cached(`${cacheScope(event)}:catalog:${path}:${body}`, 20_000, async () => {
    const res = await fetch(UPSTREAM.catalog + path, {
      method: 'POST',
      headers: baseHeaders(event, { 'content-type': 'application/json', accept: 'application/json' }),
      body,
    })
    if (res.status === 429) throw rateLimitError(res)
    const json = await res.json().catch(() => null)
    if (!res.ok) throw createError({ statusCode: res.status, statusMessage: json?.message || 'catalog error', data: json })
    return json as T
  }, event)
}

/** Public REST of the main site. */
export async function rest<T = any>(path: string, event?: H3Event | null, base: 'rest' | 'bff' = 'rest', signal?: AbortSignal, publicTtl?: number): Promise<T> {
  const account = publicTtl == null ? event : undefined
  return cached(`${cacheScope(account)}:rest:${base}:${path}`, publicTtl ?? 30_000, async () => {
    const res = await fetch(UPSTREAM[base] + path, { headers: baseHeaders(account, { accept: 'application/json' }), signal })
    if (res.status === 429) throw rateLimitError(res)
    const text = await res.text()
    let json: any = null
    try { json = JSON.parse(text) } catch {}
    if (!res.ok) throw createError({ statusCode: res.status, statusMessage: json?.message || 'rest error', data: json })
    return json as T
  }, event)
}

interface CachedRead { exp: number; data?: unknown; hasData?: boolean; retryAt?: number; pending?: Promise<unknown> }
const memo = new Map<string, CachedRead>()
export async function cached<T>(key: string, ttl: number | ((data: T) => number), fn: () => Promise<T>, event?: H3Event | null): Promise<T> {
  const now = Date.now()
  const entry = memo.get(key) ?? { exp: 0 }
  if (!memo.has(key) && memo.size >= 768) {
    const oldest = [...memo].find(([, value]) => !value.pending)?.[0]
    if (oldest) memo.delete(oldest)
  }
  memo.delete(key)
  memo.set(key, entry)
  if (entry.hasData && entry.exp > now) return entry.data as T

  if (!entry.retryAt || entry.retryAt <= now) {
    const pending = entry.pending ?? Promise.resolve().then(fn)
    entry.pending = pending
    try {
      const data = await pending as T
      if (entry.pending === pending) {
        entry.data = data
        entry.hasData = true
        entry.exp = Date.now() + (typeof ttl === 'function' ? ttl(data) : ttl)
        entry.retryAt = undefined
      }
      return data
    } catch (error) {
      const failure = error as { statusCode?: number; data?: { retryAt?: number } }
      if (failure.statusCode !== 429) throw error
      entry.retryAt = failure.data?.retryAt ?? Date.now() + 30_000
    } finally {
      if (entry.pending === pending) entry.pending = undefined
    }
  }
  const retryAfter = Math.max(1, Math.ceil(((entry.retryAt ?? now) - Date.now()) / 1000))
  if (event) {
    setHeader(event, 'retry-after', retryAfter)
    setHeader(event, 'cache-control', 'private, no-store')
    if (entry.hasData) setHeader(event, 'x-playerok-cache', 'stale')
  }
  if (entry.hasData) return entry.data as T
  throw createError({ statusCode: 429, statusMessage: 'Playerok ограничил частоту запросов', data: { retryAt: entry.retryAt } })
}
