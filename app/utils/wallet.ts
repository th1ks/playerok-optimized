export interface WalletBalance {
  available: number
  withdrawable: number
  pendingIncome: number
}

export interface WalletTransaction {
  id: string
  operation: string
  direction: 'IN' | 'OUT'
  status: string
  value: number
  fee?: number
  createdAt: string
  statusExpirationDate?: string
  statusDescription?: string
  providerId?: string
  provider?: { name?: string }
  props?: { dealId?: string; fragmentUsername?: string; userData?: { account?: string } }
}

export const walletOperations: Record<string, { name: string; icon: string }> = {
  DEPOSIT: { name: 'Пополнение', icon: 'Wallet.png' },
  BUY: { name: 'Покупка', icon: 'ShoppingCart.png' },
  ITEM_OFFICIAL_BUY: { name: 'Покупка', icon: 'ShoppingCart.png' },
  ITEM_PREMIUM_PRIORITY: { name: 'Премиум', icon: 'Rocket.png' },
  ITEM_CUSTOM_PRIORITY: { name: 'Обычный', icon: 'BlueCircle.png' },
  ITEM_DEFAULT_PRIORITY: { name: 'Обычный', icon: 'BlueCircle.png' },
  ITEM_VIP_PRIORITY: { name: 'ВИП', icon: 'MoneyBag.png' },
  SELL: { name: 'Продажа', icon: 'MoneyFace.png' },
  WITHDRAW: { name: 'Выплата', icon: 'MoneyBag.png' },
  MANUAL_BALANCE_INCREASE: { name: 'Начисление', icon: 'Wallet.png' },
  MANUAL_BALANCE_DECREASE: { name: 'Списание', icon: 'Wallet.png' },
  REFERRAL_BONUS: { name: 'Пригласить друга', icon: 'Share.svg' },
  REFUND: { name: 'Возврат', icon: 'LeftArrow.png' },
  STEAM_DEPOSIT: { name: 'Оплата пополнения Steam', icon: 'steam.svg' },
  FRAGMENT_DEPOSIT: { name: 'Оплата пополнения Telegram', icon: 'Telegram.svg' },
}

export const walletProviders: Record<string, string> = {
  LOCAL: 'Баланс', PENDING_INCOME: 'В заморозке', BANK_CARD_RU: 'Российская карта',
  BANK_CARD: 'Зарубежная карта', SBP: 'СБП', QIWI: 'QIWI Кошелёк', YMONEY: 'ЮMoney', USDT: 'USDT',
}

export const walletStatuses: Record<string, string> = {
  CONFIRMED: 'Успешно', PENDING: 'В процессе', PROCESSING: 'В процессе', ROLLED_BACK: 'Возврат', FAILED: 'Ошибка',
}

export function walletTransactionStatus(transaction: WalletTransaction) {
  if (transaction.status === 'PROCESSING' && transaction.operation === 'SELL') return '🔒 В заморозке'
  return walletStatuses[transaction.status] ?? transaction.status
}

const walletMoney = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' })
export const formatWalletMoney = (value: number) => walletMoney.format(value).replace(',00', '')
