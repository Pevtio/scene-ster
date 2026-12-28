// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear() })

it.each([429, 503])('backs off on %i and caches successful MusicBrainz results', async status => {
  vi.useFakeTimers()
  vi.resetModules()
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_name: string, callback: () => Promise<unknown>) => callback() } })
  const times: number[] = []
  const fetchMock = vi.fn(async () => {
    times.push(Date.now())
    return times.length === 1
      ? new Response('', { status })
      : new Response(JSON.stringify({ recordings: [] }), { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  const { lookupYears } = await import('./metadata')
  const result = lookupYears('Artist', 'Title', () => true)
  await vi.advanceTimersByTimeAsync(5000)
  expect(await result).toEqual([])
  expect(times).toHaveLength(2)
  expect(times[1] - times[0]).toBeGreaterThanOrEqual(2000)
  expect(await lookupYears('Artist', 'Title', () => true)).toEqual([])
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('serializes different requests at least one second apart', async () => {
  vi.useFakeTimers()
  vi.resetModules()
  let chain: Promise<unknown> = Promise.resolve()
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_name: string, callback: () => Promise<unknown>) => {
    const result = chain.then(callback)
    chain = result.catch(() => undefined)
    return result
  } } })
  const times: number[] = []
  vi.stubGlobal('fetch', vi.fn(async () => {
    times.push(Date.now())
    return new Response(JSON.stringify({ recordings: [] }), { status: 200 })
  }))
  const { lookupYears } = await import('./metadata')
  const first = lookupYears('Artist', 'One', () => true)
  const second = lookupYears('Artist', 'Two', () => true)
  await vi.advanceTimersByTimeAsync(3000)
  await Promise.all([first, second])
  expect(times).toHaveLength(2)
  expect(times[1] - times[0]).toBeGreaterThanOrEqual(1000)
})

it('does not request MusicBrainz when lookups are disabled', async () => {
  vi.resetModules()
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  const { lookupYears } = await import('./metadata')
  await expect(lookupYears('Artist', 'Title', () => false)).rejects.toThrow('disabled')
  expect(fetchMock).not.toHaveBeenCalled()
})
