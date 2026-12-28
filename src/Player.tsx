import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { ParsedSongUrl } from './songUrl'
import { loadYouTubeApi, type YouTubePlayer } from './youtubeApi'

export type PlayerHandle = { stop: () => void }

const Player = forwardRef<PlayerHandle, { song: ParsedSongUrl | null }>(function Player({ song }, ref) {
  const host = useRef<HTMLDivElement>(null)
  const player = useRef<YouTubePlayer | null>(null)
  const ready = useRef(false)
  const selected = useRef<string | null>(null)
  const playing = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState('')
  const [playerReady, setPlayerReady] = useState(false)
  const youtubeId = song?.source === 'youtube' ? new URL(song.canonicalUrl).searchParams.get('v') : null

  function stop() {
    selected.current = null
    playing.current = false
    window.clearTimeout(timer.current)
    setNotice(null)
    setError(null)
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
            setPlayerReady(true)
          },
          onStateChange: event => {
            if (!active || !selected.current) return
            if (event.data === 1) {
              playing.current = true
              window.clearTimeout(timer.current)
              setNotice(null)
              setError(null)
            }
          },
          onError: () => {
            if (!active || !selected.current) return
            window.clearTimeout(timer.current)
            setNotice(null)
            setError(selected.current)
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
      window.clearTimeout(timer.current)
      instance?.destroy()
      player.current = null
      container.replaceChildren()
    }
  }, [])

  useEffect(() => {
    selected.current = youtubeId
    playing.current = false
    window.clearTimeout(timer.current)
    if (!youtubeId) return
    timer.current = window.setTimeout(() => {
      if (selected.current === youtubeId && !playing.current) setNotice(youtubeId)
    }, 2000)
    return () => window.clearTimeout(timer.current)
  }, [youtubeId])

  useEffect(() => {
    if (playerReady && youtubeId && selected.current === youtubeId) player.current?.loadVideoById(youtubeId)
  }, [playerReady, youtubeId])

  return <section className="panel" aria-label="Player">
    <div ref={host} />
    {youtubeId && notice === youtubeId && <p role="status">Tap play</p>}
    {loadError && <p role="alert">{loadError}</p>}
    {youtubeId && error === youtubeId && <p role="alert">YouTube could not play this video. Use the YouTube link instead.</p>}
    {song && <a className="button" href={song.canonicalUrl} target="_blank" rel="noopener noreferrer">Open in {song.source === 'spotify' ? 'Spotify' : song.source === 'youtube' ? 'YouTube' : 'Bandcamp'}</a>}
  </section>
})

export default Player
