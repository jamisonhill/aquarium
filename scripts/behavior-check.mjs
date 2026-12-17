// behavior-check.mjs — proves visual changes leave fish behavior untouched.
//
//   node scripts/behavior-check.mjs           # compare against the baseline
//   node scripts/behavior-check.mjs --write   # record a new baseline
//   options: --url http://127.0.0.1:4174 (dist must be served there)
//
// For each of the six presets: load the app in #capture mode, replace
// Math.random with a seeded PRNG, respawn the fish from a fixed seed, then
// step ONLY the simulation (no rendering — render code also draws random
// numbers and would shift the stream) for 600 frames at a fixed dt, dropping
// food at frame 200 so feeding is exercised too. Every agent's mode, position
// and velocity — plus the obstacles/shelters decor + flora hand the sim — are
// hashed. Any difference from the baseline means behavior changed.
//
// Caveat: decor/flora placement draws from Math.random interleaved with
// texture generation AND three.js object creation (every geometry, material
// and texture takes a UUID from Math.random). The harness reseeds right before
// layout, but visual code inside DecorSystem.rebuild / FloraSystem.rebuild must
// not add Math.random calls or create extra three.js objects mid-placement
// (use a local seeded RNG; build shared templates at module level instead).

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const args = process.argv.slice(2);
const WRITE = args.includes("--write");
const urlIdx = args.indexOf("--url");
const URL_BASE = urlIdx >= 0 ? args[urlIdx + 1] : "http://127.0.0.1:4174";
const BASELINE = new URL("./behavior-baseline.json", import.meta.url);
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const SLUGS = [
  "tang-highway", "reef-lagoon", "amazon-community",
  "blackwater-stream", "betta-oasis", "nano-planted",
];
const FRAMES = 600;
const FEED_FRAME = 200;
const DT = 1 / 60;

// Installed before any page script runs. mulberry32: small, fast, and
// identical across runs. __reseed lets the harness restart the stream right
// before fish spawn.
const SEED_SCRIPT = `
  (() => {
    let s = 0x9e3779b9;
    const next = () => {
      s |= 0; s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    Math.random = next;
    window.__reseed = (seed) => { s = seed | 0; };
  })();
`;

// Round to 1e-9 so the hash ignores nothing real but is stable as text.
const round = (n) => Math.round(n * 1e9) / 1e9;
const canon = (snap) => JSON.stringify(snap, (_k, v) => (typeof v === "number" ? round(v) : v));
const sha = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--use-angle=metal", "--hide-scrollbars"],
  protocolTimeout: 300000,
});

const results = {};
try {
  for (const slug of SLUGS) {
    const page = await browser.newPage();
    await page.setViewport({ width: 640, height: 360, deviceScaleFactor: 1 });
    page.on("pageerror", (e) => console.error(`[${slug}] pageerror:`, e.message));
    await page.evaluateOnNewDocument(SEED_SCRIPT);
    await page.goto(`${URL_BASE}/#capture=${slug}`, { waitUntil: "networkidle0" });
    await page.waitForFunction("typeof window.__simStep === 'function'", { timeout: 30000 });

    // All stepping happens in-page in one call — 600 round-trips would be slow.
    const snap = await page.evaluate(
      ({ FRAMES, FEED_FRAME, DT }) => {
        // Rebuild the layout from a fixed seed: decor/flora placement is
        // random, and three.js also draws Math.random for object UUIDs, so
        // the stream at boot depends on how many objects were created first.
        window.__reseed(777);
        window.__reapplyConfig();
        const env = window.__simSnapshot(); // decor/flora inputs, pre-sim
        window.__reseed(12345);
        window.__rebuildFish();
        for (let i = 0; i < FRAMES; i++) {
          if (i === FEED_FRAME) window.__feedWorld(0, 0);
          window.__simStep(DT);
        }
        const end = window.__simSnapshot();
        return { obstacles: env.obstacles, shelters: env.shelters, fish: end.fish };
      },
      { FRAMES, FEED_FRAME, DT },
    );
    await page.close();

    results[slug] = {
      env: sha(canon({ obstacles: snap.obstacles, shelters: snap.shelters })),
      fish: sha(canon(snap.fish)),
      count: snap.fish.length,
    };
    console.log(`${slug.padEnd(18)} env=${results[slug].env} fish=${results[slug].fish} (${snap.fish.length} fish)`);
  }
} finally {
  await browser.close();
}

if (WRITE) {
  writeFileSync(BASELINE, JSON.stringify(results, null, 2) + "\n");
  console.log(`\nbaseline written → ${BASELINE.pathname}`);
  process.exit(0);
}

// Compare: a missing baseline is an error, not a silent pass.
if (!existsSync(BASELINE)) {
  console.error("no baseline — run with --write on a known-good commit first");
  process.exit(2);
}
const base = JSON.parse(readFileSync(BASELINE, "utf8"));
let failed = 0;
for (const slug of SLUGS) {
  for (const k of ["env", "fish", "count"]) {
    if (base[slug]?.[k] !== results[slug][k]) {
      console.error(`✗ ${slug}: ${k} changed (${base[slug]?.[k]} → ${results[slug][k]})`);
      failed++;
    }
  }
}
if (failed) {
  console.error(`\nBEHAVIOR CHANGED in ${failed} check(s).`);
  process.exit(1);
}
console.log("\n✓ fish behavior identical to baseline on all presets");
