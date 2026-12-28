// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Play from './Play'
import type { ParsedSongUrl } from './songUrl'
import type { YouTubeApi, YouTubePlayer } from './youtubeApi'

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

const youtube = vi.hoisted(() => ({
  loadApi: vi.fn(),
  loadVideo: vi.fn(),
  stop: vi.fn(),
  destroy: vi.fn(),
  created: vi.fn(),
  events: null as null | {
    onReady: (event: { target: YouTubePlayer }) => void
    onStateChange: (event: { data: number }) => void
    onError: (event: { data: number }) => void
  },
  player: null as YouTubePlayer | null,
}))
vi.mock('./youtubeApi', () => ({ loadYouTubeApi: youtube.loadApi }))

class MockYouTubePlayer implements YouTubePlayer {
  iframe: HTMLIFrameElement
  constructor(element: HTMLElement, options: ConstructorParameters<YouTubeApi['Player']>[1]) {
    this.iframe = document.createElement('iframe')
    element.replaceWith(this.iframe)
    youtube.events = options.events
    youtube.player = this
    youtube.created()
  }
  loadVideoById = youtube.loadVideo
  stopVideo = youtube.stop
  destroy = youtube.destroy
  getIframe = () => this.iframe
}

function Harness() {
  const [song, setSong] = useState<ParsedSongUrl | null>(null)
  return <Play song={song} setSong={setSong} />
}

async function start() {
  render(<Harness />)
  fireEvent.click(screen.getByRole('button', { name: 'Scan card' }))
  await waitFor(() => expect(youtube.created).toHaveBeenCalledTimes(1))
  act(() => youtube.events!.onReady({ target: youtube.player! }))
  await waitFor(() => expect(camera.start).toHaveBeenCalled())
}

beforeEach(() => {
  vi.clearAllMocks()
  camera.start.mockResolvedValue(undefined)
  youtube.loadApi.mockResolvedValue({ Player: MockYouTubePlayer })
  youtube.events = null
  youtube.player = null
})
afterEach(() => { cleanup(); vi.useRealTimers() })

it('creates one visible player, loads videos and stops before the next scan', async () => {
  await start()
  const iframe = screen.getByTitle('YouTube player')
  expect(iframe.getAttribute('allow')).toContain('autoplay')
  camera.decode({ data: 'not a song' })
  expect(await screen.findByText(/not a supported song/i)).toBeTruthy()
  act(() => camera.decode({ data: 'https://youtu.be/example' }))
  await waitFor(() => expect(youtube.loadVideo).toHaveBeenCalledWith('example'))
  expect(screen.getByRole('link', { name: 'Open in YouTube' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Scan next card' }))
  expect(youtube.stop).toHaveBeenCalledTimes(1)
  expect(screen.getByTitle('YouTube player')).toBe(iframe)
  act(() => camera.decode({ data: 'https://youtu.be/second' }))
  await waitFor(() => expect(youtube.loadVideo).toHaveBeenCalledWith('second'))
  expect(youtube.created).toHaveBeenCalledTimes(1)
  expect(youtube.destroy).not.toHaveBeenCalled()
})

it('prompts after two seconds without playback and removes the prompt when playing', async () => {
  await start()
  vi.useFakeTimers()
  act(() => camera.decode({ data: 'https://youtu.be/example' }))
  act(() => vi.advanceTimersByTime(1999))
  expect(screen.queryByText('Tap play')).toBeNull()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.getByText('Tap play')).toBeTruthy()
  act(() => youtube.events!.onStateChange({ data: 1 }))
  expect(screen.queryByText('Tap play')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Scan next card' }))
  act(() => camera.decode({ data: 'https://youtu.be/second' }))
  act(() => youtube.events!.onStateChange({ data: 1 }))
  act(() => vi.advanceTimersByTime(2000))
  expect(screen.queryByText('Tap play')).toBeNull()
})

it('loads the latest scanned video after the player becomes ready', async () => {
  render(<Harness />)
  fireEvent.click(screen.getByRole('button', { name: 'Scan card' }))
  await waitFor(() => expect(youtube.created).toHaveBeenCalledTimes(1))
  act(() => camera.decode({ data: 'https://youtu.be/example' }))
  expect(youtube.loadVideo).not.toHaveBeenCalled()
  act(() => youtube.events!.onReady({ target: youtube.player! }))
  await waitFor(() => expect(youtube.loadVideo).toHaveBeenCalledWith('example'))
})

it('does not load a previous video if scanning restarts before readiness', async () => {
  render(<Harness />)
  fireEvent.click(screen.getByRole('button', { name: 'Scan card' }))
  await waitFor(() => expect(youtube.created).toHaveBeenCalledTimes(1))
  act(() => camera.decode({ data: 'https://youtu.be/example' }))
  fireEvent.click(screen.getByRole('button', { name: 'Scan next card' }))
  act(() => youtube.events!.onReady({ target: youtube.player! }))
  expect(youtube.loadVideo).not.toHaveBeenCalled()
  act(() => camera.decode({ data: 'https://youtu.be/second' }))
  await waitFor(() => expect(youtube.loadVideo).toHaveBeenCalledWith('second'))
})

it('uses links for Spotify and legacy Bandcamp cards without loading either into YouTube', async () => {
  await start()
  act(() => camera.decode({ data: 'https://artist.bandcamp.com/track/a-song?bc=123' }))
  expect((await screen.findByRole('link', { name: 'Open in Bandcamp' })).getAttribute('href')).toBe('https://artist.bandcamp.com/track/a-song')
  expect(youtube.loadVideo).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Scan next card' }))
  act(() => camera.decode({ data: 'https://open.spotify.com/track/abc' }))
  expect(await screen.findByRole('link', { name: 'Open in Spotify' })).toBeTruthy()
  expect(youtube.loadVideo).not.toHaveBeenCalled()
})

it('stops the camera when hidden and destroys the player when unmounted', async () => {
  await start()
  Object.defineProperty(document, 'hidden', { configurable: true, value: true })
  fireEvent(document, new Event('visibilitychange'))
  expect(camera.stop).toHaveBeenCalled()
  expect(await screen.findByText(/camera stopped/i)).toBeTruthy()
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  cleanup()
  expect(camera.destroy).toHaveBeenCalled()
  expect(youtube.destroy).toHaveBeenCalled()
})

it.each([
  ['NotAllowedError', /permission was denied/i],
  ['NotFoundError', /no camera was found/i],
])('explains camera error %s', async (name, message) => {
  camera.start.mockRejectedValueOnce(new DOMException('Error', name))
  render(<Harness />)
  fireEvent.click(screen.getByRole('button', { name: 'Scan card' }))
  expect(await screen.findByText(message)).toBeTruthy()
})

it('shows player errors and keeps the YouTube fallback link', async () => {
  await start()
  act(() => camera.decode({ data: 'https://youtu.be/example' }))
  act(() => youtube.events!.onError({ data: 101 }))
  expect(await screen.findByText(/could not play this video/i)).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Open in YouTube' })).toBeTruthy()
})

it('reports when the player API fails to load', async () => {
  youtube.loadApi.mockRejectedValueOnce(new Error('YouTube player could not load. Use the YouTube link instead.'))
  render(<Harness />)
  fireEvent.click(screen.getByRole('button', { name: 'Scan card' }))
  expect((await screen.findByRole('alert')).textContent).toContain('YouTube player could not load')
  act(() => camera.decode({ data: 'https://youtu.be/example' }))
  expect(screen.getByRole('link', { name: 'Open in YouTube' })).toBeTruthy()
})
