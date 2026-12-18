# Resume — Living Glass Aquarium

**Paused:** 2026-12-18 · **Reason:** 1.1.0 (5) waiting on App Review
**Phase/Task:** Phase 9 — waiting for Apple to review iOS + tvOS 1.1.0 (5)
**Tree:** clean (ignore tsconfig.tsbuildinfo) · **Last commit:** f2c53cb release(tvos): 1.1.0 (5) — re-rendered loops, new screenshots, tvOS-only notes

## State
- Web live at https://aquarium.obedworks.com (owl-host-1, sha-95b434e); deploy: DEPLOY.md.
- iOS 1.1.0 (5) and tvOS 1.1.0 (5): WAITING_FOR_REVIEW, auto-release on approval.
  Builds match the website exactly; build-4 submissions were canceled.
- tvOS loops: `build/tvos-loops-1.1.0-b5/` (also in LivingGlassTV/Videos, gitignored).
- No open feedback reports.

## Next action
1. Check ASC status. If rejected: Resolution Center → fix → bump
   `CURRENT_PROJECT_VERSION` in ios/project.yml → lane → audit screenshots → submit lane.
2. Once live, check the review page for new reviews.

## Gotchas
- Use the team Admin ASC key (docs/APPSTORE.md); never commit key/issuer ids (public repo).
- tvOS "What's New" comes from `ios/fastlane/release_notes_tvos.txt`; iOS from metadata.
- deliver duplicates screenshots and sets cap at 10: dedupe by MD5 afterward.
- capture-all can lose its headless browser; re-run failed scenes with
  `scripts/capture-scene.mjs <slug> --secs 70 --fps 30 --out <dir>`.
- Don't add `Math.random` calls or three.js objects inside Decor/Flora rebuild.
