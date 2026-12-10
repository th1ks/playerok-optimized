<template>
  <div class="page sell-layout">
    <AppHeader class="hdr-lg-only" />
    <main class="page-main"><slot /></main>
  </div>
</template>

<style scoped>
@media (min-width: 1024px) {
  .sell-layout :deep(.hdr) { position: relative; }
  .sell-layout .page-main { padding-top: 0; }
}
</style>
