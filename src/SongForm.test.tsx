// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { emptyLibrary, type Song } from './data'
import SongForm from './SongForm'

vi.mock('./metadata', () => ({
  lookupYouTube: vi.fn(),
  lookupSpotify: vi.fn(),
  lookupYears: vi.fn(),
  parseBandcampEmbed: vi.fn(),
}))
import { lookupYouTube, lookupYears } from './metadata'

afterEach(() => { vi.clearAllMocks(); document.body.innerHTML = '' })

it('preserves typed fields, marks suggestions, and persists confirmation status', async () => {
  vi.mocked(lookupYouTube).mockResolvedValue({ artist: 'Suggested artist', title: 'Suggested title' })
  vi.mocked(lookupYears).mockResolvedValue([{ id: 'a', artist: 'Typed artist', title: 'Suggested title', date: '1997-01-01', score: 100, disambiguation: '' }])
  const save = vi.fn((_song: Song) => true)
  render(<SongForm library={emptyLibrary()} saveSong={save} lookupsEnabled={() => true} />)
  fireEvent.change(screen.getByLabelText('Track URL'), { target: { value: 'https://youtu.be/abc' } })
  fireEvent.change(screen.getByLabelText('Artist'), { target: { value: 'Typed artist' } })
  fireEvent.click(screen.getByRole('button', { name: 'Look up song and year' }))
  await screen.findByLabelText('Year — please check')
  expect((screen.getByLabelText('Artist') as HTMLInputElement).value).toBe('Typed artist')
  expect((screen.getByLabelText('Title — please check') as HTMLInputElement).value).toBe('Suggested title')
  fireEvent.click(screen.getByRole('button', { name: 'Add song' }))
  expect(save.mock.calls[0][0]).toMatchObject({ artist: 'Typed artist', review: ['title', 'year'] })
})

it('does not apply an out-of-date response after the user edits', async () => {
  let resolve!: (value: { artist: string; title: string }) => void
  vi.mocked(lookupYouTube).mockReturnValue(new Promise(done => { resolve = done }))
  render(<SongForm library={emptyLibrary()} saveSong={() => true} lookupsEnabled={() => true} />)
  fireEvent.change(screen.getByLabelText('Track URL'), { target: { value: 'https://youtu.be/abc' } })
  fireEvent.click(screen.getByRole('button', { name: 'Look up song and year' }))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My title' } })
  resolve({ artist: 'Artist', title: 'Old title' })
  await waitFor(() => expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('My title'))
  expect(lookupYears).not.toHaveBeenCalled()
})
