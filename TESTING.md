# Phone and printer checks

On iPhone Safari and Android Chrome, open the deployed HTTPS website and allow
camera access. Check both screens at 320, 360, 390 and 430 px, and on desktop,
for clipping, spacing, safe areas and touch targets.

- Download the template, fill in supported links and valid details, then import.
  Check errors for missing fields, invalid URLs, duplicate URLs and future years;
  the cards PDF must stay disabled until all rows are valid.
- Switch between Cards and Scan: the import remains available. Reload: it is gone.
- Download and print the alignment test on A4, double-sided at 100% / actual size.
  Verify both flip settings and back offsets. Print actual cards and check the backs.
- Scan previously printed YouTube, Spotify, and Bandcamp cards, including a
  Bandcamp card with a legacy track ID. Spotify and Bandcamp must be links only.
  Verify the large 3, 2, 1 face-down countdown lasts three seconds before YouTube loads and that
  hiding the app or scanning again cancels it. Verify autoplay, the "Tap play" prompt after two seconds if blocked,
  manual play and its external fallback. Scan multiple YouTube cards and verify
  the same player remains visible and stops when Scan next card is tapped.
- [ ] Enable reduced motion in the phone settings: the countdown remains visible
  and the down arrow stays still.
- Scan an unsupported QR, deny camera permission, background and return, and
  scan the next card. Confirm useful messages and that the camera stops.
- Check Scan's own text does not reveal artist, song or year. Players should
  hide the screen because external players may display metadata.
- Test wake lock where supported. The site and playback require internet access.
