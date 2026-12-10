export type SteamCurrency = 'RUB' | 'USD' | 'KZT'
export type TopUpOrder =
  | { kind: 'steam'; account: string; amount: number; currency: SteamCurrency; promoCode?: string }
  | { kind: 'stars'; username: string; starsAmount: number }
  | { kind: 'premium'; username: string; months: number }

export interface SteamTopUpConfig {
  available: boolean
  rates: Partial<Record<SteamCurrency, number>>
  limits: { min: number; max: number }
}

export const TOP_UP_CONTACTS = ['email', 'phoneNumber', 'eripAccountNumber'] as const
export type TopUpContact = typeof TOP_UP_CONTACTS[number]
export interface TopUpMethod {
  id: string
  name: string
  required: TopUpContact[]
}
export interface TopUpProvider extends TopUpMethod {
  methods: TopUpMethod[]
}
export interface TopUpProviderOption {
  id: string
  name: string
  limits?: { incoming?: { min?: number; max?: number } }
  props?: { requiredUserData?: Partial<Record<TopUpContact, boolean>> }
  paymentMethods?: TopUpProviderOption[]
}
export interface TopUpPaymentSummary {
  amount: number
  providers: TopUpProvider[]
  balance: number
  protectedBalance: boolean
}
export interface TopUpQuote extends TopUpPaymentSummary {
  id: string
}

export const TELEGRAM_USERNAME_MIN_LENGTH = 6

export function validTelegramUsername(username: string) {
  return username.length >= TELEGRAM_USERNAME_MIN_LENGTH && username.length <= 32 && /^[a-z\d_]+$/i.test(username)
}

export function topUpProvidersForAmount(options: TopUpProviderOption[], amount: number, balance: number): TopUpProvider[] {
  const fits = ({ limits }: TopUpProviderOption) => (limits?.incoming?.min == null || amount >= limits.incoming.min) &&
    (limits?.incoming?.max == null || amount <= limits.incoming.max)
  const method = (value: TopUpProviderOption, base?: TopUpProviderOption): TopUpMethod => {
    const required = { ...base?.props?.requiredUserData, ...value.props?.requiredUserData }
    return { id: value.id, name: value.name, required: TOP_UP_CONTACTS.filter(key => required[key]) }
  }
  return options.flatMap(provider => {
    if (provider.id === 'LOCAL' && balance < amount) return []
    const methods = (provider.paymentMethods ?? []).filter(fits).map(option => method(option, provider))
    return provider.id === 'LOCAL' || (provider.paymentMethods?.length ? methods.length : fits(provider)) ? [{ ...method(provider), methods }] : []
  })
}

export function steamTopUpPrice(amount: number, rate: number, promoCode?: string) {
  return Math.round(amount * (promoCode ? 1 : 1.05) / rate + 1e-8)
}

const rubles = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
export function formatTopUpAmount(amount: number) {
  return `${rubles.format(amount)} ₽`
}

export function validTopUpContact(key: TopUpContact, value: string) {
  if (key === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254
  if (key === 'phoneNumber') return /^\+?[\d\s()-]{7,24}$/.test(value) && value.replace(/\D/g, '').length >= 7
  return /^\d{1,32}$/.test(value)
}
