# scene-ster

A mobile-first music timeline game for a game master. Songs and games stay in your
browser's local storage; use Config's JSON export to back them up.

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
YouTube and Bandcamp playback may need a tap, and Spotify opens via its link. Print
is a placeholder at this stage; PDF generation is not implemented yet.
