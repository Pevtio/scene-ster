import { useState } from 'react'
import fontUrl from './assets/NotoSans-Regular.ttf?url'
import type { Flip } from './cards'
import type { Song } from './spreadsheet'

export default function Print({ songs, valid }: { songs: Song[]; valid: boolean }) {
  const [flip, setFlip] = useState<Flip>('long')
  const [offsetX, setOffsetX] = useState('0')
  const [offsetY, setOffsetY] = useState('0')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function download(test: boolean) {
    if (!test && (!valid || !songs.length)) { setError('Import a spreadsheet without errors first.'); return }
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
    <p>{songs.length} songs · {Math.ceil(songs.length / 12)} sheets</p>
    <button disabled={busy || !valid || !songs.length} onClick={() => void download(false)}>{busy ? 'Creating PDF…' : 'Download PDF'}</button>
    <details><summary>Print settings and alignment test</summary><div className="stack">
      <label>Double-sided flip<select value={flip} onChange={event => setFlip(event.target.value === 'short' ? 'short' : 'long')}><option value="long">Long edge</option><option value="short">Short edge</option></select></label>
      <div className="row">
        <label>Back horizontal offset (mm; positive moves right)<input type="number" step="0.1" min="-15" max="15" value={offsetX} onChange={event => setOffsetX(event.target.value)} /></label>
        <label>Back vertical offset (mm; positive moves up)<input type="number" step="0.1" min="-28.5" max="28.5" value={offsetY} onChange={event => setOffsetY(event.target.value)} /></label>
      </div>
      <p>Print on A4, double-sided, {flip === 'long' ? 'long edge' : 'short edge'}, at 100% / actual size. Print the alignment test first and adjust the back offsets if needed.</p>
      <button className="secondary" disabled={busy} onClick={() => void download(true)}>Download one-sheet alignment test</button></div>
    </details>
    {error && <p role="alert">{error}</p>}
  </section>
}
