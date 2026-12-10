<template>
  <span v-if="icon" class="event-nav-icon" :style="{ width: dimension, height: dimension, maskImage: `url(/images/events/new-year-2027/${icon}.svg)` }" aria-hidden="true" />
  <Icon v-else :name="name" :size="size" />
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{ name: string; size?: number | string; searchBar?: boolean }>(), { size: 24 })
const { winter } = useSpecialEvent()
const icons: Record<string, string> = { search: 'search', 'tab-nav-sell': 'sell', 'tab-nav-chat': 'chats', 'tab-nav-profile': 'profile' }
const icon = computed(() => (props.searchBar ? winter.value?.header.searchBarIcon : winter.value?.header.navIcons) ? icons[props.name] : undefined)
const dimension = computed(() => typeof props.size === 'number' ? `${props.size}px` : props.size)
</script>

<style scoped>
.event-nav-icon { display: block; flex-shrink: 0; background-color: currentColor; mask-position: center; mask-size: contain; mask-repeat: no-repeat; }
</style>
