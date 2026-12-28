import { extractBandcampId } from './data'
import { parseSongUrl } from './songUrl'

export type Metadata = { artist?: string; title?: string; url?: string; bandcampId?: string }
export type RecordingMatch = { id: string; artist: string; title: string; date: string; score: number; disambiguation: string }

function cleanTitle(value: string): string {
  return value.replace(/\s*[[(](?:official\s*(?:music\s*)?(?:video|audio|visualizer|lyric\s*video)|lyrics?|(?:(?:4k|\d{4})\s+)?remaster(?:ed)?(?:\s+\d{4})?|hd|hq)[^\])]*[\])]/gi, '').trim()
}

export function parseYouTubeTitle(title: string, channel: string): Metadata {
  const cleaned = cleanTitle(title)
  const parts = cleaned.match(/^(.+?)\s+[-–—]\s+(.+)$/)
  if (parts) return { artist: parts[1].trim(), title: parts[2].trim() }
  const artist = channel.replace(/\s*-\s*Topic$/i, '').trim()
  return { ...(artist ? { artist } : {}), ...(cleaned ? { title: cleaned } : {}) }
}

function decodeText(value: string): string {
  const textarea = document.createElement('textarea')
  textarea.innerHTML = value.replace(/<[^>]*>/g, '')
  return textarea.value.trim()
}

export function parseBandcampEmbed(embed: string): Metadata {
  const bandcampId = extractBandcampId(embed)
  const links = embed.matchAll(/<a\b[^>]*\bhref\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a\s*>/gi)
  for (const link of links) {
    const url = decodeText(link[2])
    const parsed = parseSongUrl(url)
    if (!parsed.ok || parsed.value.source !== 'bandcamp') continue
    const text = decodeText(link[3])
    const parts = text.match(/^(.+?)\s+by\s+(.+)$/i)
    return { bandcampId, url: parsed.value.canonicalUrl, ...(parts ? { title: parts[1].trim(), artist: parts[2].trim() } : {}) }
  }
  throw new Error('Could not find a supported Bandcamp track link in the embed code.')
}

type Credit = { name?: string; joinphrase?: string; artist?: { name?: string } }
type Recording = { id?: string; title?: string; score?: number | string; 'first-release-date'?: string; 'artist-credit'?: Credit[]; disambiguation?: string }

export function recordingMatches(recordings: Recording[]): RecordingMatch[] {
  return recordings.flatMap(recording => {
    const date = recording['first-release-date'] ?? ''
    const artist = recording['artist-credit']?.map(credit => `${credit.name ?? credit.artist?.name ?? ''}${credit.joinphrase ?? ''}`).join('').trim() ?? ''
    const score = Number(recording.score ?? 0)
    if (!recording.id || !recording.title || !artist || !Number.isFinite(score) || score < 90 || !/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(date)) return []
    return [{ id: recording.id, artist, title: recording.title, date, score, disambiguation: recording.disambiguation ?? '' }]
  }).sort((a, b) => a.date.localeCompare(b.date))
}

