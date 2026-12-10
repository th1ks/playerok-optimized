import { itemDescription } from './itemDescription'

export type SaleField = 'gameCategoryId' | 'name' | 'description' | 'price'
export type SaleFieldErrors = Partial<Record<SaleField, string>>

export function validateSaleFields(
  input: Partial<Record<SaleField, unknown>> | null | undefined,
  minPrice = 90,
): SaleFieldErrors {
  const errors: SaleFieldErrors = {}
  const name = typeof input?.name === 'string' ? input.name.trim() : ''
  const description = typeof input?.description === 'string' ? input.description.trim() : ''
  const price = input?.price
  if (typeof input?.gameCategoryId !== 'string' ||
      !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(input.gameCategoryId)) {
    errors.gameCategoryId = 'Выберите категорию товара'
  }
  if (name.length < 10) errors.name = 'Введите название от 10 символов'
  if (name.length > 72) errors.name = 'Введите название до 72 символов'
  if (itemDescription(description, 'save').text.length < 10) errors.description = 'Введите описание от 10 символов'
  if (description.length > 2048) errors.description = 'Введите описание до 2048 символов'
  if (typeof price !== 'number' || !Number.isFinite(price) || price < minPrice || price > 100_000) {
    errors.price = `Введите цену товара от ${minPrice} до 100000`
  }
  return errors
}
