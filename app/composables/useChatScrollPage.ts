import type { Ref } from 'vue'

export function useChatScrollPage(
  root: Ref<HTMLElement | undefined>,
  edge: Ref<HTMLElement | undefined>,
  enabled: Ref<boolean>,
  margin: string,
  load: () => void | Promise<void>,
) {
  let observer: IntersectionObserver | undefined

  onMounted(() => {
    watch([root, edge, enabled], ([container, sentinel, ready]) => {
      observer?.disconnect()
      if (!container || !sentinel || !ready) return
      const current = new IntersectionObserver(([entry]) => {
        if (observer === current && entry?.isIntersecting && enabled.value && container.clientHeight) void load()
      }, { root: container, rootMargin: margin })
      observer = current
      current.observe(sentinel)
    }, { immediate: true, flush: 'post' })
  })

  onBeforeUnmount(() => observer?.disconnect())
}
