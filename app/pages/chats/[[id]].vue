<template>
  <div class="chat-workspace" :class="{ 'has-thread': activeId }">
    <aside class="inbox" aria-label="Список чатов">
      <header class="inbox-head">
        <h1>Чаты</h1>
      </header>
      <div class="inbox-tools">
        <label class="inbox-search">
          <Icon name="search" :size="19" />
          <input v-model.trim="search" type="search" placeholder="Поиск по чатам" aria-label="Поиск по чатам" />
        </label>
        <div class="inbox-filters" aria-label="Фильтр чатов">
          <button type="button" :aria-pressed="inboxFilter === 'all'" @click="inboxFilter = 'all'">Все</button>
          <button type="button" :aria-pressed="inboxFilter === 'unread'" @click="inboxFilter = 'unread'">Непрочитанные</button>
          <button type="button" :aria-pressed="problemsOnly" @click="inboxFilter = 'problems'">Открытые проблемы</button>
        </div>
      </div>
      <div ref="chatList" class="inbox-list" :aria-busy="listLoading || loadingMore">
        <NuxtLink v-for="chat in visibleChats" :key="chat.id" :to="`/chats/${chat.id}`" class="inbox-chat"
          :class="{ selected: activeId === chat.id }" :aria-current="activeId === chat.id ? 'page' : undefined"
          @click="openChat(chat, $event)" @pointerenter="hoverChat(chat.id, $event)" @pointerleave="cancelHover" @focus="scheduleHover(chat.id)" @blur="cancelHover">
          <UserAvatar :name="chatName(chat)" :src="chatAvatar(chat)" :fallback-src="systemChatAvatar(chat)" :size="40" />
          <div class="inbox-chat-copy">
            <div class="inbox-row">
              <strong class="truncate">{{ chatName(chat) }}</strong>
              <time v-if="chat.lastMessage || chat.lastActivityAt" :datetime="chat.lastMessage?.createdAt || chat.lastActivityAt">{{ listTime(chat.lastMessage?.createdAt || chat.lastActivityAt) }}</time>
            </div>
            <div class="inbox-row">
              <span class="truncate">{{ preview(chat) }}</span>
              <span v-if="chat.unreadMessagesCounter > 0" class="inbox-unread" :aria-label="`Непрочитанных сообщений: ${chat.unreadMessagesCounter}`">{{ chat.unreadMessagesCounter }}</span>
            </div>
          </div>
        </NuxtLink>
        <template v-if="(listLoading && !chats.length) || loadingMore">
          <div v-for="n in listLoading ? 7 : 2" :key="n" class="inbox-chat inbox-skeleton" aria-hidden="true">
            <span class="skeleton skeleton-face" /><span class="inbox-chat-copy"><span class="skeleton skeleton-name" /><span class="skeleton skeleton-line" /></span>
          </div>
        </template>
        <div v-else-if="listError || (!visibleChats.length && !nextCursor)" class="inbox-empty">
          <p>{{ listError || emptyInbox }}</p>
          <button v-if="listError" type="button" class="c-brand" @click="loadList(inboxFilter === 'all' && !!nextCursor)">Повторить</button>
        </div>
        <div v-if="nextCursor" ref="listEnd" class="chat-scroll-edge" aria-hidden="true" />
      </div>
    </aside>

    <section v-if="activeId" class="thread" aria-label="Чат">
      <header class="thread-head">
        <NuxtLink to="/chats" class="chat-icon thread-back" aria-label="Назад к чатам"><Icon name="arrow-left" :size="22" /></NuxtLink>
        <template v-if="selected">
          <div class="thread-avatar">
            <UserAvatar :name="chatName(selected)" :src="chatAvatar(selected)" :fallback-src="systemChatAvatar(selected)" :size="40" eager />
            <span v-if="peer(selected)?.isOnline" class="thread-online" role="img" aria-label="В сети" />
          </div>
          <div class="thread-title">
            <h2 class="truncate">{{ chatName(selected) }}</h2>
            <NuxtLink v-if="activeDeal && activeStatus" :to="`/deal/${activeDeal.id}`" class="thread-status" :class="`thread-status-${activeStatus.tone}`">{{ activeStatus.text }}</NuxtLink>
          </div>
          <SupportRefundButton v-if="supportThread && selected.id === activeId" :key="viewer?.id" @sent="refresh" />
          <NuxtLink v-if="activeDeal" :to="`/deal/${activeDeal.id}`" class="thread-item" aria-label="Открыть сделку">
            <PImg v-if="activeDeal.item?.imageURL" :src="imgSize(activeDeal.item.imageURL, 72)" :fallback-src="activeDeal.item.imageURL" width="48" height="36" alt="" eager />
            <Icon v-else name="chevron-right" :size="20" />
          </NuxtLink>
        </template>
        <template v-else-if="threadLoading">
          <span class="skeleton skeleton-face" /><div class="thread-title"><span class="skeleton skeleton-name" /><span class="skeleton skeleton-line" /></div>
        </template>
      </header>
      <div class="thread-history">
        <div ref="timeline" class="timeline" :aria-busy="threadLoading || loadingOlder" @scroll.passive="updateScroll">
          <div v-if="olderCursor" ref="historyStart" class="chat-scroll-edge" aria-hidden="true" />
          <div v-if="loadingOlder" class="timeline-skeleton timeline-more" aria-hidden="true"><span class="skeleton" /></div>
          <button v-else-if="olderCursor && threadError && messages.length" type="button" class="history-retry c-brand" @click="older()">Повторить загрузку</button>
          <template v-if="threadLoading">
            <div class="timeline-skeleton timeline-initial" aria-hidden="true"><span v-for="line in 5" :key="line" class="skeleton" /></div>
          </template>
          <div v-else-if="threadError && !messages.length" class="thread-empty">
            <p>{{ threadError }}</p>
            <button type="button" class="c-brand" @click="refresh">Повторить</button>
          </div>
          <div v-else-if="!messages.length && !outbound.length" class="thread-empty">Пока нет сообщений</div>
          <template v-for="(message, index) in messages" :key="message.id">
            <div v-if="index === 0 || day(message.createdAt) !== day(messages[index - 1]!.createdAt)" class="thread-day">{{ day(message.createdAt) }}</div>
            <ChatDealCard v-if="selected && !systemThread && message.deal && !message.deletedAt && chatEventLabel(message)" :deal="withDirection(message.deal)"
              :message="message" :counterpart="selected ? peer(selected) : undefined" :time="time(message.createdAt)" />
            <ChatEventNote v-else-if="supportThread && !message.deletedAt && chatEventLabel(message) && !attachments(message).length" class="support-event"
              :created-at="message.createdAt" :time="time(message.createdAt)" :title="eventTitle(message)" :detail="reassignmentDetail(message)" />
            <div v-else-if="!message.deletedAt && chatEventLabel(message) && !attachments(message).length" class="thread-event">
              <time :datetime="message.createdAt">{{ time(message.createdAt) }}</time><strong>{{ eventTitle(message) }}</strong>
            </div>
            <article v-else class="bubble" :class="bubbleClasses(message, index)">
              <span v-if="supportThread && !isOwnMessage(message) && supportMessageAuthor(message)" class="bubble-author">{{ supportMessageAuthor(message) }}</span>
              <div v-if="!message.deletedAt && attachments(message).length" class="bubble-images" :class="{ 'bubble-album': attachments(message).length > 1 }">
                <button v-for="image in attachments(message)" :key="image.id" type="button" :style="chatImageFrame(message.uploadedImageDimensions ?? image)"
                  aria-label="Открыть изображение" @click="openMessageImage(message.id, image.id, $event)">
                  <ChatPicture :sources="chatImageSources(image)" alt="Изображение в сообщении" />
                </button>
              </div>
              <div class="bubble-text" :class="{ 'bubble-deleted': message.deletedAt }">
                <div v-if="bubbleText(message)" class="bubble-content" v-html="chatMarkup(bubbleText(message)).html" />
                <span class="bubble-meta">
                  <time :datetime="message.createdAt">{{ time(message.createdAt) }}</time>
                  <template v-if="isOwnMessage(message)">
                    <span class="bubble-status">
                      <Icon name="check" :size="14" /><Icon v-if="message.isRead" name="check" :size="14" />
                    </span>
                    <span class="sr-only">{{ message.isRead ? 'Прочитано' : 'Отправлено' }}</span>
                  </template>
                </span>
              </div>
            </article>
          </template>
          <article v-for="entry in outbound" :key="entry.id" class="bubble own pending" :data-delivery-id="entry.id"
            :class="{ 'send-flight-target': entry.id === sendFlight?.deliveryId, 'bubble-failed': entry.state !== 'sending',
              'bubble-media-only': entry.state === 'sending' && entry.image && !entry.text,
              'bubble-joined': entry.id === groupedPendingImage }" :aria-busy="entry.state === 'sending'">
            <div v-if="entry.image" class="bubble-images">
              <button type="button" :style="chatImageFrame(localImages.get(entry.image)!)" aria-label="Открыть изображение" @click="openLocalImage(entry.image, $event)">
                <ChatPicture :sources="[localImages.get(entry.image)!.url]" :alt="entry.image.name" eager />
              </button>
            </div>
            <div class="bubble-text">
              <div v-if="entry.text" class="bubble-content" v-html="chatMarkup(entry.text).html" />
              <span class="bubble-meta">
                <time :datetime="new Date(entry.at).toISOString()">{{ time(entry.at) }}</time>
                <Icon :name="entry.state === 'sending' ? 'clock-stopwatch' : 'warning-badge'" :size="13" />
                <span class="sr-only">{{ entry.state === 'sending' ? 'Отправляем…' : entry.state === 'unknown' ? 'Отправка не подтверждена' : 'Не отправлено' }}</span>
              </span>
            </div>
            <div v-if="entry.state !== 'sending'" class="delivery-error">
              <p>{{ entry.error }}</p>
              <div>
                <button type="button" @click="deliver(entry)">{{ entry.state === 'unknown' ? 'Проверить отправку' : 'Повторить' }}</button>
                <button type="button" @click="recover(entry)">{{ entry.state === 'unknown' ? 'Скрыть' : 'Вернуть в черновик' }}</button>
              </div>
            </div>
          </article>
        </div>
      </div>
      <form v-if="canWrite" class="composer" @submit.prevent="send" @dragover="dragImage" @drop="dropImage">
        <div v-if="draft.image" class="draft-image">
          <button ref="composerImage" type="button" class="draft-thumbnail" aria-label="Предпросмотр вложения" @click="openLocalImage(draft.image, $event)">
            <ChatPicture :sources="[localImages.get(draft.image)!.url]" :alt="draft.image.name" eager />
          </button>
          <span class="truncate">{{ draft.image.name }}</span>
          <button type="button" class="draft-remove" aria-label="Убрать изображение" @click="removeDraftImage"><Icon name="close" :size="18" /></button>
        </div>
        <p v-if="messageTooLong || draft.error" class="draft-error" role="alert">{{ messageTooLong ? messageLengthError : draft.error }}</p>
        <div class="composer-row">
          <div class="composer-field">
            <label class="chat-icon attach" title="Прикрепить изображение">
              <Icon name="image-plus" :size="24" /><span class="sr-only">Прикрепить изображение</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" class="sr-only" @change="pickImage" />
            </label>
            <ItemDescriptionEditor :key="activeId" ref="composerText" v-model="draft.text" message label="Сообщение" class="composer-editor"
              :invalid="messageTooLong" @keydown="composerKey" @paste="pasteImage" />
            <button type="button" class="chat-icon template-button" aria-label="Шаблоны" title="Шаблоны" @click="templatesOpen = true"><Icon name="template-plus" :size="26" /></button>
          </div>
          <button type="submit" class="send-message" aria-label="Отправить" :disabled="!canSend"><Icon name="arrow-up-circle" :size="23" /></button>
        </div>
      </form>
      <div v-else-if="threadLoading" class="composer composer-row composer-skeleton" aria-hidden="true"><span class="skeleton" /><span class="skeleton" /></div>
      <div v-else-if="thread && !isNotificationChat(activeType)" class="composer composer-closed">В этом чате нельзя отправлять сообщения</div>
    </section>

    <section v-else class="thread thread-placeholder">
      <div><Icon name="tab-nav-chat" :size="46" /><p>Выберите диалог для переписки</p></div>
    </section>
    <AppModal :open="!!previewImage" title="Изображение" compact @close="closeImagePreview">
      <div v-if="previewImage && imagePreview" ref="imageViewer" class="image-viewer" tabindex="-1"
        @keydown.left.prevent="stepImage(-1)" @keydown.right.prevent="stepImage(1)">
        <ChatPicture :sources="chatImageSources(previewImage, true)" class="image-preview" alt="Изображение в сообщении" eager />
        <div v-if="imagePreview.images.length > 1" class="image-viewer-controls">
          <button type="button" class="chat-icon" aria-label="Предыдущее изображение" :disabled="imagePreview.index === 0" @click="stepImage(-1)"><Icon name="arrow-left" :size="22" /></button>
          <span aria-live="polite">{{ imagePreview.index + 1 }} из {{ imagePreview.images.length }}</span>
          <button type="button" class="chat-icon" aria-label="Следующее изображение" :disabled="imagePreview.index === imagePreview.images.length - 1" @click="stepImage(1)"><Icon name="chevron-right" :size="22" /></button>
        </div>
      </div>
    </AppModal>
    <LazyChatTemplates v-if="templatesMounted" :open="templatesOpen" @close="templatesOpen = false" @select="insertTemplate" />
  </div>
