import type { ParsedSongUrl } from './songUrl'

export default function Player({ song }: { song: ParsedSongUrl }) {
  const youtubeId = song.source === 'youtube' ? new URL(song.canonicalUrl).searchParams.get('v') : null
  return <section className="panel" aria-label="Player">
    {youtubeId && <iframe title="YouTube player" className="player" src={`https://www.youtube.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
    {song.source === 'bandcamp' && song.bandcampId && <iframe title="Bandcamp player" className="bandcamp-player" src={`https://bandcamp.com/EmbeddedPlayer/track=${song.bandcampId}/size=large/bgcol=333333/linkcol=ffffff/transparent=true/`} seamless />}
    <a className="button" href={song.canonicalUrl} target="_blank" rel="noopener noreferrer">Open in {song.source === 'spotify' ? 'Spotify' : song.source === 'youtube' ? 'YouTube' : 'Bandcamp'}</a>
  </section>
}
