# Resume: Living Glass Aquarium (Virtual Aquarium)

**Updated:** 2026-07-25 — mid-flight on **tvOS 1.0.1**, a bug-fix release for
the ambient scene loops.

## Status right now
- **Web app live:** https://aquarium.duski.org (Cloudflare tunnel →
  192.168.0.9:3023; push→CI→GHCR→Watchtower unchanged).
- **tvOS v1.0.0 build 1 — `READY_FOR_SALE`** (approved 2026-07-23/25). This is
  the build with the broken loops, currently live.
- **iOS v1.0.0 build 1 — `WAITING_FOR_REVIEW`**, still queued.
- ASC app Apple ID `6793975991`, one record, universal purchase.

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

## Next actions (in order)
1. **Re-render all six loops** — `node scripts/capture-all.mjs --out
   ios/LivingGlassTV/Videos` (~3.2h). Serve dist first with
   `npx vite preview --port 4174 --host 127.0.0.1` — **the `--host` matters**,
   vite otherwise binds IPv6-only and the capture script's 127.0.0.1 default
   gets ECONNREFUSED.
2. **Verify** seam + drift trend on each loop. A flat trend = locked framing.
3. **Regenerate tvOS store screenshots from the new loops** (they are already
   3840×2160). The two currently live are **the same image under two names**
   (identical MD5 `8f3e5a83…`) and both show the old framing.
4. **Ship:** `cd ios && fastlane tvos release` (env: `ASC_KEY_ID=ASC_KEY_ID_REDACTED`,
   `ASC_ISSUER_ID=ASC_ISSUER_ID_REDACTED`,
   `ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_ASC_KEY_ID_REDACTED.p8`) →
   dedupe screenshots → attach the build once it finishes processing →
   submit for review.
5. **Phase 9 (after this ships): WebGPU/TSL renderer migration.** Three ≥r178,
   single TSL codebase, WebGPURenderer with WebGL2 fallback, phased behind
   `?renderer=` (1A version bump → 1B TSL parts → 1C parity flip).

## Gotchas worth remembering (also in docs/APPSTORE.md)
- **ASC keys cannot create app records.** The record was made by hand in the
  web UI; `fastlane create_app` needs an Apple ID + 2FA login.
- **tvOS needs its own listing metadata** — ASC keeps a separate localization
  per platform version; the lane used to `skip_metadata`.
- **A still-processing build isn't attached** by deliver. The tvOS bundle is
  ~650MB so it always is. The platform value on a *build* is `TV_OS`.
- **deliver uploads every screenshot twice** and `overwrite_screenshots: true`
  does not stop it. Dedupe after every release.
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
