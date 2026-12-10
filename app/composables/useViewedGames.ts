/** Recently opened games ("Вы смотрели" in search). Kept in localStorage, like the original. */
export interface ViewedGame { id: string; slug: string; name: string; type?: string; isNew?: boolean; logo: string; cats: string; href: string }

const KEY = 'pl_viewed_games'
const MAX = 12

export function gameHref(g: any) { const c = g.defaultGameCategory || g.categories?.[0]; return c ? `/${g.slug}/${c.slug}` : `/${g.slug}` }

export function useViewedGames() {
  const list = useState<ViewedGame[]>('viewed-games', () => [])
  const ready = useState<boolean>('viewed-games-ready', () => false)

  function read() {
    if (!import.meta.client || ready.value) return
    try { const raw = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(raw)) list.value = raw.filter((x) => x && x.id && x.slug).slice(0, MAX) } catch {}
    ready.value = true
  }
  function write() { try { localStorage.setItem(KEY, JSON.stringify(list.value)) } catch {} }
  function add(g: any) {
    if (!import.meta.client || !g?.id) return
    read()
    const entry: ViewedGame = {
      id: g.id, slug: g.slug, name: g.name, type: g.type, isNew: !!g.isNew,
      logo: g.logo?.url || g.logo || '',
      cats: g.cats || (g.categories || []).map((c: any) => c.name).join(', '),
      href: g.href || gameHref(g),
    }
    list.value = [entry, ...list.value.filter((x) => x.id !== entry.id)].slice(0, MAX)
    write()
  }
  function remove(id: string) { list.value = list.value.filter((x) => x.id !== id); write() }
  function clear() { list.value = []; write() }
  return { list, read, add, remove, clear }
}
