# Resume: Living Glass Aquarium

**Paused:** 2026-12-17. Shipping 1.1.0 (Phase 9 visual overhaul).

## Status
- Web: live at **https://aquarium.obedworks.com** on owl-host-1 (digest-pinned,
  sha-29ff5f1). aquarium.duski.org is retired. Deploy steps: DEPLOY.md.
- iOS 1.1.0 (4): **WAITING_FOR_REVIEW** (submitted 2026-12-17).
- tvOS 1.1.0: six loops rendered into `build/tvos-loops-1.1.0/` (last one may
  still be finishing). Not yet verified or shipped.
- Fish behavior: `npm run check:behavior` (dist served at :4174).

## Next actions
1. tvOS: verify each loop (seam + flat drift trend), copy into
   `ios/LivingGlassTV/Videos/`, remove the iPhone-only line from
   `release_notes.txt`, regenerate the six tvOS screenshots from the loops,
   `fastlane tvos release`, dedupe via the ASC API, `fastlane tvos submit`.
2. Watch App Review for iOS 1.1.0.
3. Follow-ups in PROGRESS.md (flat plant leaves, gray driftwood).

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
Vite `base: './'`, zero runtime network, all-procedural assets; the
`__NATIVE_IOS__` / `__AQUARIUM_READY__` / `#capture=` seams; tvOS videos are
gitignored.
