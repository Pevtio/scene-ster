import { useEffect, useRef, useState } from 'react'
import QrScanner from 'qr-scanner'
import Player, { type PlayerHandle } from './Player'
import { parseSongUrl, type ParsedSongUrl } from './songUrl'
import { useWakeLock } from './useWakeLock'

function cameraError(cause: unknown): string {
  const name = cause && typeof cause === 'object' && 'name' in cause ? cause.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') return 'Camera permission was denied. Allow camera access in your browser settings and try again.'
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return 'No camera was found. Connect a camera and try again.'
  return `Could not start the camera. Check camera access and try again. ${cause instanceof Error ? cause.message : String(cause)}`
}

export default function Play({ song, setSong }: { song: ParsedSongUrl | null; setSong: (song: ParsedSongUrl | null) => void }) {
  const [scanning, setScanning] = useState(false)
  const [message, setMessage] = useState('')
  const [playerStarted, setPlayerStarted] = useState(false)
  const wakeMessage = useWakeLock(scanning || !!song)
  const video = useRef<HTMLVideoElement>(null)
  const player = useRef<PlayerHandle>(null)

  useEffect(() => {
    if (!scanning || !video.current) return
    let active = true
    const scanner = new QrScanner(video.current, result => {
      if (!active) return
      const parsed = parseSongUrl(result.data)
      if (!parsed.ok) { setMessage('Not a supported song card. Try another card.'); return }
      active = false
      scanner.stop()
      setScanning(false)
      setMessage('')
      navigator.vibrate?.(100)
      setSong(parsed.value)
    }, { preferredCamera: 'environment', returnDetailedScanResult: true })
    const hidden = () => {
      if (document.hidden) {
        active = false
        scanner.stop()
        setScanning(false)
        setMessage('Camera stopped because the app was hidden. Tap Scan card to resume.')
      }
    }
    document.addEventListener('visibilitychange', hidden)
    void scanner.start().then(() => { if (!active) scanner.stop() }).catch(cause => {
      if (active) { setMessage(cameraError(cause)); setScanning(false) }
    })
    return () => { active = false; document.removeEventListener('visibilitychange', hidden); scanner.destroy() }
  }, [scanning, setSong])

  function scan() {
    player.current?.stop()
    setPlayerStarted(true)
    setSong(null)
    setMessage('')
    setScanning(true)
  }
  return <div className="stack">
    <p>Scan your card and keep the screen hidden.</p>
    {scanning && <video ref={video} className="camera" muted playsInline aria-label="Camera preview" />}
    {message && <p role="status">{message}</p>}
    {wakeMessage && <p role="status">{wakeMessage}</p>}
    {playerStarted && <Player ref={player} song={song} />}
    {scanning ? <button className="secondary" onClick={() => setScanning(false)}>Stop camera</button> : <button onClick={scan}>{song ? 'Scan next card' : 'Scan card'}</button>}
  </div>
}
