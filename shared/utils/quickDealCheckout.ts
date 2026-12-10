export interface QuickDealField {
  key: string
  label: string
  fieldId?: string
  code?: string
  required?: boolean
}

export interface QuickDealCheckout {
  itemId: string
  automated: boolean
  fields: QuickDealField[]
  values: Record<string, string>
}
