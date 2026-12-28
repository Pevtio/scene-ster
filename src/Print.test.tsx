// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import Print from './Print'

vi.mock('./cards', () => ({
  makeCardsPdf: vi.fn(async () => new Uint8Array([37, 80, 68, 70])),
  alignmentSongs: vi.fn(() => []),
}))
import { makeCardsPdf } from './cards'

const song = { url: 'https://youtu.be/abc', artist: 'Artist', title: 'Title', year: 1999 }

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); document.body.innerHTML = '' })

it('disables the cards PDF if the import has errors', () => {
  render(<Print songs={[song]} valid={false} />)
  expect((screen.getByRole('button', { name: 'Download PDF' }) as HTMLButtonElement).disabled).toBe(true)
})

it('sends flip and offset settings to the generator', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new Uint8Array([1]).buffer })))
  class TestURL extends URL {
    static createObjectURL() { return 'blob:cards' }
    static revokeObjectURL() {}
  }
  vi.stubGlobal('URL', TestURL)
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  render(<Print songs={[song]} valid />)
  fireEvent.click(screen.getByText('Print settings and alignment test'))
  fireEvent.change(screen.getByLabelText('Double-sided flip'), { target: { value: 'short' } })
  fireEvent.change(screen.getByLabelText('Back horizontal offset (mm; positive moves right)'), { target: { value: '1.5' } })
  fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }))
  await waitFor(() => expect(makeCardsPdf).toHaveBeenCalledWith([song], { flip: 'short', offsetX: 1.5, offsetY: 0 }, expect.any(Uint8Array)))
})
