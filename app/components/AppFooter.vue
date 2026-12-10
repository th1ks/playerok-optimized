<template>
  <footer class="footer">
    <div class="footer-inner">
      <div class="footer-grid">
        <div class="f-pay">
          <span class="f-title">Способы оплаты</span>
          <div class="f-pay-list">
            <img v-for="p in payments" :key="p.src" :src="p.src" :alt="p.label" :title="p.label" width="40" height="40" class="f-pay-ico" loading="lazy" decoding="async" />
            <span v-for="b in brands" :key="b.icon" class="f-pay-ico" :title="b.label"><Icon :name="b.icon" size="100%" /></span>
          </div>
        </div>

        <div class="f-info">
          <div class="f-info-row">
            <div class="f-col f-col-links">
              <span class="f-title">Информация</span>
              <div class="f-links">
                <NuxtLink v-for="l in links" :key="l.to" :to="l.to" class="f-link">{{ l.name }}</NuxtLink>
              </div>
            </div>
            <div class="f-col f-col-social">
              <span class="f-title">Социальные сети</span>
              <div class="f-socials">
                <a v-for="s in socials" :key="s.name" :href="s.href" target="_blank" rel="noopener noreferrer" class="f-social" :aria-label="s.name">
                  <img :src="s.src" :alt="s.name" width="40" height="40" loading="lazy" decoding="async" />
                </a>
              </div>
            </div>
          </div>
        </div>

        <div class="f-copy"><span>{{ year }} © Playerok — маркетплейс игровых товаров и услуг. Все права защищены.</span></div>

        <div class="f-support">
          <NuxtLink :to="supportTo" class="f-support-btn">Написать в поддержку</NuxtLink>
        </div>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
const { viewer } = useViewer()
const year = new Date().getFullYear()
const supportTo = computed(() => {
  const id = (viewer.value as any)?.supportChatId
  return id ? `/chats/${id}` : viewer.value ? '/chats' : '/profile/auth'
})
const payments = [
  { label: 'Банковская карта', src: '/images/icons/card-ru.svg' },
  { label: 'Зарубежная карта', src: '/images/icons/card.png' },
  { label: 'СБП', src: '/images/icons/SBP.svg' },
  { label: 'Карта Беларуси', src: '/images/icons/card-by.svg' },
  { label: 'Карта Казахстана', src: '/images/icons/card-kz.svg' },
]
const brands = [
  { label: 'Visa', icon: 'pay-visa' },
  { label: 'MasterCard', icon: 'pay-mastercard' },
  { label: 'МИР', icon: 'pay-mir' },
]
const links = [
  { name: 'Политика конфиденциальности', to: '/privacy' },
  { name: 'Пользовательское соглашение', to: '/agreement' },
  { name: 'Условия продажи', to: '/terms-of-sale' },
  { name: 'Контакты', to: '/contacts' },
]
const socials = [
  { name: 'Telegram', src: '/images/icons/socials/Telegram.svg', href: 'https://telegram.me/+gj4Nn31kco84YjUy' },
  { name: 'VK', src: '/images/icons/socials/VK.svg', href: 'https://vk.com/playerokcom' },
  { name: 'YouTube', src: '/images/icons/socials/YouTube.svg', href: 'https://youtube.com/@playerok-yt?si=cdS8q3xeurmBAeZV' },
  { name: 'TikTok', src: '/images/icons/socials/TikTok.svg', href: 'https://www.tiktok.com/@playerok_com' },
  { name: 'Rutube', src: '/images/icons/socials/Rutube.svg', href: 'https://rutube.ru/channel/75583753/' },
]
</script>

<style scoped>
/* Mirrors the original: full-width band, 1560px container, grid areas that re-flow at 1440px. */
.footer { margin-top: 40px; background: var(--footer-bg); padding-bottom: 72px; }
.footer-inner { display: flex; flex-direction: column; width: 100%; max-width: 1560px; margin: 0 auto; padding: 0 16px; }
.footer-grid { display: grid; grid-template-areas: 'pay' 'info' 'support' 'copy'; row-gap: 32px; padding: 32px 0; }
.f-pay { grid-area: pay; }
.f-info { grid-area: info; }
.f-copy { grid-area: copy; font-size: 12px; line-height: 170%; color: var(--gray-2); }
.f-support { grid-area: support; }

.f-title { display: block; font-size: 20px; line-height: 140%; font-weight: 700; white-space: nowrap; color: var(--text-primary); }
.f-pay-list { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-top: 16px; }
.f-pay-ico { display: block; width: 36px; height: 36px; object-fit: contain; }

.f-info-row { display: flex; flex-direction: column; justify-content: space-between; gap: 32px; }
.f-col { display: flex; flex-direction: column; }
.f-col-links { width: 100%; gap: 16px; }
.f-col-social { flex-shrink: 0; gap: 12px; }
.f-links { display: grid; grid-template-columns: auto; gap: 20px; }
.f-link { font-size: 16px; line-height: 24px; color: var(--text-primary); transition: color .15s var(--ease-default); }
.f-link:hover { color: var(--brand); }
.f-socials { display: flex; gap: 16px; }
.f-social { display: block; width: 40px; height: 40px; transition: transform .15s var(--ease-default), opacity .15s var(--ease-default); }
.f-social:hover { transform: translateY(-2px); opacity: .9; }
.f-social img { display: block; width: 40px; height: 40px; }

.f-support-btn { display: flex; align-items: center; justify-content: center; width: 100%; padding: 6px 20px 8px; border-radius: 8px; background: var(--btn); color: #fff; font-size: 16px; line-height: 160%; font-weight: 700; text-align: center; box-shadow: inset 0 -2px 0 var(--btn-shadow); transition: background-color .15s var(--ease-default); -webkit-tap-highlight-color: transparent; }

@media (min-width: 720px) {
  .footer-inner { padding: 0 20px; }
  .footer-grid { padding: 40px 0; }
  .f-title { font-size: 24px; line-height: 135%; }
  .f-pay-list { margin-top: 24px; }
  .f-pay-ico { width: 40px; height: 40px; }
  .f-col-links, .f-col-social { gap: 20px; }
  .f-links { grid-template-columns: auto auto; grid-template-rows: auto auto; grid-auto-flow: column; }
  .f-copy { font-size: 14px; }
  .f-support-btn { padding: 11px 20px 13px; font-size: 18px; line-height: 155%; }
}
@media (min-width: 1024px) {
  .footer { padding-bottom: 0; }
  .f-support-btn:hover { background: var(--btn-hover); }
  .f-support-btn:active { background: var(--btn); }
}
@media (min-width: 1440px) {
  .footer-grid { grid-template-areas: 'pay info info' 'copy copy support'; column-gap: 20px; row-gap: 16px; }
  .f-info { margin-left: 20px; }
  .f-info-row { flex-direction: row; gap: 20px; }
  .f-col-links, .f-col-social { gap: 24px; }
  .f-col-social { width: 375px; }
  .f-copy { align-self: end; }
  .f-support { justify-self: end; }
  .f-support-btn { width: 375px; }
}
</style>
