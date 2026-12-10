<template>
  <div class="pr">
    <ProfileHead :user="user" :load-error="profileError" @retry="refreshProfile" :title="`Профиль ${name}`" section="sales" :tabs="tabs" />
    <section v-if="user" class="container pr-list">
      <PurchaseList :list="list" :loading="loading" :has-more="hasMore" :error="error" variant="OUT"
        :empty-title="openProblemsOnly ? 'Нет продаж с открытой проблемой' : 'Нет продаж'"
        :empty-caption="openProblemsOnly ? undefined : 'Что-то не так с товарами'" empty-button="Мои товары"
        :empty-to="openProblemsOnly ? undefined : link(user.username)" @retry="fetchPage()" />
      <div ref="sentinel" class="pr-sentinel" aria-hidden="true" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { OPEN_DEAL_PROBLEM, SALE_GROUPS, SALE_STATUSES } from '#shared/utils/profileStatuses'

definePageMeta({ layout: 'game' })
const route = useRoute()
const { name, user, isOwn, link, profileError, refreshProfile } = await useProfilePage({ ownOnly: true })
const current = computed(() => SALE_STATUSES.find((s) => s.slug === route.query.status))
const group = computed(() => route.query.status === 'completed' ? 'completed' : 'active')
const openProblemsOnly = computed(() => route.query.status === OPEN_DEAL_PROBLEM.slug)
const username = computed(() => user.value?.username ?? name.value)
const tabs = computed(() => [
  { text: 'Активные', to: link(username.value, '/sales'), on: !current.value && !openProblemsOnly.value && group.value === 'active' },
  { text: 'Завершённые', to: link(username.value, '/sales?status=completed'), on: !current.value && group.value === 'completed' },
  { text: OPEN_DEAL_PROBLEM.name, to: link(username.value, `/sales?status=${OPEN_DEAL_PROBLEM.slug}`), on: openProblemsOnly.value },
  ...SALE_STATUSES.map((s) => ({ text: s.name, to: link(username.value, `/sales?status=${s.slug}`), on: s.slug === current.value?.slug })),
])
const { list, hasMore, loading, error, fetchPage, reload, sentinel } = useDealList({
  mode: 'sales',
  userId: () => isOwn.value ? user.value?.id : undefined,
  variables: () => ({
    filter: {
      userId: user.value!.id,
      direction: 'OUT',
      ...(openProblemsOnly.value ? { hasProblem: true } : { status: current.value ? [current.value.status] : [...SALE_GROUPS[group.value]] }),
    },
  }),
})
onMounted(() => watch([isOwn, () => user.value?.id, () => route.query.status], reload, { immediate: true }))
useSeoMeta({ title: () => `Продажи ${user.value?.username ?? name.value} на Playerok`, robots: 'noindex, nofollow' })
</script>

<style scoped>
.pr { padding-bottom: 40px; }
.pr-sentinel { height: 1px; }
@media (min-width: 720px) { .pr { padding-bottom: 56px; } }
</style>
