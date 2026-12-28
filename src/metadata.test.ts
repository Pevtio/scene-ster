// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import youtube from './fixtures/youtube-oembed.json'
import recordings from './fixtures/musicbrainz-recordings.json'
import { parseBandcampEmbed, parseYouTubeTitle, recordingMatches } from './metadata'

describe('metadata parsing', () => {
  it('parses YouTube oEmbed titles, topic channels and noise without removing live information', () => {
    expect(youtube.map(item => parseYouTubeTitle(item.title, item.author_name))).toEqual([
      { artist: 'Daft Punk', title: 'One More Time' },
      { artist: 'Daft Punk', title: 'One More Time' },
      { artist: 'An Artist', title: 'A Song (Live at Wembley)' },
      { artist: 'Rick Astley', title: 'Never Gonna Give You Up' },
    ])
  })
  it('extracts Bandcamp text without adding pasted markup to the document', () => {
    const embed = '<iframe src="https://bandcamp.com/EmbeddedPlayer/track=123/size=large/"><a href="https://artist.bandcamp.com/track/a-song?from=embed">A &amp; B by Artist</a><script>window.injected = true</script></iframe>'
    expect(parseBandcampEmbed(embed)).toEqual({ bandcampId: '123', url: 'https://artist.bandcamp.com/track/a-song', title: 'A & B', artist: 'Artist' })
    expect(document.querySelector('iframe')).toBeNull()
    expect(() => parseBandcampEmbed('<iframe src="/track=123/"><a href="https://evil.example/track/a">A by B</a></iframe>')).toThrow()
  })
  it('keeps additional separators in a title', () => {
    expect(parseYouTubeTitle('Artist - Title - Radio Edit', 'Channel')).toEqual({ artist: 'Artist', title: 'Title - Radio Edit' })
  })
  it('sorts good dated MusicBrainz recordings by earliest release', () => {
    const matches = recordingMatches(recordings.recordings)
    expect(matches.map(item => item.id)).toEqual(['early', 'later'])
    expect(matches[0].date.slice(0, 4)).toBe('2000')
    expect(recordingMatches([])).toEqual([])
  })
})
