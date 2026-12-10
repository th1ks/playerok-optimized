<template>
  <main class="container">
    <article class="legal-document">
      <header class="legal-heading">
        <NuxtLink :to="backTo" class="legal-back" aria-label="Назад"><Icon name="arrow-left" :size="24" /></NuxtLink>
        <h1>{{ title }}</h1>
      </header>
      <slot />
      <h2 v-if="subtitle" class="legal-subtitle">{{ subtitle }}</h2>
      <div class="legal-body" v-html="html" />
    </article>
  </main>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ title: string; subtitle?: string; html: string; backTo?: string }>(), { backTo: '/' })
</script>

<style scoped>
.legal-document { max-width: 860px; margin-inline: auto; padding: 24px 0 56px; }
.legal-heading { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 24px; }
.legal-back { display: grid; flex: none; place-items: center; width: 32px; height: 32px; color: var(--text-secondary); }
.legal-back:hover { color: var(--brand); }
.legal-heading h1 { margin: 0; font-size: clamp(22px, 3vw, 32px); line-height: 1.25; }
.legal-subtitle { margin: 0 0 24px; font-size: clamp(20px, 2.5vw, 26px); line-height: 1.3; }
.legal-body { font-size: 16px; line-height: 1.6; overflow-wrap: anywhere; }
.legal-body :deep(p), .legal-body :deep(ul), .legal-body :deep(ol) { margin: 0 0 16px; }
.legal-body :deep(ul), .legal-body :deep(ol) { padding-inline-start: 24px; }
.legal-body :deep(ul) { list-style: disc; }
.legal-body :deep(ol) { list-style: decimal; }
.legal-body :deep(h2), .legal-body :deep(h3), .legal-body :deep(h4) { margin: 28px 0 12px; line-height: 1.3; }
.legal-body :deep(a) { color: var(--brand); text-decoration: underline; text-underline-offset: 3px; }
.legal-body :deep(table) { display: block; max-width: 100%; margin-bottom: 16px; overflow-x: auto; border-collapse: collapse; }
.legal-body :deep(th), .legal-body :deep(td) { padding: 8px 12px; border: 1px solid var(--border-tertiary); }
</style>
