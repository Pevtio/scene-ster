// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { removeOldOfflineSupport } from './removeOffline'

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear() })

it('removes only this app’s old worker and Workbox precache, preserving saved games and other apps', async () => {
  const unregister = vi.fn(async () => true)
  const otherUnregister = vi.fn(async () => true)
  const scope = new URL(import.meta.env.BASE_URL, window.location.origin).href
  const ownCache = `workbox-precache-v2-${scope}`
  const del = vi.fn(async () => true)
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: {
    controller: null,
    getRegistrations: async () => [
      { scope, active: { scriptURL: `${scope}sw.js` }, unregister },
      { scope: `${scope}other/`, active: { scriptURL: `${scope}other/sw.js` }, unregister: otherUnregister },
    ],
  } })
  vi.stubGlobal('caches', { keys: async () => [ownCache, 'workbox-precache-v2-https://elsewhere/', 'unrelated'], delete: del })
  localStorage.setItem('scene-ster-library-v2', 'saved games')
  await removeOldOfflineSupport()
  expect(unregister).toHaveBeenCalledOnce()
  expect(otherUnregister).not.toHaveBeenCalled()
  expect(del).toHaveBeenCalledExactlyOnceWith(ownCache)
  expect(localStorage.getItem('scene-ster-library-v2')).toBe('saved games')
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

it('surfaces failures to unregister the old worker', async () => {
  const scope = new URL(import.meta.env.BASE_URL, window.location.origin).href
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: {
    getRegistrations: async () => [{ scope, active: { scriptURL: `${scope}sw.js` }, unregister: async () => false }],
  } })
  await expect(removeOldOfflineSupport()).rejects.toThrow('unregister')
  Reflect.deleteProperty(navigator, 'serviceWorker')
})
