<template>
  <div class="pr">
    <ProfileHead :user="user" :load-error="profileError" @retry="refreshProfile" :title="`Профиль ${name}`" section="purchases" :tabs="tabs" />
    <section v-if="user" class="container pr-list">
      <PurchaseList :list="list" :loading="loading" :has-more="hasMore" :error="error" variant="IN"
        empty-title="Нет покупок" empty-caption="Давайте что-нибудь выберем"
        empty-button="Выбрать игру/приложение" empty-to="/games" @retry="fetchPage()" />
      <div ref="sentinel" class="pr-sentinel" aria-hidden="true" />
    </section>
  </div>
</template>

<script setup lang="ts">
/** /profile/:username/purchases — active purchases of the signed-in user (deals + Steam / Telegram top-ups, as the original). */
definePageMeta({ layout: 'game' })
const { name, user, isOwn, link, profileError, refreshProfile } = await useProfilePage({ ownOnly: true })
const username = computed(() => user.value?.username ?? name.value)
const tabs = computed(() => [
  { text: 'Активные', to: link(username.value, '/purchases'), on: true },
  { text: 'Завершённые', to: link(username.value, '/purchases/completed'), on: false },
])
const { list, hasMore, loading, error, fetchPage, reload, sentinel } = useDealList({
  mode: 'purchases',
  userId: () => isOwn.value ? user.value?.id : undefined,
  variables: () => ({ filter: { userId: user.value!.id, status: 'ACTIVE' } }),
})
onMounted(() => watch([isOwn, () => user.value?.id], reload, { immediate: true }))
useSeoMeta({ title: () => `Покупки ${user.value?.username ?? name.value} на Playerok`, robots: 'noindex, nofollow' })
</script>

<style scoped>
.pr { padding-bottom: 40px; }
.pr-sentinel { height: 1px; }
@media (min-width: 720px) { .pr { padding-bottom: 56px; } }
</style>
