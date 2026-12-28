import Papa from 'papaparse'
import { parseSongUrl, type Source } from './songUrl'

export type ReviewField = 'url' | 'artist' | 'title' | 'year' | 'bandcampId'
export type Song = { id: string; url: string; source: Source; artist: string; title: string; year: number; bandcampId?: string; review?: ReviewField[] }
export type Game = { id: string; name: string; songIds: string[]; updatedAt: string }
export type Library = { version: 1; songs: Song[]; games: Game[] }
export type SongInput = { url: string; artist: string; title: string; year: string; bandcampId?: string; review?: ReviewField[] }
export const STORAGE_KEY = 'scene-ster-library-v1'
export const emptyLibrary = (): Library => ({ version: 1, songs: [], games: [] })

export function makeSong(input: SongInput, id: string = crypto.randomUUID()): Song {
  const parsed = parseSongUrl(input.url)
  if (!parsed.ok) throw new Error(parsed.error)
  const artist = input.artist.trim()
  const title = input.title.trim()
  if (!artist || !title) throw new Error('Artist and title are required.')
  if (!/^\d{4}$/.test(input.year)) throw new Error('Year must have exactly four digits.')
  const bandcampId = input.bandcampId?.trim() || parsed.value.bandcampId
  if (bandcampId && (parsed.value.source !== 'bandcamp' || !/^\d+$/.test(bandcampId))) throw new Error('Bandcamp track ID must contain digits only and be used with a Bandcamp link.')
  const review = input.review?.filter(field => field !== 'bandcampId' || bandcampId)
  return { id, url: parsed.value.canonicalUrl, source: parsed.value.source, artist, title, year: Number(input.year), ...(bandcampId ? { bandcampId } : {}), ...(review?.length ? { review: [...new Set(review)] } : {}) }
}

export function extractBandcampId(embed: string): string {
  const match = embed.match(/(?:^|\/)track=(\d+)(?:\/|["'?&#;\s]|$)/)
  if (!match) throw new Error('Could not find a numeric track ID in the embed code. Copy Bandcamp’s track embed code.')
  return match[1]
}

export function saveLibrary(library: Library, storage: Storage = localStorage): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(library))
}

export function parseLibrary(raw: string): Library {
  const data: unknown = JSON.parse(raw)
  if (!data || typeof data !== 'object' || !('version' in data) || data.version !== 1 || !('songs' in data) || !Array.isArray(data.songs) || !('games' in data) || !Array.isArray(data.games)) throw new Error('Invalid scene-ster backup format.')
  const songs = data.songs.map((item: unknown) => {
    if (!item || typeof item !== 'object' || !('id' in item) || typeof item.id !== 'string' || !item.id || !('url' in item) || typeof item.url !== 'string' || !('artist' in item) || typeof item.artist !== 'string' || !('title' in item) || typeof item.title !== 'string' || !('year' in item) || typeof item.year !== 'number' || !('source' in item) || typeof item.source !== 'string' || ('bandcampId' in item && typeof item.bandcampId !== 'string')) throw new Error('Invalid song in backup.')
    if ('review' in item && (!Array.isArray(item.review) || item.review.some((field: unknown) => !['url', 'artist', 'title', 'year', 'bandcampId'].includes(String(field))))) throw new Error('Invalid song review status in backup.')
    const song = makeSong({ url: item.url, artist: item.artist, title: item.title, year: String(item.year).padStart(4, '0'), bandcampId: 'bandcampId' in item && typeof item.bandcampId === 'string' ? item.bandcampId : undefined, review: 'review' in item ? item.review as ReviewField[] : undefined }, item.id)
    if (song.source !== item.source) throw new Error('Song source does not match its URL.')
    return song
  })
  const ids = new Set(songs.map((song: Song) => song.id))
  if (ids.size !== songs.length) throw new Error('Duplicate song IDs in backup.')
  const games: Game[] = data.games.map((item: unknown) => {
    if (!item || typeof item !== 'object' || !('id' in item) || typeof item.id !== 'string' || !item.id || !('name' in item) || typeof item.name !== 'string' || !item.name.trim() || !('updatedAt' in item) || typeof item.updatedAt !== 'string' || !('songIds' in item) || !Array.isArray(item.songIds) || item.songIds.some((id: unknown) => typeof id !== 'string' || !ids.has(id)) || new Set(item.songIds).size !== item.songIds.length) throw new Error('Invalid game or missing song in backup.')
    return { id: item.id, name: item.name, updatedAt: item.updatedAt, songIds: item.songIds }
  })
  if (new Set(games.map(game => game.id)).size !== games.length) throw new Error('Duplicate game IDs in backup.')
  return { version: 1, songs, games }
}

export function gameBackup(library: Library, game: Game): Library {
  return { version: 1, games: [game], songs: library.songs.filter(song => game.songIds.includes(song.id)) }
}

export function mergeLibrary(current: Library, incoming: Library): Library {
  const songs = new Map(current.songs.map(song => [song.id, song]))
  const games = new Map(current.games.map(game => [game.id, game]))
  incoming.songs.forEach(song => songs.set(song.id, song))
  incoming.games.forEach(game => games.set(game.id, game))
  return { version: 1, songs: [...songs.values()], games: [...games.values()] }
}

export function collisions(current: Library, incoming: Library): string[] {
  return [
    ...incoming.songs.filter(song => current.songs.some(existing => existing.id === song.id)).map(song => `Song: ${song.artist} — ${song.title}`),
    ...incoming.games.filter(game => current.games.some(existing => existing.id === game.id)).map(game => `Game: ${game.name}`),
  ]
}

export function songsCsv(songs: Song[]): string {
  return Papa.unparse(songs.map(({ url, artist, title, year, bandcampId, review }) => ({ url, artist, title, year: String(year).padStart(4, '0'), bandcampId: bandcampId ?? '', review: review?.join('|') ?? '' })), { columns: ['url', 'artist', 'title', 'year', 'bandcampId', 'review'] })
}

export function parseSongsCsv(text: string): { songs: Song[]; pending: { row: number; input: SongInput }[]; errors: string[] } {
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, delimiter: ',', skipEmptyLines: 'greedy' })
  const errors = parsed.errors.map(error => `Row ${(error.row ?? 0) + 2}: ${error.message}`)
  if (!parsed.meta.fields?.includes('url')) return { songs: [], pending: [], errors: [...errors, 'CSV must have a url column.'] }
  const songs: Song[] = []
  const pending: { row: number; input: SongInput }[] = []
  parsed.data.forEach((row, index) => {
    if (parsed.errors.some(error => error.row === index)) return
    try {
      const review = row.review ? row.review.split('|') : []
      if (review.some(field => !['url', 'artist', 'title', 'year', 'bandcampId'].includes(field))) throw new Error('Invalid review status.')
      const input: SongInput = { url: row.url ?? '', artist: row.artist ?? '', title: row.title ?? '', year: row.year ?? '', bandcampId: row.bandcampId, review: review as ReviewField[] }
      const parsedUrl = parseSongUrl(input.url)
      if (!parsedUrl.ok) throw new Error(parsedUrl.error)
      if (!input.artist.trim() || !input.title.trim() || !input.year.trim()) pending.push({ row: index + 2, input })
      else songs.push(makeSong(input))
    }
    catch (error) { errors.push(`Row ${index + 2}: ${error instanceof Error ? error.message : String(error)}`) }
  })
  return { songs, pending, errors }
}
