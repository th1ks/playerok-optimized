<template>
  <nav class="mnav" aria-label="Меню">
    <button type="button" class="mnav-item" :class="{ active: searchOpen }" @click="searchOpen = true"><SpecialEventIcon name="search" :size="24" /><span>Поиск</span></button>
    <NuxtLink to="/seller" class="mnav-item" :class="{ active: route.path.startsWith('/seller') }"><SpecialEventIcon name="tab-nav-sell" :size="24" /><span>Продать</span></NuxtLink>
    <NuxtLink :to="viewer ? '/chats' : '/profile/auth'" class="mnav-item" :class="{ active: route.path.startsWith('/chats') }">
      <span class="mnav-icon"><SpecialEventIcon name="tab-nav-chat" :size="24" /><ChatUnreadBadge :count="unreadChatsCounter" /></span><span>Чаты</span>
    </NuxtLink>
    <NuxtLink :to="viewer ? '/profile' : '/profile/auth'" class="mnav-item" :class="{ active: route.path.startsWith('/profile') }"><SpecialEventIcon name="tab-nav-profile" :size="24" /><span>Профиль</span></NuxtLink>
  </nav>
</template>

<script setup lang="ts">
const route = useRoute()
const { viewer, unreadChatsCounter } = useViewer()
const searchOpen = useState<boolean>('search-open', () => false)
</script>

<style scoped>
.mnav { position: fixed; left: 8px; right: 8px; bottom: 8px; z-index: 40; display: grid; grid-template-columns: repeat(4, 1fr); padding: 6px 4px 8px; border-radius: 16px; background: var(--bg-header); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
.mnav-item { display: flex; transition: color .15s var(--ease-default); flex-direction: column; align-items: center; gap: 2px; color: var(--text-secondary); font-size: 11px; line-height: 14px; padding: 4px 0; }
.mnav-item.active { color: var(--brand); }
.mnav-icon { position: relative; display: grid; place-items: center; width: 24px; height: 24px; }
@media (min-width: 1024px) { .mnav { display: none; } }
</style>
