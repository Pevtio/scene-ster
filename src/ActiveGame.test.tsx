// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import { LEGACY_STORAGE_KEY, STORAGE_KEY, makeSong, type Library } from './data'

const first = makeSong({ url: 'https://youtu.be/one', artist: 'First', title: 'Song', year: '2000' }, 'song')
const second = makeSong({ url: 'https://youtu.be/two', artist: 'Second', title: 'Track', year: '2001' }, 'other')
const legacy = { version: 1, songs: [first, second], games: [
  { id: 'a', name: 'Alpha', songIds: ['song'], updatedAt: '2026' },
  { id: 'b', name: 'Beta', songIds: ['song'], updatedAt: '2026' },
] }

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); window.location.hash = '' })

it('retains the original until confirmation, migrates orphans and remembers the active game', () => {
  const raw = JSON.stringify(legacy)
  localStorage.setItem(LEGACY_STORAGE_KEY, raw)
  window.location.hash = '#config'
  const { unmount } = render(<App />)
  expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBe(raw)
  expect(screen.getByText('Your old library is retained as a backup. Check your migrated games and Unsorted songs before confirming.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Unsorted' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Alpha' }))
  expect(screen.getByText('Active game: Alpha')).toBeTruthy()
  expect(screen.getByText('First — Song')).toBeTruthy()
  expect(screen.queryByText('Second — Track')).toBeNull()
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).activeGameId).toBe('a')
  unmount()
  render(<App />)
  expect(screen.getByText('Active game: Alpha')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Alpha · active' })).toBeTruthy()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  fireEvent.click(screen.getByRole('button', { name: 'Confirm migration' }))
  expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull()
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).games).toHaveLength(3)
})

it('does not modify the old data if migration cannot be saved', () => {
  const raw = JSON.stringify(legacy)
  localStorage.setItem(LEGACY_STORAGE_KEY, raw)
  window.location.hash = '#config'
  const setItem = Storage.prototype.setItem
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === STORAGE_KEY) throw new Error('Storage full')
    return setItem.call(this, key, value)
  })
  render(<App />)
  expect(screen.getByRole('alert').textContent).toContain('Storage full')
  expect(screen.getByRole('link', { name: 'Download saved data for recovery' })).toBeTruthy()
  expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBe(raw)
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
})

it('edits a song in one game without changing another game', () => {
  localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(legacy))
  window.location.hash = '#config'
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Alpha' }))
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  const form = screen.getByRole('heading', { name: 'Edit song' }).closest('form')!
  fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Changed' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }))
  const saved: Library = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
  expect(saved.games.find(game => game.id === 'a')!.songs[0].title).toBe('Changed')
  expect(saved.games.find(game => game.id === 'b')!.songs[0].title).toBe('Song')
  fireEvent.click(screen.getByRole('button', { name: 'Switch game' }))
  fireEvent.click(screen.getByRole('button', { name: 'Beta' }))
  expect(screen.getByText('First — Song')).toBeTruthy()
})

it('shows filters only when there are more than twenty songs', () => {
  const songs = Array.from({ length: 20 }, (_, i) => ({ ...first, id: String(i) }))
  const library: Library = { version: 2, activeGameId: 'a', games: [{ id: 'a', name: 'Alpha', songs, updatedAt: '2026' }] }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(library))
  window.location.hash = '#config'
  const { unmount } = render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Alpha · active' }))
  expect(screen.queryByText('Filters')).toBeNull()
  unmount()
  library.games[0].songs.push({ ...first, id: '20' })
  localStorage.setItem(STORAGE_KEY, JSON.stringify(library))
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Alpha · active' }))
  expect(screen.getByText('Filters')).toBeTruthy()
})

it('creates and duplicates independent games and asks before deleting', () => {
  window.location.hash = '#config'
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Create your first game' })).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Game name'), { target: { value: 'Party' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create your first game' }))
  expect(screen.getByText('Active game: Party')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Switch game' }))
  vi.spyOn(window, 'prompt').mockReturnValue('Party copy')
  fireEvent.click(screen.getByText('Game menu: Party'))
  fireEvent.click(screen.getByRole('button', { name: 'Duplicate' }))
  expect(screen.getByRole('button', { name: 'Party copy' })).toBeTruthy()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  const menu = screen.getByText('Game menu: Party').closest('details')!
  fireEvent.click(within(menu).getByRole('button', { name: 'Delete game' }))
  expect(screen.getByRole('button', { name: 'Party · active' })).toBeTruthy()
  fireEvent.click(within(menu).getByRole('button', { name: 'Delete game' }))
  expect(confirm).toHaveBeenCalledTimes(2)
  expect(screen.getByRole('button', { name: 'Party copy' })).toBeTruthy()
  expect(screen.queryByText('Active game: Party')).toBeNull()
})

it('does not overwrite a newer library saved by another tab', () => {
  const library: Library = { version: 2, activeGameId: null, games: [] }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(library))
  window.location.hash = '#config'
  render(<App />)
  const newer = { ...library, games: [{ id: 'other', name: 'Other tab', songs: [], updatedAt: '2026' }] }
  const raw = JSON.stringify(newer)
  localStorage.setItem(STORAGE_KEY, raw)
  fireEvent.change(screen.getByLabelText('Game name'), { target: { value: 'New game' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create your first game' }))
  expect(screen.getByRole('alert').textContent).toContain('changed in another tab')
  expect(localStorage.getItem(STORAGE_KEY)).toBe(raw)
})
