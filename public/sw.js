self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    const suffix = `-${self.registration.scope}`
    await Promise.all(names.filter(name => name.startsWith('workbox-precache-') && name.endsWith(suffix)).map(async name => {
      if (!await caches.delete(name)) throw new Error('Could not delete the old offline cache.')
    }))
    if (!await self.registration.unregister()) throw new Error('Could not unregister the old offline worker.')
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    await Promise.all(clients.filter(client => client.url.startsWith(self.registration.scope)).map(client => client.navigate(client.url)))
  })())
})
