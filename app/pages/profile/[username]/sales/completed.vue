<template><div class="container" /></template>

<script setup lang="ts">
const route = useRoute()
await navigateTo({ path: `/profile/${encodeURIComponent(String(route.params.username || ''))}/sales`, query: { status: 'completed' } }, { replace: true, redirectCode: 302 })
</script>
