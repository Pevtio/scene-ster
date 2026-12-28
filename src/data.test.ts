import { describe, expect, it } from 'vitest'
import { collisions, emptyLibrary, extractBandcampId, gameBackup, makeSong, mergeLibrary, parseLibrary, parseSongsCsv, saveLibrary, songsCsv, type Library } from './data'

const song = makeSong({ url: 'https://youtu.be/abc?x=1', artist: 'Artist', title: 'Title', year: '1999' }, 'song-1')
const library: Library = { version: 1, songs: [song], games: [{ id: 'game-1', name: 'Party', songIds: [song.id], updatedAt: '2026-01-01' }] }

describe('library data', () => {
  it('validates song fields and extracts only numeric IDs', () => {
    expect(() => makeSong({ url: song.url, artist: '', title: 'a', year: '2000' })).toThrow()
    expect(() => makeSong({ url: song.url, artist: 'a', title: 'b', year: '20' })).toThrow()
    expect(extractBandcampId('<iframe src="https://bandcamp.com/EmbeddedPlayer/track=123/size=large/"></iframe>')).toBe('123')
    expect(() => extractBandcampId('<iframe src="https://evil/track=abc/">')).toThrow()
  })
  it('roundtrips and validates backups and game exports', () => {
    expect(parseLibrary(JSON.stringify(gameBackup(library, library.games[0])))).toEqual(library)
    expect(() => parseLibrary('bad')).toThrow()
    expect(() => parseLibrary(JSON.stringify({ ...library, songs: [] }))).toThrow()
  })
  it('detects overwrites and merges without losing unrelated entries', () => {
    expect(collisions(library, library)).toHaveLength(2)
    expect(mergeLibrary(library, emptyLibrary())).toEqual(library)
  })
  it('roundtrips CSV and reports invalid rows', () => {
    expect(parseSongsCsv(songsCsv([song])).songs[0]).toMatchObject({ ...song, id: expect.any(String) })
    const result = parseSongsCsv('url,artist,title,year,bandcampId\nhttps://youtu.be/abc,A,T,2000,\nwrong,A,T,2001,')
    expect(result.songs).toHaveLength(1)
    expect(result.errors).toHaveLength(1)
  })
  it('preserves review status in backups and accepts URL-only CSV rows', () => {
    const unconfirmed = { ...song, review: ['artist', 'year'] as const }
    const stored = { ...unconfirmed, review: [...unconfirmed.review] }
    expect(parseLibrary(JSON.stringify({ ...library, songs: [stored] })).songs[0].review).toEqual(['artist', 'year'])
    expect(parseSongsCsv(songsCsv([stored])).songs[0].review).toEqual(['artist', 'year'])
    const result = parseSongsCsv('url\nhttps://youtu.be/abc\nhttps://open.spotify.com/track/123')
    expect(result.pending).toHaveLength(2)
    expect(result.errors).toEqual([])
  })
  it('surfaces storage write failures', () => {
    const storage: Storage = {
      length: 0, clear: () => {}, getItem: () => null, key: () => null, removeItem: () => {},
      setItem: () => { throw new Error('Storage full') },
    }
    expect(() => saveLibrary(library, storage)).toThrow('Storage full')
  })
})
