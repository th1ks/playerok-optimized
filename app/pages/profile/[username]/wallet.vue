<template><div /></template>

<script setup lang="ts">
const { query } = useRoute()
await navigateTo({ path: '/wallet', query }, { replace: true, redirectCode: 302 })
</script>
