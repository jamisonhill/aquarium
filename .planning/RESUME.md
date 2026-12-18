# Resume: Living Glass Aquarium

**Paused:** 2026-12-18. 1.1.0 (5) submitted on iOS + tvOS; it replaced the
pulled build-4 submissions and matches the website exactly.

## Status
- Web: live at **https://aquarium.obedworks.com** on owl-host-1 (digest-pinned,
  sha-95b434e). Deploy steps: DEPLOY.md.
- iOS 1.1.0 (5) and tvOS 1.1.0 (5): both **WAITING_FOR_REVIEW**
  (submitted 2026-12-18, automatic release on approval). Build 4 was canceled.
- tvOS loops: build-5 set in `build/tvos-loops-1.1.0-b5/` (also in
  LivingGlassTV/Videos); build-4 set in `build/tvos-loops-1.1.0/`; 1.0.1 set
  in `build/tvos-loops-1.0.1-backup/` (all gitignored).
- Fish behavior: `npm run check:behavior` (dist served at :4174).

## Next actions
1. Watch App Review on both platforms; if rejected, Resolution Center → fix →
   bump `CURRENT_PROJECT_VERSION` → lane → audit screenshots → submit lane.

## Release keys
Use the team **Admin** ASC key (docs/APPSTORE.md → Release). Ids are in
`~/.appstoreconnect/*-config.json` and OneVault; never commit them.

## Gotchas
- `MARKETING_VERSION` is shared by iOS and tvOS. tvOS "What's New" comes from
  `ios/fastlane/release_notes_tvos.txt` (no iPhone-controls paragraph).
- capture-all can lose its headless browser mid-run; re-run only the failed
  scenes with `scripts/capture-scene.mjs <slug> --secs 70 --fps 30 --out …`.
- Decor/flora placement shares `Math.random` with three.js UUIDs and texture
  painting. Inside `DecorSystem.rebuild` / `FloraSystem.rebuild`, don't add
  `Math.random` calls or create extra three.js objects; use a local seeded RNG
  and module-level templates.
- 4× MSAA on a 4K half-float target costs ~22 fps; only used below 1.5× DPR.
- `LivingGlassUITests` has no deploymentTarget (defaults to SDK 27.3), so
  `xcodebuild test` fails on the 26.5 simulator. Build + run the app instead.
- Release commands and deliver quirks: `docs/APPSTORE.md`.

## Invariants
Vite `base: './'`, zero runtime network except a user-tapped Send Feedback
(loads feedback.obedworks.com on demand only), all-procedural assets; the
`__NATIVE_IOS__` / `__AQUARIUM_READY__` / `#capture=` seams; tvOS videos are
gitignored.
