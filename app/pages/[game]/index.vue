<template>
  <div class="container" style="padding: 24px 20px">
    <div class="skeleton" style="height: 240px; border-radius: 32px" />
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const { gql } = useApi()
const slug = route.params.game as string
const known = useGameNav().previews.value[slug]
const { data } = known?.full && known.categories[0]
  ? { data: ref({ game: known }) }
  : await useAsyncData(`game:${slug}`, () => gql<{ game: any }>('GamePage', { slug }).catch(() => null))
const game = data.value?.game
if (!game) throw createError({ statusCode: 404, statusMessage: 'Игра не найдена', fatal: true })
const first = game.categories?.[0]
if (first) await navigateTo(`/${slug}/${first.slug}`, { redirectCode: 302, replace: true })
</script>
