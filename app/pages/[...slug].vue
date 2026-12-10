<template>
  <NotFound />
</template>

<script setup lang="ts">
definePageMeta({ layout: 'blank' })
const event = useRequestEvent()
if (event) setResponseStatus(event, 404)
useSeoMeta({ title: 'Страница не найдена', robots: 'noindex' })
</script>
