import { useState } from 'react'
import { collisions, gameBackup, mergeLibrary, parseLibrary, parseSongsCsv, songsCsv, type Library } from './data'

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export default function Backup({ library, save }: { library: Library; save: (next: Library) => boolean }) {
  const [gameId, setGameId] = useState('')
  const [preview, setPreview] = useState<{ library: Library; errors: string[]; name: string } | null>(null)
  const [error, setError] = useState('')
  const game = library.games.find(item => item.id === gameId)

  async function readFile(file: File) {
    setError('')
    setPreview(null)
    try {
      const text = await file.text()
      if (file.name.toLowerCase().endsWith('.csv')) {
        const result = parseSongsCsv(text)
        setPreview({ library: { version: 1, songs: result.songs, games: [] }, errors: result.errors, name: file.name })
      } else {
        setPreview({ library: parseLibrary(text), errors: [], name: file.name })
      }
    } catch (cause) {
      setError(`Could not read import: ${cause instanceof Error ? cause.message : String(cause)}`)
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
    <label>Import JSON or CSV<input type="file" accept=".json,.csv,application/json,text/csv" onChange={event => { const file = event.target.files?.[0]; if (file) void readFile(file); event.target.value = '' }} /></label>
    {error && <p role="alert">{error}</p>}
    {preview && <div>
      <h4>Preview: {preview.name}</h4>
      <p>{preview.library.songs.length} songs and {preview.library.games.length} games ready to import.</p>
      {preview.library.songs.map(song => <p key={song.id}>{song.artist} — {song.title} ({song.year})</p>)}
      {preview.library.games.map(item => <p key={item.id}>Game: {item.name}</p>)}
      {preview.errors.length > 0 && <><p>Failed rows:</p><ul>{preview.errors.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
      <button disabled={!preview.library.songs.length && !preview.library.games.length} onClick={applyImport}>Import valid items</button>
      <button onClick={() => setPreview(null)}>Cancel</button>
    </div>}
  </section>
}
