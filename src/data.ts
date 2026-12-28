import Papa from 'papaparse'
import { parseSongUrl, type Source } from './songUrl'

export type ReviewField = 'url' | 'artist' | 'title' | 'year' | 'bandcampId'
export type Song = { id: string; url: string; source: Source; artist: string; title: string; year: number; bandcampId?: string; review?: ReviewField[] }
export type Game = { id: string; name: string; songs: Song[]; updatedAt: string }
export type Library = { version: 2; games: Game[]; activeGameId: string | null }
export type SongInput = { url: string; artist: string; title: string; year: string; bandcampId?: string; review?: ReviewField[] }
export const LEGACY_STORAGE_KEY = 'scene-ster-library-v1'
export const STORAGE_KEY = 'scene-ster-library-v2'
export const emptyLibrary = (): Library => ({ version: 2, games: [], activeGameId: null })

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
  if (!data || typeof data !== 'object' || !('version' in data) || (data.version !== 1 && data.version !== 2) || !('games' in data) || !Array.isArray(data.games)) throw new Error('Invalid scene-ster backup format.')
  function parseSong(item: unknown): Song {
    if (!item || typeof item !== 'object' || !('id' in item) || typeof item.id !== 'string' || !item.id || !('url' in item) || typeof item.url !== 'string' || !('artist' in item) || typeof item.artist !== 'string' || !('title' in item) || typeof item.title !== 'string' || !('year' in item) || typeof item.year !== 'number' || !('source' in item) || typeof item.source !== 'string' || ('bandcampId' in item && typeof item.bandcampId !== 'string')) throw new Error('Invalid song in backup.')
    if ('review' in item && (!Array.isArray(item.review) || item.review.some((field: unknown) => !['url', 'artist', 'title', 'year', 'bandcampId'].includes(String(field))))) throw new Error('Invalid song review status in backup.')
    const song = makeSong({ url: item.url, artist: item.artist, title: item.title, year: String(item.year).padStart(4, '0'), bandcampId: 'bandcampId' in item && typeof item.bandcampId === 'string' ? item.bandcampId : undefined, review: 'review' in item ? item.review as ReviewField[] : undefined }, item.id)
    if (song.source !== item.source) throw new Error('Song source does not match its URL.')
    return song
  }
  const legacySongs: Song[] = data.version === 1 && 'songs' in data && Array.isArray(data.songs) ? data.songs.map(parseSong) : []
  if (data.version === 1 && (!('songs' in data) || !Array.isArray(data.songs))) throw new Error('Invalid songs in backup.')
  const legacyMap = new Map(legacySongs.map(song => [song.id, song]))
  if (legacyMap.size !== legacySongs.length) throw new Error('Duplicate song IDs in backup.')
  const used = new Set<string>()
  const games: Game[] = data.games.map((item: unknown) => {
    if (!item || typeof item !== 'object' || !('id' in item) || typeof item.id !== 'string' || !item.id || !('name' in item) || typeof item.name !== 'string' || !item.name.trim() || !('updatedAt' in item) || typeof item.updatedAt !== 'string') throw new Error('Invalid game in backup.')
    let songs: Song[]
    if (data.version === 1) {
      if (!('songIds' in item) || !Array.isArray(item.songIds) || item.songIds.some((id: unknown) => typeof id !== 'string' || !legacyMap.has(id)) || new Set(item.songIds).size !== item.songIds.length) throw new Error('Invalid game or missing song in backup.')
      songs = item.songIds.map((id: string) => { used.add(id); return { ...legacyMap.get(id)! } })
    } else {
      if (!('songs' in item) || !Array.isArray(item.songs)) throw new Error('Invalid game songs in backup.')
      songs = item.songs.map(parseSong)
      if (new Set(songs.map(song => song.id)).size !== songs.length) throw new Error('Duplicate song IDs in game.')
    }
    return { id: item.id, name: item.name, updatedAt: item.updatedAt, songs }
  })
  if (new Set(games.map(game => game.id)).size !== games.length) throw new Error('Duplicate game IDs in backup.')
  const unsorted = legacySongs.filter(song => !used.has(song.id))
  if (unsorted.length) games.push({ id: crypto.randomUUID(), name: 'Unsorted', songs: unsorted, updatedAt: new Date().toISOString() })
  if (data.version === 2 && (!('activeGameId' in data) || (data.activeGameId !== null && (typeof data.activeGameId !== 'string' || !games.some(game => game.id === data.activeGameId))))) throw new Error('Invalid active game in backup.')
  return { version: 2, games, activeGameId: data.version === 2 && 'activeGameId' in data && typeof data.activeGameId === 'string' ? data.activeGameId : null }
}

export function gameBackup(_library: Library, game: Game): Library {
  return { version: 2, games: [game], activeGameId: game.id }
}

export function mergeLibrary(current: Library, incoming: Library): Library {
  const games = new Map(current.games.map(game => [game.id, game]))
  incoming.games.forEach(game => games.set(game.id, game))
  return { version: 2, games: [...games.values()], activeGameId: current.activeGameId }
}

export function collisions(current: Library, incoming: Library): string[] {
  return [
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
