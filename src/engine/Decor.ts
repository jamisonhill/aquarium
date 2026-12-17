// Hardscape & props: driftwood, rocks, reef rock, and the playful classics.
// Everything is assembled from displaced primitives + procedural textures.
// Decor also feeds the simulation: it exports obstacle spheres (fish steer
// around them), shelter points (nocturnal/ambush fish hide there), and anchor
// points (corals and epiphyte plants attach there).

import * as THREE from 'three';
import { applyUnderwater } from './shaders';
import { rockTexture, woodTexture } from './textures';

export interface DecorOutput {
  obstacles: { pos: THREE.Vector3; radius: number }[];
  shelters: THREE.Vector3[];
  anchors: THREE.Vector3[];
  airstone: THREE.Vector3 | null;
}

// Displace a sphere/box radially with layered noise → believable rock.
// Several octaves of warped sines (deterministic — no Math.random, so decor
// placement, which fish steer around, is unaffected): broad lumps from the
// low octaves, pitting and ledges from the high ones. The first two octaves
// are the original formula, so each rock keeps its overall silhouette.
function displace(geo: THREE.BufferGeometry, amount: number, seed = 1): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    let n = Math.sin(v.x * 12.3 * seed + v.y * 7.7) * Math.cos(v.z * 9.1 - v.y * 5.3) * 0.5
      + Math.sin(v.x * 27.1 + v.z * 19.7) * 0.25;
    // Finer octaves, each domain-warped by the previous term so the detail
    // meanders instead of lining up in stripes.
    let amp = 0.12, f = 61;
    for (let o = 0; o < 3; o++) {
      n += amp * Math.sin(v.x * f + n * 2.1 + seed) * Math.cos(v.y * f * 0.83 - v.z * f * 0.71 + n * 1.7);
      amp *= 0.5; f *= 2.13;
    }
    v.multiplyScalar(1 + n * amount);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  smoothSeams(geo);
  return geo;
}

