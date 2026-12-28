import { useRef, useState } from 'react'
import Print from './Print'
import type { ImportResult } from './spreadsheet'

function saveFile(bytes: ArrayBuffer, name: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function CardsScreen() {
  const [result, setResult] = useState<ImportResult>({ songs: [], errors: [] })
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const importId = useRef(0)
  const fileInput = useRef<HTMLInputElement>(null)

  async function template() {
    try {
      const { makeTemplate } = await import('./spreadsheet')
      saveFile(await makeTemplate(), 'scene-ster-template.xlsx')
    } catch (cause) {
      setMessage(`Could not create template: ${cause instanceof Error ? cause.message : String(cause)}`)
    }
  }

  async function importFile(file: File) {
    const id = ++importId.current
    setResult({ songs: [], errors: [] })
    setMessage('')
    setBusy(true)
    try {
      const { readSpreadsheet } = await import('./spreadsheet')
      const next = await readSpreadsheet(await file.arrayBuffer())
      if (id === importId.current) setResult(next)
    } catch (cause) {
      if (id === importId.current) setMessage(`Could not read the spreadsheet: ${cause instanceof Error ? cause.message : String(cause)}`)
    } finally {
      if (id === importId.current) setBusy(false)
    }
  }

  return <div className="stack">
    <p>Download the template, fill in each song, then import it. Imported songs stay in memory only and are lost on reload.</p>
    <button onClick={() => void template()}>Download template</button>
    <button type="button" onClick={() => fileInput.current?.click()}>Import songs (xlsx)</button>
    <input ref={fileInput} hidden aria-label="Song spreadsheet" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={event => {
      const file = event.target.files?.[0]
      if (file) void importFile(file)
      event.target.value = ''
    }} />
    {busy && <p role="status">Reading spreadsheet…</p>}
    {message && <p role="alert">{message}</p>}
    {result.errors.length > 0 && <div className="error-list" role="alert"><p>Fix these errors in the spreadsheet and import it again:</p><ul>{result.errors.map((error, index) => <li key={index}>{error}</li>)}</ul></div>}
    <Print songs={result.songs} valid={!busy && !message && result.errors.length === 0} />
  </div>
}