</template>

<script setup lang="ts">
import { chatActionTitle, chatEventLabel, chatImageLimit, chatTemplateCode, chatTextLimit, isNotificationChat, isSupportChat, isSystemChat, supportDisplayName, type ChatAttachment, type ChatMessage, type ChatParticipant, type ChatThread } from '#shared/utils/chat'
import { chatMarkup } from '#shared/utils/chatMarkup'
import { chatDealStatus, type ChatDeal } from '#shared/utils/deal'
import ItemDescriptionEditor from '~/components/ItemDescriptionEditor.vue'
import type { ChatDelivery, ChatInboxFilter } from '~/composables/useChatInbox'
import { chatImageFrame, chatImageSources } from '~/utils/chatImages'

definePageMeta({
  key: 'chat-workspace',
  layout: 'chat',
  middleware: (to) => {
    if (!useCookie('pl_token').value) return navigateTo({ path: '/profile/auth', query: { returnUrl: to.fullPath } })
  },
})
useSeoMeta({ title: 'Чаты', robots: 'noindex' })

const route = useRoute()
const { viewer, token } = useViewer()
const { event, asset } = useSpecialEvent()
const { theme } = useTheme()
const activeId = computed(() => typeof route.params.id === 'string' ? route.params.id : '')
const inboxFilter = ref<ChatInboxFilter>('all')
const problemsOnly = computed(() => inboxFilter.value === 'problems')
const inbox = useChatInbox(activeId, inboxFilter)
function openChat(chat: ChatThread, event: MouseEvent) {
  if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) inbox.readOnOpen(chat)
}
const { chats, thread, messages, deliveries, listLoading, threadLoading, loadingMore, loadingOlder,
  listError, threadError, nextCursor, olderCursor, connection, listBusy, historyBusy, rateLimited, refresh, loadList, deliver } = inbox
