/**
 * Category listing filters, kept in the URL with the same parameter names as playerok.com:
 * sort, searchQuery, obtainingTypeId, price=min-max, hasDiscount|hasTestimonials|onlyOfficial=true,
 * <field>=v1,v2 for selectors / radios / switches, <field>_min / <field>_max for ranges.
 */
import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type { CatalogFilter, CatalogOrder } from '~/composables/useApi'

export interface FilterGroup { field: string; name: string; type: string; multiple: boolean; limit?: { min?: number | null; max?: number | null } | null; options: Array<{ id: string; label: string; value: string }> }
export interface Range { min: number | null; max: number | null }
export interface FilterDraft {
  obtainingTypeId: string
  attrs: Record<string, string[]>
  ranges: Record<string, Range>
  price: Range
  hasDiscount: boolean
  hasTestimonials: boolean
  onlyOfficial: boolean
}
export interface AppliedFilters extends FilterDraft { sort: SortKey; searchQuery: string }

export type SortKey = 'default' | 'userRating_DESC' | 'price_DESC' | 'price_ASC'
export const SORTS: Array<{ key: SortKey; label: string; order?: CatalogOrder }> = [
  { key: 'default', label: 'По актуальности' },
  { key: 'userRating_DESC', label: 'С высоким рейтингом', order: 'SELLER_RATING_DESC' },
  { key: 'price_DESC', label: 'Дороже', order: 'PRICE_DESC' },
  { key: 'price_ASC', label: 'Дешевле', order: 'PRICE_ASC' },
]

/** Category options -> one group per field, in API order. */
export function groupOptions(options: any[] | null | undefined): FilterGroup[] {
  const map = new Map<string, FilterGroup>()
  for (const o of options || []) {
    let g = map.get(o.field)
    if (!g) { g = { field: o.field, name: o.group || o.field, type: o.type, multiple: !!o.multiple, limit: o.valueRangeLimit, options: [] }; map.set(o.field, g) }
    g.options.push({ id: o.id, label: o.label, value: String(o.value) })
  }
  return [...map.values()]
}

const arr = (v: unknown): string[] => (Array.isArray(v) ? v : v != null ? [v] : []).map((x) => (x == null ? '' : String(x))).filter(Boolean)
const first = (v: unknown) => arr(v)[0]
const num = (v: unknown): number | null => { const s = first(v); if (s == null || s === '') return null; const n = Number(s); return Number.isFinite(n) ? n : null }
function parsePrice(v: unknown): Range {
  const s = first(v)
  if (!s) return { min: null, max: null }
  const [a, b] = s.split('-')
  return { min: num(a), max: num(b) }
}
export const emptyRange = (): Range => ({ min: null, max: null })
export const rangeSet = (r?: Range | null) => !!r && (r.min != null || r.max != null)

export function emptyDraft(): FilterDraft {
  return { obtainingTypeId: '', attrs: {}, ranges: {}, price: emptyRange(), hasDiscount: false, hasTestimonials: false, onlyOfficial: false }
}

export function parseQuery(q: LocationQuery, groups: FilterGroup[]): AppliedFilters {
  const attrs: Record<string, string[]> = {}
  const ranges: Record<string, Range> = {}
  for (const g of groups) {
    if (g.type === 'RANGE') { const r = { min: num(q[g.field + '_min']), max: num(q[g.field + '_max']) }; if (rangeSet(r)) ranges[g.field] = r; continue }
    const vals = arr(q[g.field]).flatMap((v) => v.split(',')).filter(Boolean)
    if (vals.length) attrs[g.field] = vals
  }
  const sortRaw = first(q.sort) as SortKey | undefined
  return {
    sort: SORTS.some((s) => s.key === sortRaw) ? sortRaw! : 'default',
    searchQuery: arr(q.searchQuery).join(' ').trim(),
    obtainingTypeId: first(q.obtainingTypeId) || '',
    attrs, ranges,
    price: parsePrice(q.price),
    hasDiscount: first(q.hasDiscount) === 'true',
    hasTestimonials: first(q.hasTestimonials) === 'true',
    onlyOfficial: first(q.onlyOfficial) === 'true',
  }
}

/** Applied filters -> URL query (only non-default values). */
export function toQuery(f: AppliedFilters, groups: FilterGroup[]): LocationQueryRaw {
  const q: LocationQueryRaw = {}
  for (const g of groups) {
    if (g.type === 'RANGE') { const r = f.ranges[g.field]; if (r?.min != null) q[g.field + '_min'] = String(r.min); if (r?.max != null) q[g.field + '_max'] = String(r.max); continue }
    const v = f.attrs[g.field]
    if (v?.length) q[g.field] = v.join(',')
  }
  if (f.obtainingTypeId) q.obtainingTypeId = f.obtainingTypeId
  if (rangeSet(f.price)) q.price = `${f.price.min ?? ''}-${f.price.max ?? ''}`
  if (f.hasDiscount) q.hasDiscount = 'true'
  if (f.hasTestimonials) q.hasTestimonials = 'true'
  if (f.onlyOfficial) q.onlyOfficial = 'true'
  if (f.searchQuery) q.searchQuery = f.searchQuery
  if (f.sort !== 'default') q.sort = f.sort
  return q
}

/** Applied filters -> REST catalog filter. */
export function toCatalogFilter(f: AppliedFilters, groups: FilterGroup[], ids: { gameId: string; categoryId: string }): CatalogFilter {
  const attributes: NonNullable<CatalogFilter['attributes']> = []
  for (const g of groups) {
    if (g.type === 'RANGE') { const r = f.ranges[g.field]; if (rangeSet(r)) attributes.push({ field: g.field, type: 'RANGE', range: { min: r!.min ?? undefined, max: r!.max ?? undefined } }); continue }
    const v = f.attrs[g.field]
    if (v?.length) attributes.push({ field: g.field, type: (g.type === 'RADIO' || g.type === 'SWITCH' ? g.type : 'SELECTOR') as 'SELECTOR', values: v })
  }
  const filter: CatalogFilter = { gameIds: [ids.gameId], gameCategoryIds: [ids.categoryId] }
  if (attributes.length) filter.attributes = attributes
  if (f.obtainingTypeId) filter.obtainingTypeIds = [f.obtainingTypeId]
  if (rangeSet(f.price)) filter.price = { min: f.price.min ?? undefined, max: f.price.max ?? undefined }
  if (f.searchQuery.length >= 2) filter.searchQuery = f.searchQuery
  if (f.hasDiscount) filter.hasDiscount = true
  if (f.hasTestimonials) filter.hasTestimonials = true
  if (f.onlyOfficial) filter.onlyOfficial = true
  return filter
}

/** Number of active filters (badge on the "Фильтры" chip). Search and sort do not count. */
export function activeCount(f: AppliedFilters) {
  return Object.values(f.attrs).filter((v) => v.length).length + Object.values(f.ranges).filter(rangeSet).length
    + Number(!!f.obtainingTypeId) + Number(rangeSet(f.price)) + Number(f.hasDiscount) + Number(f.hasTestimonials) + Number(f.onlyOfficial)
}

export function rangeLabel(r: Range) {
  if (r.min != null && r.max != null) return `${formatNumber(r.min)} - ${formatNumber(r.max)}`
  if (r.min != null) return `от ${formatNumber(r.min)}`
  return `до ${formatNumber(r.max!)}`
}
