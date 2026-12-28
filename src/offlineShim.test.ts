import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

it('updates an old worker, clears only its cache, unregisters, and reloads clients', async () => {
  const handlers: Record<string, (event: { waitUntil: (promise: Promise<unknown>) => void }) => void> = {}
  const skipWaiting = vi.fn(async () => {})
  const unregister = vi.fn(async () => true)
  const navigate = vi.fn(async () => {})
  const otherNavigate = vi.fn(async () => {})
  const deleteCache = vi.fn(async () => true)
  const scope = 'https://example.com/scene-ster/'
  const self = {
    addEventListener: (name: string, handler: typeof handlers[string]) => { handlers[name] = handler },
    skipWaiting, registration: { scope, unregister },
    clients: { matchAll: async () => [{ url: `${scope}#config`, navigate }, { url: 'https://example.com/other/', navigate: otherNavigate }] },
  }
  const caches = { keys: async () => [`workbox-precache-v2-${scope}`, 'unrelated'], delete: deleteCache }
  runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), { self, caches, Promise })
  let task: Promise<unknown> = Promise.resolve()
  handlers.install({ waitUntil: value => { task = value } })
  await task
  expect(skipWaiting).toHaveBeenCalledOnce()
  handlers.activate({ waitUntil: value => { task = value } })
  await task
  expect(deleteCache).toHaveBeenCalledExactlyOnceWith(`workbox-precache-v2-${scope}`)
  expect(unregister).toHaveBeenCalledOnce()
  expect(navigate).toHaveBeenCalledExactlyOnceWith(`${scope}#config`)
  expect(otherNavigate).not.toHaveBeenCalled()
})
