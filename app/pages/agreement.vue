<template>
  <LegalDocument title="Пользовательское соглашение" subtitle="Договор об использовании маркетплейса" :html="agreement" />
</template>

<script setup lang="ts">
import agreement from '~/assets/legal/agreement.html?raw'

definePageMeta({ layout: 'game' })
useSeoMeta({ title: 'Пользовательское соглашение' })
</script>
