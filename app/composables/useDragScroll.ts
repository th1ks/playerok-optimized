/**
 * Mouse drag-to-scroll for horizontal scrollers (touch already scrolls natively).
 * While dragging, scroll-snap is switched off; on release the list either glides on with
 * the pointer's velocity or snaps to the target given by `snap`. A drag never fires a click.
 */
export function useDragScroll(el: Ref<HTMLElement | null>, opts: { snap?: (left: number, velocity: number) => number; onEnd?: () => void } = {}) {
  let down = false
  let moved = false
  let startX = 0
  let startLeft = 0
  let lastX = 0
  let lastT = 0
  let velocity = 0 // px per ms, pointer direction
  let suppressClick = false
  let settleTimer: ReturnType<typeof setTimeout> | undefined
  const dragging = ref(false)

  function onPointerdown(e: PointerEvent) {
    const n = el.value
    if (!n || e.pointerType !== 'mouse' || e.button !== 0) return
    down = true; moved = false
    startX = lastX = e.clientX
    startLeft = n.scrollLeft
    lastT = performance.now()
    velocity = 0
  }
  function onPointermove(e: PointerEvent) {
    const n = el.value
    if (!down || !n) return
    const dx = e.clientX - startX
    if (!moved) {
      if (Math.abs(dx) < 5) return
      moved = true
      dragging.value = true
      clearTimeout(settleTimer)
      n.setPointerCapture?.(e.pointerId)
    }
    n.scrollLeft = startLeft - dx
    const t = performance.now()
    const dt = t - lastT
    if (dt > 0) velocity = velocity * 0.6 + ((e.clientX - lastX) / dt) * 0.4
    lastX = e.clientX; lastT = t
  }
  function onPointerup(e: PointerEvent) {
    const n = el.value
    if (!down || !n) return
    down = false
    if (!moved) return
    suppressClick = true
    n.releasePointerCapture?.(e.pointerId)
    // stale velocity if the pointer rested before release
    if (performance.now() - lastT > 80) velocity = 0
    const target = opts.snap ? opts.snap(n.scrollLeft, velocity) : n.scrollLeft - velocity * 280
    n.scrollTo({ left: target, behavior: 'smooth' })
    clearTimeout(settleTimer)
    settleTimer = setTimeout(() => { dragging.value = false; opts.onEnd?.() }, 420)
  }
  function onClickCapture(e: MouseEvent) {
    if (!suppressClick) return
    suppressClick = false
    e.preventDefault(); e.stopPropagation()
  }
  onBeforeUnmount(() => clearTimeout(settleTimer))

  /** spread on the scroller element */
  const handlers = {
    onPointerdown, onPointermove, onPointerup, onPointercancel: onPointerup,
    onClickCapture,
    onDragstart: (e: DragEvent) => e.preventDefault(),
  }
  return { dragging, handlers }
}
