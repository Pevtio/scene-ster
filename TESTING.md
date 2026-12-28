# Real-phone testing

Test the deployed HTTPS website in **Android Chrome** and **iPhone Safari**.
This project is no longer installable and does not support offline use. If you
previously installed the old version, open it once while online to receive the
service-worker cleanup, then remove the old home-screen shortcut. Do not expect
the installed version to work offline.

Record phone model, OS/browser versions, URL, time, network and any errors.

## Preparation

- [ ] On each device, open the site in the browser at 360 px or a typical phone
  width. Check Play, Config, game list, song form, menus, import and print
  settings for clipped controls, horizontal overflow, and 48 px touch targets.
- [ ] Create or select a game, add songs from each source, and check that its name
  stays visible. Reload and verify the active game and saved songs remain.
- [ ] Download the one-sheet alignment PDF, print A4 double-sided at 100% /
  actual size with long-edge flipping, and check every front aligns with its
  numbered back. Repeat with short-edge flipping and back offsets if needed.
- [ ] On a phone/browser profile without saved games, scan printed cards for
  all three sources. Do not delete existing games merely for this test.
- [ ] While scanning or playing, wait past the normal screen timeout and note
  whether the screen stays awake. Background and return; confirm scanning stops,
  can resume, and the wake lock is reacquired where supported.

## Source matrix

For **each phone and browser**, record whether playback starts automatically,
how many taps are required, whether the fallback link works, and how to return to
the scanner. Embedded players may expose song information to the game master.

| Source/card | Starts automatically? | Taps to hear song | Fallback link works? | Return to scanner |
|---|---|---:|---|---|
| YouTube, embeddable | | | | |
| YouTube, embedding unavailable | | | | |
| Bandcamp, track ID present | | | | |
| Bandcamp, no track ID | | | | |
| Spotify track | | | | |

- [ ] Test **Scan next card** after each source and verify the previous player
  stops. Try a bad QR: an error appears and scanning continues.
- [ ] Deny camera permission and check the message; grant it and retry.
- [ ] Open each fallback link and verify navigation back to the app. Spotify is
  a link only; Bandcamp without a track ID has a link but no embedded player.
- [ ] Check that the Play screen’s own text hides artist, title, year and URL.
- [ ] Test with internet disabled: the website and songs are not expected to
  work offline. Reconnect and verify saved games are still present.
