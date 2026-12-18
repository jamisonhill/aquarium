# Resume: Living Glass Aquarium

**Paused:** 2026-12-17. 1.1.0 (Phase 9 visual overhaul) submitted on iOS + tvOS.

## Status
- Web: live at **https://aquarium.obedworks.com** on owl-host-1 (digest-pinned,
  sha-29ff5f1). aquarium.duski.org is retired. Deploy steps: DEPLOY.md.
- iOS 1.1.0 (4) and tvOS 1.1.0 (4): both **WAITING_FOR_REVIEW**
  (submitted 2026-12-17, automatic release on approval).
- tvOS 1.0.1 loops backed up in `build/tvos-loops-1.0.1-backup/` (gitignored).
- Fish behavior: `npm run check:behavior` (dist served at :4174).

## Next actions
1. Watch App Review on both platforms; if rejected, Resolution Center → fix →
   bump `CURRENT_PROJECT_VERSION` → lane → audit screenshots → submit lane.
2. Waiting to ship as 1.1.1 (committed; not on owl-host-1, not in the apps):
   leaves + driftwood, SF Symbols-style icons, tank-shell fit, and the UI/UX
   pass (44pt targets, Dynamic Type, bottom sheet, welcome card, Send
   Feedback). tvOS loops need a re-render for the shell fix. The privacy page
   changed (Send Feedback section): the App Store privacy URL serves it.

## Release keys
Use the team **Admin** ASC key (docs/APPSTORE.md → Release). Ids are in
`~/.appstoreconnect/*-config.json` and OneVault; never commit them.

## Gotchas
- `release_notes.txt` + `MARKETING_VERSION` are shared by iOS and tvOS.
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
