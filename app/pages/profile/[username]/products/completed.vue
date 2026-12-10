<template>
  <div class="pr">
    <ProfileHead :user="user" :load-error="profileError" @retry="refreshProfile" :title="`Профиль ${name}`" section="products" :tabs="statusTabs" />
    <section v-if="user && isOwn" class="container">
      <ItemGrid v-if="loading || items.length" :items="items" :loading="loading" :has-more="hasMore" :skeletons="10" show-status @more="more" />
      <div v-else-if="error" class="pr-empty" role="status">
        <p>Что-то пошло не так</p>
        <button type="button" class="btn btn-primary pr-empty-btn" @click="refresh()">Повторить</button>
      </div>
      <div v-else class="pr-empty">
        <img src="/images/icons/Sad.png" alt="" width="56" height="56" />
        <h3 class="pr-empty-title">Нет завершённых товаров</h3>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'game' })
const { name, user, isOwn, link, profileError, refreshProfile } = await useProfilePage({ ownOnly: true })
const { items, loading, hasMore, error, refresh, more } = useProfileItemsPage(user, isOwn, true)
const statusTabs = computed(() => [
  { text: 'Активные', to: link(user.value?.username ?? name.value), on: false },
  { text: 'Завершённые', to: link(user.value?.username ?? name.value, '/products/completed'), on: true },
])

useSeoMeta({ title: () => `Завершенные товары ${user.value?.username ?? name.value} на Playerok`, robots: 'noindex, nofollow' })
</script>

<style scoped>
.pr { padding-bottom: 40px; }
.pr-empty { display: flex; flex-direction: column; align-items: center; padding: 24px 0; text-align: center; }
.pr-empty-title { margin: 12px 0 0; font-size: 20px; line-height: 140%; font-weight: 700; }
.pr-empty-btn { width: 100%; margin-top: 24px; }
@media (min-width: 720px) {
  .pr { padding-bottom: 56px; }
  .pr-empty-title { margin-top: 16px; font-size: 24px; line-height: 135%; }
}
@media (min-width: 1024px) { .pr-empty-btn { width: 449px; } }
</style>