// Three's sphere/box geometries duplicate vertices along UV seams and edges,
// so computeVertexNormals leaves a hard crease there once the surface is
// displaced. Average the normals of vertices that share a position.
function smoothSeams(geo: THREE.BufferGeometry): void {
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const groups = new Map<string, number[]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(5)},${pos.getY(i).toFixed(5)},${pos.getZ(i).toFixed(5)}`;
    const list = groups.get(key);
    if (list) list.push(i); else groups.set(key, [i]);
  }
  const n = new THREE.Vector3();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    n.set(0, 0, 0);
    for (const i of list) n.x += nor.getX(i), n.y += nor.getY(i), n.z += nor.getZ(i);
    n.normalize();
    for (const i of list) nor.setXYZ(i, n.x, n.y, n.z);
  }
  nor.needsUpdate = true;
}

export class DecorSystem {
  group = new THREE.Group();
  private materials: THREE.Material[] = [];

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
  }

  // `triplanar`: texture by world position instead of UV (stone on spheres).
  private mat({ triplanar, ...opts }: THREE.MeshStandardMaterialParameters & { triplanar?: boolean }): THREE.MeshStandardMaterial {
    // No bump map: the rocks are spheres, and a bump map pinches into a
    // visible starburst at their UV poles. Surface relief comes from the
    // high-octave displacement in displace() instead.
    const m = new THREE.MeshStandardMaterial(opts);
    applyUnderwater(m, { caustics: true, causticStrength: 1, triplanarScale: triplanar ? 9 : 0 });
    this.materials.push(m);
    return m;
  }

  rebuild(decorIds: string[], dims: { halfW: number; halfD: number; floorY: number; height: number }): DecorOutput {
    this.group.clear();
    for (const m of this.materials) m.dispose();
    this.materials = [];

    const out: DecorOutput = { obstacles: [], shelters: [], anchors: [], airstone: null };
    const { halfW, halfD, floorY } = dims;
    const scale = Math.min(1.2, halfW * 1.6); // props scale with tank size

    for (const id of decorIds) {
      switch (id) {
        case 'driftwood': {
          // A main bough with two branches, arching across the left third.
          const wood = this.mat({ map: woodTexture(), color: '#8a6844', roughness: 0.85 });
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-halfW * 0.7, floorY, -halfD * 0.2),
            new THREE.Vector3(-halfW * 0.3, floorY + dims.height * 0.35, 0),
            new THREE.Vector3(halfW * 0.15, floorY + dims.height * 0.55, halfD * 0.25),
          ]);
          const bough = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.02 * scale + 0.008, 7), wood);
          this.group.add(bough);
          for (let b = 0; b < 2; b++) {
            const t0 = 0.35 + b * 0.3;
            const p0 = curve.getPoint(t0);
            const branch = new THREE.CatmullRomCurve3([
              p0,
              p0.clone().add(new THREE.Vector3((b ? 1 : -1) * halfW * 0.2, dims.height * 0.18, (b ? -1 : 1) * halfD * 0.25)),
            ]);
            this.group.add(new THREE.Mesh(new THREE.TubeGeometry(branch, 8, 0.012 * scale + 0.004, 6), wood));
          }
          const mid = curve.getPoint(0.5);
          out.obstacles.push({ pos: mid, radius: 0.1 * scale });
          out.shelters.push(new THREE.Vector3(-halfW * 0.5, floorY + 0.02, -halfD * 0.1));
          out.anchors.push(curve.getPoint(0.3), curve.getPoint(0.7));
          break;
        }
        case 'spider-wood': {
          // A short trunk with several thin roots fanning up and outward.
          const wood = this.mat({ map: woodTexture(), color: '#6a5236', roughness: 0.9 });
          const cx = halfW * 0.35, cz = -halfD * 0.1;
          const base = new THREE.Vector3(cx, floorY + 0.01, cz);
          const trunkTop = base.clone().add(new THREE.Vector3(0.02 * scale, dims.height * 0.2, 0.01 * scale));
          this.group.add(new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
              base, base.clone().add(new THREE.Vector3(0, dims.height * 0.09, 0)), trunkTop,
            ]), 8, 0.014 * scale + 0.005, 6), wood));
          const spokes = 6;
          for (let i = 0; i < spokes; i++) {
            // Fan the branches around the trunk, each reaching to a different height.
            const ang = (i / spokes) * Math.PI * 2 + 0.5;
            const spread = 0.12 * scale + 0.04;
            const h = (0.22 + (i % 3) * 0.06) * dims.height;
            const tip = new THREE.Vector3(cx + Math.cos(ang) * spread, floorY + h, cz + Math.sin(ang) * spread);
            const mid = new THREE.Vector3(
              (trunkTop.x + tip.x) / 2 + Math.cos(ang) * 0.02, (trunkTop.y + tip.y) / 2,
              (trunkTop.z + tip.z) / 2 + Math.sin(ang) * 0.02);
            this.group.add(new THREE.Mesh(
              new THREE.TubeGeometry(new THREE.CatmullRomCurve3([trunkTop, mid, tip]), 8, 0.007 * scale + 0.002, 5), wood));
            out.anchors.push(tip);
          }
          out.obstacles.push({ pos: trunkTop.clone(), radius: 0.07 * scale });
          out.shelters.push(base.clone().add(new THREE.Vector3(0, 0.02, 0.03)));
          break;
        }
        case 'driftwood-stump': {
          // A gnarled stump with roots splaying down into the sand.
          const wood = this.mat({ map: woodTexture(), color: '#5f4a30', roughness: 0.92 });
          const cx = -halfW * 0.35, cz = halfD * 0.25;
          const R = 0.06 * scale + 0.02, H = 0.09 * scale + 0.03;
          const stump = new THREE.Mesh(displace(new THREE.CylinderGeometry(R * 0.85, R, H, 28, 8), 0.12, 3), wood);
          stump.position.set(cx, floorY + H / 2, cz);
          this.group.add(stump);
          const roots = 5;
          for (let i = 0; i < roots; i++) {
            const ang = (i / roots) * Math.PI * 2 + 0.3;
            const reach = R + 0.08 * scale + 0.03;
            const start = new THREE.Vector3(cx + Math.cos(ang) * R * 0.8, floorY + H * 0.3, cz + Math.sin(ang) * R * 0.8);
            const end = new THREE.Vector3(cx + Math.cos(ang) * reach, floorY + 0.008, cz + Math.sin(ang) * reach);
            const mid = new THREE.Vector3((start.x + end.x) / 2, floorY + H * 0.15, (start.z + end.z) / 2);
            this.group.add(new THREE.Mesh(
              new THREE.TubeGeometry(new THREE.CatmullRomCurve3([start, mid, end]), 8, 0.01 * scale + 0.003, 5), wood));
          }
          out.obstacles.push({ pos: stump.position.clone(), radius: R * 1.3 });
          out.shelters.push(new THREE.Vector3(cx, floorY + 0.02, cz + R + 0.03)); // hollow beneath the roots
          out.anchors.push(stump.position.clone().add(new THREE.Vector3(0, H / 2, 0)));
          break;
        }
        case 'hollow-log': {
          // An open-ended tube lying on its side — DoubleSide so the bore shows.
          const wood = this.mat({ map: woodTexture(), color: '#7a5c3a', roughness: 0.9, side: THREE.DoubleSide });
          const R = 0.06 * scale + 0.03, len = 0.26 * scale + 0.08;
          const cx = halfW * 0.1, cz = halfD * 0.2;
          const log = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.05, len, 14, 1, true), wood);
          log.rotation.z = Math.PI / 2; // lay the length along X
          log.rotation.y = 0.2;         // slight angle so it doesn't read as a pipe
          log.position.set(cx, floorY + R * 0.85, cz);
          this.group.add(log);
          // A couple of broken branch stubs poking off the bark for character.
          for (const [ox, oz, ang] of [[-0.06, 0.02, 0.6], [0.05, -0.03, -0.8]] as const) {
            const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.05 * scale + 0.02, 6), wood);
            stub.position.set(cx + ox * scale, floorY + R * 1.2, cz + oz * scale);
            stub.rotation.set(0.4, 0, ang);
            this.group.add(stub);
          }
          out.obstacles.push({ pos: log.position.clone(), radius: R * 1.15 });
          out.shelters.push(log.position.clone().setY(floorY + R * 0.6)); // inside the bore
          out.anchors.push(log.position.clone().add(new THREE.Vector3(0, R, 0)));
          break;
        }
        case 'log-arch': {
          // A hollow log bowed into an archway fish swim under and through.
          const wood = this.mat({ map: woodTexture(), color: '#6f5232', roughness: 0.9, side: THREE.DoubleSide });
          const cx = -halfW * 0.2, cz = -halfD * 0.05;
          const R = 0.05 * scale + 0.022;
          const foot = 0.14 * scale + 0.05, rise = 0.1 * scale + 0.05, lean = halfD * 0.05;
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(cx - foot, floorY + R * 0.9, cz),
            new THREE.Vector3(cx - foot * 0.4, floorY + rise, cz + lean),
            new THREE.Vector3(cx + foot * 0.4, floorY + rise, cz - lean),
            new THREE.Vector3(cx + foot, floorY + R * 0.9, cz),
          ]);
          this.group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, R, 12, false), wood));
          out.obstacles.push({ pos: curve.getPoint(0.06), radius: R * 1.1 }); // footings only,
          out.obstacles.push({ pos: curve.getPoint(0.94), radius: R * 1.1 }); // leave the arch open
          out.shelters.push(curve.getPoint(0.5).setY(floorY + R * 0.7));
          out.anchors.push(curve.getPoint(0.5));
          break;
        }
        case 'river-rocks': {
          const rock = this.mat({ map: rockTexture('#5e5852'), roughness: 0.9, triplanar: true });
          for (let i = 0; i < 5; i++) {
            const r = (0.03 + Math.random() * 0.05) * scale + 0.015;
            const g = displace(new THREE.SphereGeometry(r, 48, 32), 0.25, i + 2);
            const m = new THREE.Mesh(g, rock);
            m.position.set(halfW * (0.15 + Math.random() * 0.5), floorY + r * 0.55, halfD * (Math.random() * 0.8 - 0.5));
            m.rotation.set(Math.random(), Math.random() * Math.PI, Math.random());
            this.group.add(m);
            out.obstacles.push({ pos: m.position.clone(), radius: r * 1.1 });
            out.anchors.push(m.position.clone().add(new THREE.Vector3(0, r * 0.8, 0)));
          }
          break;
        }
        case 'slate-stack': {
          const slate = this.mat({ map: rockTexture('#565a60'), roughness: 0.8, triplanar: true });
          const cx = -halfW * 0.45, cz = halfD * 0.15;
          let y = floorY;
          for (let i = 0; i < 3; i++) {
            const w = (0.16 - i * 0.03) * scale + 0.04, d = (0.12 - i * 0.02) * scale + 0.03, h = 0.014 * scale + 0.006;
            const m = new THREE.Mesh(displace(new THREE.BoxGeometry(w, h, d, 24, 3, 24), 0.08, i + 5), slate);
            m.position.set(cx + (Math.random() - 0.5) * 0.03, y + h / 2 + (i > 0 ? 0.02 : 0), cz + (Math.random() - 0.5) * 0.03);
            m.rotation.y = Math.random() * 0.6;
            this.group.add(m);
            y = m.position.y + h / 2;
          }
          out.obstacles.push({ pos: new THREE.Vector3(cx, y, cz), radius: 0.12 * scale });
          out.shelters.push(new THREE.Vector3(cx, floorY + 0.025, cz + 0.05)); // the cave gap
          out.anchors.push(new THREE.Vector3(cx, y + 0.01, cz));
          break;
        }
        case 'reef-rock': {
          // A porous rock wall across the back — the reef's skeleton.
          const rockMat = this.mat({ map: rockTexture('#6a625a'), roughness: 0.95, triplanar: true });
          for (let i = 0; i < 7; i++) {
            const r = (0.06 + Math.random() * 0.09) * scale + 0.02;
            const g = displace(new THREE.SphereGeometry(r, 64, 44), 0.45, i * 1.7 + 1);
            const m = new THREE.Mesh(g, rockMat);
            const x = -halfW * 0.8 + (i / 6) * halfW * 1.6;
            m.position.set(x + (Math.random() - 0.5) * 0.06, floorY + r * (0.4 + Math.random() * 0.5), -halfD * (0.35 + Math.random() * 0.3));
            m.rotation.set(Math.random(), Math.random() * Math.PI, Math.random());
            this.group.add(m);
            out.obstacles.push({ pos: m.position.clone(), radius: r });
            out.shelters.push(m.position.clone().add(new THREE.Vector3(0.03, r * 0.3, r * 0.9)));
            out.anchors.push(m.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * r, r * 0.85, (Math.random() - 0.5) * r * 0.5)));
          }
          break;
        }
        case 'sunken-ship': {
          const hullMat = this.mat({ map: woodTexture(), color: '#7a6a52', roughness: 0.9 });
          const ship = new THREE.Group();
          // Hull: a stretched, pointed box; listing to one side in the sand.
          const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.045 * scale + 0.02, 0.22 * scale + 0.06, 4, 8), hullMat);
          hull.scale.set(1, 0.7, 1.4);
          hull.rotation.z = Math.PI / 2;
          ship.add(hull);
          const deckhouse = new THREE.Mesh(new THREE.BoxGeometry(0.07 * scale + 0.02, 0.04 * scale + 0.01, 0.05 * scale + 0.015), hullMat);
          deckhouse.position.y = 0.045 * scale + 0.015;
          ship.add(deckhouse);
          for (const mx of [-0.07, 0.05]) {
            const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.18 * scale + 0.05, 5), hullMat);
            mast.position.set(mx * scale, 0.1 * scale + 0.03, 0);
            mast.rotation.z = 0.15;
            ship.add(mast);
          }
          ship.position.set(halfW * 0.45, floorY + 0.03 * scale, -halfD * 0.15);
          ship.rotation.set(0.18, -0.5, -0.28); // wrecked list
          this.group.add(ship);
          out.obstacles.push({ pos: ship.position.clone(), radius: 0.16 * scale });
          out.shelters.push(ship.position.clone().add(new THREE.Vector3(0, 0.02, 0.08)));
          break;
        }
        case 'castle': {
          const stone = this.mat({ map: rockTexture('#8a8288'), roughness: 0.85 });
          const castle = new THREE.Group();
          const keep = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale + 0.015, 0.06 * scale + 0.02, 0.16 * scale + 0.05, 8), stone);
          keep.position.y = 0.08 * scale + 0.025;
          castle.add(keep);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(0.055 * scale + 0.018, 0.06 * scale + 0.02, 8), this.mat({ color: '#5a4a7a', roughness: 0.7 }));
          roof.position.y = 0.19 * scale + 0.06;
          castle.add(roof);
          for (const [tx, tz] of [[-0.07, 0.04], [0.07, 0.04], [0, -0.07]] as const) {
            const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * scale + 0.008, 0.025 * scale + 0.01, 0.1 * scale + 0.03, 7), stone);
            tower.position.set(tx * scale, 0.05 * scale + 0.015, tz * scale);
            castle.add(tower);
            const tr = new THREE.Mesh(new THREE.ConeGeometry(0.024 * scale + 0.009, 0.035 * scale + 0.012, 7), roof.material);
            tr.position.set(tx * scale, 0.115 * scale + 0.038, tz * scale);
            castle.add(tr);
          }
          castle.position.set(-halfW * 0.15, floorY, halfD * 0.3);
          castle.rotation.y = 0.4;
          this.group.add(castle);
          out.obstacles.push({ pos: castle.position.clone().add(new THREE.Vector3(0, 0.08 * scale, 0)), radius: 0.13 * scale });
          out.shelters.push(castle.position.clone().add(new THREE.Vector3(0.06 * scale, 0.02, 0.03)));
          break;
        }
        case 'airstone': {
          const stoneMat = this.mat({ map: rockTexture('#b8b4ac'), roughness: 1 });
          const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.02, 10), stoneMat);
          stone.position.set(halfW * 0.72, floorY + 0.01, -halfD * 0.55);
          this.group.add(stone);
          out.airstone = stone.position.clone();
          break;
        }
      }
    }
    return out;
  }
}
