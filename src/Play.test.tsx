// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Play from './Play'
import Player from './Player'
import type { ParsedSongUrl } from './songUrl'

const camera = vi.hoisted(() => ({
  decode: (_result: { data: string }) => {},
  start: vi.fn(() => Promise.resolve()),
  stop: vi.fn(),
  destroy: vi.fn(),
}))
vi.mock('qr-scanner', () => ({
  default: class {
    constructor(_video: HTMLVideoElement, decode: (result: { data: string }) => void) { camera.decode = decode }
    start = camera.start
    stop = camera.stop
    destroy = camera.destroy
  },
}))

function Harness() {
  const [song, setSong] = useState<ParsedSongUrl | null>(null)
  return <Play song={song} setSong={setSong} />
}
beforeEach(() => { vi.clearAllMocks(); camera.start.mockResolvedValue(undefined) })
afterEach(cleanup)

it('keeps scanning invalid cards, then plays a valid card and scans again', async () => {
  render(<Harness />)
  fireEvent.click(screen.getByRole('button', { name: 'Scan card' }))
  await waitFor(() => expect(camera.start).toHaveBeenCalled())
  camera.decode({ data: 'not a song' })
  expect(await screen.findByText(/not a supported song/i)).toBeTruthy()
  camera.decode({ data: 'https://youtu.be/example' })
  expect(await screen.findByTitle('YouTube player')).toBeTruthy()
  expect(camera.stop).toHaveBeenCalled()
  expect(screen.getByRole('link', { name: 'Open in YouTube' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Scan next card' }))
  expect(screen.queryByTitle('YouTube player')).toBeNull()
})

it('stops the camera when hidden or unmounted', async () => {
  const { unmount } = render(<Harness />)
  fireEvent.click(screen.getByRole('button', { name: 'Scan card' }))
  await waitFor(() => expect(camera.start).toHaveBeenCalled())
  Object.defineProperty(document, 'hidden', { configurable: true, value: true })
  fireEvent(document, new Event('visibilitychange'))
  expect(camera.stop).toHaveBeenCalled()
  expect(await screen.findByText(/camera stopped/i)).toBeTruthy()
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  unmount()
  expect(camera.destroy).toHaveBeenCalled()
})

it('explains camera permission errors', async () => {
  camera.start.mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'))
  render(<Harness />)
  fireEvent.click(screen.getByRole('button', { name: 'Scan card' }))
  expect(await screen.findByText(/permission was denied/i)).toBeTruthy()
})

it('explains missing cameras', async () => {
  camera.start.mockRejectedValueOnce(new DOMException('Missing', 'NotFoundError'))
  render(<Harness />)
  fireEvent.click(screen.getByRole('button', { name: 'Scan card' }))
  expect(await screen.findByText(/no camera was found/i)).toBeTruthy()
})

it('uses only a link for Spotify and only embeds Bandcamp when an ID exists', () => {
  const { rerender } = render(<Player song={{ source: 'spotify', canonicalUrl: 'https://open.spotify.com/track/abc' }} />)
  expect(screen.getByRole('link', { name: 'Open in Spotify' })).toBeTruthy()
  expect(document.querySelector('iframe')).toBeNull()
  rerender(<Player song={{ source: 'bandcamp', canonicalUrl: 'https://artist.bandcamp.com/track/song' }} />)
  expect(screen.getByRole('link', { name: 'Open in Bandcamp' })).toBeTruthy()
  expect(document.querySelector('iframe')).toBeNull()
  rerender(<Player song={{ source: 'bandcamp', canonicalUrl: 'https://artist.bandcamp.com/track/song', bandcampId: '123' }} />)
  expect(screen.getByTitle('Bandcamp player').getAttribute('src')).toContain('/track=123/')
})
