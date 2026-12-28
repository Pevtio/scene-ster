import { describe, expect, it } from 'vitest'
import { buildQrText, parseSongUrl } from './songUrl'

describe('song links', () => {
  it.each([
    ['https://open.spotify.com/track/abc123?si=123', 'spotify', 'https://open.spotify.com/track/abc123'],
    ['https://open.spotify.com/intl-hu/track/abc123', 'spotify', 'https://open.spotify.com/track/abc123'],
    ['https://www.youtube.com/watch?v=abc_123&list=PL123', 'youtube', 'https://www.youtube.com/watch?v=abc_123'],
    ['https://m.youtube.com/watch?v=abc-123&utm=x', 'youtube', 'https://www.youtube.com/watch?v=abc-123'],
    ['https://youtu.be/abc-123?t=20', 'youtube', 'https://www.youtube.com/watch?v=abc-123'],
    ['https://artist.bandcamp.com/track/a-song?from=search&bc=123', 'bandcamp', 'https://artist.bandcamp.com/track/a-song'],
  ])('accepts %s', (input, source, canonicalUrl) => {
    expect(parseSongUrl(input)).toMatchObject({ ok: true, value: { source, canonicalUrl } })
  })
  it.each([
    'https://music.youtube.com/watch?v=abc', 'https://www.youtube.com/playlist?list=PL1',
    'https://open.spotify.com/playlist/abc', 'https://spotify.link/abc',
    'https://open.spotify.com.evil.com/track/abc', 'javascript:alert(1)', 'plain text',
    'https://artist.bandcamp.com/track/song?bc=abc', 'https://artist.bandcamp.com/track/song?bc=1&bc=2',
    'https://evilbandcamp.com/track/song', 'https://open.spotify.com@evil.com/track/abc',
  ])('rejects %s with guidance', (input) => {
    const result = parseSongUrl(input)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/copy|paste/i)
  })
  it('builds QR content with a numeric Bandcamp id and removes tracking', () => {
    expect(buildQrText({ url: 'https://artist.bandcamp.com/track/song?utm=x', bandcampId: '123' })).toBe('https://artist.bandcamp.com/track/song?bc=123')
    expect(buildQrText({ url: 'https://artist.bandcamp.com/track/song?bc=456' })).toContain('bc=456')
    expect(() => buildQrText({ url: 'https://artist.bandcamp.com/track/song', bandcampId: '1x' })).toThrow()
    expect(() => buildQrText({ url: 'https://youtu.be/abc', bandcampId: '1' })).toThrow()
  })
})
