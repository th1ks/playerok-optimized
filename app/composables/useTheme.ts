export function useTheme() {
  const cookie = useCookie<'dark' | 'light'>('pl_theme', { default: () => 'dark', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  const theme = useState<'dark' | 'light'>('theme', () => cookie.value || 'dark')

  function apply(t: 'dark' | 'light') {
    if (import.meta.client) {
      document.documentElement.classList.toggle('light', t === 'light')
      document.documentElement.classList.toggle('dark', t !== 'light')
      try { localStorage.setItem('pl_theme', t) } catch {}
    }
  }
  function toggle() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
    cookie.value = theme.value
    apply(theme.value)
  }
  useHead({ htmlAttrs: { class: theme.value } })
  return { theme, toggle }
}