const selected = computed(() => thread.value ?? chats.value.find(chat => chat.id === activeId.value))
const activeType = computed(() => chatType(selected.value, activeId.value))
const systemThread = computed(() => isSystemChat(activeType.value))
const supportThread = computed(() => isSupportChat(activeType.value))
const activeDeal = computed(() => {
  if (!selected.value || systemThread.value) return undefined
  const deal = selected.value.deals?.[0] ?? messages.value.findLast(message => message.deal)?.deal
  return deal ? withDirection(deal) : undefined
})
const activeStatus = computed(() => activeDeal.value ? chatDealStatus(activeDeal.value) : null)
const dealPrefetch = useChatDealPrefetch(token)
onBeforeRouteUpdate((to, from) => { if (to.params.id !== from.params.id) dealPrefetch.discardExcept() })
onBeforeRouteLeave(to => { dealPrefetch.discardExcept(/^\/deal\/([^/]+)\/?$/.exec(to.path)?.[1]) })
const nuxtApp = useNuxtApp()
function canWarmDeal() {
  return selected.value?.id === activeId.value && !systemThread.value && !rateLimited.value && !document.hidden && navigator.onLine
}
onMounted(() => {
  watch([activeDeal, activeId, token, rateLimited], ([deal]) => {
    if (deal && canWarmDeal()) void dealPrefetch.prefetch(deal)
  }, { immediate: true })
})
// Nuxt signals when a deal link in the message history comes into view.
if (import.meta.client) onScopeDispose(nuxtApp.hook('link:prefetch', path => {
  const id = /^\/deal\/([^/#?]+)/.exec(path)?.[1]
  if (!id || !canWarmDeal()) return
  const deal = activeDeal.value?.id === id ? activeDeal.value : messages.value.findLast(message => message.deal?.id === id)?.deal
  if (deal) void dealPrefetch.prefetch(deal)
}))
function withDirection(deal: ChatDeal): ChatDeal {
  if (deal.direction || !viewer.value) return deal
  if (deal.buyerId?.toLowerCase() === viewer.value.id.toLowerCase()) return { ...deal, direction: 'IN' }
  if (deal.sellerId?.toLowerCase() === viewer.value.id.toLowerCase()) return { ...deal, direction: 'OUT' }
  return deal
}
const search = ref('')
const emptyInbox = computed(() => {
  if (search.value || inboxFilter.value === 'unread') return 'Чаты не найдены'
  return problemsOnly.value ? 'Нет чатов с открытыми проблемами' : 'У вас пока нет чатов'
})
const chatList = ref<HTMLDivElement>()
watch(inboxFilter, () => { if (chatList.value) chatList.value.scrollTop = 0 })
const listEnd = ref<HTMLDivElement>()
const timeline = ref<HTMLDivElement>()
const historyStart = ref<HTMLDivElement>()
const restoringScroll = ref(false)
const nearBottom = ref(true)
const imagePreview = shallowRef<{ images: ChatAttachment[]; index: number }>()
const previewImage = computed(() => imagePreview.value?.images[imagePreview.value.index])
const imageViewer = ref<HTMLDivElement>()
let imageTrigger: HTMLElement | undefined
const templatesOpen = ref(false)
const templatesMounted = ref(false)
const composerText = ref<InstanceType<typeof ItemDescriptionEditor>>()
const composerImage = ref<HTMLButtonElement>()
const sendFlight = shallowRef<{ deliveryId: string; messageId?: string; image?: File }>()
let removeSendOverlay: (() => void) | undefined
watch(templatesOpen, (open) => { if (open) templatesMounted.value = true })
watch(activeId, () => { templatesOpen.value = false })
type Draft = { text: string; image?: File; imageRequest?: symbol; error?: string }
const drafts = reactive<Record<string, Draft>>({})
const draft = computed(() => drafts[activeId.value] ?? (drafts[activeId.value] = { text: '' }))
const draftMessage = computed(() => chatMarkup(draft.value.text.trim(), 'save'))
const messageTooLong = computed(() => Math.max(draft.value.text.length, draftMessage.value.html.length) > chatTextLimit)
const messageLengthError = `В сообщении может быть до ${chatTextLimit} символов`
const localImages = shallowReactive(new Map<File, ChatAttachment>())
watchEffect(() => {
  if (!import.meta.client) return
  const files = new Set([...Object.values(drafts), ...deliveries.value].map(item => item.image))
  files.add(sendFlight.value?.image)
  const visibleImages = imagePreview.value?.images
  for (const [file, image] of localImages) {
    if (files.has(file) || visibleImages?.includes(image)) continue
    URL.revokeObjectURL(image.url)
    localImages.delete(file)
  }
})
onBeforeUnmount(() => {
  for (const item of Object.values(drafts)) item.imageRequest = undefined
  for (const image of localImages.values()) URL.revokeObjectURL(image.url)
  localImages.clear()
})
function insertTemplate(text: string) {
  templatesOpen.value = false
  void nextTick(() => {
    draft.value.error = composerText.value?.insertMessage(text, chatTextLimit) ? '' : messageLengthError
  })
}
watch(token, () => { for (const id of Object.keys(drafts)) delete drafts[id] })
const outbound = computed(() => deliveries.value.filter(message => message.chatId === activeId.value))
const groupedPendingImage = computed(() => {
  const entry = outbound.value[0]
  const author = viewer.value
  if (entry?.state !== 'sending' || !entry.image || !author) return undefined
  const pending = { id: entry.id, createdAt: new Date(entry.at).toISOString(), text: entry.text, user: author }
  if (shareBubbleGroup(messages.value.at(-1), pending)) return entry.id
})
const canWrite = computed(() => isSupportChat(activeType.value) ||
  (!!thread.value && !isNotificationChat(activeType.value) && thread.value.viewerIsParticipant !== false && thread.value.isTextingAllowed !== false))
const canSend = computed(() => canWrite.value &&
  connection.value !== 'offline' && !outbound.value.some(message => message.state === 'sending') &&
  !draft.value.imageRequest && !messageTooLong.value && !!(draftMessage.value.text.trim() || draft.value.image))

function chatType(chat?: ChatThread, id = chat?.id) {
  if (id && id === viewer.value?.supportChatId) return 'SUPPORT'
  if (id && id === viewer.value?.systemChatId) return 'NOTIFICATIONS'
  return chat?.type
}
function peer(chat: ChatThread) {
  return chat.participants.find(participant => participant.id !== viewer.value?.id && participant.username)
}
function chatName(chat: ChatThread) {
  if (isSupportChat(chatType(chat))) return 'Поддержка Playerok'
  if (isNotificationChat(chatType(chat))) return 'Уведомления'
  return peer(chat)?.username || chat.deals?.[0]?.item?.name || 'Диалог'
}
function systemChatAvatar(chat: ChatThread) {
  const type = chatType(chat)
  if (isSupportChat(type)) return '/images/avatars/support.png'
  if (isNotificationChat(type)) return '/images/avatars/notifications.png'
}
function chatAvatar(chat: ChatThread) {
  const fallback = systemChatAvatar(chat)
  if (!fallback) return imgSize(peer(chat)?.avatarURL, 80, 80)
  if (!event.value?.chatAvatars) return fallback
  const role = isSupportChat(chatType(chat)) ? 'support' : 'notification'
  return asset(`avatars/${role}/${theme.value}.png`) || fallback
}
let hoverTimer: ReturnType<typeof setTimeout> | undefined
function cancelHover() { clearTimeout(hoverTimer) }
function scheduleHover(id: string) {
  cancelHover()
  hoverTimer = setTimeout(() => inbox.prefetchThread(id), 160)
}
function hoverChat(id: string, event: PointerEvent) {
  if (event.pointerType !== 'touch') scheduleHover(id)
}
onBeforeUnmount(cancelHover)
watch(activeId, cancelHover)
function preview(chat: ChatThread) {
  const item = chat.lastMessage
  if (item?.deletedAt) return 'Сообщение удалено'
  if (!item) return 'Нет сообщений'
  return eventTitle(item, chat) || chatMarkup(item.text || '', 'save').text || (attachments(item).length ? 'Изображение' :
    isSystemChat(chatType(chat)) ? 'Системное сообщение' : 'Обновление по сделке')
}
function attachments(message: ChatMessage) {
  return [...(message.images ?? []), ...(message.file ? [message.file] : [])]
    .filter(image => /^https:\/\//.test(image.url) || (image.previewUrl && /^https:\/\//.test(image.previewUrl)))
    .filter((image, index, list) => list.findIndex(entry => entry.id === image.id || entry.url === image.url) === index)
}
function showImages(images: ChatAttachment[], index: number, event: MouseEvent) {
  if (!images[index]) return
  imageTrigger = event.currentTarget as HTMLElement
  imagePreview.value = { images, index }
  void nextTick(() => imageViewer.value?.focus())
}
function openMessageImage(messageId: string, imageId: string, event: MouseEvent) {
  const media = messages.value.flatMap(message => message.deletedAt ? [] : attachments(message).map(image => ({ messageId: message.id, image })))
  const index = media.findIndex(item => item.messageId === messageId && item.image.id === imageId)
  showImages(media.map(item => item.image), index, event)
}
function openLocalImage(file: File | undefined, event: MouseEvent) {
  const image = file && localImages.get(file)
  if (image) showImages([image], 0, event)
}
function stepImage(direction: number) {
  const preview = imagePreview.value
  if (!preview || !preview.images[preview.index + direction]) return
  imagePreview.value = { ...preview, index: preview.index + direction }
}
function closeImagePreview(restoreFocus = true) {
  imagePreview.value = undefined
  if (restoreFocus && imageTrigger?.isConnected) imageTrigger.focus()
  imageTrigger = undefined
}
watch([activeId, token], () => closeImagePreview(false))
function isOwnMessage(message: ChatMessage) {
  return !!viewer.value && message.user?.id.toLowerCase() === viewer.value.id.toLowerCase()
}
function eventTitle(message: ChatMessage, chat = selected.value) {
  const type = chat ? chatType(chat) : activeType.value
  const label = chatEventLabel(message)
  if (!label || isNotificationChat(type)) return label
  return chatActionTitle(message, viewer.value?.id, { type: type || '', participants: chat?.participants ?? [] }) || label
}
function participantName(user?: ChatParticipant | null) {
  if (!user?.id) return ''
  if (user.id.toLowerCase() === viewer.value?.id.toLowerCase()) return viewer.value?.username || user.username || ''
  const name = user.username?.trim() || selected.value?.participants.find(person => person.id.toLowerCase() === user.id.toLowerCase())?.username || ''
  return supportDisplayName(name)
}
function reassignmentDetail(message: ChatMessage) {
  const assignee = chatTemplateCode(message) === 'CHAT_REASSIGNMENT' ? participantName(message.eventToUser) : ''
  return assignee ? `Специалист ${assignee}` : ''
}
function supportMessageAuthor(message: ChatMessage) {
  if (chatEventLabel(message)) return reassignmentDetail(message)
  if (message.agent || message.user) return participantName(message.agent || message.user)
  return 'Система'
}
function bubbleText(message: ChatMessage) {
  return message.deletedAt ? 'Сообщение удалено' : (eventTitle(message) || message.text || '')
}
function shareBubbleGroup(first?: ChatMessage, second?: ChatMessage) {
  if (!first?.user?.id || !second || first.user.id !== second.user?.id ||
    first.deletedAt || second.deletedAt || chatEventLabel(first) || chatEventLabel(second)) return false
  return Date.parse(second.createdAt) - Date.parse(first.createdAt) <= 5 * 60_000 && day(first.createdAt) === day(second.createdAt)
}
function bubbleClasses(message: ChatMessage, index: number) {
  return {
    own: isOwnMessage(message),
    'bubble-media-only': !bubbleText(message) && attachments(message).length > 0,
    'bubble-joined': shareBubbleGroup(messages.value[index - 1], message),
    'bubble-continues': shareBubbleGroup(message, messages.value[index + 1]) ||
      (index === messages.value.length - 1 && !!groupedPendingImage.value),
    'send-flight-target': message.id === sendFlight.value?.messageId,
  }
}
const visibleChats = computed(() => {
  const term = search.value.toLowerCase()
  return chats.value.filter(chat => (inboxFilter.value !== 'unread' || chat.unreadMessagesCounter > 0) &&
    (!term || `${chatName(chat)} ${preview(chat)}`.toLowerCase().includes(term)))
})
const canPageList = computed(() => !!nextCursor.value && !listBusy.value && !listError.value &&
  !rateLimited.value && connection.value !== 'offline')
const canPageHistory = computed(() => !!olderCursor.value && !historyBusy.value && !threadLoading.value &&
  !threadError.value && !restoringScroll.value && !rateLimited.value && connection.value !== 'offline')
useChatScrollPage(chatList, listEnd, canPageList, '0px 0px 260px 0px', () => loadList(true))
useChatScrollPage(timeline, historyStart, canPageHistory, '160px 0px 0px 0px', () => older())

// Warm the next two pages once the newest messages are already visible.
const prefetchedPages = new Map<string, number>()
watch(token, () => prefetchedPages.clear())
onMounted(() => watch([activeId, olderCursor, historyBusy, threadLoading, rateLimited], ([id, cursor, busy, loading, limited], _, onCleanup) => {
  if (!id || !cursor || busy || loading || limited || document.hidden || !navigator.onLine || (prefetchedPages.get(id) ?? 0) >= 2) return
  const timer = setTimeout(() => {
    if (document.hidden || historyBusy.value || activeId.value !== id || olderCursor.value !== cursor) return
    prefetchedPages.set(id, (prefetchedPages.get(id) ?? 0) + 1)
    if (prefetchedPages.size > 12) prefetchedPages.delete(prefetchedPages.keys().next().value!)
    void older(true)
  }, 450)
  onCleanup(() => clearTimeout(timer))
}, { immediate: true }))

const timeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })
const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' })
function time(value?: string | number) {
  const timestamp = typeof value === 'string' ? Date.parse(value) : value
  return timestamp !== undefined && Number.isFinite(timestamp) ? timeFormat.format(timestamp) : ''
}
function day(value?: string) { return value && Number.isFinite(Date.parse(value)) ? dateFormat.format(new Date(value)) : '' }
function listTime(value?: string) { return day(value) === day(new Date().toISOString()) ? time(value) : day(value) }

function scrollBottom() {
  if (!timeline.value) return
  timeline.value.scrollTop = timeline.value.scrollHeight
  updateScroll()
}
function updateScroll() {
  const el = timeline.value
  if (!el) return
  nearBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight < 72
  if (nearBottom.value) void markVisibleRead()
}
async function markVisibleRead() {
  const chatId = activeId.value
  if (await inbox.markRead() && activeId.value === chatId && nearBottom.value) void markVisibleRead()
}
watch(activeId, () => { nearBottom.value = true; nextTick(scrollBottom) })
watch([() => messages.value.at(-1)?.id, () => outbound.value.length, threadLoading], () => {
  if (nearBottom.value && !restoringScroll.value) nextTick(scrollBottom)
})
watch(() => draft.value.image, () => {
  if (nearBottom.value && !restoringScroll.value) void nextTick(scrollBottom)
})
watch(inbox.activeUnreadCount, () => { if (nearBottom.value && import.meta.client) void markVisibleRead() })

async function older(background = false) {
  const el = timeline.value
  const id = activeId.value
  if (!el || historyBusy.value || restoringScroll.value) return
  let viewport: { height: number; top: number } | undefined
  restoringScroll.value = true
  try {
    await inbox.loadThread(true, () => { viewport = { height: el.scrollHeight, top: el.scrollTop } }, background)
    await nextTick()
    if (viewport && id === activeId.value) {
      el.scrollTop = viewport.top + el.scrollHeight - viewport.height
      updateScroll()
    }
  } finally {
    restoringScroll.value = false
  }
}
function pickImage(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) void setDraftImage(file)
}
function pasteImage(event: ClipboardEvent) {
  const file = Array.from(event.clipboardData?.files ?? []).find(item => item.type.startsWith('image/'))
  if (!file) return
  event.preventDefault()
  void setDraftImage(file)
}
function dragImage(event: DragEvent) {
  if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
}
function dropImage(event: DragEvent) {
  const file = event.dataTransfer?.files[0]
  if (!file) return
  event.preventDefault()
  void setDraftImage(file)
}
function removeDraftImage() {
  draft.value.imageRequest = undefined
  draft.value.image = undefined
  draft.value.error = ''
}
async function setDraftImage(file: File) {
  const chatId = activeId.value
  const current = draft.value
  current.imageRequest = undefined
  if (!/^image\/(?:png|jpeg|webp|gif)$/i.test(file.type) || !file.size || file.size > chatImageLimit) {
    current.error = 'Выберите JPG, PNG, GIF или WebP до 10 МБ'
    return
  }
  current.error = ''
  if (localImages.has(file)) { current.image = file; return }
  const request = Symbol()
  current.imageRequest = request
  const url = URL.createObjectURL(file)
  const image = new Image()
  image.src = url
  try {
    await image.decode()
    if (drafts[chatId] !== current || current.imageRequest !== request) return
    localImages.set(file, { id: crypto.randomUUID(), url, width: image.naturalWidth, height: image.naturalHeight })
    current.image = file
  } catch {
    if (current.imageRequest === request) current.error = 'Не удалось прочитать изображение'
  } finally {
    if (localImages.get(file)?.url !== url) URL.revokeObjectURL(url)
    if (current.imageRequest === request) current.imageRequest = undefined
  }
}
function composerKey(event: KeyboardEvent) {
  if (event.defaultPrevented || event.key !== 'Enter' || event.shiftKey || event.isComposing || matchMedia('(pointer: coarse)').matches) return
  event.preventDefault()
  send()
}
function finishSendFlight() {
  removeSendOverlay?.()
  removeSendOverlay = undefined
  sendFlight.value = undefined
}
watch([activeId, token], finishSendFlight)
onBeforeUnmount(finishSendFlight)

