// Procedural texture generation on <canvas>.
// Every texture in the aquarium is painted in code at startup — zero downloaded
// assets, zero licensing risk, and tiny page weight. The trade-off (vs. photo
// scans) is made up for by PBR lighting, caustics and fog doing the heavy
// lifting for realism.

import * as THREE from 'three';
import type { SubstrateId, BackgroundId, FishPalette, FishShape } from '../types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable — cannot generate textures');
  return [c, ctx];
}

function toTexture(c: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

// ── Substrate (sand / gravel / black sand / crushed coral) ──
export function substrateTexture(id: SubstrateId): { map: THREE.Texture; bumpMap: THREE.Texture; color: string } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  const palettes: Record<SubstrateId, { bg: string; grains: string[]; grainSize: [number, number]; count: number }> = {
    sand:         { bg: '#c8b48c', grains: ['#d8c49c', '#b8a47c', '#e0d0ac', '#a89468', '#d0bc94'], grainSize: [0.6, 1.8], count: 26000 },
    blacksand:    { bg: '#26262a', grains: ['#3a3a40', '#1a1a1e', '#4a4a52', '#2e2e34', '#565660'], grainSize: [0.6, 1.8], count: 26000 },
    gravel:       { bg: '#8a7a66', grains: ['#a89880', '#6a5c4c', '#b0a088', '#7c6e5c', '#948470', '#5c5044'], grainSize: [3, 9], count: 3200 },
    crushedcoral: { bg: '#ddd6c8', grains: ['#f0eadc', '#c8c0b0', '#e8d8c8', '#f4f0e4', '#d0c4ae', '#e8c8c0'], grainSize: [2, 6], count: 5200 },
  };
  const p = palettes[id];

  ctx.fillStyle = p.bg; ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < p.count; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    const r = rand(p.grainSize[0], p.grainSize[1]);
    ctx.fillStyle = p.grains[Math.floor(Math.random() * p.grains.length)];
    ctx.beginPath(); ctx.ellipse(x, y, r, r * rand(0.7, 1), rand(0, Math.PI), 0, Math.PI * 2); ctx.fill();
    // The bump map gets a bright top-left / dark bottom-right per grain,
    // which reads as tiny 3D relief under directional light.
    const l = Math.floor(rand(120, 200));
    bctx.fillStyle = `rgb(${l},${l},${l})`;
    bctx.beginPath(); bctx.arc(x - r * 0.2, y - r * 0.2, r * 0.8, 0, Math.PI * 2); bctx.fill();
    const d = Math.floor(rand(40, 90));
    bctx.fillStyle = `rgb(${d},${d},${d})`;
    bctx.beginPath(); bctx.arc(x + r * 0.25, y + r * 0.25, r * 0.55, 0, Math.PI * 2); bctx.fill();
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 3); // must match the color map's tiling
  return { map: toTexture(c, 3), bumpMap: bump, color: p.bg };
}

