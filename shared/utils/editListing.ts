import { validateSaleFields } from './saleFields'

export interface ListingPhoto { id: string; url: string }
export interface ListingOption {
  id: string
  group: string
  label: string
  field: string
  type: string
  value: string
  multiple: boolean
  valueRangeLimit?: { min?: number; max?: number }
}
export interface ListingField {
  id: string
  label: string
  type: string
  inputType: string
  hidden: boolean
  required: boolean
  value?: string | null
}
export interface EditableListing {
  id: string
  slug: string
  status: string
  deletedAt?: string | null
  user?: { id: string; username?: string }
  name: string
  description: string
  price: number
  rawPrice: number
  sellerType: string
  feeMultiplier?: number | null
  comment?: string | null
  attributes?: Record<string, unknown> | null
  attachments?: ListingPhoto[] | null
  obtainingType?: { id: string; name: string; description?: string; instructionForSeller?: string; feeMultiplier?: number | null } | null
  dataFields?: ListingField[] | null
  category: { id: string; name: string; instructionForSeller?: string; feeMultiplier?: number | null; options?: ListingOption[] }
  game?: { name: string; logo?: { url: string } }
}
export interface ListingChanges {
  name?: string
  description?: string
  price?: number
  rawPrice?: number
  attributes?: Record<string, unknown>
  comment?: string
  dataFields?: { fieldId: string; value: string }[]
  removedAttachments?: string[]
}

export function canEditListing(item?: { status?: string; deletedAt?: string | null } | null) {
  return Boolean(item?.status && !item.deletedAt && item.status !== 'BLOCKED' && item.status !== 'REMOVED')
}

export function maxListingDiscountPrice(basePrice: number) {
  return Math.floor(basePrice * 95 / 100)
}

export function validateListingChanges(changes: ListingChanges, item: EditableListing) {
  const minPrice = item.sellerType === 'OFFICIAL' ? 10 : 90
  const fields = validateSaleFields({ ...item, ...changes, gameCategoryId: item.category.id }, minPrice)
  const errors = Object.fromEntries(
    (['name', 'description', 'price'] as const)
      .filter(field => Object.hasOwn(changes, field) && fields[field])
      .map(field => [field, fields[field]!]),
  )
  if (changes.rawPrice !== undefined && (!Number.isFinite(changes.rawPrice) || changes.rawPrice < minPrice || changes.rawPrice > 100_000)) {
    errors.rawPrice = `Введите цену товара от ${minPrice} до 100000`
  }
  const basePrice = changes.rawPrice ?? item.rawPrice ?? item.price
  const price = changes.price ?? item.price
  const maxDiscount = maxListingDiscountPrice(basePrice)
  if ((changes.price !== undefined || changes.rawPrice !== undefined) && price !== basePrice && (price < minPrice || price > maxDiscount)) {
    errors.price = `Укажите сумму от ${minPrice} до ${maxDiscount}`
  }
  return errors
}
