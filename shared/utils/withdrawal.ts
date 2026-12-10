export const minimumWithdrawalAmount = 500
export const minimumWithdrawalMessage = `Введите сумму от ${minimumWithdrawalAmount} ₽`

export function validWithdrawalAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= minimumWithdrawalAmount
}
