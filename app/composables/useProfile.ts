import { GqlError } from './useApi'
export { ITEM_STATUS_ACTIVE, ITEM_STATUS_FINISHED } from '~/utils/itemStatus'

/** Public user card as the original's RegularUserFragment. */
export interface PublicUser {
  id: string; username: string; role: string; avatarURL: string | null; isOnline: boolean; isBlocked: boolean
  fallbackAvatarURL?: string | null
  rating: number | null; testimonialCounter: number; createdAt: string
  /** Only for the signed-in user's own profile (the API answers with the full User shape then). */
  balance?: { value: number; frozen: number; available: number; withdrawable: number; pendingIncome: number } | null
  hasFrozenBalance?: boolean
  email?: string | null
}

/** The `user` query answers with a flat UserFragment for strangers and with a full User (flat fields + `profile`) for yourself. */
function normalizeUser(u: any): PublicUser | null {
  if (!u) return null
  const p = u.profile ?? {}
  return {
    id: u.id ?? p.id, username: u.username ?? p.username, role: u.role ?? p.role ?? 'USER',
    avatarURL: p.avatarURL || u.avatarURL || null,
    fallbackAvatarURL: p.avatarURL && u.avatarURL !== p.avatarURL ? u.avatarURL : null,
    isOnline: !!(p.isOnline ?? u.isOnline), isBlocked: !!(u.isBlocked ?? p.isBlocked),
    rating: p.rating ?? u.rating ?? null, testimonialCounter: p.testimonialCounter ?? u.testimonialCounter ?? 0, createdAt: p.createdAt ?? u.createdAt ?? '',
    balance: u.balance ?? null, hasFrozenBalance: !!u.hasFrozenBalance, email: u.email ?? null,
  }
}

/** Deal statuses used by the rest of the profile. */
export const DEAL_STATUS_ACTIVE = ['PENDING', 'PAID', 'SENT']
export const DEAL_STATUS_DONE = ['ROLLED_BACK', 'CONFIRMED']

export interface DealUser { id: string; username: string; role: string; avatarURL: string | null }
export interface Deal {
  id: string; status: string; direction: 'IN' | 'OUT'; statusDescription: string | null; hasProblem: boolean; isAutomated: boolean
  user: DealUser
  item: { id: string; slug: string; name: string; price: number; rawPrice: number; attachments: { id: string; url: string }[] | null; isAttachmentsForbidden: boolean; user: DealUser }
  testimonial: { id: string; rating: number } | null
}
/** The status line under a deal card, as the original's map (viewer mode). */
export function dealStatusLine(d: Deal, asBuyer: boolean): { text: string; color: 'blue' | 'gray' | 'red' } | { rating: number } {
  if (d.hasProblem) return { text: 'Проблема', color: 'red' }
  switch (d.status) {
    case 'PENDING': return { text: 'Получить', color: 'blue' }
    case 'PAID': return asBuyer ? { text: 'В процессе', color: 'gray' } : { text: 'Выполните заказ', color: 'blue' }
    case 'SENT': return asBuyer ? { text: 'Подтвердите получение', color: 'blue' } : { text: 'Ожидание подтверждения', color: 'gray' }
    case 'CONFIRMED': return typeof d.testimonial?.rating === 'number' ? { rating: d.testimonial.rating } : asBuyer ? { text: 'Оставьте отзыв', color: 'blue' } : { text: 'Без отзыва', color: 'gray' }
    case 'ROLLED_BACK': return { text: 'Возврат средств', color: 'red' }
  }
  return { text: '', color: 'gray' }
}

/** Profile pages: the user by username (small client cache) and helpers shared by the tabs. */
export function useProfile() {
  const cache = useState<Record<string, PublicUser>>('profiles', () => ({}))
  const { gql } = useApi()

  async function findUser(username: string, onResponse?: (context: { response: Response }) => void) {
    try {
      return normalizeUser((await gql<{ user: unknown }>('user', { username, hasSupportAccess: false }, onResponse)).user)
    } catch (error) {
      if (error instanceof GqlError && error.errors.length && error.errors.every(entry =>
        (!entry.path || entry.path[0] === 'user') &&
        (entry.extensions?.code === 'NOT_FOUND' || entry.extensions?.statusCode === 404),
      )) return null
      throw error
    }
  }

  /** The original links usernames with spaces replaced by "-": try the raw param first, then with spaces. */
  async function loadUser(param: string, onResponse?: (context: { response: Response }) => void): Promise<PublicUser | null> {
    const user = await findUser(param, onResponse) ?? (param.includes('-') ? await findUser(param.replace(/-/g, ' '), onResponse) : null)
    if (user) cache.value = { ...cache.value, [param]: user }
    return user
  }
  function remember(u: PublicUser) { cache.value = { ...cache.value, [u.username]: u } }
  /** The cached user for a route param, without fetching (undefined when never loaded). */
  function peekUser(param: string): PublicUser | undefined { return Object.hasOwn(cache.value, param) ? cache.value[param] : undefined }
  /** The original formats money with Intl ("6,50 ₽", "1 200 ₽"). */
  function money(v: number) { return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' }).format(v).replace(',00', '') }
  function link(username: string, tail = '/products') { return `/profile/${encodeURIComponent(username.replace(/ /g, '-'))}${tail}` }

  return { loadUser, remember, peekUser, link, money }
}
