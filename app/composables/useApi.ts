/**
 * Thin data layer. Everything goes through our own Nitro proxy so the browser
 * never talks to several upstream hosts (no CORS preflights, one TLS session,
 * server memoisation for anonymous data).
 */
export class GqlError extends Error {
  constructor(public errors: any[]) {
    super(errors?.[0]?.message || 'GraphQL error')
  }
}

export interface CatalogItem {
  id: string
  slug: string
  name: string
  price: number
  rawPrice: number
  feeMultiplier: number
  priority: 'DEFAULT' | 'PREMIUM'
  status?: string
  statusExpirationDate?: string | null
  sequence?: number | null
  priorityPosition: number
  sellerType: string
  isOfficial: boolean
  isAutomated: boolean
  dealsCounter: number | null
  approvalDate: string
  createdAt: string
  attachment: { id: string; url: string } | null
  isAttachmentsForbidden: boolean
  quantity: number | null
  seller: { id: string; username: string; role: string; avatarUrl: string; rating: number; testimonialCounter: number; createdAt: string }
  game: { id: string; name: string; slug: string; type: string; logo: { id: string; url: string } | null }
  category: { id: string; name: string; slug: string; useCustomObtaining: boolean }
}

export interface CatalogPage {
  items: CatalogItem[]
  endCursor: string
  hasNextPage: boolean
  /** category-feed only (capped at 10000 upstream) */
  totalCount?: number
  totalCountIsExact?: boolean
  hasOfficial?: boolean
}

export interface CatalogFilter {
  gameIds?: string[]
  gameCategoryIds?: string[]
  categoryIds?: string[]
  sellerIds?: string[]
  excludeItemIds?: string[]
  obtainingTypeIds?: string[]
  itemIds?: string[]
  /** similar items only */
  itemId?: string
  gameCategoryId?: string
  attributes?: Array<{ field: string; type: 'RANGE'; range: { min?: number; max?: number } } | { field: string; type: 'RADIO' | 'SELECTOR' | 'SWITCH'; values: string[] }>
  price?: { min?: number; max?: number }
  searchQuery?: string
  hasDiscount?: boolean
  hasTestimonials?: boolean
  onlyOfficial?: boolean
  withOfficial?: boolean
}

export type CatalogOrder = 'PRIORITY_APPROVAL_DATE_DESC' | 'APPROVAL_DATE_DESC' | 'PRICE_ASC' | 'PRICE_DESC' | 'SELLER_RATING_DESC'

export const SORT_OPTIONS: Array<{ value: CatalogOrder; label: string }> = [
  { value: 'PRIORITY_APPROVAL_DATE_DESC', label: 'По актуальности' },
  { value: 'APPROVAL_DATE_DESC', label: 'Сначала новые' },
  { value: 'PRICE_ASC', label: 'Сначала дешевле' },
  { value: 'PRICE_DESC', label: 'Сначала дороже' },
  { value: 'SELLER_RATING_DESC', label: 'По рейтингу продавца' },
]

export function useApi() {
  const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined
  const catalogRetry = { retry: 1, retryDelay: 350, retryStatusCodes: [408, 500, 502, 503, 504] }

  async function gql<T = any>(operationName: string, variables: Record<string, any> = {}, onResponse?: (context: { response: Response }) => void, signal?: AbortSignal): Promise<T> {
    const res = await $fetch<{ data?: T; errors?: any[] }>('/api/graphql', {
      method: 'POST',
      body: { operationName, variables },
      headers,
      onResponse,
      signal,
      retry: 0,
    })
    if (res.errors?.length && !res.data) throw new GqlError(res.errors)
    return res.data as T
  }

  function catalog(kind: '' | 'top' | 'official' | 'category-feed' | 'home-feed' | 'similar', filter: CatalogFilter = {}, page: { size?: number; cursor?: string; order?: CatalogOrder; groups?: number; seed?: number } = {}, onResponse?: (context: { response: Response }) => void): Promise<CatalogPage> {
    return $fetch<CatalogPage>('/api/catalog', { method: 'POST', body: { kind, filter, page }, headers, onResponse, ...catalogRetry })
  }

  function countItems(filter: CatalogFilter): Promise<{ totalCount: number; totalCountIsExact: boolean }> {
    return $fetch('/api/catalog', { method: 'POST', body: { kind: 'count', filter }, headers, ...catalogRetry })
  }

  function rest<T = any>(path: string, query?: Record<string, any>, options?: { timeout?: number; retry?: number }): Promise<T> {
    return $fetch<T>('/api/rest/' + path.replace(/^\//, ''), { ...options, query, headers })
  }

  return { gql, catalog, countItems, rest }
}

/** Home category chips: the public API only resolves these one by one, so the list is static. */
export const HOME_CATEGORIES: Array<{ slug: string; name: string; icon: string }> = [
  { slug: 'playerok', name: 'Playerok', icon: 'official' },
  { slug: 'donate', name: 'Донат', icon: 'coins' },
  { slug: 'subscriptions', name: 'Подписки', icon: 'subscription' },
  { slug: 'top-up', name: 'Пополнение баланса', icon: 'wallet' },
  { slug: 'accounts', name: 'Аккаунты', icon: 'user' },
  { slug: 'items', name: 'Предметы', icon: 'cube' },
  { slug: 'keys', name: 'Ключи', icon: 'key' },
  { slug: 'services', name: 'Услуги', icon: 'tool' },
  { slug: 'other', name: 'Другое', icon: 'dots' },
  { slug: 'coins', name: 'Игровая валюта', icon: 'coin' },
  { slug: 'game-accounts', name: 'Аккаунты с играми', icon: 'gamepad' },
  { slug: 'skins', name: 'Скины', icon: 'shirt' },
  { slug: 'boost', name: 'Буст', icon: 'rocket' },
  { slug: 'games', name: 'Игры', icon: 'gamepad' },
  { slug: 'media', name: 'Медиа', icon: 'play' },
  { slug: 'rent', name: 'Аренда', icon: 'clock' },
  { slug: 'mods', name: 'Моды', icon: 'puzzle' },
  { slug: 'coaching', name: 'Обучение', icon: 'book' },
  { slug: 'design', name: 'Дизайн', icon: 'brush' },
]
