<template>
  <div class="page chat-layout" :class="{ 'chat-list-open': !route.params.id }">
    <AppHeader class="hdr-lg-only" />
    <main class="page-main"><slot /></main>
    <MobileNav v-if="!route.params.id" />
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
</script>

<style scoped>
.chat-layout { display: grid; grid-template-rows: auto minmax(0, 1fr); height: 100dvh; min-height: 0; }
.chat-layout .page-main { grid-row: 2; min-width: 0; min-height: 0; padding: 0; }
@media (min-width: 1024px) {
  .chat-layout :deep(.hdr) { position: relative; }
}
@media (max-width: 1023px) {
  .chat-layout.chat-list-open .page-main { padding-bottom: max(67px, calc(64px + env(safe-area-inset-bottom))); }
}
</style>
