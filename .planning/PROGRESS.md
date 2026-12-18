# Progress — Virtual Aquarium

## Phase 0: Research [COMPLETE]
- [x] RESEARCH.md — engine, locomotion, flora, stocking, assets, perf, audio

## Phase 1: Architecture & Tooling [COMPLETE]
- [x] Vite + React + TS + Zustand + Three.js (WebGL2), fully static output
- [x] Engine decoupled from React; git repo; LICENSES.md

## Phase 2: Photorealism Core [COMPLETE]
- [x] Per-channel absorption fog, multiplicative caustics, god rays, water surface
- [x] Glass tank, substrates, backgrounds, marine snow, bubbles
- [x] Camera modes, quality tiers + auto-detect/downgrade

## Phase 3: Living Fish [COMPLETE]
- [x] 32 procedural species; vertex-shader swim; boids; 8 archetypes; warnings engine
- [x] Global SPEED_SCALE 0.5 pace dial (user-requested realism fix)
- [x] Cory two-phase air-gulp rocket (bronze + albino)
- [x] Glass-crawler system: snails + reticulated hillstream loach

## Phase 4: Flora & Crew [COMPLETE]
- [x] FW plants, SW corals (pulsing Xenia, anemone, LPS, hard corals), decor library

## Phase 5: Customization [COMPLETE]
- [x] Water type / size slider / browsers / substrate / background / lighting
- [x] Save/load/name, randomize, 6 presets, share URLs

## Phase 6: Extras [COMPLETE]
- [x] Day/night + realtime, feeding, tap-a-fish + naming, procedural audio,
      screensaver/kiosk, photo mode, HUD, reduced-motion, responsive

## Phase 7: Verify & Deploy [COMPLETE]
- [x] Headless-browser test suite, zero console errors
- [x] Live: https://aquarium.duski.org (Cloudflare Tunnel) + http://192.168.0.9:3023 (LAN)
- [x] Auto-deploy verified: push → Actions → ghcr.io → Watchtower (~5–10 min)

## Post-launch additions
- [x] Ember tetra, albino corydoras (red eyes), hillstream loach
- [x] 50% speed reduction; cory air-gulp behavior (deployed & confirmed live)
- [x] Honey gourami + zebra oto; driftwood decor; pace 0.25 (later session)

