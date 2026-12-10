<template>
  <div class="page" :class="{ 'page-seller': route.path === '/seller' }">
    <AppHeader />
    <main class="page-main">
      <slot />
    </main>
    <AppFooter />
    <CookieBar />
    <MobileNav />
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
</script>

<style scoped>
.page-seller :deep(.footer) { margin-top: 0; }
.page-seller :deep(.cookie) {
  bottom: 16px;
  padding: 16px 24px;
  border: 1px solid var(--border-tertiary);
  border-radius: 24px;
  background: var(--pop-bg);
  backdrop-filter: blur(40px);
}
.page-seller :deep(.cookie-ok) {
  height: 40px;
  min-width: 64px;
  font-size: 16px;
  font-weight: 700;
  box-shadow: inset 0 -2px 0 var(--btn-shadow);
}
@media (max-width: 1023px) {
  .page-seller :deep(.cookie) {
    bottom: 62px;
    width: calc(100% - 16px);
    padding: 16px;
    border-bottom: 0;
    border-radius: 32px 32px 0 0;
  }
  .page-seller :deep(.cookie > span) { flex: 1; font-size: 12px; line-height: 18px; }
  .page-seller :deep(.cookie-ok) { min-width: 72px; }
  .page-seller :deep(.mnav) {
    font-weight: 500;
    border: 1px solid var(--border-tertiary);
    border-radius: 32px;
    background: var(--pop-bg);
    backdrop-filter: blur(40px);
  }
  .page-seller:has(:deep(.cookie)) :deep(.mnav) {
    border-top: 0;
    border-radius: 0 0 32px 32px;
  }
  .page-seller :deep(.mnav-item) { font-size: 12px; }
  .page-seller :deep(.mnav-item:nth-child(2) span) {
    padding: 0 6px;
    border-radius: 999px;
    background: var(--brand-900);
    color: var(--text-inverse);
  }
}
</style>
