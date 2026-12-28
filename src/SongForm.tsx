import { useEffect, useRef, useState, type FormEvent } from 'react'
import { makeSong, type Library, type ReviewField, type Song, type SongInput } from './data'
import { lookupSpotify, lookupYears, lookupYouTube, parseBandcampEmbed, type Metadata, type RecordingMatch } from './metadata'
import { parseSongUrl } from './songUrl'

const blank: SongInput = { url: '', artist: '', title: '', year: '', bandcampId: '' }
type EditableField = Exclude<keyof SongInput, 'review'>

export default function SongForm({ library, saveSong, initial, initialInput, cancel, lookupsEnabled }: {
  library: Library; saveSong: (song: Song) => boolean; initial?: Song; initialInput?: SongInput; cancel?: () => void; lookupsEnabled: () => boolean
}) {
  const [form, setForm] = useState<SongInput>(initial ? { ...initial, year: String(initial.year).padStart(4, '0') } : initialInput ?? blank)
  const formRef = useRef(form)
  const dirty = useRef(new Set<EditableField>())
  const alive = useRef(true)
  const generation = useRef(0)
  const [embed, setEmbed] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [matches, setMatches] = useState<RecordingMatch[]>([])
  useEffect(() => {
    alive.current = true
    const requestGeneration = generation
    return () => { alive.current = false; requestGeneration.current++ }
  }, [])
  const parsed = parseSongUrl(form.url)
  const duplicate = parsed.ok && library.songs.find(song => song.id !== initial?.id && song.url === parsed.value.canonicalUrl)
  function change(next: SongInput) { formRef.current = next; setForm(next) }
  function update(field: EditableField, value: string) {
    dirty.current.add(field)
    if (field === 'url' || field === 'artist' || field === 'title') { generation.current++; setBusy(false); setMatches([]) }
    change({ ...formRef.current, [field]: value })
  }
  function apply(values: Metadata | { year: string }) {
    const next = { ...formRef.current }
    const review = new Set(next.review ?? [])
    for (const [field, value] of Object.entries(values) as [ReviewField, string][]) {
      if (value && !dirty.current.has(field) && !next[field]) {
        next[field] = value
        review.add(field)
      }
    }
    next.review = [...review]
    change(next)
  }
  async function lookup() {
    const current = formRef.current
    const url = parseSongUrl(current.url)
    if (!url.ok) { setError(url.error); return }
    if (!lookupsEnabled()) { setError('Online lookups are disabled. Enter details manually.'); return }
    const request = ++generation.current
    setBusy(true); setError(''); setStatus('Looking up details…'); setMatches([])
    const errors: string[] = []
    try {
      let metadata: Metadata = {}
      try {
        if (url.value.source === 'youtube') metadata = await lookupYouTube(url.value.canonicalUrl)
        if (url.value.source === 'spotify') metadata = await lookupSpotify(url.value.canonicalUrl, lookupsEnabled)
      } catch (cause) { errors.push(cause instanceof Error ? cause.message : String(cause)) }
      if (!alive.current || request !== generation.current) return
      if (!lookupsEnabled()) { setStatus('Online lookups were disabled.'); return }
      apply(metadata)
      const { artist, title } = formRef.current
      if (artist.trim() && title.trim()) {
        try {
          const found = await lookupYears(artist, title, lookupsEnabled)
          if (!alive.current || request !== generation.current) return
          setMatches(found)
          if (found.length) apply({ year: found[0].date.slice(0, 4) })
          else errors.push('MusicBrainz found no good dated matches. Enter a year manually.')
        } catch (cause) { errors.push(cause instanceof Error ? cause.message : String(cause)) }
      } else if (url.value.source === 'spotify') errors.push('No MusicBrainz recording found for this Spotify link. Enter artist and title manually.')
      else if (url.value.source === 'bandcamp') errors.push('Paste the Bandcamp embed code or enter artist and title manually.')
      if (!alive.current || request !== generation.current) return
      setError(errors.join(' '))
      setStatus('Lookup finished. Please check suggested fields.')
    } finally { if (alive.current && request === generation.current) setBusy(false) }
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    try {
      const song = makeSong(formRef.current, initial?.id)
      if (duplicate && !window.confirm(`This link is already in the library as ${duplicate.artist} — ${duplicate.title}. Save another copy?`)) return
      if (saveSong(song)) { generation.current++; dirty.current.clear(); change(blank); setEmbed(''); setError(''); setStatus(''); setMatches([]); cancel?.() }
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) }
  }
  const label = (name: ReviewField) => form.review?.includes(name) ? ' — please check' : ''
  return <form onSubmit={submit} className="panel">
    <h3>{initial ? 'Edit song' : initialInput ? 'Complete imported song' : 'Add song'}</h3>
    <label>Track URL{label('url')}<input required type="url" value={form.url} onChange={event => update('url', event.target.value)} /></label>
    <label>Artist{label('artist')}<input required value={form.artist} onChange={event => update('artist', event.target.value)} /></label>
    <label>Title{label('title')}<input required value={form.title} onChange={event => update('title', event.target.value)} /></label>
    <label>Year{label('year')}<input required inputMode="numeric" pattern="[0-9]{4}" value={form.year} onChange={event => update('year', event.target.value)} /></label>
    {(parsed.ok && parsed.value.source === 'bandcamp' || embed) && <label>Bandcamp track ID (optional){label('bandcampId')}<input inputMode="numeric" value={form.bandcampId ?? ''} onChange={event => update('bandcampId', event.target.value)} /></label>}
    <label>Paste Bandcamp embed code<textarea value={embed} onChange={event => setEmbed(event.target.value)} /></label>
    <button type="button" onClick={() => {
      try {
        const details = parseBandcampEmbed(embed)
        const existing = formRef.current.url.trim() ? parseSongUrl(formRef.current.url) : null
        if (existing && (!existing.ok || existing.value.canonicalUrl !== details.url)) throw new Error('The embed code does not match the entered track URL. Check the link before extracting details.')
        apply(details); setError(''); setStatus('Bandcamp details extracted. Please check suggested fields.')
      } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) }
    }}>Extract Bandcamp details</button>
    {!initial && <button type="button" disabled={busy || !lookupsEnabled()} onClick={() => void lookup()}>{busy ? 'Looking up…' : 'Look up song and year'}</button>}
    {matches.length > 0 && <fieldset><legend>MusicBrainz matches (earliest suggested)</legend>
      {matches.map(match => <button key={match.id} type="button" onClick={() => {
        if (dirty.current.has('year') || (formRef.current.year && !formRef.current.review?.includes('year'))) { setError('Year was entered manually; change it manually to use this match.'); return }
        change({ ...formRef.current, year: match.date.slice(0, 4), review: [...new Set([...(formRef.current.review ?? []), 'year' as const])] })
      }}>{match.date} · {match.artist} — {match.title}{match.disambiguation ? ` (${match.disambiguation})` : ''}</button>)}
    </fieldset>}
    {!!form.review?.length && <button type="button" onClick={() => change({ ...formRef.current, review: [] })}>Confirm checked fields</button>}
    {duplicate && <p className="notice">This link is already in your library.</p>}
    {status && <p role="status">{status}</p>}
    {error && <p role="alert">{error}</p>}
    <div className="row"><button type="submit">{initial ? 'Save changes' : initialInput ? 'Complete row' : 'Add song'}</button>{cancel && <button type="button" onClick={cancel}>Cancel</button>}</div>
  </form>
}
