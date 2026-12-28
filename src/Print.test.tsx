// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import Print from './Print'
import { makeSong, type Game } from './data'

vi.mock('./cards', () => ({
  makeCardsPdf: vi.fn(async () => new Uint8Array([37, 80, 68, 70])),
  alignmentSongs: vi.fn(() => []),
}))
import { makeCardsPdf } from './cards'

const song = { ...makeSong({ url: 'https://youtu.be/abc', artist: 'Artist', title: 'Title', year: '1999' }), review: ['year' as const] }
const game: Game = { id: 'game', name: 'Game', songs: [song], updatedAt: '2026-01-01' }

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); document.body.innerHTML = '' })

it('warns before printing unconfirmed songs and lets the user cancel', async () => {
  window.location.hash = '#print?game=game'
  vi.spyOn(window, 'confirm').mockReturnValue(false)
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  render(<Print game={game} />)
  fireEvent.click(screen.getByRole('button', { name: 'Print cards' }))
  expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('Artist — Title'))
  expect(fetchMock).not.toHaveBeenCalled()
})

it('sends flip and offset settings to the generator after confirmation', async () => {
  window.location.hash = '#print?game=game'
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new Uint8Array([1]).buffer })))
  class TestURL extends URL {
    static createObjectURL() { return 'blob:cards' }
    static revokeObjectURL() {}
  }
  vi.stubGlobal('URL', TestURL)
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  render(<Print game={game} />)
  fireEvent.click(screen.getByText('Print settings and alignment test'))
  fireEvent.change(screen.getByLabelText('Double-sided flip'), { target: { value: 'short' } })
  fireEvent.change(screen.getByLabelText('Back horizontal offset (mm; positive moves right)'), { target: { value: '1.5' } })
  fireEvent.click(screen.getByRole('button', { name: 'Print cards' }))
  await waitFor(() => expect(makeCardsPdf).toHaveBeenCalledWith([song], { flip: 'short', offsetX: 1.5, offsetY: 0 }, expect.any(Uint8Array)))
})
