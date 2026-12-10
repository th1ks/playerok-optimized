<template>
  <LegalDocument title="Политика конфиденциальности Playerok.com" :html="international ? internationalPolicy : localPolicy">
    <nav class="privacy-variants" aria-label="Версия политики">
      <NuxtLink to="/privacy" :aria-current="!international ? 'page' : undefined">Россия и Беларусь</NuxtLink>
      <NuxtLink :to="{ path: '/privacy', query: { region: 'international' } }" :aria-current="international ? 'page' : undefined">Другие страны</NuxtLink>
    </nav>
  </LegalDocument>
</template>

<script setup lang="ts">
import localPolicy from '~/assets/legal/privacy-ru.html?raw'
import internationalPolicy from '~/assets/legal/privacy-international.html?raw'

definePageMeta({ layout: 'game' })
useSeoMeta({ title: 'Политика конфиденциальности' })
const route = useRoute()
const international = computed(() => route.query.region === 'international')
</script>

<style scoped>
.privacy-variants { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 24px; }
.privacy-variants a { padding: 8px 14px; border-radius: 8px; background: var(--bg-tertiary); }
.privacy-variants a[aria-current] { background: var(--btn); color: #fff; }
</style>
