# Resume: Living Glass Aquarium (Virtual Aquarium)

**Paused:** 2026-07-26 — **tvOS 1.0.1 submitted 2026-07-25.** Nothing is
blocked on us; both platforms are sitting in Apple's review queue.

## Status right now
- **Web app live:** https://aquarium.duski.org (Cloudflare tunnel →
  192.168.0.9:3023; push→CI→GHCR→Watchtower unchanged).
- **tvOS v1.0.1 build 2 — `WAITING_FOR_REVIEW`** (submitted 2026-07-25). The
  re-rendered, locked-camera scene loops.
- **tvOS v1.0.0 build 1 — `READY_FOR_SALE`**, still the live build with the
  broken loops until 1.0.1 clears.
- **iOS v1.0.0 build 1 — `WAITING_FOR_REVIEW`**, still queued since 07-23.
- ASC app Apple ID `6793975991`, one record, universal purchase.

## First thing on resume
Check review status on **both** platforms — iOS 1.0.0 and tvOS 1.0.1.

## ⚠️ Do not run the iOS lane
`MARKETING_VERSION` and `release_notes.txt` are **shared by both targets**, and
both now say 1.0.1 with tvOS-specific release notes. App Store Connect versions
each platform separately, so shipping tvOS 1.0.1 does not disturb the pending
iOS 1.0.0 — but running `fastlane ios release` would push tvOS release notes
onto the iOS listing. Reword `release_notes.txt` first if iOS needs a resubmit.

## What this release fixes
Watching the live tvOS app showed black boxes creeping over the tank and an
ugly one-minute wrap. One line caused both, in `CameraRig.update()`:

    this.tRadius += Math.sin(this.cineT * 0.43) * dt * 0.02;

That *integrates* a sine into the radius instead of oscillating it. `cineT`
advances at 0.05/s, so `cineT*0.43` reaches only 1.5 rad in 70s — the sine
never goes negative and the camera **only ever dollies out**. Radius grew ~0.87
(more than double): the tank shrank into a field of black room, and because the
tail no longer framed the tank like the head, the crossfade dissolved a small
dark tank over a large one.

**Why the v1.0.0 verification missed it:** the seam check only compares the
wrap point, which the crossfade forces to match no matter what. Measured on the
old nano loop: `seam=2.63` (passes) while the drift trend against frame 0
climbed `64 → 95 → 123`. Always check drift, not just the seam.

## The fix
`CameraRig.lockFrontView()` — dead-front, level, motionless. Verified
bit-identical camera position *and* rotation between the first and last frame
of a full 70s run on all six scenes (Δ = 0 exactly, not merely small), via the
new `window.__cameraState()` hook.

Two framings, assigned by **tank size** — removing the black requires covering
the BACK wall, which forces the camera within ~10cm of the glass. Big tanks
carry that; an 8-gallon nano full-bleed is half empty midwater.

| Scene | Gallons | View |
|---|---|---|
| Tang Highway | 150 | full-bleed |
| Reef Lagoon | 75 | full-bleed |
| Amazon Community | 55 | full-bleed |
| Blackwater Stream | 29 | bordered |
| Betta Oasis | 10 | bordered |
| Nano Planted | 8 | bordered |

Assignment lives in `SCENE_VIEWS` in `src/capture/captureMode.ts`; the geometry
is `CameraRig.lockFrontView` (coverDepth / overfill / fit / lookFrac).

## What shipped in 1.0.1 (2026-07-25)
All six loops re-rendered (3.2h) and verified — every drift trend flat:

| Scene | View | Seam | Drift trend |
|---|---|---|---|
| Tang Highway | full-bleed | 0.92 | 10.92 · 14.37 · 10.12 |
| Betta Oasis | bordered | 1.14 | 9.73 · 10.77 · 9.60 |
| Reef Lagoon | full-bleed | 1.33 | 7.75 · 7.30 · 8.77 |
| Blackwater Stream | bordered | 1.82 | 7.69 · 7.58 · 7.91 |
| Amazon Community | full-bleed | 1.93 | 11.69 · 11.74 · 12.24 |
| Nano Planted | bordered | 1.95 | 9.17 · 10.07 · 9.25 |
| *old broken nano* | *cinematic* | *2.63* | *64 · 95 · 123* |

