<template>
  <!-- Game pages: below 1024px the page draws its own top bar (back / logo / search) instead of the main header -->
  <div class="page">
    <AppHeader class="hdr-lg-only" />
    <main class="page-main">
      <slot />
    </main>
    <AppFooter />
    <CookieBar />
    <MobileNav />
  </div>
</template>
