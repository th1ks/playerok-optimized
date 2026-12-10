<template>
  <header class="hdr" :class="{ 'hdr--seller': route.path === '/seller' }">
    <div class="hdr-inner">
      <div class="hdr-left">
        <NuxtLink to="/" class="logo" aria-label="Playerok — на главную"><svg class="logo-svg" viewBox="0 0 133 32" fill="none" xmlns="http://www.w3.org/2000/svg"><use href="/sprite.svg#icon-logo" /></svg></NuxtLink>
        <button type="button" role="switch" :aria-checked="theme === 'dark'" class="theme-switch" :class="{ on: theme === 'dark', 'winter-switch': winter?.header.colorModeSwitcher }" @click="toggle" aria-label="Переключить тему">
          <span class="theme-thumb">
            <svg v-if="winter?.header.colorModeSwitcher" class="winter-snowflake" viewBox="0 0 28 28" aria-hidden="true">
              <path transform="translate(6.185 4.975)" d="M7.00363 4.04621L4.92788 1.805L7.06379 2.40667L7.81588 1.19209e-07L8.56796 2.40667L10.7039 1.805L8.62813 4.04621V7.61814L11.7215 5.83218L12.6246 2.91392L13.1715 5.06451L15.6318 4.5125L13.9236 6.36715L15.5126 7.91608L12.5338 7.23903L9.44038 9.025L12.5338 10.811L15.5126 10.1339L13.9236 11.6828L15.6318 13.5375L13.1715 12.9855L12.6246 15.1361L11.7215 12.2178L8.62813 10.4319V14.0038L10.7039 16.245L8.56796 15.6433L7.81588 18.05L7.06379 15.6433L4.92788 16.245L7.00363 14.0038V10.4319L3.91025 12.2178L3.00718 15.1361L2.46028 12.9855L0 13.5375L1.70819 11.6828L0.119175 10.1339L3.098 10.811L6.19138 9.025L3.098 7.23903L0.119175 7.91608L1.70819 6.36715L0 4.5125L2.46028 5.06451L3.00718 2.91392L3.91025 5.83218L7.00363 7.61814V4.04621Z" fill="currentColor" />
            </svg>
            <Icon v-else name="moon" :size="20" class="moon" />
          </span>
        </button>
      </div>

      <div class="hdr-search">
        <label class="search" @click.prevent="searchOpen = true">
          <SpecialEventIcon name="search" :size="24" class="search-ico" search-bar />
          <input type="search" class="search-input" placeholder="Поиск игр и приложений" readonly tabindex="-1" aria-hidden="true" />
          <button type="button" class="search-open" aria-label="Открыть поиск" @click.stop="searchOpen = true" />
        </label>
      </div>

      <nav class="hdr-nav" aria-label="Основное меню">
        <NuxtLink to="/seller" class="nav-item" :class="{ active: isActive('/seller') }">
          <span class="nav-ico"><SpecialEventIcon name="tab-nav-sell" :size="32" /></span>
          <span class="nav-label">Продать</span>
        </NuxtLink>
        <NuxtLink :to="viewer ? '/chats' : '/profile/auth'" class="nav-item" :class="{ active: isActive('/chats') }">
          <span class="nav-ico"><SpecialEventIcon name="tab-nav-chat" :size="32" /><ChatUnreadBadge :count="unreadChatsCounter" /></span>
          <span class="nav-label">Чаты</span>
        </NuxtLink>
        <NuxtLink :to="viewer ? '/profile' : '/profile/auth'" class="nav-item" :class="{ active: isActive('/profile') }">
          <span class="nav-ico">
            <UserAvatar v-if="viewer" :name="viewer.username" :src="imgSize(viewer.profile?.avatarURL, 64, 64)"
              :fallback-src="viewerAvatarURLs(viewer.profile).slice(1).map(url => imgSize(url, 64, 64))" :size="32" eager class="nav-avatar" />
            <SpecialEventIcon v-else name="tab-nav-profile" :size="32" />
          </span>
          <span class="nav-label">Профиль</span>
        </NuxtLink>
      </nav>
    </div>
    <SearchModal :open="searchOpen" @close="searchOpen = false" />
  </header>
</template>

<script setup lang="ts">
const { theme, toggle } = useTheme()
const { winter } = useSpecialEvent()
const { viewer, unreadChatsCounter, load } = useViewer()
const route = useRoute()

