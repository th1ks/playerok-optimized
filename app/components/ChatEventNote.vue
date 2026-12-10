<template>
  <div class="chat-event-note">
    <time :datetime="createdAt">{{ time }}</time>
    <strong>{{ title }}</strong>
    <span v-if="detail">{{ detail }}</span>
  </div>
</template>

<script setup lang="ts">
defineProps<{ createdAt: string; time: string; title: string; detail?: string }>()
</script>

<style scoped>
.chat-event-note { display: grid; justify-items: center; gap: 3px; width: min(100%, 512px); margin-inline: auto; color: var(--chat-event-note-color, var(--text-secondary)); text-align: center; font-size: 12px; line-height: 1.7; overflow-wrap: anywhere; }
.chat-event-note strong { font-size: 14px; }
@media (min-width: 768px) {
  .chat-event-note { font-size: 14px; }
  .chat-event-note strong { font-size: 16px; }
}
</style>
