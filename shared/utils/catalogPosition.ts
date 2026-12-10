export function catalogPosition(sequence: unknown): number | null {
  return typeof sequence === 'number' && Number.isSafeInteger(sequence) && sequence > 0 ? sequence : null
}

export function needsListingPlacement(item: { status?: string; sequence?: number | null; statusExpirationDate?: string | null }) {
  return item.status === 'APPROVED' && (catalogPosition(item.sequence) === null || !(Date.parse(item.statusExpirationDate ?? '') > Date.now()))
}
