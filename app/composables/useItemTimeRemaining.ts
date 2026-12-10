import type { Ref } from 'vue'

let timer: ReturnType<typeof setInterval> | undefined
let subscribers = 0

export function useItemTimeRemaining(expiration: Ref<string | null | undefined>) {
  const now = useState('listing-clock', () => Date.now())
  const deadline = computed(() => expiration.value ? Date.parse(expiration.value) : NaN)
  const active = computed(() => deadline.value > now.value)

  onMounted(() => watch(active, (enabled, _, onCleanup) => {
    if (!enabled) return
    subscribers++
    if (subscribers === 1) {
      now.value = Date.now()
      timer = setInterval(() => { now.value = Date.now() }, 1000)
    }
    onCleanup(() => {
      if (--subscribers === 0) clearInterval(timer)
    })
  }, { immediate: true }))

  return computed(() => {
    if (!active.value) return ''
    const total = Math.ceil((deadline.value - now.value) / 1000)
    const days = Math.floor(total / 86400)
    const hours = Math.floor(total / 3600) % 24
    const minutes = Math.floor(total / 60) % 60
    const seconds = total % 60
    const parts = [
      days && `${days} дн.`,
      hours && `${hours} ч.`,
      !days && minutes && `${minutes} мин.`,
      !days && !hours && seconds && `${seconds} с.`,
    ]
    return parts.filter(Boolean).join(' ')
  })
}
