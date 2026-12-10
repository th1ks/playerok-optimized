<template>
  <LegalDocument title="Приложение 1 к Пользовательскому соглашению"
    subtitle="Перечень нарушений и описание мер, применяемых Администратором к Пользователю, допустившему такие нарушения"
    :html="annex" back-to="/agreement" />
</template>

<script setup lang="ts">
import annex from '~/assets/legal/agreement-annex-1.html?raw'

definePageMeta({ layout: 'game', alias: '/agreement-annex' })
useSeoMeta({ title: 'Приложение 1 к Пользовательскому соглашению' })
</script>
