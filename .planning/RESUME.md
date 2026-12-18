# Resume: Living Glass Aquarium

**Paused:** 2026-12-17. Shipping 1.1.0 (Phase 9 visual overhaul).

## Status
- Web: pushed; GitHub deploy succeeded. **aquarium.duski.org is NXDOMAIN**:
  the duski.org Cloudflare zone has no records (tunnel hostname deleted?).
  Jamison must restore it in Cloudflare Zero Trust → Tunnels → Public Hostname.
- iOS 1.1.0 (3): binary + metadata + 5 iPhone/5 iPad screenshots uploaded and
  deduped (PREPARE_FOR_SUBMISSION). **Not submitted**: the listing's support
  and privacy URLs point at aquarium.duski.org, which must resolve first.
- tvOS 1.1.0: loops rendering into `build/tvos-loops-1.1.0/` (~3.2h).
- Fish behavior: `npm run check:behavior` (dist served at :4174).

## Next actions
1. Once aquarium.duski.org resolves: `fastlane ios submit` (from ios/).
2. tvOS: verify each loop (seam + flat drift trend), copy into
   `ios/LivingGlassTV/Videos/`, remove the iPhone-only line from
   `release_notes.txt`, regenerate the six tvOS screenshots from the loops,
   `fastlane tvos release`, dedupe via the ASC API, `fastlane tvos submit`.
3. Look at the follow-ups in PROGRESS.md (flat plant leaves, gray driftwood).

## Release keys
Use the team **Admin** key for fastlane: cloud signing rejects the Living
Glass key ("roles \"\"") and one other key. Ids live in
`~/.appstoreconnect/*-config.json` and 1Password; never commit them (the repo
is public).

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