## Phase 8: App Store — "Living Glass Aquarium" (iOS + tvOS) [IN PROGRESS 2026-07-23]
One listing, bundle org.duski.livingglass (universal purchase), team HFAWAP3F3Z.
- [x] iOS app (ios/): WKWebView shell over the bundled build via app:// scheme
      handler (module CORS forbids file://), native share/screenshot bridge,
      idle-timer off, safe-area CSS fixes (also live on web). Smoke UITest
      green: engine renders + localStorage persists across relaunch.
- [x] App icon + 5 App Store screenshots at 1320×2868, all from the real engine.
- [x] Engine capture mode (#capture=<preset>, fixed-dt external drive,
      cinematic close-up 0.42) + puppeteer→ffmpeg 4K HEVC seamless-loop
      pipeline (tail→head crossfade). Verified end-to-end.
- [x] tvOS app (LivingGlassTV target, same bundle id): scene picker with
      poster frames, AVPlayerLooper gapless playback, auto-cycle. Verified in
      the Apple TV 4K simulator with a test loop.
- [x] fastlane (ios + tvos lanes), full metadata, review notes (4.2 defense),
      privacy.html; privacy = Data Not Collected.
- [x] 6-scene 4K capture COMPLETE (3.2h, six 60.0s loops, 100–120MB each).
      Seam verified (mean pixel delta 2.30 across the wrap — invisible).
- [x] tvOS rebuilt with all six scenes (652MB debug bundle), picker + playback
      verified in the Apple TV 4K sim; tvOS store screenshots captured.
- [x] **Both platforms archive successfully with signing** (Release,
      -allowProvisioningUpdates). ← PAUSED HERE — everything automated is done.
- [x] **ASC API key resolved (2026-07-23):** no new key needed — the key created
      2026-07-17 for the recipe book is account-wide. Ids live in 1Password
      (item "App Store Connect API key (Living Glass)"), not in this public
      repo; the `.p8` stays in `~/.appstoreconnect/private_keys/`. It uploads
      fine but cannot CREATE app records — see docs/APPSTORE.md.
- [x] **ASC app record created** (2026-07-23, by hand in the web UI — API keys
      cannot create apps). Apple ID `6793975991`, bundle id registered as
      Universal so one record covers iOS + tvOS.
- [x] **Both platforms uploaded (2026-07-23):** v1.0.0 build 1 on iOS and tvOS,
      each attached to its version; 1429-char description, support URL, and
      screenshots (5 iPhone 6.9", 2 Apple TV) on both; App Review contact set.
      Precheck clean. Fixed the tvOS lane along the way — it had skipped
      metadata entirely, leaving the tvOS listing empty.
- [x] **Submitted for review 2026-07-23** — both iOS and tvOS v1.0.0 build 1 are
      WAITING_FOR_REVIEW. Cleared the five ASC prerequisites first: 13" iPad
      screenshots (2064x2752), privacy policy URL, age rating questionnaire
      (rates 4+), content rights, and price tier Free.

## Phase 8.1: tvOS 1.0.1 — locked capture camera [IN PROGRESS 2026-07-25]
tvOS 1.0.0 was **approved and is READY_FOR_SALE**; iOS 1.0.0 is still
WAITING_FOR_REVIEW. Watching the live tvOS app revealed the shipped loops were
bad: black boxes crept over the tank and the one-minute wrap ghosted.
- [x] **Root cause** — `CameraRig.update()` *integrated* a sine into `tRadius`
      (`+= sin(cineT*0.43)*dt*0.02`). At cineT's 0.05/s the sine's period is
      ~292s, so across a 70s capture it never goes negative: the camera only
      ever dollied OUT, growing the radius ~0.87 (more than double). The tank
      shrank into a field of black room, and since the tail no longer matched
      the head, the crossfade dissolved a small dark tank over a large one.
- [x] **Why v1.0.0's verification missed it** — the seam check only compared
      the wrap point, which the crossfade forces to match regardless. Measured
      on the old nano loop: seam=2.63 (passes!) while the drift trend against
      frame 0 climbed 64 → 95 → 123. Seam alone cannot detect this.
- [x] **Fix** — `CameraRig.lockFrontView()`: dead-front, level, motionless.
      Verified bit-identical camera position AND rotation between the first and
      last frame of a full 70s run on all six scenes (Δ = 0, not merely small).
- [x] **Two framings, assigned by tank size.** Removing the black requires
      covering the BACK wall, which forces the camera within ~10cm of the
      glass — big tanks carry that, an 8-gallon nano does not.
        full-bleed  Tang Highway 150g, Reef Lagoon 75g, Amazon Community 55g
        bordered    Blackwater 29g, Betta Oasis 10g, Nano Planted 8g
- [x] Version bumped to 1.0.1 / build 2 (tvOS only — see RESUME.md warning).
- [x] **All six 4K loops re-rendered (3.2h) and verified.** Every drift trend
      flat, worst seam 1.95 (old broken loop: 2.63 seam but 64→95→123 drift):
        tang 0.92 | betta 1.14 | reef 1.33 | blackwater 1.82
        amazon 1.93 | nano 1.95
- [x] **tvOS store screenshots regenerated** — one per scene, 3840x2160,
      straight from the new loops. The 1.0.0 pair were **the same image under
      two names** (identical MD5), so the live listing showed one shot twice.
- [x] **Submitted 2026-07-25 — tvOS 1.0.1 build 2 is WAITING_FOR_REVIEW.**
      Deduped screenshots 10 → 6 in ASC: deliver double-uploads *and* the new
      version inherited the old duplicated pair from 1.0.0.
- [x] Added a `tvos submit` lane — Apple retired `appStoreVersionSubmissions`
      CREATE, so the raw API can no longer submit; deliver handles the newer
      reviewSubmissions flow.

## Release status (checked 2026-12-17)
iOS 1.0.0 and tvOS 1.0.1 are both READY_FOR_SALE. One review (5★, US,
2026-11-08): loves the simulation, calls the graphics "noticeably dated",
would pay for better visuals; asked for octopuses.

## Phase 9: Visual fidelity pass on WebGL2 [WEB DONE 2026-12-17 — not yet shipped to iOS/tvOS]
Re-scoped from the WebGPU/TSL migration: that plan ended at visual parity by
design, while the "dated" look was art and lighting, all fixable on WebGL2.
WebGPU is deferred (possible Phase 10).
- [x] `npm run check:behavior` — seeded, sim-only regression check (6 presets,
      600 frames, feed at 200); FishSystem.ts untouched throughout
- [x] Fish: 48×24 bodies, 3D glossy eyes, rayed grid fins, physical skin
      (iridescence, clearcoat, scale bump)
- [x] Scenery: smooth detailed rocks (triplanar stone), lathe-turned corals,
      shaded plants
- [x] Lighting: shadows + GTAO (high/ultra), color grade (medium+), less flat
      ambient; NaN sanitize before bloom; MSAA only below 1.5× DPR (60 fps)
- [x] Portrait framing: tank fills ~64% of a phone screen (was ~45%)
- [x] iOS simulator (WKWebView) renders correctly
- [x] Real iPhone 15 Pro check: frame rate great at Ultra (Jamison)
- [x] Web live at aquarium.obedworks.com (owl-host-1); duski.org retired
- [x] iOS 1.1.0 (4) submitted 2026-12-17: new screenshots, notes, obedworks
      URLs, answered Apple's new age-rating questions
- [x] tvOS 1.1.0 (4) submitted 2026-12-17: six loops re-rendered and checked
      (seams 1.0–2.7, drift flat), six new screenshots
- [ ] Both platforms through App Review
- [x] Veined plant leaves + weathered driftwood (2026-12-17, web only so far;
      ships to the apps in the next update)
- [x] SF Symbols-style SVG icons replace every emoji (2026-12-17, web only so
      far)
