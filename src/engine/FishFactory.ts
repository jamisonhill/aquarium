// Procedural fish builder.
//
// Geometry: each species's body is lofted from elliptical cross-sections along
// a spine (nose at x=+0.5, tail tip at x=-0.5, unit length — the instance
// matrix scales it to real size). Fins are thin double-sided sheets attached in
// a second geometry group so they can use a translucent material.
//
// Motion: swimming is done ENTIRELY in the vertex shader (RESEARCH.md §3.1) —
// a traveling sine wave runs nose→tail with amplitude growing toward the tail.
// The CPU only updates a per-fish accumulated phase, so a whole school is one
// instanced draw call. Speed is coupled to tail-beat frequency (U ≈ 0.7·L·f),
// which is what makes the movement read as *swimming* instead of gliding.

import * as THREE from 'three';
import type { SpeciesDef } from '../types';
import { fishTexture, finTexture, scaleBumpTexture, eyeTexture } from './textures';
import { applyUnderwater } from './shaders';

const TAU = Math.PI * 2;

// Vertex-shader declarations for the swim deformation.
const swimPars = /* glsl */ `
  attribute vec3 aDyn;      // per-instance dynamics: x = accumulated swim phase,
                            // y = turn bend (curls body into turns), z = pectoral flap amount
  attribute float aRand;    // per-instance random seed (desynchronizes idle motion)
  attribute float aPart;    // per-vertex: 0 body, 1 caudal fin, 2 median fins, 3 pectorals
  attribute float aFlutterD;// per-vertex: distance from a pectoral fin's root
  uniform float uWaveLen;   // undulation wavelength in body lengths
  uniform float uAmp;       // tail amplitude as a fraction of body length
  uniform float uMode;      // swim mode: 0 eel … 3 tail-only
`;

// The swim deformation itself, spliced in right after Three.js computes
// `transformed` (the local-space vertex position).
const swimHook = /* glsl */ `
{
  float s = clamp(0.5 - transformed.x, 0.0, 1.0); // 0 at nose → 1 at tail tip

  // Amplitude envelope: which part of the body undulates depends on the swim
  // mode (eels wave everything; tunas & boxfish only wave the tail).
  float env;
  if (uMode < 0.5)      env = 0.25 + 0.75 * s;                        // anguilliform
  else if (uMode < 1.5) env = 0.08 + 0.92 * smoothstep(0.30, 1.0, s); // subcarangiform
  else if (uMode < 2.5) env = 0.05 + 0.95 * smoothstep(0.55, 1.0, s); // carangiform
  else                  env = smoothstep(0.78, 1.0, s);               // ostraciiform

  // The traveling wave: aDyn.x is the phase accumulated on the CPU as
  // phase += 2π·f·dt, so changing speed never "pops" the animation.
  float wave = sin(s * 6.28318 / uWaveLen - aDyn.x);
  transformed.z += uAmp * env * wave;

  // Head recoil: the front of the body counter-sways slightly — without this
  // the fish looks like a flag on a stick instead of a swimmer.
  transformed.z -= uAmp * 0.22 * sin(-aDyn.x) * (1.0 - s) * (1.0 - s);

  // Bank/bend into turns: parabolic curvature along the spine.
  transformed.z += aDyn.y * s * s * 0.7;

  // Pectoral fin sculling: hovering fish constantly flutter their side fins
  // (a stationary fish is unstable — RESEARCH.md §3.2). aDyn.z rises as the
  // fish slows down, so flutter appears exactly when swimming stops.
  if (aPart > 2.5) {
    transformed.z += aFlutterD * aDyn.z * 0.35 * sin(uTime * 11.0 + aRand * 37.0);
    transformed.y += aFlutterD * aDyn.z * 0.15 * cos(uTime * 11.0 + aRand * 37.0);
  }

  // Gentle gill/breathing pulse near the head — barely visible, but it's the
  // difference between a fish and a statue when the fish is at rest.
  float headness = smoothstep(0.35, 0.05, s);
  transformed.z *= 1.0 + 0.03 * headness * sin(uTime * 2.4 + aRand * 51.0);
}
`;

export interface FishAsset {
  geometry: THREE.BufferGeometry;
  materials: THREE.Material[];   // [body, fins, eyes] — matches the geometry groups
  uniforms: { uWaveLen: THREE.IUniform; uAmp: THREE.IUniform; uMode: THREE.IUniform };
}

const assetCache = new Map<string, FishAsset>();

export function getFishAsset(sp: SpeciesDef): FishAsset {
  let asset = assetCache.get(sp.id);
  if (!asset) {
    asset = buildFishAsset(sp);
    assetCache.set(sp.id, asset);
  }
  return asset;
}

