# scene-ster

A mobile-first music timeline game for a game master. Songs and games stay in your
browser's local storage; use Config's JSON export to back them up.
This is an online website, not an installable app; app screens and playback
require an internet connection. During scanning and playback the app requests
a screen wake lock where supported. Phone settings can still override it.

If you previously opened an offline-enabled version, the app removes its old
service worker and its own Workbox precache without deleting saved games. A
temporary `sw.js` update shim lets previously cached pages receive this change;
it unregisters itself and reloads open app pages. Existing service workers on
other scopes and unrelated browser caches are left alone.

## Song metadata

In Config, create or select a game, then add songs to that game. The active game
is remembered; **Switch game** returns to the list. Each game owns independent
copies of its songs. Import and export are under **More actions**; CSV imports add
songs to the active game, and JSON imports add or replace whole games after a
conflict confirmation.

Existing version 1 libraries are migrated to independent game songs. Songs that
were not in a game appear in **Unsorted**. The original browser data is retained
until you confirm the migration; download the original backup first if you want
to retain a copy. Old JSON exports can still be imported.

When adding a song, use **Look up song and year** or paste a Bandcamp embed code
and extract its text. For CSV import, a `url` column is enough; incomplete rows
are queued for lookup and can be completed manually. Provided values are never
overwritten. Review the suggestions, pick a MusicBrainz match, and confirm the
fields; unconfirmed status is preserved in JSON and CSV backups. Complete any
remaining rows before importing. You can turn online lookups off in Config and
always enter everything manually.

The browser contacts YouTube oEmbed for YouTube metadata and MusicBrainz for
Spotify URL relationships and recording years. No Spotify service, API key,
backend, or third-party proxy is used. MusicBrainz requests are cached for the
current session, coordinated between tabs using Web Locks, spaced at least one
second apart, and retried with backoff on 429/503. A browser without Web Locks
cannot make MusicBrainz requests and must use manual entry. The rate limit cannot
coordinate other applications or devices sharing your IP address. Lookups can
fail or have no matches; suggested dates and metadata need checking.

MusicBrainz asks applications to identify themselves in the User-Agent header
with contact information. Browser JavaScript cannot reliably set that header, so
these direct browser requests do **not** fully meet MusicBrainz's identification
rule. Disable lookups if this limitation is unacceptable. See
[MusicBrainz's rate-limiting policy](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting).
YouTube lookups may be blocked by browser or network policy; the app reports this
and does not use a proxy.

## Run locally

Use Node.js 22.12 or later:

```sh
npm ci
npm test
npm run build
npm run dev
```

## GitHub Pages

The workflow tests and builds on pushes to `main`, then deploys using GitHub Actions.
In repository Settings → Pages, select **GitHub Actions** as the build source. The
workflow uses `/scene-ster/` as the Pages base path and hash navigation for reloads.
If the repository is renamed, update the base path in `vite.config.ts`. GitHub Pages
for private repositories requires an eligible GitHub plan. A published Pages site
may be publicly accessible even if its source repository is private; do not put
secrets in this client-side app.

## Check on a phone

Open the deployed HTTPS URL on the phone and allow camera access. Add a song in
Config and tap Test, or scan a supported song URL encoded in a QR code from Play.
Try scanning an invalid QR code, switching screens, and backgrounding the browser.
YouTube and Bandcamp playback may need a tap, and Spotify opens via its link.

## Print cards

Select a game in Config and use **Print cards**. Print on **A4, double-sided,
long-edge flipping, 100% / actual size** (disable fit-to-page). For printers
using short-edge flipping, select that setting both in Print and the printer
dialog. Open **Print settings and alignment test** and download the one-sheet alignment test first: its numbered backs should
line up with their corresponding front positions. Use the horizontal and
vertical back offsets to correct misalignment; positive values move right and up
on the back page. Each sheet has 12 cards with cut lines; pages alternate fronts
and backs. Check unconfirmed song details before printing.

Cards embed Noto Sans; if a character is not supported or a name cannot fit,
PDF generation reports the problem rather than silently dropping content. Edit
the song and try again. The bundled font is distributed under the
[SIL Open Font License](src/assets/NotoSans-OFL.txt).

## How to play

One person is the game master and does not play. They scan each card and keep the
screen hidden. The other players place the song in their timeline by release year,
then turn the card over to check.
