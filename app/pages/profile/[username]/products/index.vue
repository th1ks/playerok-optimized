<template>
  <div class="pr">
    <ProfileHead :user="user" :load-error="profileError" @retry="refreshProfile" :title="`Профиль ${name}`" section="products" :tabs="isOwn ? statusTabs : []" />
    <section v-if="user" class="container pr-list">
      <ItemGrid v-if="loading || items.length" :items="items" :loading="loading" :has-more="hasMore" :skeletons="10" :show-status="isOwn" @more="more" />
      <div v-if="error && !loading" class="pr-empty" role="status">
        <p>Что-то пошло не так</p>
        <button type="button" class="btn btn-primary pr-empty-btn" @click="refresh()">Повторить</button>
      </div>
      <div v-else-if="!loading && !items.length" class="pr-empty">
        <img src="/images/icons/Sad.png" alt="" width="56" height="56" />
        <h3 class="pr-empty-title">Нет товаров</h3>
        <p class="pr-empty-caption">{{ isOwn ? 'Пора выставить свой товар на продажу' : 'Загляните попозже' }}</p>
        <NuxtLink v-if="isOwn" to="/sell" class="btn btn-primary pr-empty-btn">Выставить товар</NuxtLink>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
/** Active listings are loaded 16 at a time, including the owner's unpublished statuses. */
definePageMeta({ layout: 'game' })
const { name, user, isOwn, link, profileError, refreshProfile } = await useProfilePage()
const { items, hasMore, loading, error, refresh, more } = useProfileItemsPage(user, isOwn)
const statusTabs = computed(() => [
  { text: 'Активные', to: link(user.value?.username ?? name.value), on: true },
  { text: 'Завершённые', to: link(user.value?.username ?? name.value, '/products/completed'), on: false },
])

useSeoMeta({
  title: () => `Профиль ${user.value?.username ?? name.value} на маркетплейсе игровых товаров и услуг - Playerok`,
  description: () => `${user.value?.username ?? name.value} на маркетплейсе Playerok. Купить товары по играм у ${user.value?.username ?? name.value}`,
  robots: () => (items.value.length > 5 ? 'all' : 'noindex, nofollow'),
})
</script>

<style scoped>
.pr { padding-bottom: 40px; }
.pr-empty { display: flex; flex-direction: column; align-items: center; padding: 24px 0; text-align: center; }
.pr-empty-title { margin: 12px 0 0; font-size: 20px; line-height: 140%; font-weight: 700; }
.pr-empty-caption { margin: 6px 0 0; color: var(--gray-2); font-size: 14px; line-height: 170%; }
.pr-empty-btn { width: 100%; margin-top: 24px; }
@media (min-width: 720px) {
  .pr { padding-bottom: 56px; }
  .pr-empty-title { margin-top: 16px; font-size: 24px; line-height: 135%; }
  .pr-empty-caption { margin-top: 12px; font-size: 16px; }
}
@media (min-width: 1024px) { .pr-empty-btn { width: 449px; } }
</style>
