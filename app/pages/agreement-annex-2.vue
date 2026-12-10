<template>
  <LegalDocument title="Приложение 2 к Пользовательскому соглашению"
    subtitle="Порядок публикации и рассмотрения отзывов" :html="annex" back-to="/agreement" />
</template>

<script setup lang="ts">
import annex from '~/assets/legal/agreement-annex-2.html?raw'

definePageMeta({ layout: 'game' })
useSeoMeta({ title: 'Приложение 2 к Пользовательскому соглашению' })
</script>
