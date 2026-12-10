<template>
  <section class="games-row" aria-label="Игры и приложения">
    <Carousel :gap="10" size="sm" :step="500" arrows-top="var(--logo-center)">
      <NuxtLink v-for="g in games" :key="g.id" :to="gameLink(g)" class="game" v-bind="nav.hoverHandlers(() => g.slug, () => g.categories?.[0]?.slug)" @click="viewed.add(g); nav.remember(g)">
        <span class="game-logo">
          <PImg :src="imgSize(g.logo?.url, 240)" :alt="g.name" width="80" height="80" />
          <span v-if="g.isNew" class="game-new">NEW</span>
        </span>
        <span class="game-name">{{ g.name }}</span>
      </NuxtLink>
      <NuxtLink to="/games" class="game game-more">
        <span class="game-logo game-logo-more"><Icon name="arrow-right" :size="28" /></span>
        <span class="game-name">+{{ formatNumber(Math.max(0, (total || 0) - games.length)) }}</span>
      </NuxtLink>
    </Carousel>
  </section>
</template>
<script setup lang="ts">
defineProps<{ games: any[]; total?: number }>()
const viewed = useViewedGames()
const nav = useGameNav()
function gameLink(g: any) { const c = g.categories?.[0]; return c ? `/${g.slug}/${c.slug}` : `/${g.slug}` }
</script>
<style scoped>
/* arrows sit on the middle of the logos, not of the whole row */
.games-row { --logo-center: 40px; padding: 12px 0 8px; }
.game { display: flex; flex-direction: column; gap: 4px; width: 64px; padding-top: 8px; -webkit-tap-highlight-color: transparent; }
.game-logo { position: relative; width: 64px; height: 64px; border-radius: 16px; overflow: hidden; background: var(--bg-tertiary); transition: transform .35s cubic-bezier(.34, 1.56, .64, 1), box-shadow .3s var(--ease-out); }
.game-logo::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(120deg, transparent 30%, rgba(255, 255, 255, .22) 50%, transparent 70%); transform: translateX(-110%); transition: transform .6s var(--ease-out); pointer-events: none; }
.game:hover .game-logo { transform: translateY(-5px) scale(1.05); box-shadow: 0 14px 24px -10px rgba(0, 0, 0, .55); }
.game:hover .game-logo::after { transform: translateX(110%); }
.game:active .game-logo { transform: scale(.94); transition-duration: .12s; }
.game-logo-more :deep(svg) { transition: transform .3s var(--ease-out); }
.game-more:hover .game-logo-more :deep(svg) { transform: translateX(4px); }
.game-new { position: absolute; top: 0; right: 0; padding: 2px 5px; border-radius: 0 0 0 8px; background: var(--red-badge); color: #fff; font-size: 9px; font-weight: 700; }
.game-name { font-size: 12px; line-height: 18px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.game-logo-more { display: grid; place-items: center; background: var(--bg-tertiary); color: var(--text-primary); }
@media (min-width: 720px) {
  .games-row { --logo-center: 49px; }
  .game { width: 80px; padding-top: 9px; }
  .game-logo { width: 80px; height: 80px; border-radius: 24px; }
  .game-name { font-size: 14px; line-height: 20px; }
}
</style>
