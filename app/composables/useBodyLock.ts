/**
 * Freezes page scrolling while overlays are open. The body is pinned with position:fixed
 * (scrollbar track stays, nothing shifts) and restored when the last overlay closes.
 */
let depth = 0
let savedY = 0

export function useBodyLock() {
  let held = false
  function lock() {
    if (!import.meta.client || held) return
    held = true
    if (depth++ > 0) return
    savedY = window.scrollY
    const b = document.body.style
    b.position = 'fixed'; b.top = -savedY + 'px'; b.left = '0'; b.right = '0'; b.width = '100%'
  }
  function unlock() {
    if (!import.meta.client || !held) return
    held = false
    if (--depth > 0) return
    depth = 0
    const b = document.body.style
    b.position = ''; b.top = ''; b.left = ''; b.right = ''; b.width = ''
    window.scrollTo(0, savedY)
  }
  onBeforeUnmount(unlock)
  return { lock, unlock }
}
