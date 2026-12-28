// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import type { YouTubeApi } from './youtubeApi'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  delete window.YT
  delete window.onYouTubeIframeAPIReady
  document.querySelectorAll('script[src="https://www.youtube.com/iframe_api"]').forEach(script => script.remove())
})

it('loads the API once for concurrent callers and preserves an existing callback', async () => {
  vi.resetModules()
  const { loadYouTubeApi } = await import('./youtubeApi')
  const previous = vi.fn()
  window.onYouTubeIframeAPIReady = previous
  const first = loadYouTubeApi()
  const second = loadYouTubeApi()
  expect(document.querySelectorAll('script[src="https://www.youtube.com/iframe_api"]')).toHaveLength(1)
  const api: YouTubeApi = { Player: class {
    loadVideoById = vi.fn()
    stopVideo = vi.fn()
    destroy = vi.fn()
    getIframe = () => document.createElement('iframe')
  } }
  window.YT = api
  window.onYouTubeIframeAPIReady?.()
  await expect(first).resolves.toBe(api)
  await expect(second).resolves.toBe(api)
  expect(previous).toHaveBeenCalledOnce()
  expect(window.onYouTubeIframeAPIReady).toBe(previous)
})

it('reports script failure and allows a later retry', async () => {
  vi.resetModules()
  const { loadYouTubeApi } = await import('./youtubeApi')
  const first = loadYouTubeApi()
  document.querySelector('script[src="https://www.youtube.com/iframe_api"]')!.dispatchEvent(new Event('error'))
  await expect(first).rejects.toThrow('could not load')
  expect(document.querySelector('script[src="https://www.youtube.com/iframe_api"]')).toBeNull()
  const second = loadYouTubeApi()
  document.querySelector('script[src="https://www.youtube.com/iframe_api"]')!.dispatchEvent(new Event('error'))
  await expect(second).rejects.toThrow('could not load')
})

it('reports a timeout if the API never becomes ready', async () => {
  vi.resetModules()
  vi.useFakeTimers()
  const { loadYouTubeApi } = await import('./youtubeApi')
  const request = loadYouTubeApi()
  const rejection = expect(request).rejects.toThrow('could not load')
  await vi.advanceTimersByTimeAsync(15000)
  await rejection
  expect(document.querySelector('script[src="https://www.youtube.com/iframe_api"]')).toBeNull()
})
