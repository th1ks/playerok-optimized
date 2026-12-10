<template>
  <!-- Full-screen pages (404, errors): the big header only on desktop, no footer -->
  <div class="page page-blank">
    <AppHeader class="hdr-lg-only" />
    <main class="page-main">
      <slot />
    </main>
    <CookieBar />
    <MobileNav />
  </div>
</template>
