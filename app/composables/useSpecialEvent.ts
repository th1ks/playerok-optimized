import type { SpecialEvent } from '#shared/utils/specialEvent'

export function useSpecialEvent() {
  const event = useState<SpecialEvent | null>('active-special-event', () => null)
  const winter = computed(() => event.value?.name === 'new-year-2027' ? event.value : null)
  function asset(path: string) {
    const current = event.value
    if (!current) return ''
    const root = current.name === 'new-year-2027' && current.version === 'v5' ? '' : 'https://playerok.com'
    return `${root}/images/events/${current.name}/${current.version}/${path}`
  }
  return { event, winter, asset }
}
