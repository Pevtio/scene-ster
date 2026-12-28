import { useEffect, useRef, useState, type FormEvent } from 'react'
import Backup from './Backup'
import type { Game, Library, Song } from './data'
import Print from './Print'
import SongForm from './SongForm'

export default function Config({ library, save, testSong }: { library: Library; save: (next: Library) => boolean; testSong?: (song: Song) => void }) {
  const [enabled, setEnabled] = useState(() => localStorage.getItem('scene-ster-lookups-enabled') !== 'false')
  const enabledRef = useRef(enabled)
  const lookupsEnabled = () => enabledRef.current
  const [settingsError, setSettingsError] = useState('')
  const [showGame, setShowGame] = useState(false)
  const [form, setForm] = useState<'new' | Song | null>(null)
  const [newName, setNewName] = useState('')
  const [search, setSearch] = useState('')
  const [source, setSource] = useState('')
  const [year, setYear] = useState('')
  useEffect(() => {
    function syncSetting(event: StorageEvent) {
      if (event.key === 'scene-ster-lookups-enabled' || event.key === null) {
        const next = event.key === null || event.newValue !== 'false'
        enabledRef.current = next; setEnabled(next)
      }
    }
    window.addEventListener('storage', syncSetting)
    return () => window.removeEventListener('storage', syncSetting)
  }, [])
  const game = library.games.find(item => item.id === library.activeGameId)
  function activate(id: string) {
    if (save({ ...library, activeGameId: id })) { setShowGame(true); setForm(null); setSearch(''); setSource(''); setYear('') }
  }
  function createGame(event: FormEvent) {
    event.preventDefault()
    const name = newName.trim()
    if (!name) return
    const next: Game = { id: crypto.randomUUID(), name, songs: [], updatedAt: new Date().toISOString() }
    if (save({ ...library, games: [...library.games, next], activeGameId: next.id })) { setNewName(''); setShowGame(true) }
  }
  function updateGame(next: Game) {
    return save({ ...library, games: library.games.map(item => item.id === next.id ? { ...next, updatedAt: new Date().toISOString() } : item) })
  }
  function rename(item: Game) {
    const name = window.prompt('New game name', item.name)?.trim()
    if (name) updateGame({ ...item, name })
  }
  function duplicate(item: Game) {
    const name = window.prompt('Name for the copy', `${item.name} copy`)?.trim()
    if (!name) return
    const copy: Game = { ...item, id: crypto.randomUUID(), name, songs: item.songs.map(song => ({ ...song, id: crypto.randomUUID(), review: song.review ? [...song.review] : undefined })), updatedAt: new Date().toISOString() }
    save({ ...library, games: [...library.games, copy] })
  }
  function removeGame(item: Game) {
    if (!window.confirm(`Delete "${item.name}" and its ${item.songs.length} songs? This cannot be undone.`)) return
    if (save({ ...library, games: library.games.filter(entry => entry.id !== item.id), activeGameId: library.activeGameId === item.id ? null : library.activeGameId })) {
      if (library.activeGameId === item.id) { setShowGame(false); setForm(null) }
    }
  }
  const menu = (item: Game) => <details><summary>Game menu: {item.name}</summary><div className="row">
    <button onClick={() => rename(item)}>Rename</button>
    <button onClick={() => duplicate(item)}>Duplicate</button>
    <button onClick={() => removeGame(item)}>Delete game</button>
  </div></details>
  if (!showGame || !game) return <section className="panel">
    <h3>{library.games.length ? 'Games' : 'Create your first game'}</h3>
    {library.games.map(item => <article className="item" key={item.id}>
      <button onClick={() => activate(item.id)}>{item.name}{item.id === library.activeGameId ? ' · active' : ''}</button>
      <span>{item.songs.length} songs</span>{menu(item)}
    </article>)}
    <form onSubmit={createGame}><label>Game name<input required value={newName} onChange={event => setNewName(event.target.value)} /></label><button>{library.games.length ? 'Create game' : 'Create your first game'}</button></form>
  </section>
  const filtered = game.songs.filter(song => `${song.artist} ${song.title}`.toLowerCase().includes(search.toLowerCase()) && (!source || song.source === source) && (!year || String(song.year) === year))
  return <>
    <div className="row"><h3>{game.name}</h3><button onClick={() => { setShowGame(false); setForm(null) }}>Switch game</button></div>
    <p>{game.songs.length} songs</p>
    <button onClick={() => setForm('new')}>Add song</button>
    {form && <SongForm key={form === 'new' ? 'new' : form.id} songs={game.songs} initial={form === 'new' ? undefined : form} lookupsEnabled={lookupsEnabled} cancel={() => setForm(null)} saveSong={song => updateGame({ ...game, songs: game.songs.some(item => item.id === song.id) ? game.songs.map(item => item.id === song.id ? song : item) : [...game.songs, song] })} />}
    {game.songs.length > 20 && <details><summary>Filters</summary><div className="row">
      <label>Search<input value={search} onChange={event => setSearch(event.target.value)} /></label>
      <label>Source<select value={source} onChange={event => setSource(event.target.value)}><option value="">All</option><option>spotify</option><option>youtube</option><option>bandcamp</option></select></label>
      <label>Year<input inputMode="numeric" value={year} onChange={event => setYear(event.target.value)} /></label>
    </div></details>}
    {(game.songs.length > 20 ? filtered : game.songs).map(song => <article className="item" key={song.id}>
      <div><strong>{song.artist} — {song.title}</strong><p>{song.year} · {song.source}{song.review?.length ? ' · please check' : ''}</p></div>
      <div className="row">{testSong && <button onClick={() => testSong(song)}>Test</button>}<button onClick={() => setForm(song)}>Edit</button>
        <details><summary>Song menu: {song.artist} — {song.title}</summary>
          <button onClick={() => { if (window.confirm(`Delete ${song.artist} — ${song.title} from ${game.name}?`)) updateGame({ ...game, songs: game.songs.filter(item => item.id !== song.id) }) }}>Delete song</button>
        </details>
      </div>
    </article>)}
    <Print game={game} />
    <details><summary>More actions</summary>
      {menu(game)}
      <label className="check"><input type="checkbox" checked={enabled} onChange={event => {
        const next = event.target.checked
        try { localStorage.setItem('scene-ster-lookups-enabled', String(next)); enabledRef.current = next; setEnabled(next); setSettingsError('') }
        catch (cause) { setSettingsError(`Could not save lookup setting: ${cause instanceof Error ? cause.message : String(cause)}`) }
      }} />Enable online song lookups</label>
      {settingsError && <p role="alert">{settingsError}</p>}
      <Backup key={game.id} library={library} game={game} save={save} lookupsEnabled={lookupsEnabled} />
    </details>
  </>
}
