# Resume: Living Glass Aquarium

**Paused:** 2026-12-17. Phase 9 visual pass is done on the web (committed, not
pushed to the NAS yet, not shipped to the App Store).

## Status
- Live: iOS 1.0.0 + tvOS 1.0.1 are READY_FOR_SALE (ASC app 6793975991).
- One review (5★, 2026-11-08) called the graphics "dated", so Phase 9 was
  re-scoped from the WebGPU migration to a WebGL2 visual pass (fish, rocks,
  corals, lighting, portrait framing). WebGPU is deferred.
- Fish behavior is guarded by `npm run check:behavior` (dist served at :4174).
  It must pass after any engine change.

## Next actions
1. Look at the new visuals on a real iPhone; check medium-tier frame rate.
2. Push to main (NAS auto-deploys via Watchtower).
3. Ship iOS: bump `MARKETING_VERSION`/`CURRENT_PROJECT_VERSION` in
   `ios/project.yml`, regenerate screenshots (`scripts/store-screens.mjs`,
   iPhone + iPad), **reword `release_notes.txt` for iOS first**, then
   `fastlane ios release`. Audit duplicate screenshots in ASC before submit.
4. tvOS: re-render loops (`scripts/capture-all.mjs`, ~3.2h), check drift, ship.

## Gotchas
- `release_notes.txt` + `MARKETING_VERSION` are shared by iOS and tvOS.
- Decor/flora placement shares `Math.random` with three.js UUIDs and texture
  painting. Inside `DecorSystem.rebuild` / `FloraSystem.rebuild`, don't add
  `Math.random` calls or create extra three.js objects; use a local seeded RNG
  and module-level templates.
- 4× MSAA on a 4K half-float target costs ~22 fps; only used below 1.5× DPR.
- `LivingGlassUITests` has no deploymentTarget (defaults to SDK 27.3), so
  `xcodebuild test` fails on the 26.5 simulator. Build + run the app instead.
- Release commands, ASC key handling and deliver quirks: `docs/APPSTORE.md`
  (key ids live in 1Password; this repo is public).

## Invariants
Vite `base: './'`, zero runtime network, all-procedural assets; the
`__NATIVE_IOS__` / `__AQUARIUM_READY__` / `#capture=` seams; tvOS videos are
gitignored.