const cache = new Map<string, unknown>()
const LAST_REQUEST_KEY = 'scene-ster-musicbrainz-last-request'
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function musicBrainz(url: string, enabled: () => boolean): Promise<unknown> {
  if (!enabled()) throw new Error('Online lookups are disabled.')
  if (cache.has(url)) return cache.get(url)
  if (!navigator.locks) throw new Error('MusicBrainz lookup requires browser Web Locks to coordinate the rate limit. Enter the details manually.')
  return navigator.locks.request('scene-ster-musicbrainz', async () => {
    if (!enabled()) throw new Error('Online lookups are disabled.')
    if (cache.has(url)) return cache.get(url)
    for (let attempt = 0; attempt < 3; attempt++) {
      const last = Number(localStorage.getItem(LAST_REQUEST_KEY) ?? 0)
      await sleep(Math.max(0, last + 1100 - Date.now()))
      if (!enabled()) throw new Error('Online lookups are disabled.')
      localStorage.setItem(LAST_REQUEST_KEY, String(Date.now()))
      const response = await fetch(url)
      if (response.status === 404) { cache.set(url, null); return null }
      if (response.status === 429 || response.status === 503) {
        const retryAfter = response.headers.get('Retry-After')
        const seconds = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : 0
        const dateDelay = retryAfter ? Date.parse(retryAfter) - Date.now() : 0
        const delay = Math.max(2000 * 2 ** attempt, seconds * 1000, Number.isFinite(dateDelay) ? dateDelay : 0)
        localStorage.setItem(LAST_REQUEST_KEY, String(Date.now() + delay))
        if (attempt < 2) continue
      }
      if (!response.ok) throw new Error(`MusicBrainz returned HTTP ${response.status}. Try again later or enter details manually.`)
      const result: unknown = await response.json()
      cache.set(url, result)
      return result
    }
    throw new Error('MusicBrainz is unavailable. Try again later or enter details manually.')
  })
}

export async function lookupYouTube(url: string): Promise<Metadata> {
  const endpoint = new URL('https://www.youtube.com/oembed')
  endpoint.searchParams.set('url', url)
  endpoint.searchParams.set('format', 'json')
  const key = endpoint.toString()
  if (cache.has(key)) return cache.get(key) as Metadata
  let response: Response
  try { response = await fetch(endpoint) }
  catch { throw new Error('YouTube lookup failed or was blocked by the browser. Enter the details manually; no proxy was used.') }
  if (!response.ok) throw new Error(`YouTube lookup returned HTTP ${response.status}. Enter the details manually.`)
  const data: unknown = await response.json()
  if (!data || typeof data !== 'object' || !('title' in data) || typeof data.title !== 'string' || !('author_name' in data) || typeof data.author_name !== 'string') throw new Error('YouTube returned an invalid response.')
  const result = parseYouTubeTitle(data.title, data.author_name)
  cache.set(key, result)
  return result
}

export async function lookupSpotify(url: string, enabled: () => boolean): Promise<Metadata> {
  const endpoint = new URL('https://musicbrainz.org/ws/2/url')
  endpoint.search = new URLSearchParams({ resource: url, inc: 'recording-rels', fmt: 'json' }).toString()
  const data = await musicBrainz(endpoint.toString(), enabled) as { relations?: { recording?: Recording }[] } | null
  let recording = data?.relations?.find(relation => relation.recording)?.recording
  if (!recording?.id) return {}
  if (!recording['artist-credit']?.length) {
    const recordingUrl = new URL(`https://musicbrainz.org/ws/2/recording/${encodeURIComponent(recording.id)}`)
    recordingUrl.search = new URLSearchParams({ inc: 'artist-credits', fmt: 'json' }).toString()
    const details = await musicBrainz(recordingUrl.toString(), enabled) as Recording | null
    if (details) recording = details
  }
  const artist = recording['artist-credit']?.map(credit => `${credit.name ?? credit.artist?.name ?? ''}${credit.joinphrase ?? ''}`).join('').trim()
  return { ...(artist ? { artist } : {}), ...(recording.title ? { title: recording.title } : {}) }
}

export async function lookupYears(artist: string, title: string, enabled: () => boolean): Promise<RecordingMatch[]> {
  const escape = (text: string) => text.replace(/([+\-&|!(){}[\]^"~*?:\\/])/g, '\\$1')
  const endpoint = new URL('https://musicbrainz.org/ws/2/recording')
  endpoint.search = new URLSearchParams({ query: `recording:"${escape(title)}" AND artist:"${escape(artist)}"`, fmt: 'json', limit: '25' }).toString()
  const data = await musicBrainz(endpoint.toString(), enabled) as { recordings?: Recording[] } | null
  if (!data || !Array.isArray(data.recordings)) throw new Error('MusicBrainz returned an invalid response.')
  return recordingMatches(data.recordings)
}
