<template><div class="container profile-redirect" /></template>

<script setup lang="ts">
/** /profile/:username → the products tab, as on the original. */
const route = useRoute()
const name = String(route.params.username || '')
await navigateTo(`/profile/${encodeURIComponent(name)}/products`, { replace: true, redirectCode: 302 })
</script>
