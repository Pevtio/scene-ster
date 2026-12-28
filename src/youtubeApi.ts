export type YouTubePlayer = {
  loadVideoById: (videoId: string) => void
  stopVideo: () => void
  destroy: () => void
  getIframe: () => HTMLIFrameElement
}

export type YouTubeApi = {
  Player: new (element: HTMLElement, options: {
    playerVars: { playsinline: number; origin: string }
    events: {
      onReady: (event: { target: YouTubePlayer }) => void
      onStateChange: (event: { data: number }) => void
      onError: (event: { data: number }) => void
    }
  }) => YouTubePlayer
}

declare global {
  interface Window {
    YT?: YouTubeApi
    onYouTubeIframeAPIReady?: () => void
  }
}

let pending: Promise<YouTubeApi> | undefined

export function loadYouTubeApi(): Promise<YouTubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (pending) return pending
  pending = new Promise<YouTubeApi>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady
    const script = document.createElement('script')
    let timer: number
    function cleanup() {
      window.clearTimeout(timer)
      script.removeEventListener('error', failed)
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previous
    }
    function failed() {
      cleanup()
      script.remove()
      reject(new Error('YouTube player could not load. Use the YouTube link instead.'))
    }
    function ready() {
      cleanup()
      try { previous?.() } finally {
        if (window.YT?.Player) resolve(window.YT)
        else reject(new Error('YouTube player is unavailable. Use the YouTube link instead.'))
      }
    }
    window.onYouTubeIframeAPIReady = ready
    script.src = 'https://www.youtube.com/iframe_api'
    script.addEventListener('error', failed)
    timer = window.setTimeout(failed, 15000)
    document.head.appendChild(script)
  }).catch((cause: unknown) => {
    pending = undefined
    throw cause
  })
  return pending
}
