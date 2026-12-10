export function parseSpecialEvent(value: unknown) {
  if (!value || typeof value !== 'object') return null
  const input = value as Record<string, unknown>
  const name = input.name
  const version = input.version ?? 'v1'
  if (input.enabled !== true || typeof name !== 'string' || typeof version !== 'string' ||
      !/^[a-z0-9-]{1,60}$/.test(name) || !/^[a-z0-9-]{1,24}$/.test(version) ||
      typeof input.startDate !== 'string' || typeof input.endDate !== 'string') return null
  const start = Date.parse(input.startDate)
  const end = Date.parse(input.endDate)
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) return null

  const group = (name: string) => {
    const value = input[name]
    return value && typeof value === 'object' ? value as Record<string, unknown> : {}
  }
  const header = group('header')
  const category = group('categoryPage')
  const items = group('items')
  const strings = (value: unknown) => Array.isArray(value) ? value.filter((slug): slug is string =>
    typeof slug === 'string' && (slug === '*' || /^[\p{L}\p{N}_-]{1,200}$/u.test(slug))).slice(0, 40) : []
  return {
    name, version, start, end,
    header: { navIcons: header.navIcons === true, searchBarIcon: header.searchBarIcon === true, colorModeSwitcher: header.colorModeSwitcher === true },
    items: items.enabled === true ? strings(items.slugs).filter(slug => slug !== '*') : [],
    itemCard: { mask: group('itemCard').mask === true, rating: group('itemCard').rating === true },
    categoryPage: { slugs: strings(category.slugs), tabs: category.tabs === true, bannerMask: category.bannerMask === true, rating: category.rating === true, topUpWidget: category.topUpWidget === true },
    promoBanners: { mask: group('promoBanners').mask === true, garland: group('promoBanners').garland === true },
    topUpWidget: { backgrounds: group('topUpWidget').backgrounds === true, coverMask: group('topUpWidget').coverMask === true },
    categoryChip: group('categoryChip').accent === true,
    chatAvatars: group('avatars').chats === true,
    officialAvatar: group('avatars').official === true,
    newBadge: group('badges').new === true,
  }
}

export type SpecialEvent = NonNullable<ReturnType<typeof parseSpecialEvent>>
