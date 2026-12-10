import { relistStore } from '../utils/relistStore'
import { checkRelist } from '../utils/relistWorker'

export default defineNitroPlugin(app => {
  let running = false
  let stopped = false
  async function tick() {
    if (running || stopped) return
    running = true
    try {
      const store = relistStore()
      for (let count = 0; count < 10 && !stopped; count++) {
        const rule = store.claim(Date.now())
        if (!rule) break
        await checkRelist(store, rule)
      }
    } catch { console.error('[relisting] Unable to process the listing queue') }
    finally { running = false }
  }
  const timer = setInterval(tick, 5000)
  timer.unref()
  app.hooks.hook('close', () => { stopped = true; clearInterval(timer) })
})
