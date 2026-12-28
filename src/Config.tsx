import { useEffect, useRef, useState, type FormEvent } from 'react'
import Backup from './Backup'
import { type Game, type Library, type Song } from './data'
import SongForm from './SongForm'

export default function Config({ library, save, testSong }: { library: Library; save: (next: Library) => boolean; testSong?: (song: Song) => void }) {
  const [enabled, setEnabled] = useState(() => localStorage.getItem('scene-ster-lookups-enabled') !== 'false')
  const enabledRef = useRef(enabled)
  const lookupsEnabled = () => enabledRef.current
  const [settingsError, setSettingsError] = useState('')
  useEffect(() => {
    function syncSetting(event: StorageEvent) {
      if (event.key === 'scene-ster-lookups-enabled' || event.key === null) {
        const next = event.key === null || event.newValue !== 'false'
        enabledRef.current = next
        setEnabled(next)
      }
    }
    window.addEventListener('storage', syncSetting)
    return () => window.removeEventListener('storage', syncSetting)
  }, [])
  const [tab, setTab] = useState<'songs' | 'games'>('songs')
  const [editing, setEditing] = useState<Song>()
  const [search, setSearch] = useState('')
  const [source, setSource] = useState('')
  const [year, setYear] = useState('')
  const [selectedGame, setSelectedGame] = useState('')
  const [selection, setSelection] = useState<string[]>([])
  const [newName, setNewName] = useState('')
  const game = library.games.find(item => item.id === selectedGame)
  const updateGame = (next: Game) => save({ ...library, games: library.games.map(item => item.id === next.id ? { ...next, updatedAt: new Date().toISOString() } : item) })
  const saveSong = (song: Song) => save({ ...library, songs: library.songs.some(item => item.id === song.id) ? library.songs.map(item => item.id === song.id ? song : item) : [...library.songs, song] })
  function deleteSong(song: Song) {
    const games = library.games.filter(item => item.songIds.includes(song.id))
    if (!window.confirm(`Delete ${song.artist} — ${song.title}?\nGames using this song: ${games.map(item => item.name).join(', ') || 'none'}\nIt will also be removed from those games.`)) return
    save({ ...library, songs: library.songs.filter(item => item.id !== song.id), games: library.games.map(item => item.songIds.includes(song.id) ? { ...item, songIds: item.songIds.filter(id => id !== song.id), updatedAt: new Date().toISOString() } : item) })
  }
  function createGame(event: FormEvent) {
    event.preventDefault()
    const name = newName.trim()
    if (!name) return
    const next = { id: crypto.randomUUID(), name, songIds: [], updatedAt: new Date().toISOString() }
    if (save({ ...library, games: [...library.games, next] })) { setSelectedGame(next.id); setNewName('') }
  }
  const filtered = library.songs.filter(song => `${song.artist} ${song.title}`.toLowerCase().includes(search.toLowerCase()) && (!source || song.source === source) && (!year || String(song.year) === year))
  const gameSongs = game ? library.songs.filter(song => game.songIds.includes(song.id)) : []
  const decades = [...new Set(gameSongs.map(song => Math.floor(song.year / 10) * 10))].sort((a, b) => a - b)
  return <>
    <section className="panel">
      <label className="check"><input type="checkbox" checked={enabled} onChange={event => {
        const next = event.target.checked
        try { localStorage.setItem('scene-ster-lookups-enabled', String(next)); enabledRef.current = next; setEnabled(next); setSettingsError('') }
        catch (cause) { setSettingsError(`Could not save lookup setting: ${cause instanceof Error ? cause.message : String(cause)}`) }
      }} />Enable online song lookups</label>
      {settingsError && <p role="alert">{settingsError}</p>}
    </section>
    <div className="row tabs"><button aria-pressed={tab === 'songs'} onClick={() => setTab('songs')}>Song library</button><button aria-pressed={tab === 'games'} onClick={() => setTab('games')}>Games</button></div>
    {tab === 'songs' ? <>
      <SongForm key={editing?.id ?? 'new'} library={library} saveSong={saveSong} initial={editing} lookupsEnabled={lookupsEnabled} cancel={editing ? () => setEditing(undefined) : undefined} />
      <section className="panel"><h3>Song library ({library.songs.length})</h3>
        <div className="row"><label>Search<input value={search} onChange={event => setSearch(event.target.value)} placeholder="Artist or title" /></label>
          <label>Source<select value={source} onChange={event => setSource(event.target.value)}><option value="">All</option><option>spotify</option><option>youtube</option><option>bandcamp</option></select></label>
          <label>Year<input inputMode="numeric" value={year} onChange={event => setYear(event.target.value)} /></label></div>
        {filtered.map(song => <article className="item" key={song.id}><div><strong>{song.artist} — {song.title}</strong><p>{song.year} · {song.source}{song.review?.length ? ' · please check' : ''}</p></div><div className="row">{testSong && <button onClick={() => testSong(song)}>Test</button>}<button onClick={() => setEditing(song)}>Edit</button><button onClick={() => deleteSong(song)}>Delete</button></div></article>)}
      </section>
    </> : <>
      <form className="panel" onSubmit={createGame}><h3>Create game</h3><label>Game name<input required value={newName} onChange={event => setNewName(event.target.value)} /></label><button>Create game</button></form>
      <section className="panel"><label>Choose game<select value={selectedGame} onChange={event => { setSelectedGame(event.target.value); setSelection([]) }}><option value="">Choose game</option>{library.games.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {game && <><h3>{game.name}</h3><p>{gameSongs.length} songs</p><p>Decades: {decades.map(decade => `${decade}s: ${gameSongs.filter(song => Math.floor(song.year / 10) * 10 === decade).length}`).join(', ') || 'none'}</p><p>Missing details: {gameSongs.filter(song => !song.artist || !song.title || !Number.isInteger(song.year)).length}</p>
          <div className="row">
            <button onClick={() => { const name = window.prompt('New game name', game.name)?.trim(); if (name) updateGame({ ...game, name }) }}>Rename</button>
            <button onClick={() => { const name = window.prompt('Name for the copy', `${game.name} copy`)?.trim(); if (!name) return; const copy = { ...game, id: crypto.randomUUID(), name, updatedAt: new Date().toISOString() }; if (save({ ...library, games: [...library.games, copy] })) setSelectedGame(copy.id) }}>Duplicate</button>
            <button onClick={() => { if (window.confirm(`Delete game "${game.name}"? Songs remain in your library.`) && save({ ...library, games: library.games.filter(item => item.id !== game.id) })) setSelectedGame('') }}>Delete game</button>
            <a className="button" href={`#print?game=${encodeURIComponent(game.id)}`}>Print cards</a>
          </div>
          <h4>Songs in game</h4>{gameSongs.map(song => <article className="item" key={song.id}><span>{song.artist} — {song.title}</span><button onClick={() => updateGame({ ...game, songIds: game.songIds.filter(id => id !== song.id) })}>Remove from game</button></article>)}
          <h4>Add from library</h4>{library.songs.filter(song => !game.songIds.includes(song.id)).map(song => <label className="check" key={song.id}><input type="checkbox" checked={selection.includes(song.id)} onChange={event => setSelection(event.target.checked ? [...selection, song.id] : selection.filter(id => id !== song.id))} />{song.artist} — {song.title}</label>)}
          <button disabled={!selection.length} onClick={() => { if (updateGame({ ...game, songIds: [...game.songIds, ...selection.filter(id => !game.songIds.includes(id))] })) setSelection([]) }}>Add selected songs</button>
          <SongForm key={game.id} library={library} lookupsEnabled={lookupsEnabled} saveSong={song => save({ ...library, songs: [...library.songs, song], games: library.games.map(item => item.id === game.id ? { ...item, songIds: [...item.songIds, song.id], updatedAt: new Date().toISOString() } : item) })} />
        </>}
      </section>
    </>}
    <Backup library={library} save={save} lookupsEnabled={lookupsEnabled} />
  </>
}
