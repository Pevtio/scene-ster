# scene-ster

A mobile-first music timeline card game. Open the hosted website on a phone with
internet access and allow camera access to scan cards. No account or backend is
needed. This is an online website, not an installable or offline app.

## Cards

1. Open **Cards** and download the `.xlsx` template.
2. Fill in one song per row: `url`, `artist`, `song`, `year`. Use supported
   YouTube, Spotify track or Bandcamp artist-track URLs; enter a four-digit year
   no later than the current year. Do not add extra sheets or columns.
3. Import the file. Fix any errors listed by row number in the spreadsheet and
   import it again. Duplicate links are checked after URL normalization.
4. Download the PDF once all rows are valid. Imported data stays in memory only:
   reloading or closing the page loses it. Keep your spreadsheet to use it again.

Old saved games are removed from this browser when this version opens. Nothing is
uploaded or synced. Song URLs and other file contents are processed locally.

## Printing

Print on **A4, double-sided, 100% / actual size**. Select the same long- or
short-edge flip in the app and printer dialog. Download the one-sheet alignment
test first; adjust horizontal and vertical back offsets if needed. Pages
alternate fronts and backs, with 12 cards per sheet. Text uses bundled Noto Sans;
unsupported or overly long text is reported rather than silently clipped.
The website's arcade font is bundled separately; it does not change the PDF font.

## Scan and play

One person is the game master and does not play. They scan each card and keep
the screen hidden. The other players place the song in their timeline by release
year, then turn the card over to check. Previously printed cards still work.

After scanning YouTube, put the phone face down during the three-second countdown.
Then the reusable embedded player attempts playback. If playback hasn't
started two seconds after loading, **Tap play** appears; use the player's play button or
**Open in YouTube**. Spotify and Bandcamp open via their links.
The phone may require a tap to start playback. The app requests a screen wake
lock during scanning and playback where supported.

If you previously opened an offline-enabled version, the app removes its old
service worker and its own Workbox precache without touching unrelated caches.

## Development

Use Node.js 22.12 or later:

```sh
npm ci
npm test
npm run lint
npm run build
npm run dev
```

GitHub Pages is deployed by the workflow on pushes to `main`. See
[TESTING.md](TESTING.md) for phone and printer checks.