function buildFishAsset(sp: SpeciesDef): FishAsset {
  const geometry = sp.id.includes('snail') ? buildSnailGeometry(sp) : buildFishGeometry(sp);

  const uniforms = {
    uWaveLen: { value: sp.swim.waveLen },
    // Snails are rigid — zero amplitude keeps the shell from wobbling.
    uAmp: { value: sp.id.includes('snail') ? 0 : sp.swim.amp },
    uMode: { value: sp.swim.mode },
  };

  const irid = sp.palette.iridescence;
  // Body: physical material so the skin can do what real fish skin does —
  //  • iridescence: thin-film color shift on tetras, rainbowfish, tangs
  //    (driven by the species' iridescence value instead of faking it with
  //    metalness, which just made the fish look like chrome)
  //  • clearcoat: the wet mucus layer — a sharp highlight over the pattern
  //  • bumpMap: overlapping scale relief that catches light as the fish turns
  const body = new THREE.MeshPhysicalMaterial({
    map: fishTexture(sp.palette, sp.shape),
    roughness: 0.5,
    metalness: 0.2 * irid,
    envMapIntensity: 0.8 + irid * 0.6,
    iridescence: irid,
    iridescenceIOR: 1.35,
    iridescenceThicknessRange: [180, 420],
    clearcoat: 0.55,
    clearcoatRoughness: 0.3,
    bumpMap: scaleBumpTexture(),
    bumpScale: 0.35,
  });

  // Fins: a rayed membrane that thins toward the edge (alpha in the map).
  // The faint emissive in the fin's own color stands in for translucency:
  // light passing through a lit fin makes it glow in its own hue.
  const finColor = new THREE.Color(sp.palette.fin);
  const fins = new THREE.MeshStandardMaterial({
    map: finTexture(sp.palette.fin),
    roughness: 0.55,
    metalness: 0.05,
    emissive: finColor.clone().multiplyScalar(0.12),
    transparent: true,
    opacity: Math.min(1, sp.palette.finOpacity * 1.15),
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Eyes: glossy domes. A real eye is the wettest, shiniest thing on a fish —
  // the specular glint is most of what makes it read as alive.
  const eyes = new THREE.MeshPhysicalMaterial({
    map: eyeTexture(sp.palette.eyeColor ?? '#a6976c'),
    roughness: 0.2,
    metalness: 0.1,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });

  for (const m of [body, fins, eyes]) {
    applyUnderwater(m, {
      caustics: true,
      causticStrength: 0.7,
      vertexPars: swimPars,
      vertexHook: swimHook,
      extraUniforms: uniforms,
    });
  }
  return { geometry, materials: [body, fins, eyes], uniforms };
}

// ── Body profile helpers ──
// u runs 0 (nose) → 1 (tail base). Returns half-height of the body there.
function bodyProfile(u: number, sp: SpeciesDef): number {
  const sh = sp.shape;
  // A skewed sine bump: peak position slides forward for deep-bodied fish.
  const peak = sh.eelLike ? 0.5 : 0.42;
  const x = u < peak ? u / peak : (1 - u) / (1 - peak);
  let h = Math.pow(Math.sin((Math.PI / 2) * THREE.MathUtils.clamp(x, 0, 1)), sh.eelLike ? 0.35 : 0.8 + sh.noseSharp * 0.7);
  // Eel-like bodies stay near-constant thickness.
  if (sh.eelLike) h = 0.35 + 0.65 * h;
  return (sh.height / 2) * h;
}

// Fins are built as grids rather than single fans: rows of vertices along
// each ray let the swim wave bend a fin smoothly instead of as one rigid
// triangle, and give the fin texture a proper root→edge UV (v) to work with.
const FIN_ROWS = 5;

function buildFishGeometry(sp: SpeciesDef): THREE.BufferGeometry {
  const sh = sp.shape;
  // Body resolution: enough rings for a smooth traveling wave and enough
  // sides that the silhouette reads as round, not faceted.
  const RINGS = 48, SIDES = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const parts: number[] = [];
  const flutter: number[] = [];
  const indices: number[] = [];

  const bodyLen = 1 - sh.tailSize;          // body occupies [tailBaseX, +0.5]
  const tailBaseX = 0.5 - bodyLen;
  // Fish backs arch more than bellies drop — shift the section center up a touch.
  const centerY = (u: number, hh: number) => hh * 0.12 * Math.sin(u * Math.PI);

  // — Body tube —
  for (let i = 0; i <= RINGS; i++) {
    const u = i / RINGS;                     // 0 nose → 1 tail base
    const x = 0.5 - u * bodyLen;
    const hh = Math.max(0.004, bodyProfile(u, sp));
    const ww = hh * sh.width;
    const cy = centerY(u, hh);
    for (let j = 0; j <= SIDES; j++) {
      const th = (j / SIDES) * TAU;
      positions.push(x, cy + hh * Math.cos(th), ww * Math.sin(th));
      uvs.push(0.03 + u * 0.82, 0.5 + 0.5 * Math.cos(th));
      parts.push(0); flutter.push(0);
    }
  }
  for (let i = 0; i < RINGS; i++) {
    for (let j = 0; j < SIDES; j++) {
      const a = i * (SIDES + 1) + j, b = a + SIDES + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const bodyIndexCount = indices.length;

  // Add a fin as a grid between a list of root points and a matching list of
  // edge points (same length). `place` maps a 2D fin point to 3D (lets the
  // pectorals sit on the flanks and tilt outward).
  const addFinGrid = (
    roots: [number, number][],
    edges: [number, number][],
    part: number,
    place: (x: number, y: number) => [number, number, number] = (x, y) => [x, y, 0],
    flutterRoot?: [number, number],
  ) => {
    const base = positions.length / 3;
    const cols = roots.length;
    for (let k = 0; k < cols; k++) {
      for (let r = 0; r <= FIN_ROWS; r++) {
        const t = r / FIN_ROWS;
        const x = roots[k][0] + (edges[k][0] - roots[k][0]) * t;
        const y = roots[k][1] + (edges[k][1] - roots[k][1]) * t;
        positions.push(...place(x, y));
        uvs.push(cols > 1 ? k / (cols - 1) : 0.5, t);
        parts.push(part);
        flutter.push(flutterRoot ? Math.hypot(x - flutterRoot[0], y - flutterRoot[1]) : 0);
      }
    }
    for (let k = 0; k < cols - 1; k++) {
      for (let r = 0; r < FIN_ROWS; r++) {
        const a = base + k * (FIN_ROWS + 1) + r, b = a + FIN_ROWS + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  };

  // — Caudal (tail) fin — rays fan from the peduncle, forked by tailFork.
  {
    const rootX = tailBaseX + 0.02;
    const tipX = -0.5;
    const H = sh.height * (0.55 + sh.tailFork * 0.45) * (sh.finLong ? 1.35 : 1);
    const rootH = Math.max(0.004, bodyProfile(0.97, sp)); // peduncle half-height
    const roots: [number, number][] = [];
    const edges: [number, number][] = [];
    const N = 12;
    for (let k = 0; k <= N; k++) {
      const t = k / N;                     // 0 top → 1 bottom of trailing edge
      // Fork: pull the middle of the trailing edge forward.
      const notch = Math.pow(Math.abs(0.5 - t) * 2, 1.4);
      edges.push([tipX + (1 - notch) * sh.tailFork * sh.tailSize * 0.85, (0.5 - t) * H]);
      roots.push([rootX, (0.5 - t) * 2 * rootH * 0.8]);
    }
    addFinGrid(roots, edges, 1);
  }

  // — Dorsal fin — along the back; rays rise from the body, longest toward
  // the front (or flowing evenly for long-finned species).
  const backAt = (u: number) => bodyProfile(u, sp) * 1.12;
  if (sh.dorsalHeight > 0.02) {
    const u0 = sh.finLong ? 0.28 : 0.34, u1 = sh.finLong ? 0.92 : 0.72;
    const roots: [number, number][] = [];
    const edges: [number, number][] = [];
    const N = 10;
    for (let k = 0; k <= N; k++) {
      const t = k / N, u = u0 + (u1 - u0) * t;
      const x = 0.5 - u * bodyLen;
      // Embed the root slightly into the body so no seam shows.
      const rootY = backAt(u) - bodyProfile(u, sp) * 0.06;
      const raise = Math.sin(Math.PI * Math.min(1, t * 1.4)) ** (sh.finLong ? 0.6 : 1);
      roots.push([x, rootY]);
      // Rays sweep backward as they rise, like a real dorsal.
      edges.push([x - sh.dorsalHeight * sh.height * raise * 0.35, backAt(u) + sh.dorsalHeight * sh.height * raise]);
    }
    addFinGrid(roots, edges, 2);
  }

  // — Anal fin — mirror of the dorsal along the belly, smaller.
  if (sh.analHeight > 0.02) {
    const u0 = 0.55, u1 = 0.85;
    const roots: [number, number][] = [];
    const edges: [number, number][] = [];
    const N = 8;
    for (let k = 0; k <= N; k++) {
      const t = k / N, u = u0 + (u1 - u0) * t;
      const x = 0.5 - u * bodyLen;
      const belly = -bodyProfile(u, sp) * 0.94;
      const drop = sh.analHeight * sh.height * Math.sin(Math.PI * Math.min(1, t * 1.3));
      roots.push([x, belly]);
      edges.push([x - drop * 0.35, belly - drop]);
    }
    addFinGrid(roots, edges, 2);
  }

  // — Pectoral fins — small paddles on the flanks behind the gills; these
  // scull/flutter (aFlutterD = distance from the root drives the shader).
  {
    const u = 0.24;
    const x0 = 0.5 - u * bodyLen;
    const ww = bodyProfile(u, sp) * sh.width;
    const L = 0.13 * (sh.finLong ? 1.5 : 1);
    const roots: [number, number][] = [];
    const edges: [number, number][] = [];
    const N = 5;
    for (let k = 0; k <= N; k++) {
      const t = k / N;                       // leading → trailing ray
      // Leading ray points down-back; trailing ray lies back along the flank.
      roots.push([x0 - t * 0.012, -0.02]);
      edges.push([x0 - L * (0.35 + 0.65 * t), -0.02 - L * (0.55 - 0.45 * t * t)]);
    }
    for (const side of [1, -1]) {
      addFinGrid(roots, edges, 3,
        (x, y) => [x, y, side * (ww * 0.95 + 0.25 * Math.abs(x - x0))],
        [x0, -0.02]);
    }
  }
  const finIndexEnd = indices.length;

  // — Eyes — real geometry instead of paint. A small textured sphere per
  // side, set into the head where the painted eye used to be, its pupil
  // pole aimed outward and a little forward (fish eyes sit on the sides of
  // the head but look slightly ahead). aPart 0 = it rides the swim wave with
  // the head, so eyes never slide over the skin.
  {
    const u = 0.104;
    const x = 0.5 - u * bodyLen;
    const hh = Math.max(0.004, bodyProfile(u, sp));
    const ww = hh * sh.width;
    const th = Math.acos(0.24);              // same height the texture eye used
    const r = Math.min(sh.eyeSize * 0.8, hh * 0.45);
    for (const side of [1, -1]) {
      const surf = new THREE.Vector3(x, centerY(u, hh) + hh * Math.cos(th), side * ww * Math.sin(th));
      // Outward normal of the elliptical cross-section, tipped forward.
      const n = new THREE.Vector3(0.3, Math.cos(th) / hh, (side * Math.sin(th)) / Math.max(ww, 1e-4)).normalize();
      const eye = new THREE.SphereGeometry(r, 14, 10);
      eye.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
      eye.translate(surf.x - n.x * r * 0.45, surf.y - n.y * r * 0.45, surf.z - n.z * r * 0.45);
      const base = positions.length / 3;
      const pos = eye.getAttribute('position'), uv = eye.getAttribute('uv');
      for (let i = 0; i < pos.count; i++) {
        positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        uvs.push(uv.getX(i), uv.getY(i));
        parts.push(0); flutter.push(0);
      }
      const idx = eye.getIndex()!;
      for (let i = 0; i < idx.count; i++) indices.push(idx.getX(i) + base);
      eye.dispose();
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(parts, 1));
  geo.setAttribute('aFlutterD', new THREE.Float32BufferAttribute(flutter, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Three material groups: body tube (0), all fins (1), eyes (2).
  geo.clearGroups();
  geo.addGroup(0, bodyIndexCount, 0);
  geo.addGroup(bodyIndexCount, finIndexEnd - bodyIndexCount, 1);
  geo.addGroup(finIndexEnd, indices.length - finIndexEnd, 2);
  return geo;
}

// Snails: a squashed spiral-ish shell over a low foot. They don't undulate —
// the shader still runs but uMode=3 with amp≈0 keeps them rigid.
function buildSnailGeometry(sp: SpeciesDef): THREE.BufferGeometry {
  const shell = new THREE.SphereGeometry(0.32, 14, 10);
  shell.scale(1, 0.85, 0.8);
  shell.translate(0.02, 0.3, 0);
  const foot = new THREE.CylinderGeometry(0.3, 0.36, 0.14, 12);
  foot.translate(0, 0.07, 0);

  // Merge the two by hand (avoids importing BufferGeometryUtils for one case).
  const geos = [shell, foot];
  const positions: number[] = [], uvs: number[] = [], parts: number[] = [], flutter: number[] = [], indices: number[] = [];
  let offset = 0;
  for (const g of geos) {
    const pos = g.getAttribute('position'), uv = g.getAttribute('uv');
    const idx = g.getIndex()!;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      uvs.push(uv.getX(i), uv.getY(i));
      parts.push(0); flutter.push(0);
    }
    for (let i = 0; i < idx.count; i++) indices.push(idx.getX(i) + offset);
    offset += pos.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(parts, 1));
  geo.setAttribute('aFlutterD', new THREE.Float32BufferAttribute(flutter, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.clearGroups();
  geo.addGroup(0, indices.length, 0);
  geo.addGroup(indices.length, 0, 1); // empty fin + eye groups keep the
  geo.addGroup(indices.length, 0, 2); // material array valid
  return geo;
}
