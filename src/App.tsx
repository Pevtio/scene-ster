import { useEffect, useState } from 'react'

const screens = ['Play', 'Config', 'Print'] as const
type Screen = (typeof screens)[number]

function currentScreen(): Screen {
  const hash = window.location.hash.slice(1).toLowerCase()
  return screens.find((screen) => screen.toLowerCase() === hash) ?? 'Play'
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(currentScreen)

  useEffect(() => {
    const update = () => setScreen(currentScreen())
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
        {screen === 'Play' && <p>Game master only: keep the screen hidden.</p>}
        {screen === 'Config' && <p>Your song library and games will appear here.</p>}
        {screen === 'Print' && <p>Card printing will appear here.</p>}
      </main>
    </div>
  )
}
