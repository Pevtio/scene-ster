# scene-ster

Mobile-first music timeline game. Players scan their own cards and keep the
screen hidden, then place songs by year and turn cards over to check.

## Architecture

- Two screens: Cards and Scan. React, TypeScript, Vite, no backend or accounts.
- Cards downloads an ExcelJS `.xlsx` template with `url`, `artist`, `song`,
  `year`; imports and validates each row; lists row-numbered errors; permits a
  cards PDF only for a valid non-empty import. Data exists only in memory.
- Validate supported URLs, non-empty artist and song, a four-digit year no later
  than the current year, and duplicate canonical URLs. Never execute spreadsheet
  formulas or silently ignore sheets or rows.
- No game management, persistent song storage, JSON/CSV imports, metadata
  lookups, Bandcamp embeds, password lock, API keys or Spotify API.
- Delete the obsolete scene-ster game storage keys without touching other apps'
  data. Retain the legacy service worker cleanup until old installs can update.
- Generate A4 duplex cards using pdf-lib, fontkit and qrcode; preserve long/short
  edge layout, offsets and alignment test.
- Scan with qr-scanner. Preserve support for existing printed QR codes, including
  Bandcamp links containing the legacy numeric `bc` parameter.
- Validate URLs using `URL`, never substring matching. Support Spotify track,
  YouTube watch and youtu.be links, and Bandcamp artist track links.
- Create one visible YouTube IFrame API player when scanning begins, keep it
  between scans, and show a large three-second face-down countdown with a down
  arrow before calling
  loadVideoById (never cue or load earlier). Cancel pending timers on scan,
  screen change or hiding. Stop before scanning again and show "Tap play" after
  two seconds without playback following loading. Do not mute or cover
  the player. Animate the arrow unless reduced motion is requested. Always
  provide Open in YouTube; Spotify and Bandcamp use links only.
  Scan's own text must never reveal artist, song or year.
- Keep wake lock during scanning or playback where supported; release on exit.
- GitHub Pages requires HTTPS for camera access. The app is a normal online
  website, not a PWA. Maintain 360 px phone usability and 48 px touch targets.
- Use an 8/16/24 px spacing scale, at least 16 px around content and between
  boxes, and at least 12 px between button shadows. Respect safe-area insets,
  wrap long text, and check layouts at 320, 360, 390, 430 px and desktop widths.
- Use bundled Press Start 2P (Latin and Latin-ext) for headings, buttons and
  countdown, and a readable system font for long text and errors. Keep the Noto
  Sans PDF font. Use yellow arcade-style primary buttons and outlined secondary
  buttons; retain the dark background and respect reduced motion.
- Add tests and run tests, lint and build for changes. Do not lose unrelated data.