Store screenshots regenerated, one per scene at 3840×2160, pulled from the new
loops. **The 1.0.0 pair were the same image under two names** (identical MD5
`8f3e5a83…`), so the live listing showed one screenshot twice.

## Next actions (in order)
1. **Nothing until Apple responds** on either platform.
2. **Watch the new loops on the Apple TV once 1.0.1 is live.** The camera is
   now *completely* motionless for the full minute — all movement comes from
   fish, plants, caustics and snow. That is what makes the wrap invisible, but
   it is a real change in feel and worth confirming you like it.
3. If rejected: Resolution Center → fix → bump `MARKETING_VERSION` /
   `CURRENT_PROJECT_VERSION` in `ios/project.yml` → re-run the lane → dedupe
   screenshots → `fastlane tvos submit`.
4. **Phase 9: WebGPU/TSL renderer migration.** Three ≥r178, single TSL
   codebase, WebGPURenderer with WebGL2 fallback, phased behind `?renderer=`
   (1A version bump → 1B TSL parts → 1C parity flip).

## Release commands (tvOS)
```bash
cd ios
# This repo is PUBLIC — the key id / issuer id are not written down here.
# Both are in 1Password, and the .p8 itself is only ever on this machine.
# 🔑 1Password → item "App Store Connect API key (Living Glass)"
export ASC_KEY_ID=…            # from 1Password
export ASC_ISSUER_ID=…         # from 1Password
export ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_$ASC_KEY_ID.p8
fastlane tvos release   # build + upload binary/metadata/screenshots
# then dedupe screenshots in ASC, then:
fastlane tvos submit    # attaches the build and submits for review
```

## Gotchas worth remembering (also in docs/APPSTORE.md)
- **ASC keys cannot create app records.** The record was made by hand in the
  web UI; `fastlane create_app` needs an Apple ID + 2FA login.
- **tvOS needs its own listing metadata** — ASC keeps a separate localization
  per platform version; the lane used to `skip_metadata`.
- **A still-processing build isn't attached** by deliver. The tvOS bundle is
  ~650MB so it always is. The platform value on a *build* is `TV_OS`.
- **deliver uploads every screenshot twice** and `overwrite_screenshots: true`
  does not stop it. Worse, a **new version inherits the previous version's
  screenshots**, so 1.0.1 started with 10 (6 new × the dupes + the 2 stale
  1.0.0 ones). Always audit the set in ASC before submitting.
- **The raw ASC API can no longer submit.** `appStoreVersionSubmissions`
  rejects CREATE ("Allowed operation is: DELETE") — Apple replaced it with the
  reviewSubmissions flow. Use `fastlane tvos submit`, which speaks it.
- **`build/` is gitignored** — the tvOS .ipa is ~650MB and GitHub rejects it.

## Key invariants (don't break)
- Vite `base: './'`, zero runtime network, all-procedural assets — the iOS
  scheme handler and the offline/privacy claims all depend on this.
- `window.__NATIVE_IOS__` / `__AQUARIUM_READY__` / `#capture=` seams
  (docs/APPSTORE.md lists them with file paths).
- tvOS scene loops in `ios/LivingGlassTV/Videos/*.mp4` are **gitignored** —
  six ~100–120MB files, regenerate with `scripts/capture-all.mjs`.

## Dev quickstart
```bash
npm run dev                                    # web at :5173
npx vite preview --port 4174 --host 127.0.0.1  # serve dist for capture
cd ios && xcodegen generate                    # then build/test in Xcode
```

## How to restart
`/resume-work "Living Glass Aquarium"`. First thing: check whether the 1.0.1
render finished and whether App Review has responded on iOS.
