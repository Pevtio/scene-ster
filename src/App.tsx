import { useEffect, useRef, useState } from 'react'
import Config from './Config'
import { emptyLibrary, LEGACY_STORAGE_KEY, parseLibrary, saveLibrary, STORAGE_KEY, type Library } from './data'
import Play from './Play'
import { buildQrText, parseSongUrl, type ParsedSongUrl } from './songUrl'

const screens = ['Play', 'Config'] as const
type Screen = (typeof screens)[number]

function currentScreen(): Screen {
  let hash = window.location.hash.slice(1).split('?')[0].toLowerCase()
  if (hash === 'print') hash = 'config'
  return screens.find((screen) => screen.toLowerCase() === hash) ?? 'Play'
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(currentScreen)
  const [storage] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY)
      if (raw !== null) return { library: parseLibrary(raw), error: '', raw, legacy, snapshot: raw }
      if (legacy !== null) {
        const migrated = parseLibrary(legacy)
        saveLibrary(migrated)
        return { library: migrated, error: '', raw: legacy, legacy, snapshot: JSON.stringify(migrated) }
      }
      return { library: emptyLibrary(), error: '', raw: null, legacy: null, snapshot: null }
    } catch (cause) {
      let raw: string | null = null
      try { raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY) } catch { /* Storage is inaccessible. */ }
      return { library: emptyLibrary(), error: `Cannot read or migrate saved data: ${cause instanceof Error ? cause.message : String(cause)}. Editing is disabled to protect it.`, raw, legacy: null, snapshot: null }
    }
  })
  const [library, setLibrary] = useState(storage.library)
  const [saveError, setSaveError] = useState('')
  const [playing, setPlaying] = useState<ParsedSongUrl | null>(null)
  const [legacy, setLegacy] = useState(storage.legacy)
  const savedSnapshot = useRef(storage.snapshot)

  function save(next: Library): boolean {
    try {
      if (localStorage.getItem(STORAGE_KEY) !== savedSnapshot.current) throw new Error('Saved data changed in another tab. Reload before editing to avoid overwriting it.')
      saveLibrary(next)
      savedSnapshot.current = JSON.stringify(next)
      setLibrary(next)
      setSaveError('')
      return true
    } catch (cause) {
      setSaveError(`Could not save your changes; existing data was not replaced. ${cause instanceof Error ? cause.message : String(cause)}`)
      return false
    }
  }

  useEffect(() => {
    const update = () => {
      const next = currentScreen()
      setScreen(next)
      if (next !== 'Play') setPlaying(null)
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  return (
    <div className="app">
      <header><p className="eyebrow">MUSIC TIMELINE GAME</p><h1>scene-ster</h1>{library.activeGameId && <p>Active game: {library.games.find(game => game.id === library.activeGameId)?.name}</p>}</header>
      <nav aria-label="Main navigation">
        {screens.map((item) => <a key={item} href={`#${item.toLowerCase()}`} aria-current={screen === item ? 'page' : undefined}>{item}</a>)}
      </nav>
      <main>
        <h2>{screen}</h2>
        {(storage.error || saveError) && <p role="alert">{storage.error || saveError}</p>}
        {storage.error && storage.raw !== null && <a className="button" download="scene-ster-recovery.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(storage.raw)}`}>Download saved data for recovery</a>}
        {!storage.error && legacy !== null && <section className="panel"><p>Your old library is retained as a backup. Check your migrated games and Unsorted songs before confirming.</p>
          <a className="button" download="scene-ster-before-migration.json" href={`data:application/json;charset=utf-8,${encodeURIComponent(legacy)}`}>Download original backup</a>
          <button onClick={() => {
            if (!window.confirm('Have you checked the migrated games? This removes the old browser backup. Download it first if you want to keep a copy.')) return
            try {
              if (localStorage.getItem(LEGACY_STORAGE_KEY) !== legacy) throw new Error('The old backup changed in another tab. Reload and check it before confirming.')
              localStorage.removeItem(LEGACY_STORAGE_KEY); setLegacy(null); setSaveError('')
            } catch (cause) { setSaveError(`Could not remove the old backup: ${cause instanceof Error ? cause.message : String(cause)}`) }
          }}>Confirm migration</button>
        </section>}
        {screen === 'Play' && <Play song={playing} setSong={setPlaying} />}
        {screen === 'Config' && !storage.error && <Config library={library} save={save} testSong={song => {
          try {
            const parsed = parseSongUrl(buildQrText(song))
            if (!parsed.ok) throw new Error(parsed.error)
            setPlaying(parsed.value)
            window.location.hash = '#play'
          } catch (cause) {
            setSaveError(`Cannot play this song: ${cause instanceof Error ? cause.message : String(cause)}`)
          }
        }} />}
        <details><summary>How to play</summary><p>One person is the game master and does not play. They scan each card and keep the screen hidden. The other players place the song in their timeline by release year, then turn the card over to check.</p></details>
      </main>
    </div>
  )
}
