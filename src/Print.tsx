import { useState } from 'react'
import fontUrl from './assets/NotoSans-Regular.ttf?url'
import type { Flip } from './cards'
import type { Library } from './data'

export default function Print({ library }: { library: Library }) {
  const [gameId, setGameId] = useState(() => new URLSearchParams(window.location.hash.split('?')[1]).get('game') ?? '')
  const [flip, setFlip] = useState<Flip>('long')
  const [offsetX, setOffsetX] = useState('0')
  const [offsetY, setOffsetY] = useState('0')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const game = library.games.find(item => item.id === gameId)
  const songs = game ? game.songIds.flatMap(id => {
    const song = library.songs.find(item => item.id === id)
    return song ? [song] : []
  }) : []
  const unconfirmed = songs.filter(song => song.review?.length)

  async function download(test: boolean) {
    if (!test && (!game || !songs.length)) { setError('Choose a game containing at least one song.'); return }
    if (!test && unconfirmed.length && !window.confirm(`${unconfirmed.length} songs have unconfirmed details:\n${unconfirmed.map(song => `${song.artist} — ${song.title}`).join('\n')}\n\nMake a PDF anyway?`)) return
    const x = Number(offsetX)
    const y = Number(offsetY)
    if (!offsetX.trim() || !offsetY.trim() || !Number.isFinite(x) || !Number.isFinite(y)) { setError('Enter numeric offsets in millimetres.'); return }
    setBusy(true); setError('')
    try {
      const response = await fetch(fontUrl)
      if (!response.ok) throw new Error(`Could not load the bundled font (HTTP ${response.status}).`)
      const { alignmentSongs, makeCardsPdf } = await import('./cards')
      const bytes = await makeCardsPdf(test ? alignmentSongs() : songs, { flip, offsetX: x, offsetY: y }, new Uint8Array(await response.arrayBuffer()))
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes).buffer], { type: 'application/pdf' }))
      const link = document.createElement('a')
      link.href = url
      link.download = test ? 'scene-ster-alignment-test.pdf' : 'scene-ster-cards.pdf'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (cause) {
      setError(`Could not create PDF: ${cause instanceof Error ? cause.message : String(cause)}`)
    } finally { setBusy(false) }
  }

  return <section className="panel">
    <label>Choose game<select value={game?.id ?? ''} onChange={event => setGameId(event.target.value)}><option value="">Choose game</option>{library.games.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
    {game && <p>{songs.length} songs · {Math.ceil(songs.length / 12)} sheets{unconfirmed.length ? ` · ${unconfirmed.length} songs need checking` : ''}</p>}
    <label>Double-sided flip<select value={flip} onChange={event => setFlip(event.target.value === 'short' ? 'short' : 'long')}><option value="long">Long edge</option><option value="short">Short edge</option></select></label>
    <div className="row">
      <label>Back horizontal offset (mm; positive moves right)<input type="number" step="0.1" min="-15" max="15" value={offsetX} onChange={event => setOffsetX(event.target.value)} /></label>
      <label>Back vertical offset (mm; positive moves up)<input type="number" step="0.1" min="-28.5" max="28.5" value={offsetY} onChange={event => setOffsetY(event.target.value)} /></label>
    </div>
    <p>Print on A4, double-sided, {flip === 'long' ? 'long edge' : 'short edge'}, at 100% / actual size. Print the alignment test first and adjust the back offsets if needed.</p>
    <div className="row">
      <button disabled={busy || !game || !songs.length} onClick={() => void download(false)}>{busy ? 'Creating PDF…' : 'Download PDF'}</button>
      <button disabled={busy} onClick={() => void download(true)}>Download one-sheet alignment test</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </section>
}
