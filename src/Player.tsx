import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { ParsedSongUrl } from './songUrl'
import { loadYouTubeApi, type YouTubePlayer } from './youtubeApi'

export type PlayerHandle = { stop: () => void }

type Attempt = { id: string; countdownDone: boolean; loaded: boolean; playing: boolean }

const Player = forwardRef<PlayerHandle, { song: ParsedSongUrl | null }>(function Player({ song }, ref) {
  const host = useRef<HTMLDivElement>(null)
  const player = useRef<YouTubePlayer | null>(null)
  const ready = useRef(false)
  const attempt = useRef<Attempt | null>(null)
  const countdownTick = useRef<number | undefined>(undefined)
  const countdownLastTick = useRef<number | undefined>(undefined)
  const countdownEnd = useRef<number | undefined>(undefined)
  const playbackTimer = useRef<number | undefined>(undefined)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState('')
  const [cancelled, setCancelled] = useState(false)
  const youtubeId = song?.source === 'youtube' ? new URL(song.canonicalUrl).searchParams.get('v') : null

  function clearTimers() {
    window.clearTimeout(countdownTick.current)
    window.clearTimeout(countdownLastTick.current)
    window.clearTimeout(countdownEnd.current)
    window.clearTimeout(playbackTimer.current)
  }

  function loadWhenReady() {
    const current = attempt.current
    if (!current || !current.countdownDone || current.loaded || !ready.current || !player.current || document.hidden) return
    current.loaded = true
    playbackTimer.current = window.setTimeout(() => {
      if (attempt.current === current && !current.playing) setNotice(current.id)
    }, 2000)
    player.current.loadVideoById(current.id)
  }

  function stop() {
    attempt.current = null
    clearTimers()
    setCountdown(null)
    setNotice(null)
    setError(null)
    setCancelled(false)
    if (ready.current) player.current?.stopVideo()
  }
  useImperativeHandle(ref, () => ({ stop }))

  useEffect(() => {
    let active = true
    let instance: YouTubePlayer | null = null
    const container = host.current
    if (!container) return
    void loadYouTubeApi().then(api => {
      if (!active) return
      const mount = document.createElement('div')
      container.appendChild(mount)
      instance = new api.Player(mount, {
        playerVars: { playsinline: 1, origin: window.location.origin },
        events: {
          onReady: event => {
            if (!active) return
            player.current = event.target
            ready.current = true
            loadWhenReady()
          },
          onStateChange: event => {
            const current = attempt.current
            if (!active || !current?.loaded) return
            if (event.data === 1) {
              current.playing = true
              window.clearTimeout(playbackTimer.current)
              setNotice(null)
              setError(null)
            }
          },
          onError: () => {
            const current = attempt.current
            if (!active || !current?.loaded) return
            window.clearTimeout(playbackTimer.current)
            setNotice(null)
            setError(current.id)
          },
        },
      })
      player.current = instance
      const iframe = instance.getIframe()
      iframe.className = 'player'
      iframe.title = 'YouTube player'
      iframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture')
      iframe.allowFullscreen = true
      iframe.referrerPolicy = 'strict-origin-when-cross-origin'
    }).catch((cause: unknown) => {
      if (active) setLoadError(cause instanceof Error ? cause.message : String(cause))
    })
    return () => {
      active = false
      ready.current = false
      attempt.current = null
      clearTimers()
      instance?.destroy()
      player.current = null
      container.replaceChildren()
    }
  }, [])

  useEffect(() => {
    if (!youtubeId) return
    const current: Attempt = { id: youtubeId, countdownDone: false, loaded: false, playing: false }
    attempt.current = current
    if (document.hidden) {
      attempt.current = null
      return
    }
    countdownTick.current = window.setTimeout(() => {
      if (attempt.current === current) setCountdown(2)
    }, 1000)
    countdownLastTick.current = window.setTimeout(() => {
      if (attempt.current === current) setCountdown(1)
    }, 2000)
    countdownEnd.current = window.setTimeout(() => {
      if (attempt.current !== current || document.hidden) return
      current.countdownDone = true
      setCountdown(0)
      loadWhenReady()
    }, 3000)
    return () => {
      if (attempt.current === current) attempt.current = null
      clearTimers()
    }
  }, [youtubeId])

  useEffect(() => {
    function visibility() {
      if (!document.hidden) return
      clearTimers()
      if (attempt.current && !attempt.current.loaded) {
        attempt.current = null
        setCountdown(null)
        setCancelled(true)
      }
    }
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])

  return <section className="panel" aria-label="Player">
    {youtubeId && !cancelled && countdown !== 0 && <div className="countdown" role="status" aria-atomic="true">
      <p className="countdown-instruction">Put the phone face down</p>
      <span className="countdown-number">{countdown ?? 3}</span>
      <svg className="countdown-arrow" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <path d="M24 5v33M11 26l13 13 13-13" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>}
    <div className="player-host" ref={host} />
    {cancelled && <p role="status">Playback cancelled because the app was hidden. Scan the card again.</p>}
    {youtubeId && notice === youtubeId && <p role="status">Tap play</p>}
    {loadError && <p role="alert">{loadError}</p>}
    {youtubeId && error === youtubeId && <p role="alert">YouTube could not play this video. Use the YouTube link instead.</p>}
    {song && <a className="button secondary" href={song.canonicalUrl} target="_blank" rel="noopener noreferrer">Open in {song.source === 'spotify' ? 'Spotify' : song.source === 'youtube' ? 'YouTube' : 'Bandcamp'}</a>}
  </section>
})

export default Player