function animateSend(deliveryId: string, origin: { left: number; top: number; width?: number; height?: number }) {
  if (sendFlight.value?.deliveryId !== deliveryId) return
  const target = timeline.value?.querySelector<HTMLElement>(`[data-delivery-id="${deliveryId}"]`)
  const anchor = target?.querySelector<HTMLElement>(origin.width ? '.bubble-images' : '.bubble-content')
  if (!target || !anchor) { finishSendFlight(); return }

  scrollBottom()
  const box = target.getBoundingClientRect()
  const anchorBox = anchor.getBoundingClientRect()
  const background = getComputedStyle(target).backgroundColor
  // The timeline clips its children, so the moving copy sits above both the history and composer.
  const overlay = target.cloneNode(true) as HTMLElement
  overlay.classList.remove('send-flight-target')
  overlay.classList.add('send-flight-overlay')
  overlay.removeAttribute('data-delivery-id')
  overlay.setAttribute('aria-hidden', 'true')
  overlay.inert = true
  Object.assign(overlay.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` })
  document.body.append(overlay)

  const duration = 300
  const scaleX = origin.width ? origin.width / anchorBox.width : 1
  const scaleY = origin.height ? origin.height / anchorBox.height : 1
  const x = origin.left - box.left - (anchorBox.left - box.left) * scaleX
  const y = origin.top - box.top - (anchorBox.top - box.top) * scaleY
  const motion = overlay.animate([
    { transform: `translate3d(${x}px, ${y}px, 0) scale(${scaleX}, ${scaleY})`, backgroundColor: 'transparent' },
    { transform: 'translate3d(0, 0, 0)', backgroundColor: background },
  ], { duration, easing: 'cubic-bezier(.18, .72, .24, 1)', fill: 'both' })
  overlay.querySelector('.bubble-meta')?.animate([{ opacity: 0 }, { opacity: 0, offset: .45 }, { opacity: 1 }], { duration, fill: 'both' })
  removeSendOverlay = () => { motion.onfinish = null; motion.cancel(); overlay.remove() }
  motion.onfinish = () => {
    if (sendFlight.value?.deliveryId === deliveryId) finishSendFlight()
  }
}

function send() {
  if (!canSend.value) return
  const image = draft.value.image
  const local = image && localImages.get(image)
  const entry: ChatDelivery = {
    id: crypto.randomUUID(), chatId: activeId.value, at: Date.now(),
    text: draftMessage.value.text.trim() ? draftMessage.value.html : '', image, state: 'sending',
    imageDimensions: local ? { width: local.width, height: local.height } : undefined,
  }
  finishSendFlight()
  const source = entry.text ? composerText.value?.getElement() : composerImage.value
  let origin: { left: number; top: number; width?: number; height?: number } | undefined
  if (source && typeof source.animate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const box = source.getBoundingClientRect()
    const style = getComputedStyle(source)
    origin = { left: box.left + parseFloat(style.paddingLeft), top: box.top + parseFloat(style.paddingTop),
      width: entry.text ? undefined : box.width, height: entry.text ? undefined : box.height }
    sendFlight.value = { deliveryId: entry.id, image: entry.image }
  }
  drafts[activeId.value] = { text: '' }
  nearBottom.value = true
  const delivery = deliver(entry)
  if (origin) {
    const start = origin
    void nextTick(() => animateSend(entry.id, start))
  }
  void delivery.then((messageId) => {
    if (sendFlight.value?.deliveryId !== entry.id) return
    if (messageId) sendFlight.value = { ...sendFlight.value, messageId }
    else finishSendFlight()
  })
}
function recover(entry: ChatDelivery) {
  if (entry.state === 'failed') {
    if (draft.value.text || draft.value.image) {
      draft.value.error = 'Сначала освободите поле сообщения'
      return
    }
    drafts[entry.chatId] = { text: entry.text, image: entry.image }
  }
  inbox.dismissDelivery(entry.id)
}
</script>

<style scoped>
.chat-workspace { display: grid; grid-template-columns: clamp(300px, 30vw, 398px) minmax(0, 1fr); width: 100%; max-width: 1560px; height: 100%; min-height: 0; margin-inline: auto; }
.inbox, .thread { min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.inbox { border-right: 1px solid var(--divider); }
.inbox-head, .thread-head { display: flex; align-items: center; gap: 12px; min-height: 62px; padding: 8px 20px; }
.thread-head { border-bottom: 1px solid var(--divider); }
.inbox-head h1 { margin: 0; font-size: 22px; line-height: 28px; }
.thread-head h2 { margin: 0; font-size: 17px; line-height: 24px; }
.inbox-tools { padding: 0 20px 10px; }
.inbox-search { display: flex; min-width: 0; align-items: center; gap: 8px; height: 42px; padding: 0 12px; border-radius: 8px; color: var(--text-tertiary); background: var(--bg-tertiary); }
.inbox-search input { width: 100%; min-width: 0; color: var(--text-primary); background: transparent; border: 0; outline: 0; font-size: 15px; }
.inbox-filters { display: flex; gap: 6px; margin-top: 10px; overflow-x: auto; scrollbar-width: none; }
.inbox-filters button { flex: none; padding: 6px 12px; border-radius: 999px; color: var(--text-secondary); font-size: 13px; white-space: nowrap; }
.inbox-filters button[aria-pressed=true] { color: var(--text-primary); background: var(--bg-tertiary); }
.inbox-list, .timeline { flex: 1 1 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.inbox-list { padding: 2px 8px 8px; }
.inbox-chat { display: flex; align-items: center; gap: 12px; padding: 10px 12px; min-height: 64px; border-radius: 8px; }
.inbox-chat:hover { background: var(--bg-secondary); }
.inbox-chat.selected { background: var(--bg-tertiary); }
.inbox-chat-copy { display: grid; flex: 1; min-width: 0; gap: 3px; }
.inbox-row { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 6px; font-size: 13px; color: var(--text-secondary); }
.inbox-row strong { color: var(--text-primary); font-size: 14px; }
.inbox-row time { flex: none; font-size: 11px; }
.inbox-unread { display: grid; flex: none; place-items: center; min-width: 20px; height: 20px; padding-inline: 5px; border-radius: 999px; background: var(--btn); color: white; font-size: 12px; font-weight: 700; }
.chat-scroll-edge { height: 1px; flex: none; }
.inbox-empty, .thread-empty { text-align: center; padding: 32px 18px; color: var(--text-secondary); font-size: 14px; }
.skeleton-face { flex: 0 0 40px; width: 40px; height: 40px; border-radius: 50%; }
.skeleton-name, .skeleton-line { height: 10px; width: 70%; }
.skeleton-name { width: 40%; }
.thread { position: relative; }
.thread-title { flex: 1; min-width: 0; }
.thread-title:has(.skeleton) { display: grid; gap: 6px; }
.thread-avatar { display: grid; flex: none; position: relative; }
.thread-online { position: absolute; right: 0; bottom: 0; width: 12px; height: 12px; border: 2px solid var(--bg-primary); border-radius: 50%; background: var(--green); }
.thread-item { flex: none; display: grid; place-items: center; width: 48px; height: 36px; overflow: hidden; border-radius: 8px; color: var(--text-secondary); background: var(--bg-secondary); }
.thread-item img { width: 100%; height: 100%; object-fit: cover; }
.thread-status { display: block; width: fit-content; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; line-height: 17px; color: var(--text-secondary); }
.thread-status-blue { color: var(--brand); }
.thread-status-red { color: var(--red); }
.thread-history {
  --wallpaper-height: max(560px, 100svh);
  position: relative;
  isolation: isolate;
  display: flex;
  flex: 1 1 0;
  min-height: 0;
  background: #171922;
}
.thread-history::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(145deg, #5c73ae, #76579a 48%, #a4788d) center top / 100% var(--wallpaper-height);
  mask: url('/images/chat-wallpaper/pattern.svg') center top / auto var(--wallpaper-height) repeat;
  opacity: .43;
}
html.light .thread-history { background: linear-gradient(125deg, #e1e9be, #bfd7b5 57%, #d7e5cd) center top / 100% var(--wallpaper-height); }
html.light .thread-history::before { background: #48714e; opacity: .28; }
.timeline { display: flex; flex-direction: column; gap: 8px; padding: 18px max(20px, calc((100% - 870px) / 2)); overflow-anchor: none; }
.timeline:has(.bubble) { justify-content: safe flex-end; }
.thread-day, .thread-event { align-self: center; color: var(--text-primary); background: color-mix(in srgb, var(--bg-primary) 88%, transparent); border-radius: 8px; font-size: 12px; padding: 3px 8px; text-align: center; }
.thread-day { margin: 10px 0 4px; }
.thread-event { display: grid; gap: 3px; justify-items: center; line-height: 1.7; }
.thread-event strong { font-size: 14px; }
.support-event { --chat-event-note-color: #c1c7d6; }
html.light .support-event { --chat-event-note-color: #36493d; }
.bubble {
  --bubble-fill: #252a37;
  --bubble-meta-color: #b0b8c9;
  --bubble-top-edge: 14px;
  position: relative;
  flex-shrink: 0;
  align-self: flex-start;
  max-width: min(82%, 560px);
  padding: 6px 10px 5px;
  border-radius: var(--bubble-top-edge) 14px 14px 5px;
  background-color: var(--bubble-fill);
  box-shadow: 0 1px 2px #12142224;
  font-family: var(--chat-message-font);
  font-size: 16px;
  line-height: 1.375;
}
.bubble.own {
  --bubble-fill: #2b4369;
  --bubble-meta-color: #bbcef4;
  --bubble-error-color: #ffb0bf;
  align-self: flex-end;
  border-radius: 14px var(--bubble-top-edge) 5px 14px;
}
html.light .bubble { --bubble-fill: #fff; --bubble-meta-color: #566174; }
html.light .bubble.own { --bubble-fill: #e0ecff; --bubble-meta-color: #38527d; --bubble-error-color: #9c2140; }
.bubble-joined { --bubble-top-edge: 5px; margin-block-start: -4px; }
.bubble:not(.bubble-continues)::after {
  content: '';
  position: absolute;
  inset-inline-start: -6px;
  inset-block-end: 0;
  width: 10px;
  height: 11px;
  background-color: inherit;
  clip-path: path('M 10 0 V 11 H 0 C 4.5 9.5 6 6 6 2 V 0 Z');
  pointer-events: none;
}
.bubble.own::after { inset-inline: auto -6px; transform: scaleX(-1); }
.bubble.send-flight-target { opacity: 0; }
.bubble.send-flight-overlay { position: fixed; z-index: 80; max-width: none; pointer-events: none; transform-origin: top left; }
.bubble-text { display: flow-root; overflow-wrap: anywhere; }
.bubble-author { display: block; margin-block-end: 2px; color: var(--bubble-meta-color); font-size: 12px; font-weight: 650; line-height: 16px; overflow-wrap: anywhere; }
.bubble-media-only .bubble-author { margin: 3px 8px 4px; }
.bubble-content { white-space: pre-wrap; }
.bubble-content :deep(a) { color: #adcaff; text-decoration: underline; text-underline-offset: 2px; }
html.light .bubble-content :deep(a) { color: #174bb8; }
.bubble-content :deep(ul), .bubble-content :deep(ol) { margin-block: 2px; padding-inline-start: 24px; }
.bubble-content :deep(ul) { list-style: disc; }
.bubble-content :deep(ol) { list-style: decimal; }
.bubble-deleted { color: var(--bubble-meta-color); font-style: italic; }
.bubble-meta {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 4px;
  min-height: 14px;
  margin-block-start: 2px;
  color: var(--bubble-meta-color);
  font-size: 11px;
  font-style: normal;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  white-space: nowrap;
}
.bubble-status { display: inline-flex; }
.bubble-status .icon + .icon { margin-inline-start: -9px; }
.bubble-images { display: flex; flex-wrap: wrap; gap: 4px; }
.bubble-images button {
  position: relative;
  width: var(--chat-image-width, 320px);
  min-width: 0;
  max-width: 100%;
  aspect-ratio: var(--chat-image-ratio, 4 / 3);
  border-radius: 10px;
}
.bubble-images .chat-picture { position: absolute; inset: 0; }
.bubble-album { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); width: 360px; max-width: 100%; }
.bubble-album button { width: 100%; aspect-ratio: 4 / 3; }
.bubble:not(.bubble-media-only) .bubble-images { margin-block-end: 5px; }
.bubble-media-only { min-width: 82px; min-height: 34px; padding: 2px; }
.bubble-media-only .bubble-text { position: absolute; inset: auto 7px 6px auto; pointer-events: none; }
.bubble-media-only .bubble-meta { margin: 0; padding: 4px 6px; border-radius: 999px; background: #101623cf; color: #fff; }
.bubble-failed .bubble-meta > .icon { color: var(--bubble-error-color); }
.delivery-error { margin-top: 5px; font-size: 12px; color: var(--bubble-error-color); }
.delivery-error > div { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 3px; }
.delivery-error button { color: var(--bubble-meta-color); text-decoration: underline; text-underline-offset: 2px; }
.composer { flex: none; padding: 12px max(20px, calc((100% - 870px) / 2)) 15px; border-top: 1px solid var(--divider); }
.composer-row { display: flex; align-items: center; gap: 8px; }
.composer-field { display: flex; flex: 1; align-items: flex-end; min-width: 0; border-radius: 8px; background: var(--bg-secondary); }
.composer-editor { flex: 1; min-width: 0; }
.composer-editor :deep(.description-editable) { overscroll-behavior: contain; }
.template-button { margin-right: 4px; }
.chat-icon, .send-message { display: grid; flex: none; width: 40px; height: 40px; place-items: center; border-radius: 8px; }
.chat-icon { color: var(--text-secondary); }
.attach { cursor: pointer; }
.attach:focus-within, .chat-icon:hover { background: var(--bg-tertiary); color: var(--brand); }
.send-message { width: 32px; height: 32px; border-radius: 50%; background: var(--btn); color: white; }
.send-message:hover:not(:disabled) { background: var(--btn-hover); }
.send-message:disabled { background: var(--btn-disabled); color: var(--btn-disabled-text); }
.draft-image { display: flex; align-items: center; gap: 8px; min-width: 0; margin-bottom: 8px; font-size: 13px; }
.draft-thumbnail { flex: none; width: 48px; height: 44px; border-radius: 8px; }
.draft-image .truncate { flex: 1; }
.draft-remove { display: grid; flex: none; width: 36px; height: 36px; place-items: center; border-radius: 8px; color: var(--text-secondary); }
.draft-remove:hover { background: var(--bg-tertiary); }
.draft-error, .composer-closed { color: var(--text-secondary); font-size: 13px; }
.draft-error { color: var(--red); }
.thread-back { display: none; }
.thread-placeholder { display: grid; place-items: center; text-align: center; color: var(--text-secondary); }
.thread-placeholder .icon { margin: 0 auto 10px; }
.thread-placeholder p { margin-top: 6px; font-size: 14px; }
.timeline-skeleton { display: grid; gap: 12px; }
.timeline-skeleton span { height: 42px; width: 44%; }
.timeline-skeleton span:nth-child(even) { justify-self: end; width: 35%; }
.timeline-initial { flex: none; margin-top: auto; }
.timeline-initial span:nth-child(3) { width: 28%; }
.timeline-initial span:nth-child(4) { width: 54%; }
.composer-skeleton span:first-child { flex: 1; height: 40px; }
.composer-skeleton span:last-child { flex: 0 0 32px; height: 32px; border-radius: 50%; }
.timeline-more { flex: none; }
.history-retry { align-self: center; padding: 4px 8px; font-size: 13px; }
.image-viewer { display: grid; gap: 8px; width: 100%; }
.image-viewer:focus { outline: none; }
.image-preview { height: min(42dvh, 340px); border-radius: 10px; background: #101318; }
.image-viewer-controls { display: flex; justify-content: center; align-items: center; gap: 12px; font-size: 13px; }
.image-viewer-controls button:disabled { opacity: .35; cursor: default; }
@media (min-width: 1024px) { .chat-workspace { padding-inline: 8px 20px; } }
@media (min-width: 720px) {
  .inbox-unread { min-width: 24px; height: 24px; font-size: 14px; }
  .bubble { font-size: 17px; }
  .composer-row { gap: 12px; }
  .composer-field { border-radius: 12px; }
  .composer-field .attach { height: 52px; }
  .send-message { width: 40px; height: 40px; }
  .composer-skeleton span:first-child { height: 52px; }
  .composer-skeleton span:last-child { flex-basis: 40px; height: 40px; }
}
@media (max-width: 1023px) {
  .chat-workspace { display: block; }
  .inbox, .thread { height: 100%; border: 0; }
  .thread-placeholder, .has-thread .inbox { display: none; }
  .thread-back { display: grid; width: 32px; }
  .inbox-head, .thread-head { padding: 8px 12px; min-height: 56px; gap: 8px; }
  .inbox-head { padding-inline: 16px; }
  .thread-head { padding-block: 7px; }
  .inbox-tools { padding-inline: 16px; }
  .timeline { padding: 12px; }
  .composer { padding: 8px 10px max(8px, env(safe-area-inset-bottom)); }
}
</style>