const searchOpen = useState<boolean>('search-open', () => false)
function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
  if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); searchOpen.value = true }
}
function isActive(p: string) { return route.path === p || route.path.startsWith(p + '/') }
onMounted(() => { load(); document.addEventListener('keydown', onKey) })
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
watch(() => route.fullPath, () => { searchOpen.value = false })
</script>

<style scoped>
.hdr { position: relative; z-index: 50; width: 100%; max-width: 1560px; margin: 0 auto; padding: 12px 16px 16px; }
.hdr-inner { position: relative; display: flex; flex-direction: column; gap: 12px; }
.hdr-left { display: flex; align-items: center; gap: 8px; }
.logo { display: inline-flex; align-items: center; height: 32px; color: var(--brand); }
.logo-svg { width: 100px; height: 24px; display: block; }
.theme-switch { margin-left: auto; position: relative; width: 48px; height: 28px; border-radius: 999px; background: rgba(133, 147, 171, 0.3); transition: background-color .15s; }
.theme-switch:hover { background: rgba(133, 147, 171, 0.42); }
.theme-thumb { position: absolute; top: 2px; left: 2px; width: 24px; height: 24px; border-radius: 50%; background: var(--bg-primary); color: var(--text-primary); display: grid; place-items: center; transition: transform .2s; }
.theme-switch.on .theme-thumb { transform: translateX(20px); }
.winter-switch .theme-thumb { background: #fff; color: #be51fe; }
.winter-switch.on .theme-thumb { background: #282933; color: #25dada; }
.winter-snowflake { width: 100%; height: 100%; }
.hdr-search { position: relative; width: 100%; }
.search { position: relative; display: flex; align-items: center; gap: 8px; height: 40px; padding: 8px 12px; border-radius: 8px; background: var(--bg-tertiary); color: var(--text-primary); cursor: text; transition: background-color .15s, box-shadow .15s; }
.search:hover { background: var(--bg-tertiary-hover); }
.search-ico { color: var(--text-tertiary); }
.search-input { flex: 1; min-width: 0; width: 100%; background: transparent; border: 0; outline: 0; padding: 0; font-size: 16px; line-height: 24px; color: var(--text-primary); }
.search-input::placeholder { color: var(--text-placeholder); }
.search-input::-webkit-search-cancel-button { display: none; }
.search-input { pointer-events: none; cursor: text; }
.search-open { position: absolute; inset: 0; border-radius: inherit; cursor: text; }
.hdr-nav { display: none; }
.nav-item { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; color: var(--text-secondary); transition: color .15s; min-width: 35px; }
.nav-item:hover, .nav-item.active { color: var(--brand); }
.nav-ico { position: relative; width: 32px; height: 32px; display: grid; place-items: center; color: var(--text-tertiary); }
.nav-item:hover .nav-ico, .nav-item.active .nav-ico { color: var(--brand); }
.moon { color: #EDEEF0; }
html.light .moon { color: #14161A; }
.nav-label { font-size: 14px; line-height: 20px; white-space: nowrap; }
.nav-avatar { display: inline-grid; }
@media (min-width: 720px) {
  .hdr { padding: 16px 20px 20px; }
  .logo-svg { width: 133px; height: 32px; }
  .theme-switch { width: 56px; height: 32px; }
  .theme-thumb { width: 28px; height: 28px; }
  .theme-switch.on .theme-thumb { transform: translateX(24px); }
  .search { height: 52px; padding: 8px 16px; gap: 12px; border-radius: 12px; }
  .search-input { font-size: 18px; }
}
@media (max-width: 1023px) {
  .hdr--seller .hdr-search { display: none; }
  .hdr--seller .logo { color: #fff; }
  .hdr--seller .theme-switch { background: var(--bg-quaternary); }
}
@media (max-width: 719px) {
  .hdr--seller { padding-block: 12px 16px; }
  .hdr--seller .logo { height: 28px; }
}
@media (min-width: 1024px) {
  .hdr { position: fixed; top: 0; left: 0; right: 0; padding: 20px; pointer-events: none; }
  .hdr::before { content: ''; position: absolute; inset: 20px; border-radius: 24px; background: var(--bg-header); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
  .hdr-inner { flex-direction: row; align-items: center; gap: 24px; padding: 12px 24px; pointer-events: auto; }
  .hdr-search { flex: 1; min-width: 0; }
  .hdr-left { gap: 16px; }
  .theme-switch { margin-left: 0; }
  .search { background: var(--bg-primary); }
  .search:hover { background: var(--bg-secondary); }
  .hdr-nav { display: flex; align-items: flex-start; gap: 24px; flex-shrink: 0; }
}
</style>
