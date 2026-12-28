# Project: music timeline card game (working name: SongLine)

## What it is
A mobile-first web app for a party game played with printed cards. A game master, who does
not play, scans the QR code on a card and plays the song. Players place the card in their
timeline by release year, then flip it to check. Use our own name, design and artwork, never
another game's branding.

## Stack
- Vite, React, TypeScript (strict). A normal website, not an installable PWA;
  no manifest, install prompts, or offline support. Keep the legacy service worker
  removal shim until older installations can update, without removing saved games
  or unrelated applications' caches.
- No backend, no accounts, no API keys.
- QR scanning: `qr-scanner`. QR creation: `qrcode`. PDF: `pdf-lib` + `@pdf-lib/fontkit`.
- Tests: Vitest. Storage: localStorage, with JSON and CSV import/export.
- Hosting: GitHub Pages (HTTPS is required for the camera).

## Data model
Song { id, url, source: "spotify" | "youtube" | "bandcamp", artist, title, year, bandcampId?, review? }
Game { id, name, songs: Song[], updatedAt }
"Game" is the user-facing word. Each game owns its songs; edits never affect other games.
Persist the active game. Migrate version 1 by copying shared songs into each game and
placing unused songs in Unsorted. Keep the original until the user confirms migration;
continue accepting version 1 JSON exports.

## QR content
The canonical song URL. For Bandcamp with a track ID, add the parameter bc={id}.
A scanned card must play on a phone that has no saved games.

## Allowed URLs (validate with the URL class, never substring matching)
- https://open.spotify.com/track/{id} (also with an /intl-xx/ prefix)
- https://www.youtube.com/watch?v={id}, https://m.youtube.com/watch?v={id}, https://youtu.be/{id}
- https://{artist}.bandcamp.com/track/{slug}
Strip all other parameters (keep bc, digits only). Never open or embed anything else.
Reject music.youtube.com. Bandcamp custom domains are not supported.

## Playback
- YouTube: standard embedded player, visible and uncovered. Try to autoplay; leave its play
  button usable. Set referrerpolicy="strict-origin-when-cross-origin" on the iframe.
  Always offer "Open in YouTube" (some videos cannot be embedded).
- Bandcamp: official embedded player, iframe URL built by us from the numeric track ID.
  Never insert pasted HTML. Always offer "Open in Bandcamp"; without an ID, show only that.
- Spotify: a real link the user taps, opening Spotify. No Spotify API, SDK or embed,
  because Spotify's developer policy forbids games.

## Metadata lookups
- When adding or importing songs, optional browser-only lookups may use YouTube's public
  oEmbed endpoint and MusicBrainz's public API; no API keys, backend, Spotify service,
  or third-party proxy. YouTube responses are metadata only; never render returned HTML.
- MusicBrainz requests must be cached and coordinated across tabs at no more than one
  request per second, with backoff on 429/503. Browsers cannot set the required
  identifying User-Agent; document this limitation. Allow disabling online lookups.
- Never overwrite user-entered values. Keep auto-filled fields marked for explicit
  confirmation through storage and backup. Before PDF generation, warn
  about unconfirmed songs.

## UX
- Portrait phones first (360 px wide), one-handed, touch targets at least 48 px.
- Config must also work well on a computer screen.
- Config opens on the game list; selecting a game activates it. Keep uncommon actions
  in menus, show filters only for games with more than 20 songs, and print the active game.
- Dark theme on screen, black on white for print.
- The Play screen says "Game master only: keep the screen hidden". Our own text there never
  shows artist, title, year or URL (the embedded players may show titles).
- Keep the screen awake while scanning or playing when supported, release the wake lock
  on exit and reacquire it when the screen becomes visible again.

## Way of working
- One step at a time. Do not build later features early.
- Keep files small and logic separate from UI. Add tests for data, URL and PDF logic.
- Never lose or overwrite saved data without asking.
- After each step, run the build and tests, then tell me how to check it on a phone.
- Ask me if a requirement is unclear.
