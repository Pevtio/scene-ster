import { useEffect, useState } from 'react'
import Config from './Config'
import { emptyLibrary, parseLibrary, saveLibrary, STORAGE_KEY, type Library } from './data'
import Play from './Play'
import { buildQrText, parseSongUrl, type ParsedSongUrl } from './songUrl'

const screens = ['Play', 'Config', 'Print'] as const
type Screen = (typeof screens)[number]

function currentScreen(): Screen {
  const hash = window.location.hash.slice(1).split('?')[0].toLowerCase()
  return screens.find((screen) => screen.toLowerCase() === hash) ?? 'Play'
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(currentScreen)
  const [storage] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      return { library: raw === null ? emptyLibrary() : parseLibrary(raw), error: '', raw }
    } catch (cause) {
      let raw: string | null = null
      try { raw = localStorage.getItem(STORAGE_KEY) } catch { /* Storage is inaccessible. */ }
      return { library: emptyLibrary(), error: `Cannot read saved data: ${cause instanceof Error ? cause.message : String(cause)}. Editing is disabled to protect it.`, raw }
    }
  })
  const [library, setLibrary] = useState(storage.library)
  const [saveError, setSaveError] = useState('')
  const [playing, setPlaying] = useState<ParsedSongUrl | null>(null)

  function save(next: Library): boolean {
    try {
      saveLibrary(next)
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
      <header><p className="eyebrow">MUSIC TIMELINE GAME</p><h1>scene-ster</h1></header>
      <nav aria-label="Main navigation">
        {screens.map((item) => <a key={item} href={`#${item.toLowerCase()}`} aria-current={screen === item ? 'page' : undefined}>{item}</a>)}
      </nav>
      <main>
        <h2>{screen}</h2>
        {(storage.error || saveError) && <p role="alert">{storage.error || saveError}</p>}
        {storage.error && storage.raw !== null && <a className="button" download="scene-ster-recovery.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(storage.raw)}`}>Download saved data for recovery</a>}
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
        {screen === 'Print' && <><p>Card printing will be added in a later step.</p>{(() => { const id = new URLSearchParams(window.location.hash.split('?')[1]).get('game'); const game = library.games.find(item => item.id === id); return game ? <p>Selected game: {game.name}</p> : null })()}</>}
      </main>
    </div>
  )
}
