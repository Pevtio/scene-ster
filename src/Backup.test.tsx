// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import Backup from './Backup'
import { makeSong, type Game, type Library } from './data'

vi.mock('./metadata', () => ({
  lookupYouTube: vi.fn(),
  lookupSpotify: vi.fn(),
  lookupYears: vi.fn(),
  parseBandcampEmbed: vi.fn(),
}))
import { lookupYouTube, lookupYears } from './metadata'

afterEach(() => { vi.clearAllMocks(); document.body.innerHTML = '' })

it('queues URL-only rows, shows progress, retains failures, and lets the user complete them', async () => {
  let resolve!: (value: { artist: string; title: string }) => void
  vi.mocked(lookupYouTube)
    .mockReturnValueOnce(new Promise(done => { resolve = done }))
    .mockRejectedValueOnce(new Error('Unavailable'))
  vi.mocked(lookupYears).mockResolvedValue([{ id: 'a', artist: 'Artist', title: 'Title', date: '1997', score: 100, disambiguation: '' }])
  const save = vi.fn((_library: Library) => true)
  const game: Game = { id: 'g', name: 'Game', songs: [], updatedAt: '2026' }
  const library: Library = { version: 2, games: [game], activeGameId: 'g' }
  render(<Backup library={library} game={game} save={save} lookupsEnabled={() => true} />)
  const file = new File([''], 'songs.csv', { type: 'text/csv' })
  Object.defineProperty(file, 'text', { value: async () => 'url\nhttps://youtu.be/one\nhttps://youtu.be/two' })
  fireEvent.change(screen.getByLabelText('Import JSON or CSV'), { target: { files: [file] } })
  await screen.findByText('Looking up row 1 of 2')
  resolve({ artist: 'Artist', title: 'Title' })
  await screen.findByText(/Row 3:.*Unavailable/)
  expect(screen.getByRole('button', { name: 'Import valid items' }).hasAttribute('disabled')).toBe(true)
  expect(screen.getByText(/1997.*please check after import/)).toBeTruthy()
  expect(screen.getByRole('group', { name: 'MusicBrainz matches for Artist — Title' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Complete row' }))
  const form = screen.getByRole('heading', { name: 'Complete imported song' }).closest('form')
  if (!form) throw new Error('Missing import form')
  fireEvent.change(within(form).getByLabelText('Artist'), { target: { value: 'Manual artist' } })
  fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Manual title' } })
  fireEvent.change(within(form).getByLabelText('Year'), { target: { value: '2000' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Complete row' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Import valid items' }).hasAttribute('disabled')).toBe(false))
  fireEvent.click(screen.getByRole('button', { name: 'Import valid items' }))
  expect(save.mock.calls[0][0].games[0].songs).toEqual([
    expect.objectContaining({ artist: 'Artist', title: 'Title', year: 1997, review: ['artist', 'title', 'year'] }),
    expect.objectContaining({ artist: 'Manual artist', title: 'Manual title', year: 2000 }),
  ])
})

it('imports old JSON games with shared and unsorted songs and confirms game collisions', async () => {
  const song = makeSong({ url: 'https://youtu.be/one', artist: 'Old', title: 'Song', year: '1999' }, 's')
  const orphan = { ...song, id: 'orphan', title: 'Orphan' }
  const game: Game = { id: 'g', name: 'Current', songs: [], updatedAt: '2026' }
  const library: Library = { version: 2, games: [game], activeGameId: 'g' }
  const save = vi.fn((_library: Library) => true)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  render(<Backup library={library} game={game} save={save} lookupsEnabled={() => false} />)
  const file = new File([''], 'old.json')
  Object.defineProperty(file, 'text', { value: async () => JSON.stringify({
    version: 1, songs: [song, orphan],
    games: [{ id: 'g', name: 'Old game', songIds: ['s'], updatedAt: '2025' }, { id: 'other', name: 'Other', songIds: ['s'], updatedAt: '2025' }],
  }) })
  fireEvent.change(screen.getByLabelText('Import JSON or CSV'), { target: { files: [file] } })
  await screen.findByText('Game: Unsorted (1 songs)')
  fireEvent.click(screen.getByRole('button', { name: 'Import valid items' }))
  expect(save).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Import valid items' }))
  expect(confirm).toHaveBeenCalledTimes(2)
  const result = save.mock.calls[0][0]
  expect(result.activeGameId).toBe('g')
  expect(result.games.map(item => [item.name, item.songs[0].id])).toEqual([['Old game', 's'], ['Other', 's'], ['Unsorted', 'orphan']])
  confirm.mockRestore()
})
