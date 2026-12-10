<template>
  <header class="mtb container">
    <button type="button" class="mtb-btn" aria-label="Назад" @click="back"><Icon name="arrow-left" size="100%" /></button>
    <div class="mtb-center">
      <NuxtLink to="/" class="mtb-logo" aria-label="Playerok — на главную"><svg viewBox="0 0 133 32" fill="none" xmlns="http://www.w3.org/2000/svg"><use href="/sprite.svg#icon-logo" /></svg></NuxtLink>
    </div>
    <button type="button" class="mtb-btn" aria-label="Поиск" @click="searchOpen = true"><SpecialEventIcon name="search" size="100%" search-bar /></button>
  </header>
</template>

<script setup lang="ts">
/** Top bar of game pages below 1024px, as on the original: back, logo, search. */
const router = useRouter()
const searchOpen = useState<boolean>('search-open', () => false)
function back() {
  if (import.meta.client && window.history.state?.back) router.back()
  else router.push('/')
}
</script>

<style scoped>
.mtb { display: flex; flex-direction: row; align-items: center; gap: 16px; padding-top: 20px; padding-bottom: 20px; }
.mtb-btn { flex-shrink: 0; width: 24px; height: 24px; color: var(--text-primary); transition: color .15s var(--ease-default); }
.mtb-btn:hover { color: var(--text-secondary); }
.mtb-center { display: flex; flex: 1; align-items: center; justify-content: center; }
.mtb-logo { display: inline-flex; color: var(--brand); }
.mtb-logo svg { display: block; width: 100px; height: 24px; }
@media (min-width: 720px) {
  .mtb { padding-top: 26px; padding-bottom: 26px; }
  .mtb-btn { width: 32px; height: 32px; }
  .mtb-logo svg { width: 133px; height: 32px; }
}
@media (min-width: 1024px) { .mtb { display: none; } }
</style>
