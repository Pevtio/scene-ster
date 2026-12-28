import { useEffect, useState } from 'react'
import CardsScreen from './CardsScreen'
import Play from './Play'
import type { ParsedSongUrl } from './songUrl'

type Screen = 'Cards' | 'Scan'

function currentScreen(): Screen {
  const hash = window.location.hash.toLowerCase().split('?')[0]
  return hash === '#cards' || hash === '#config' || hash === '#print' ? 'Cards' : 'Scan'
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(currentScreen)
  const [playing, setPlaying] = useState<ParsedSongUrl | null>(null)
  const [storageError, setStorageError] = useState('')

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      localStorage.removeItem('scene-ster-library-v1')
      localStorage.removeItem('scene-ster-library-v2')
      localStorage.removeItem('scene-ster-lookups-enabled')
      localStorage.removeItem('scene-ster-musicbrainz-last-request')
    }).catch(cause => {
      if (active) setStorageError(`Could not remove old saved game data: ${cause instanceof Error ? cause.message : String(cause)}`)
    })
    const update = () => {
      const next = currentScreen()
      setScreen(next)
      if (next !== 'Scan') setPlaying(null)
    }
    window.addEventListener('hashchange', update)
    return () => { active = false; window.removeEventListener('hashchange', update) }
  }, [])

  return <div className="app">
    <header><p className="eyebrow">MUSIC TIMELINE GAME</p><h1>scene-ster</h1></header>
    <nav aria-label="Main navigation">
      {(['Cards', 'Scan'] as const).map(item => <a key={item} href={`#${item.toLowerCase()}`} aria-current={screen === item ? 'page' : undefined}>{item}</a>)}
    </nav>
    <main>
      {storageError && <p role="alert">{storageError}</p>}
      <div hidden={screen !== 'Cards'}><h2>Cards</h2><CardsScreen /></div>
      {screen === 'Scan' && <><h2>Scan</h2><Play song={playing} setSong={setPlaying} /></>}
      <section className="guide" aria-label="Quick guide">
        <ol>
          <li>Get template</li>
          <li>List songs</li>
          <li>Fill data</li>
          <li>Import</li>
          <li>Print cards</li>
          <li>Scan</li>
          <li>Phone down</li>
          <li>Guess timeline</li>
        </ol>
      </section>
      <details><summary>How to play</summary><p>One person is the game master and does not play. They scan each card and keep the screen hidden. The other players place the song in their timeline by release year, then turn the card over to check.</p></details>
    </main>
  </div>
}
