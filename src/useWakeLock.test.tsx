// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useWakeLock } from './useWakeLock'

function Harness({ active }: { active: boolean }) {
  const message = useWakeLock(active)
  return <p>{message}</p>
}

afterEach(() => {
  cleanup()
  Reflect.deleteProperty(navigator, 'wakeLock')
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  vi.restoreAllMocks()
})

it('holds the lock while active, reacquires on visibility, and releases on exit', async () => {
  const release = vi.fn(async () => {})
  const request = vi.fn(async () => ({ release, addEventListener: vi.fn() }))
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
  const { rerender } = render(<Harness active />)
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1))
  Object.defineProperty(document, 'hidden', { configurable: true, value: true })
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  expect(release).toHaveBeenCalledTimes(1)
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2))
  rerender(<Harness active={false} />)
  await waitFor(() => expect(release).toHaveBeenCalledTimes(2))
})

it('explains failures and leaves playback usable', async () => {
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: vi.fn().mockRejectedValue(new Error('denied')) } })
  render(<Harness active />)
  expect(await screen.findByText(/keep your phone awake manually/i)).toBeTruthy()
})
