export interface ListingPublication {
  id: string
  previousId: string
  slug: string
  status: string
  sequence?: number | null
  statusExpirationDate?: string | null
}
