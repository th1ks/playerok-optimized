<template>
  <NuxtLayout name="blank">
    <NotFound :title="is404 ? 'Страница не найдена' : 'Что-то пошло не так'" :subtitle="is404 ? 'Но есть много других' : 'Попробуйте обновить страницу чуть позже'" @home="clearError({ redirect: '/' })" />
  </NuxtLayout>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'

/** Rendered for errors thrown with createError (unknown game, missing item, upstream failures). */
const props = defineProps<{ error: NuxtError }>()
const is404 = computed(() => Number(props.error?.statusCode) === 404)
// app.vue (and its title template) is not rendered for errors, so the suffix is added here
useSeoMeta({ title: () => `${is404.value ? 'Страница не найдена' : 'Ошибка'} – Playerok`, robots: 'noindex' })
</script>
