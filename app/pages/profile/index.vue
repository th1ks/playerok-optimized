<template><div class="container profile-redirect" /></template>

<script setup lang="ts">
/** /profile — the original sends you to your own products tab, or to sign-in. */
definePageMeta({ layout: 'game' })
const token = useCookie<string | null>('pl_token')
const { viewer, load } = useViewer()
const { link } = useProfile()
if (!token.value) await navigateTo('/profile/auth', { replace: true })
else {
  if (!viewer.value) await load()
  await navigateTo(viewer.value ? link(viewer.value.username) : '/profile/auth', { replace: true })
}
</script>