// ── Background wall (painted gradient + soft silhouettes) ──
export function backgroundTexture(id: BackgroundId, water: 'freshwater' | 'saltwater'): THREE.Texture {
  const [c, ctx] = makeCanvas(1024, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);

  const silhouette = (color: string, blur: number, draw: () => void) => {
    ctx.save(); ctx.filter = `blur(${blur}px)`; ctx.fillStyle = color; draw(); ctx.restore();
  };

  switch (id) {
    case 'black':
      ctx.fillStyle = '#050608'; ctx.fillRect(0, 0, 1024, 512);
      break;
    case 'deepblue':
      g.addColorStop(0, '#0a2c4a'); g.addColorStop(1, '#04121f');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 512);
      break;
    case 'natural': {
      g.addColorStop(0, water === 'saltwater' ? '#1a5a7a' : '#3a6a5a');
      g.addColorStop(1, water === 'saltwater' ? '#0a2a3e' : '#16302a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 512);
      // Distant rock mounds, heavily blurred = out-of-focus depth.
      for (let i = 0; i < 7; i++) {
        silhouette(`rgba(10,25,25,${rand(0.25, 0.5)})`, 18, () => {
          ctx.beginPath();
          ctx.ellipse(rand(0, 1024), 512 - rand(0, 60), rand(80, 220), rand(60, 160), 0, Math.PI, 0);
          ctx.fill();
        });
      }
      break;
    }
    case 'planted': {
      g.addColorStop(0, '#2e5a3a'); g.addColorStop(1, '#122616');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 512);
      // Blurry vertical fronds — a jungle wall behind glass.
      for (let i = 0; i < 40; i++) {
        const x = rand(0, 1024), w = rand(8, 26), h = rand(160, 420);
        silhouette(`rgba(${Math.floor(rand(10, 40))},${Math.floor(rand(50, 95))},${Math.floor(rand(15, 45))},${rand(0.3, 0.65)})`, 10, () => {
          ctx.beginPath();
          ctx.ellipse(x, 512 - h / 2, w, h / 2, rand(-0.12, 0.12), 0, Math.PI * 2);
          ctx.fill();
        });
      }
      break;
    }
    case 'reef': {
      g.addColorStop(0, '#2a7ab0'); g.addColorStop(1, '#0a2440');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 10; i++) {
        silhouette(`rgba(15,30,50,${rand(0.3, 0.55)})`, 14, () => {
          const x = rand(0, 1024), baseY = 512 - rand(0, 40);
          ctx.beginPath();
          ctx.ellipse(x, baseY, rand(60, 160), rand(70, 200), 0, Math.PI, 0);
          ctx.fill();
          // branchy bits on top
          for (let b = 0; b < 5; b++) {
            ctx.fillRect(x + rand(-60, 60), baseY - rand(120, 240), rand(6, 14), rand(60, 140));
          }
        });
      }
      break;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ── Fish skin painting ──
// The texture is an unwrapped side view: x = nose→tail, y = belly→back.
// The geometry builder UV-maps the body the same way, so stripes/bars/spots
// land exactly where they do on the real fish.
export function fishTexture(palette: FishPalette, shape: FishShape): THREE.Texture {
  // Painted in a 256×128 logical space (all the pattern sizes below assume
  // it) onto a 2× canvas, so stripes and edges stay crisp up close.
  const W = 256, H = 128;
  const [c, ctx] = makeCanvas(W * 2, H * 2);
  ctx.scale(2, 2);

  // Base: vertical gradient belly → flank → back (countershading — nearly all
  // fish are dark on top and pale underneath).
  const g = ctx.createLinearGradient(0, H, 0, 0);
  g.addColorStop(0, palette.belly);
  g.addColorStop(0.45, palette.base);
  g.addColorStop(1, palette.back);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // Subtle scale shimmer: rows of faint lighter arcs.
  ctx.globalAlpha = 0.06;
  ctx.strokeStyle = '#ffffff';
  for (let y = 8; y < H; y += 7) {
    for (let x = 0; x < W; x += 9) {
      ctx.beginPath(); ctx.arc(x + (y % 14 > 7 ? 4.5 : 0), y, 4, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  const pp = palette.patternParams ?? [];
  switch (palette.pattern) {
    case 'hstripe': {
      // Horizontal stripe(s) along the flank (neon tetra's electric line).
      const n = pp[0] ?? 1;
      for (let i = 0; i < n; i++) {
        const y = H * (0.38 + (i * 0.18));
        const grd = ctx.createLinearGradient(0, y - 9, 0, y + 9);
        grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.5, palette.patternColor); grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grd; ctx.fillRect(0, y - 9, W, 18);
      }
      if (palette.patternColor2 && n === 1) {
        // Secondary lower stripe over the rear half (neon/cardinal red).
        const y = H * 0.62;
        const grd = ctx.createLinearGradient(0, y - 10, 0, y + 10);
        grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.5, palette.patternColor2); grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grd;
        ctx.fillRect(W * (palette.patternColor2 === palette.base ? 0 : 0.35), y - 10, W, 20);
      }
      break;
    }
    case 'vbars': {
      const n = pp[0] ?? 4;
      const widthScale = pp[1] ?? 0.7;
      for (let i = 0; i < n; i++) {
        const x = W * ((i + 0.75) / (n + 1));
        const w = (W / (n + 1)) * 0.42 * widthScale;
        const grd = ctx.createLinearGradient(x - w, 0, x + w, 0);
        grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.5, palette.patternColor); grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grd; ctx.fillRect(x - w, 0, w * 2, H);
        // Clownfish-style dark edge on the white bars.
        if (palette.patternColor2) {
          ctx.strokeStyle = palette.patternColor2; ctx.lineWidth = 2.5;
          ctx.strokeRect(x - w * 0.55, -2, w * 1.1, H + 4);
        }
      }
      break;
    }
    case 'spots': {
      const c1 = palette.patternColor, c2 = palette.patternColor2 ?? palette.patternColor;
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? c1 : c2;
        ctx.globalAlpha = rand(0.35, 0.8);
        ctx.beginPath(); ctx.arc(rand(W * 0.2, W), rand(0, H), rand(2, 7), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'headpatch': {
      // Colored head (rummynose) or two-tone split (royal gramma, firefish).
      const split = pp[0] ?? 0.3;               // where the head zone ends (0..1 nose→tail)
      const direction = pp[1] ?? 0;              // 1 = rear patch instead (gramma yellow tail)
      const x0 = 0, x1 = W * split;
      const grd = ctx.createLinearGradient(direction >= 0 ? x0 : W, 0, direction >= 0 ? x1 : W - x1, 0);
      grd.addColorStop(0, direction === 1 ? palette.patternColor2 ?? palette.patternColor : palette.patternColor);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      if (direction === 1) {
        // gramma: purple front, yellow rear — paint the rear half.
        const rg = ctx.createLinearGradient(W * split, 0, W, 0);
        rg.addColorStop(0, 'rgba(0,0,0,0)');
        rg.addColorStop(0.5, palette.patternColor2 ?? '#f2c80a');
        ctx.fillStyle = rg; ctx.fillRect(W * split, 0, W, H);
      } else if (direction === -1) {
        // firefish: red rear.
        const rg = ctx.createLinearGradient(W * 0.4, 0, W, 0);
        rg.addColorStop(0, 'rgba(0,0,0,0)');
        rg.addColorStop(1, palette.patternColor2 ?? '#d82a10');
        ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = grd; ctx.fillRect(0, 0, x1, H);
        if (palette.patternColor2 && palette.patternColor2 !== '#00000000') {
          // rummynose: black-and-white banded tail zone.
          for (let i = 0; i < 3; i++) {
            ctx.fillStyle = palette.patternColor2;
            ctx.fillRect(W * (0.86 + i * 0.05), 0, W * 0.024, H);
          }
        }
      }
      break;
    }
    case 'lateralline': {
      // Wedge / line thickening toward the tail (rasbora, blue tang mark).
      const startX = W * (pp[0] ?? 0.45);
      ctx.fillStyle = palette.patternColor;
      ctx.beginPath();
      ctx.moveTo(startX, H * 0.28);
      ctx.lineTo(W, H * 0.42);
      ctx.lineTo(W, H * 0.58);
      ctx.lineTo(startX, H * 0.52);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'mottle': {
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = palette.patternColor;
        ctx.globalAlpha = rand(0.15, 0.45);
        ctx.beginPath();
        ctx.ellipse(rand(0, W), rand(0, H), rand(4, 16), rand(3, 9), rand(0, Math.PI), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
  }

  // Gill plate hint + eye is geometry/material; add a soft gill shadow line.
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(W * 0.16, H * 0.5, H * 0.32, -0.9, 0.9); ctx.stroke();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  return t;
}

// ── Fin membrane ──
// UV layout (set by FishFactory's fin builders): u runs across the fin, v runs
// along the rays from root (v=0) to the free edge (v=1). Canvas top = v=1.
// Real fins are a thin membrane stretched over bony rays: the rays read as
// fine darker lines, the membrane thins (and lets more light through) toward
// the edge, and the edge itself catches a bright rim.
// Deterministic on purpose: no Math.random here (see behavior-check.mjs).
export function finTexture(finColor: string): THREE.Texture {
  const S = 128;
  const [c, ctx] = makeCanvas(S, S);

  // Membrane: dense at the root, fading toward the edge.
  const g = ctx.createLinearGradient(0, S, 0, 0);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.75)');
  g.addColorStop(1, 'rgba(255,255,255,0.35)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = finColor; ctx.fillRect(0, 0, S, S); // tint, keep the alpha ramp

  // Rays: thin darker lines from root to edge, slightly irregular spacing.
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1.2;
  const rays = 14;
  for (let i = 0; i <= rays; i++) {
    const x = (i / rays) * S + Math.sin(i * 2.3) * 1.5;
    ctx.beginPath(); ctx.moveTo(x, S); ctx.lineTo(x + Math.sin(i * 1.7) * 2, 0); ctx.stroke();
  }

  // Bright rim along the free edge.
  const rim = ctx.createLinearGradient(0, 0, 0, S * 0.12);
  rim.addColorStop(0, 'rgba(255,255,255,0.55)');
  rim.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rim; ctx.fillRect(0, 0, S, S * 0.12);
  ctx.globalCompositeOperation = 'source-over';

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// ── Scale relief (bump map) ──
// Overlapping rows of rounded scales as a height field: each scale is
// brightest (highest) at its rear edge, where it overlaps the next. Shared by
// every fish and tiled along the body via texture.repeat. Deterministic.
let scaleBumpCache: THREE.Texture | null = null;
export function scaleBumpTexture(): THREE.Texture {
  if (scaleBumpCache) return scaleBumpCache;
  const S = 128, R = 16; // scale radius in px; tiles seamlessly (S % (2R) === 0)
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, S, S);
  for (let row = -1; row <= S / R + 1; row++) {
    const y = row * R;
    const offset = row % 2 === 0 ? 0 : R;
    for (let x = -2 * R; x <= S + 2 * R; x += 2 * R) {
      const cx = x + offset;
      const grd = ctx.createRadialGradient(cx - R * 0.4, y, 0, cx - R * 0.4, y, R * 1.1);
      grd.addColorStop(0, '#6a6a6a');
      grd.addColorStop(0.8, '#a8a8a8');
      grd.addColorStop(1, '#808080');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(cx, y, R, 0, Math.PI * 2); ctx.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace; // height data, not color
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 5);
  scaleBumpCache = t;
  return t;
}

// ── Fish eye ──
// Painted for a sphere whose +Y pole looks outward (SphereGeometry: canvas
// top row = the pole). Black pupil, metallic iris ring, then sclera that
// mostly sits hidden inside the head.
export function eyeTexture(irisColor: string): THREE.Texture {
  const [c, ctx] = makeCanvas(8, 64);
  ctx.fillStyle = '#050506'; ctx.fillRect(0, 0, 8, 64);        // pupil
  ctx.fillStyle = irisColor; ctx.fillRect(0, 15, 8, 12);        // iris ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 15, 8, 2); // pupil edge
  ctx.fillStyle = '#c9c3b2'; ctx.fillRect(0, 27, 8, 37);        // sclera
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ── Small utility sprites ──
export function radialSpriteTexture(inner: string, outer: string, ring = false): THREE.Texture {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  if (ring) {
    // Bubble: bright rim, transparent middle — reads as a refractive sphere.
    g.addColorStop(0, 'rgba(255,255,255,0.05)');
    g.addColorStop(0.72, 'rgba(255,255,255,0.10)');
    g.addColorStop(0.88, inner);
    g.addColorStop(1, 'rgba(255,255,255,0)');
  } else {
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  if (ring) {
    // specular glint
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(24, 22, 5, 3.4, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

// Wood grain for driftwood.
export function woodTexture(): THREE.Texture {
  // Waterlogged driftwood: pale, weathered tan with deep dark grain grooves.
  // (It used to be painted dark brown, which, multiplied by a brown tint and
  // the blue water, read as a flat gray pipe.) The luminance also serves as the
  // bump map: dark grooves sink, pale ridges stand up.
  // 2× canvas, painted in the original 256 logical space.
  const [c, ctx] = makeCanvas(512, 512);
  ctx.scale(2, 2);
  ctx.fillStyle = '#c9a77c'; ctx.fillRect(0, 0, 256, 256);
  // Original grain strokes. The Math.random draw count must stay exactly as
  // it was: decor placement shares the random stream (behavior-check.mjs).
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = `rgba(${Math.floor(rand(30, 90))},${Math.floor(rand(22, 60))},${Math.floor(rand(12, 38))},${rand(0.3, 0.7)})`;
    ctx.lineWidth = rand(1, 4);
    ctx.beginPath();
    const y = rand(0, 256);
    ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.05 + i) * rand(2, 9));
    ctx.stroke();
  }
  // Added detail, from a local seeded RNG (never Math.random):
  let seed = 777;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  // Pale weathered ridges between the grooves — sun-bleached wood.
  for (let i = 0; i < 70; i++) {
    ctx.strokeStyle = `rgba(232,214,186,${0.15 + r() * 0.25})`;
    ctx.lineWidth = 0.6 + r() * 1.6;
    const y = r() * 256;
    ctx.beginPath(); ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.04 + i * 1.7) * (1 + r() * 4));
    ctx.stroke();
  }
  // Fine dark checking (short cracks along the grain).
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 120; i++) {
    ctx.strokeStyle = `rgba(30,20,10,${0.25 + r() * 0.35})`;
    const x = r() * 256, y = r() * 256, len = 6 + r() * 22;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (r() - 0.5) * 2); ctx.stroke();
  }
  // Knots: dark eyes with grain rings swirling around them.
  for (let k = 0; k < 4; k++) {
    const kx = 20 + r() * 216, ky = 20 + r() * 216, kr = 3 + r() * 5;
    for (let ring = 4; ring >= 1; ring--) {
      ctx.strokeStyle = `rgba(50,32,16,${0.12 * ring})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(kx, ky, kr * ring * 0.9 + 2, kr * ring * 0.45 + 1, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(35,22,10,0.85)';
    ctx.beginPath(); ctx.ellipse(kx, ky, kr, kr * 0.6, 0, 0, Math.PI * 2); ctx.fill();
  }
  return toTexture(c, 2);
}

// Rock surface.
export function rockTexture(base = '#6a6a66'): THREE.Texture {
  // 2× canvas, painted in the original 256 logical space.
  const [c, ctx] = makeCanvas(512, 512);
  ctx.scale(2, 2);
  ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
  // Original speckle layer. Its Math.random draw count must stay exactly
  // 2200×5: decor placement shares the random stream (behavior-check.mjs).
  for (let i = 0; i < 2200; i++) {
    const v = Math.floor(rand(-28, 28));
    ctx.fillStyle = `rgba(${128 + v},${128 + v},${124 + v},${rand(0.08, 0.3)})`;
    ctx.beginPath(); ctx.arc(rand(0, 256), rand(0, 256), rand(1, 7), 0, Math.PI * 2); ctx.fill();
  }
  // Added detail from a local seeded RNG (never Math.random): dark pits and
  // soft weathering — the varied texture that reads as real stone.
  let seed = 1337;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.12 + r() * 0.25})`;
    ctx.beginPath(); ctx.arc(r() * 256, r() * 256, 0.3 + r() * 1.4, 0, Math.PI * 2); ctx.fill();
  }
  // Soft tonal blotches (weathering) — broad, low-contrast variation.
  for (let i = 0; i < 60; i++) {
    const light = r() < 0.5;
    ctx.fillStyle = light ? `rgba(255,255,255,${0.03 + r() * 0.05})` : `rgba(0,0,0,${0.04 + r() * 0.06})`;
    ctx.beginPath(); ctx.ellipse(r() * 256, r() * 256, 10 + r() * 30, 6 + r() * 18, r() * Math.PI, 0, Math.PI * 2); ctx.fill();
  }
  return toTexture(c, 2);
}

// ── Plant leaves ──
// Grayscale (multiplied by each leaf's vertex color), drawn for the template
// UVs: u across the leaf (0..1, midrib at 0.5), v from base (0) to tip (1);
// canvas top = tip. Deterministic (seeded RNG, never Math.random).
export function leafTexture(): THREE.Texture {
  const W = 128, H = 256;
  const [c, ctx] = makeCanvas(W, H);
  let seed = 4242;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  // Lamina: slightly darker toward the margins, where the leaf thins and curls.
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#9a9a9a'); g.addColorStop(0.5, '#e6e6e6'); g.addColorStop(1, '#9a9a9a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // Fine mottling — living tissue is never a flat color.
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.04 + r() * 0.06})` : `rgba(0,0,0,${0.04 + r() * 0.06})`;
    ctx.beginPath(); ctx.arc(r() * W, r() * H, 1 + r() * 3, 0, Math.PI * 2); ctx.fill();
  }

  // Side veins: pairs branching off the midrib, sweeping up toward the tip.
  ctx.lineCap = 'round';
  for (let y = H - 10; y > 14; y -= 15 + r() * 4) {
    for (const dir of [-1, 1]) {
      ctx.strokeStyle = `rgba(255,255,255,${0.55 + r() * 0.15})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(W / 2, y);
      ctx.quadraticCurveTo(W / 2 + dir * W * 0.22, y - 10, W / 2 + dir * W * 0.46, y - 34);
      ctx.stroke();
      // A thin dark line beside each vein reads as the groove it sits in.
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(W / 2, y + 2);
      ctx.quadraticCurveTo(W / 2 + dir * W * 0.22, y - 8, W / 2 + dir * W * 0.46, y - 31);
      ctx.stroke();
    }
  }

  // Midrib: a pale raised line, widest at the base and fading at the tip.
  const mg = ctx.createLinearGradient(0, H, 0, 0);
  mg.addColorStop(0, 'rgba(255,255,255,1)'); mg.addColorStop(1, 'rgba(255,255,255,0.4)');
  ctx.strokeStyle = mg; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(W / 2, H); ctx.lineTo(W / 2, 0); ctx.stroke();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Grass-like blades (vallisneria, hairgrass): fine parallel veins running
// base→tip, a slightly paler center, darker edges. Same UV convention.
export function bladeTexture(): THREE.Texture {
  const W = 64, H = 256;
  const [c, ctx] = makeCanvas(W, H);
  let seed = 9001;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#a4a4a4'); g.addColorStop(0.5, '#e4e4e4'); g.addColorStop(1, '#a4a4a4');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let x = 4; x < W; x += 6 + r() * 3) {
    ctx.strokeStyle = `rgba(255,255,255,${0.2 + r() * 0.2})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + (r() - 0.5) * 2, 0); ctx.stroke();
  }
  // Faint cross-banding where the blade has flexed.
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`;
    ctx.fillRect(0, r() * H, W, 2 + r() * 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
