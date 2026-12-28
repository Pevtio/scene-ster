export type Source = 'spotify' | 'youtube' | 'bandcamp'
export type ParsedSongUrl = { source: Source; canonicalUrl: string; bandcampId?: string }
export type UrlResult = { ok: true; value: ParsedSongUrl } | { ok: false; error: string }

const help = 'Copy a track link from Spotify, YouTube, or a Bandcamp artist page and paste it here.'

export function parseSongUrl(text: string): UrlResult {
  let url: URL
  try {
    url = new URL(text.trim())
  } catch {
    return { ok: false, error: `Invalid URL. ${help}` }
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) {
    return { ok: false, error: `Use a standard HTTPS link without credentials or a port. ${help}` }
  }
  const host = url.hostname
  const spotify = host === 'open.spotify.com' && url.pathname.match(/^\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?track\/([a-zA-Z0-9]+)\/?$/i)
  if (spotify) {
    return { ok: true, value: { source: 'spotify', canonicalUrl: `https://open.spotify.com/track/${spotify[1]}` } }
  }
  let youtubeId: string | null = null
  if ((host === 'www.youtube.com' || host === 'm.youtube.com') && url.pathname === '/watch' && url.searchParams.getAll('v').length === 1) {
    youtubeId = url.searchParams.get('v')
  } else if (host === 'youtu.be') {
    youtubeId = url.pathname.match(/^\/([a-zA-Z0-9_-]+)\/?$/)?.[1] ?? null
  }
  if (youtubeId && /^[a-zA-Z0-9_-]+$/.test(youtubeId)) {
    return { ok: true, value: { source: 'youtube', canonicalUrl: `https://www.youtube.com/watch?v=${youtubeId}` } }
  }
  const bandcamp = host.match(/^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?)\.bandcamp\.com$/)
  const track = url.pathname.match(/^\/track\/([a-zA-Z0-9_-]+)\/?$/)
  if (bandcamp && track) {
    const ids = url.searchParams.getAll('bc')
    if (ids.length > 1 || (ids.length === 1 && !/^\d+$/.test(ids[0]))) {
      return { ok: false, error: 'The Bandcamp track ID must contain digits only. Copy the track link and its numeric ID again.' }
    }
    return { ok: true, value: { source: 'bandcamp', canonicalUrl: `https://${host}/track/${track[1]}`, ...(ids.length ? { bandcampId: ids[0] } : {}) } }
  }
  return { ok: false, error: `This is not a supported track link. ${help} Playlist, short Spotify, YouTube Music, and Bandcamp custom-domain links are not supported.` }
}

export function buildQrText(song: { url: string; bandcampId?: string }): string {
  const parsed = parseSongUrl(song.url)
  if (!parsed.ok) throw new Error(parsed.error)
  const id = song.bandcampId ?? parsed.value.bandcampId
  if (id && (parsed.value.source !== 'bandcamp' || !/^\d+$/.test(id))) {
    throw new Error('A Bandcamp track ID must contain digits only and belong to a Bandcamp link.')
  }
  const url = new URL(parsed.value.canonicalUrl)
  if (id) url.searchParams.set('bc', id)
  return url.toString()
}
