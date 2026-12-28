export async function removeOldOfflineSupport(): Promise<void> {
  const base = new URL(import.meta.env.BASE_URL, window.location.origin)
  let removed = false
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations()
    for (const registration of registrations) {
      if (registration.scope !== base.href) continue
      const workers = [registration.active, registration.waiting, registration.installing]
      if (!workers.some(worker => worker?.scriptURL === new URL('sw.js', base).href)) continue
      if (!await registration.unregister()) throw new Error('Could not unregister the old offline worker.')
      removed = true
    }
  }
  if ('caches' in window) {
    const names = await caches.keys()
    const suffix = `-${base.href}`
    for (const name of names) {
      if (name.startsWith('workbox-precache-') && name.endsWith(suffix)) {
        if (!await caches.delete(name)) throw new Error('Could not delete the old offline cache.')
      }
    }
  }
  if (removed && navigator.serviceWorker.controller) window.location.reload()
}
