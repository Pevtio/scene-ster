import { useEffect, useRef, useState } from 'react'
import { collisions, gameBackup, makeSong, mergeLibrary, parseLibrary, parseSongsCsv, songsCsv, type Library, type ReviewField, type SongInput } from './data'
import { lookupSpotify, lookupYears, lookupYouTube, type RecordingMatch } from './metadata'
import { parseSongUrl } from './songUrl'
import SongForm from './SongForm'

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

type Pending = { row: number; input: SongInput; message?: string; matches?: RecordingMatch[] }
type Preview = { library: Library; pending: Pending[]; matches: Record<string, RecordingMatch[]>; errors: string[]; name: string }

export default function Backup({ library, save, lookupsEnabled }: { library: Library; save: (next: Library) => boolean; lookupsEnabled: () => boolean }) {
  const [gameId, setGameId] = useState('')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState('')
  const [busy, setBusy] = useState(false)
  const [editingRow, setEditingRow] = useState<number>()
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const game = library.games.find(item => item.id === gameId)

  async function readFile(file: File) {
    setError('')
    setPreview(null)
    setBusy(true)
    try {
      const text = await file.text()
      if (file.name.toLowerCase().endsWith('.csv')) {
        const result = parseSongsCsv(text)
        const pending: Pending[] = []
        const songs = [...result.songs]
        const suggestions: Record<string, RecordingMatch[]> = {}
        for (let index = 0; index < result.pending.length; index++) {
          if (!alive.current) return
          const item = result.pending[index]
          setProgress(`Looking up row ${index + 1} of ${result.pending.length}`)
          const input = { ...item.input }
          const review = new Set(input.review ?? [])
          const messages: string[] = []
          let matches: RecordingMatch[] = []
          const parsed = parseSongUrl(input.url)
          if (parsed.ok && lookupsEnabled()) {
            try {
              const details = input.artist.trim() && input.title.trim() ? {} : parsed.value.source === 'youtube' ? await lookupYouTube(parsed.value.canonicalUrl) : parsed.value.source === 'spotify' ? await lookupSpotify(parsed.value.canonicalUrl, lookupsEnabled) : {}
              for (const field of ['artist', 'title'] as const) {
                if (!input[field].trim() && details[field]) { input[field] = details[field]; review.add(field) }
              }
            } catch (cause) { messages.push(cause instanceof Error ? cause.message : String(cause)) }
            if (input.artist.trim() && input.title.trim() && !input.year.trim() && lookupsEnabled()) {
              try {
                matches = await lookupYears(input.artist, input.title, lookupsEnabled)
                if (matches.length) { input.year = matches[0].date.slice(0, 4); review.add('year') }
                else messages.push('No good dated MusicBrainz matches found.')
              } catch (cause) { messages.push(cause instanceof Error ? cause.message : String(cause)) }
            }
          } else if (!lookupsEnabled()) messages.push('Online lookups are disabled.')
          input.review = [...review] as ReviewField[]
          try {
            const song = makeSong(input)
            songs.push(song)
            if (matches.length) suggestions[song.id] = matches
            if (messages.length) result.errors.push(`Row ${item.row}: ${messages.join(' ')}`)
          } catch (cause) { pending.push({ row: item.row, input, matches, message: [...messages, cause instanceof Error ? cause.message : String(cause)].join(' ') }) }
        }
        if (alive.current) setPreview({ library: { version: 1, songs, games: [] }, pending, matches: suggestions, errors: result.errors, name: file.name })
      } else {
        setPreview({ library: parseLibrary(text), pending: [], matches: {}, errors: [], name: file.name })
      }
    } catch (cause) {
      if (alive.current) setError(`Could not read import: ${cause instanceof Error ? cause.message : String(cause)}`)
    } finally {
      if (alive.current) { setBusy(false); setProgress('') }
    }
  }
  function applyImport() {
    if (!preview) return
    const conflicts = collisions(library, preview.library)
    if (conflicts.length && !window.confirm(`These existing items will be overwritten:\n${conflicts.join('\n')}\n\nContinue?`)) return
    if (save(mergeLibrary(library, preview.library))) setPreview(null)
  }
  return <section className="panel">
    <h3>Backup</h3>
    <div className="row">
      <button onClick={() => download('scene-ster.json', JSON.stringify(library, null, 2), 'application/json')}>Export all JSON</button>
      <button onClick={() => download('scene-ster-songs.csv', songsCsv(library.songs), 'text/csv')}>Export songs CSV</button>
    </div>
    <div className="row">
      <label>Game to export<select value={gameId} onChange={event => setGameId(event.target.value)}><option value="">Choose game</option>{library.games.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <button disabled={!game} onClick={() => game && download('scene-ster-game.json', JSON.stringify(gameBackup(library, game), null, 2), 'application/json')}>Export game JSON</button>
    </div>
    <label>Import JSON or CSV<input disabled={busy} type="file" accept=".json,.csv,application/json,text/csv" onChange={event => { const file = event.target.files?.[0]; if (file) void readFile(file); event.target.value = '' }} /></label>
    {progress && <p role="status">{progress}</p>}
    {error && <p role="alert">{error}</p>}
    {preview && <div>
      <h4>Preview: {preview.name}</h4>
      <p>{preview.library.songs.length} songs and {preview.library.games.length} games ready to import.</p>
      {preview.library.songs.map(song => <div key={song.id}><p>{song.artist} — {song.title} ({song.year}){song.review?.length ? ' — please check after import' : ''}</p>
        {!!preview.matches[song.id]?.length && <fieldset><legend>MusicBrainz matches for {song.artist} — {song.title}</legend>{preview.matches[song.id].map(match => <button type="button" key={match.id} onClick={() => setPreview(current => current ? { ...current, library: { ...current.library, songs: current.library.songs.map(item => item.id === song.id ? { ...item, year: Number(match.date.slice(0, 4)), review: [...new Set([...(item.review ?? []), 'year' as const])] } : item) } } : current)}>{match.date} · {match.artist} — {match.title}{match.disambiguation ? ` (${match.disambiguation})` : ''}</button>)}</fieldset>}
      </div>)}
      {preview.library.games.map(item => <p key={item.id}>Game: {item.name}</p>)}
      {preview.pending.map(item => <div key={item.row}><p>Row {item.row}: {item.input.url} — {item.message}</p>
        <button type="button" onClick={() => setEditingRow(item.row)}>Complete row</button>
        {editingRow === item.row && <SongForm key={item.row} library={library} initialInput={item.input} lookupsEnabled={lookupsEnabled} cancel={() => setEditingRow(undefined)} saveSong={song => {
          setPreview(current => current ? { ...current, pending: current.pending.filter(row => row.row !== item.row), library: { ...current.library, songs: [...current.library.songs, song] } } : current)
          setEditingRow(undefined)
          return true
        }} />}
      </div>)}
      {preview.errors.length > 0 && <><p>Failed rows:</p><ul>{preview.errors.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
      <button disabled={!!preview.pending.length || (!preview.library.songs.length && !preview.library.games.length)} onClick={applyImport}>Import valid items</button>
      <button onClick={() => setPreview(null)}>Cancel</button>
    </div>}
  </section>
}
