// The underwater environment — everything that makes the water read as WATER:
// lighting + day/night, animated surface, god rays, marine snow, bubbles,
// substrate, glass and background. (RESEARCH.md Area 1.)

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BackgroundId, LightingMood, SubstrateId, WaterType } from '../types';
import { backgroundTexture, radialSpriteTexture, substrateTexture } from './textures';
import { SharedUniforms, applyUnderwater, glslNoise } from './shaders';

export interface TankDimsWorld {
  halfW: number;
  halfD: number;
  height: number;   // water column height
  floorY: number;   // world y of the substrate surface
  surfaceY: number; // world y of the water surface
}

interface MoodDef {
  sun: string; sunNight: string;
  sunIntensity: number;
  hemi: string; hemiIntensity: number;
  fog: { fw: string; sw: string };
  fogDensity: number;
  caustic: number;
  rayColor: string;
}

const MOODS: Record<LightingMood, MoodDef> = {
  daylight:   { sun: '#fff2dc', sunNight: '#5f7fb8', sunIntensity: 2.6, hemi: '#a8d4e8', hemiIntensity: 0.32, fog: { fw: '#173f43', sw: '#0e3a55' }, fogDensity: 1.0, caustic: 1.0, rayColor: '#cfe8ff' },
  warm:       { sun: '#ffd9a8', sunNight: '#5f7fb8', sunIntensity: 2.3, hemi: '#e0c8a0', hemiIntensity: 0.3, fog: { fw: '#2a3a2c', sw: '#1a3a48' }, fogDensity: 1.05, caustic: 0.9, rayColor: '#ffe8c0' },
  actinic:    { sun: '#9cc4ff', sunNight: '#4a66a8', sunIntensity: 2.4, hemi: '#6a9ae0', hemiIntensity: 0.36, fog: { fw: '#0e3050', sw: '#0a2c50' }, fogDensity: 0.95, caustic: 0.85, rayColor: '#a8ccff' },
  blackwater: { sun: '#f0bf78', sunNight: '#54689a', sunIntensity: 1.7, hemi: '#8a7a50', hemiIntensity: 0.22, fog: { fw: '#2e2410', sw: '#1a3040' }, fogDensity: 1.7, caustic: 0.55, rayColor: '#e8c890' },
};

// ── Water surface (seen mostly from below/side): animated procedural waves ──
const surfaceVert = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vUv;
  uniform float uTime;
  void main() {
    vUv = uv;
    vec3 p = position;
    // Gentle long swell so the surface line itself moves a little.
    p.z += sin(p.x * 14.0 + uTime * 1.1) * 0.0035 + cos(p.y * 11.0 - uTime * 0.9) * 0.003;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const surfaceFrag = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uSky;
  uniform float uBright;
  ${glslNoise}
  void main() {
    // Procedural wave normal from two scrolling noise layers.
    vec2 p = vWorld.xz * 26.0;
    float e = 0.09;
    float h  = fbm(p + vec2(uTime * 0.32, uTime * 0.21));
    float hx = fbm(p + vec2(e, 0.0) + vec2(uTime * 0.32, uTime * 0.21));
    float hz = fbm(p + vec2(0.0, e) + vec2(uTime * 0.32, uTime * 0.21));
    vec3 n = normalize(vec3((h - hx) / e * 0.35, 1.0, (h - hz) / e * 0.35));

    vec3 viewDir = normalize(cameraPosition - vWorld);
    // From below, steep angles mirror the water (total internal reflection):
    // darker + deeper; near-vertical shows the bright sky (Snell's window).
    float facing = abs(dot(viewDir, n));
    float fresnel = pow(1.0 - facing, 3.0);
    vec3 col = mix(uSky, uDeep, fresnel);
    // Sparkling glints where wave slopes catch the light.
    float glint = pow(clamp(n.x * 0.6 + n.z * 0.6 + h * 0.7, 0.0, 1.0), 8.0);
    col += vec3(1.0, 0.98, 0.9) * glint * 0.35;
    gl_FragColor = vec4(col * uBright, 0.82);
  }
`;

// ── God rays: additive soft beams hanging from the surface ──
const rayVert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const rayFrag = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSeed;
  uniform vec3 uColor;
  uniform vec4 uWater; // halfW, halfD, floorY, surfaceY: the water volume
  varying vec3 vWorld;
  ${glslNoise}
  void main() {
    // Rays are camera-facing cards, so from an angle a wide one near a wall
    // swings out past the glass (or above the waterline). Light only exists
    // inside the water: clip to the volume.
    if (abs(vWorld.x) > uWater.x || abs(vWorld.z) > uWater.y ||
        vWorld.y < uWater.z || vWorld.y > uWater.w) discard;
    // Horizontal: soft gaussian beam. Vertical: bright at surface, fading down.
    float x = vUv.x - 0.5;
    float beam = exp(-x * x * 18.0);
    float fall = pow(vUv.y, 1.7);
    // The shimmer: the beam's brightness slowly crawls (light through waves).
    float shimmer = 0.55 + 0.45 * vnoise(vec2(vUv.x * 3.0 + uSeed * 17.0, uTime * 0.35 + uSeed * 9.0));
    float a = beam * fall * shimmer * uIntensity;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

// ── Drifting particles (marine snow / bubbles), animated fully on the GPU ──
const particleVert = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform vec3 uBounds;   // halfW, height, halfD
  uniform float uRise;    // m/s upward (bubbles) — negative = slow sink (snow)
  uniform float uSize;
  uniform float uWobble;
  varying float vFade;
  void main() {
    vec3 p = position;
    // Wrap vertical travel inside the water column; each particle offset by seed.
    float travel = uTime * uRise * (0.6 + aSeed * 0.8);
    p.y = mod(p.y + travel, uBounds.y);
    vFade = smoothstep(0.0, 0.06, p.y) * smoothstep(uBounds.y, uBounds.y - 0.06, p.y);
    // Sideways wobble — snow drifts with the water, bubbles zigzag as they rise.
    p.x += sin(uTime * (0.5 + aSeed) + aSeed * 40.0 + p.y * 8.0) * uWobble;
    p.z += cos(uTime * (0.4 + aSeed * 0.7) + aSeed * 71.0 + p.y * 6.0) * uWobble;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    // Bubbles grow slightly as they rise (decompression), snow doesn't (seeded).
    float grow = uRise > 0.0 ? (0.6 + 0.6 * (p.y / uBounds.y)) : 1.0;
    // Perspective size: ~uSize px at 2.5 m; tiny motes, not blobs.
    gl_PointSize = uSize * grow * (0.5 + aSeed) * (2.5 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const particleFrag = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  varying float vFade;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(tex.rgb, tex.a * uOpacity * vFade);
  }
`;

export class EnvironmentSystem {
  group = new THREE.Group();
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private fill: THREE.PointLight;
  private fog: THREE.FogExp2;
  private surface: THREE.Mesh | null = null;
  private surfaceUniforms: Record<string, THREE.IUniform> | null = null;
  private rays: THREE.Mesh[] = [];
  private snow: THREE.Points | null = null;
  private bubbles: THREE.Points | null = null;
  private bubbleUniforms: Record<string, THREE.IUniform> | null = null;
  private disposables: (THREE.Material | THREE.BufferGeometry | THREE.Texture)[] = [];
  private mood: MoodDef = MOODS.daylight;
  private water: WaterType = 'freshwater';
  private snowTex: THREE.Texture;
  private bubbleTex: THREE.Texture;

  constructor(private scene: THREE.Scene) {
    scene.add(this.group);
    this.sun = new THREE.DirectionalLight('#fff2dc', 2.6);
    this.sun.position.set(0.4, 2.5, 0.6);
    this.hemi = new THREE.HemisphereLight('#a8d4e8', '#3a3428', 0.55);
    this.fill = new THREE.PointLight('#88b8d8', 0.35, 0, 2);
    this.scene.add(this.sun, this.hemi, this.fill);
    this.fog = new THREE.FogExp2('#173f43', 0.9);
    scene.fog = this.fog;
    this.snowTex = radialSpriteTexture('rgba(255,255,255,0.75)', 'rgba(255,255,255,0)');
    this.bubbleTex = radialSpriteTexture('rgba(220,240,255,0.9)', 'rgba(255,255,255,0)', true);
  }

  rebuild(
    dims: TankDimsWorld,
    water: WaterType,
    substrate: SubstrateId,
    background: BackgroundId,
    mood: LightingMood,
    quality: { godRayCount: number; snowCount: number; bubbleCount: number },
    airstone: THREE.Vector3 | null,
  ): void {
    // Tear down previous build.
    this.group.clear();
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
    this.rays = [];
    this.mood = MOODS[mood];
    this.water = water;

    const { halfW, halfD, height, floorY, surfaceY } = dims;
    this.fill.position.set(0, surfaceY + 0.3, halfD * 2);

    // — Tank shell geometry, defined ONCE. Every part below (sand bed, glass,
    //   frame, plinth, background) is placed from these edges, so they meet
    //   exactly instead of each carrying its own fudge factor (which left the
    //   back panel poking past the rim and a gap above the plinth).
    //   Glass is zero-thickness at x = ±halfW, z = ±halfD.
    const bedDepth = 0.035 + height * 0.03;       // sand bed below the nominal floor
    const glassBottom = floorY - bedDepth;         // glass, frame and plinth meet here
    const glassTop = floorY + height * 1.06;       // top rim
    const glassH = glassTop - glassBottom;
    const glassMidY = (glassTop + glassBottom) / 2;
    // Surfaces that sit against the glass are pulled in by half a millimeter
    // so they never share a plane with it (coplanar faces z-fight).
    const INSET = 0.0005;

    // — Sun shadow frustum, fitted tightly around the tank so the shadow map's
    //   texels are spent on the tank (soft contact shadows under rocks, wood
    //   and fish) rather than empty room. Enabled per quality tier by Engine.
    {
      const center = new THREE.Vector3(0, floorY + height * 0.5, 0);
      this.sun.target.position.copy(center);
      this.sun.position.copy(center).add(new THREE.Vector3(0.4, 2.5, 0.6).normalize().multiplyScalar(height * 2 + 1));
      const cam = this.sun.shadow.camera as THREE.OrthographicCamera;
      const r = Math.hypot(halfW, halfD, height * 0.5) * 1.05;
      cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
      cam.near = 0.05; cam.far = height * 4 + 3;
      cam.updateProjectionMatrix();
      this.sun.shadow.mapSize.set(2048, 2048);
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.002;
      this.sun.shadow.radius = 3; // PCF softness
      this.scene.add(this.sun.target);
    }

    // — Fog density scales inversely with tank size so a nano tank isn't a
    //   green void and a 6-foot tank still gets real depth attenuation.
    //   Kept subtle: you should see the sand crisply through the front glass,
    //   with the blue-shift building across the tank's depth.
    this.fog.density = (this.mood.fogDensity * 0.3) / Math.max(0.35, halfW);

    // — Substrate: a sand bed that fills the tank wall to wall —
    //   A duned top surface plus four side walls running from the dunes down
    //   to the bottom of the glass, so the sand meets the glass on every side
    //   and its cut face shows through the panes like a real tank's.
    {
      const tex = substrateTexture(substrate);
      const sx = halfW - INSET, sz = halfD - INSET;
      // Dune height above the nominal floor (local units; the mesh sits at
      // floorY). Bounded to ±0.02, always well above the bed bottom.
      const dune = (x: number, z: number) => Math.sin(x * 9 + 2) * Math.cos(z * 7) * 0.008 + Math.sin(x * 3.2) * 0.012;

      const seg = 48;
      const top = new THREE.PlaneGeometry(sx * 2, sz * 2, seg, Math.round(seg * (halfD / halfW)));
      top.rotateX(-Math.PI / 2);
      const tp = top.getAttribute('position');
      for (let i = 0; i < tp.count; i++) tp.setY(i, dune(tp.getX(i), tp.getZ(i)));

      // One wall along an edge: `along` runs the edge, `fixed` is its
      // constant coordinate. Top row follows the dunes; bottom row is the bed
      // bottom. Built facing +z, then turned to face outward.
      const wall = (len: number, rotY: number, at: (u: number) => [number, number]) => {
        const g = new THREE.PlaneGeometry(len, 1, seg, 1);
        const p = g.getAttribute('position');
        g.rotateY(rotY);
        for (let i = 0; i < p.count; i++) {
          // Recover the along-edge parameter from the pre-rotation layout.
          const u = (i % (seg + 1)) / seg;          // 0 → 1 along the wall
          const isTop = i <= seg;                   // PlaneGeometry: first row is y = +0.5
          const [x, z] = at(u);
          p.setXYZ(i, x, isTop ? dune(x, z) : -bedDepth, z);
        }
        return g;
      };
      const walls = [
        wall(sx * 2, 0, (u) => [-sx + u * 2 * sx, sz]),                   // front, faces +z
        wall(sx * 2, Math.PI, (u) => [sx - u * 2 * sx, -sz]),             // back, faces −z
        wall(sz * 2, Math.PI / 2, (u) => [sx, sz - u * 2 * sz]),          // right, faces +x
        wall(sz * 2, -Math.PI / 2, (u) => [-sx, -sz + u * 2 * sz]),       // left, faces −x
      ];
      const geo = mergeGeometries([top, ...walls]);
      [top, ...walls].forEach((g) => g.dispose());
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({ map: tex.map, bumpMap: tex.bumpMap, bumpScale: 0.6, roughness: 0.95 });
      applyUnderwater(mat, { caustics: true, causticStrength: 1.9 }); // sand shows caustics most
      const floor = new THREE.Mesh(geo, mat);
      floor.position.y = floorY;
      floor.receiveShadow = true; // only matters when the tier enables shadows
      this.group.add(floor);
      this.disposables.push(geo, mat, tex.map, tex.bumpMap);
    }

    // — Background poster behind the back glass (like a real tank) —
    {
      const tex = backgroundTexture(background, water);
      const mat = new THREE.MeshBasicMaterial({ map: tex, fog: true });
      // Exactly the back pane's rectangle, 1 mm behind it: anything larger
      // pokes out past the frame when the camera orbits.
      const back = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, glassH), mat);
      back.position.set(0, glassMidY, -halfD - 0.001);
      this.group.add(back);
      this.disposables.push(mat, tex, back.geometry);
    }

    // — Water surface —
    {
      this.surfaceUniforms = {
        uTime: SharedUniforms.uTime,
        uDeep: { value: new THREE.Color(this.mood.fog[water === 'saltwater' ? 'sw' : 'fw']) },
        uSky: { value: new THREE.Color('#bfe4f8') },
        uBright: { value: 1 },
      };
      const mat = new THREE.ShaderMaterial({
        vertexShader: surfaceVert,
        fragmentShader: surfaceFrag,
        uniforms: this.surfaceUniforms,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.surface = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, halfD * 2, 24, 24), mat);
      this.surface.rotation.x = -Math.PI / 2;
      this.surface.position.y = surfaceY;
      this.surface.renderOrder = 5;
      this.group.add(this.surface);
      this.disposables.push(mat, this.surface.geometry);
    }

    // — Glass box + silicone frame —
    {
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: '#cfe8ee',
        transparent: true,
        opacity: 0.07,
        roughness: 0.04,
        metalness: 0,
        envMapIntensity: 1.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const panes: [number, number, [number, number, number], [number, number, number]][] = [
        [halfW * 2, glassH, [0, glassMidY, halfD], [0, 0, 0]],           // front
        [halfW * 2, glassH, [0, glassMidY, -halfD], [0, Math.PI, 0]],    // back
        [halfD * 2, glassH, [-halfW, glassMidY, 0], [0, Math.PI / 2, 0]],
        [halfD * 2, glassH, [halfW, glassMidY, 0], [0, -Math.PI / 2, 0]],
      ];
      for (const [w, h, p, r] of panes) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
        pane.position.set(...p);
        pane.rotation.set(...r);
        pane.renderOrder = 6;
        this.group.add(pane);
        this.disposables.push(pane.geometry);
      }
      this.disposables.push(glassMat);
      // Frame: square posts centered on the four vertical corners, plus a
      // bottom and a top band. Every piece is t thick and centered on the
      // glass plane, rims run corner-post to corner-post (2·half + t), and the
      // bands sit flush with the glass's bottom and top edges.
      const edgeMat = new THREE.MeshStandardMaterial({ color: '#101418', roughness: 0.6 });
      const t = Math.max(0.006, halfW * 0.012);
      const mkEdge = (sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
        const e = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), edgeMat);
        e.position.set(x, y, z);
        this.group.add(e);
        this.disposables.push(e.geometry);
      };
      for (const [x, z] of [[-halfW, -halfD], [halfW, -halfD], [-halfW, halfD], [halfW, halfD]]) {
        mkEdge(t, glassH, t, x, glassMidY, z);
      }
      // Bottom band: a base trim over the lowest third of the sand bed (the
      // rest of the sand's cut face stays visible through the glass); top
      // band: a slim rim. Both flush with the glass edges.
      const baseTrim = Math.max(t, bedDepth * 0.35);
      const bands: [number, number][] = [
        [glassBottom + baseTrim / 2, baseTrim],     // [center y, band height]
        [glassTop - t / 2, t],
      ];
      for (const [y, bh] of bands) {
        mkEdge(halfW * 2 + t, bh, t, 0, y, halfD);
        mkEdge(halfW * 2 + t, bh, t, 0, y, -halfD);
        mkEdge(t, bh, halfD * 2 + t, -halfW, y, 0);
        mkEdge(t, bh, halfD * 2 + t, halfW, y, 0);
      }
      this.disposables.push(edgeMat);
      // A dark base plinth under the tank grounds the whole composition.
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(halfW * 2 + 0.1, 0.05, halfD * 2 + 0.1),
        new THREE.MeshStandardMaterial({ color: '#0a0c10', roughness: 0.4 })
      );
      base.position.y = glassBottom - 0.025; // half its 0.05 height: top meets the glass bottom
      this.group.add(base);
      this.disposables.push(base.geometry, base.material as THREE.Material);
    }

    // — God rays —
    for (let i = 0; i < quality.godRayCount; i++) {
      const w = 0.1 + Math.random() * halfW * 0.5;
      const uniforms = {
        uTime: SharedUniforms.uTime,
        uIntensity: { value: 0.3 + Math.random() * 0.15 },
        uSeed: { value: Math.random() },
        uColor: { value: new THREE.Color(this.mood.rayColor) },
        uWater: { value: new THREE.Vector4(halfW, halfD, floorY, surfaceY) },
      };
      const mat = new THREE.ShaderMaterial({
        vertexShader: rayVert, fragmentShader: rayFrag, uniforms,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(w, height * 1.05), mat);
      ray.position.set((Math.random() - 0.5) * halfW * 1.8, floorY + height * 0.52, (Math.random() - 0.5) * halfD * 1.6);
      ray.rotation.z = (Math.random() - 0.5) * 0.14; // slight sun angle
      ray.renderOrder = 4;
      ray.userData.driftSeed = Math.random() * 100;
      this.rays.push(ray);
      this.group.add(ray);
      this.disposables.push(mat, ray.geometry);
    }

    // — Marine snow —
    if (quality.snowCount > 0) {
      const n = quality.snowCount;
      const posArr = new Float32Array(n * 3);
      const seedArr = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        posArr[i * 3] = (Math.random() - 0.5) * halfW * 1.9;
        posArr[i * 3 + 1] = Math.random() * height;
        posArr[i * 3 + 2] = (Math.random() - 0.5) * halfD * 1.9;
        seedArr[i] = Math.random();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      geo.setAttribute('aSeed', new THREE.BufferAttribute(seedArr, 1));
      const mat = new THREE.ShaderMaterial({
        vertexShader: particleVert, fragmentShader: particleFrag,
        uniforms: {
          uTime: SharedUniforms.uTime,
          uBounds: { value: new THREE.Vector3(halfW, height, halfD) },
          uRise: { value: -0.006 },  // snow sinks, barely
          uSize: { value: 1.6 },
          uWobble: { value: 0.02 },
          uMap: { value: this.snowTex },
          uOpacity: { value: 0.35 },
        },
        transparent: true, depthWrite: false,
      });
      this.snow = new THREE.Points(geo, mat);
      this.snow.position.y = floorY;
      this.snow.frustumCulled = false;
      this.group.add(this.snow);
      this.disposables.push(geo, mat);
    }

    // — Air-stone bubble column —
    if (airstone && quality.bubbleCount > 0) {
      const n = quality.bubbleCount;
      const posArr = new Float32Array(n * 3);
      const seedArr = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        posArr[i * 3] = airstone.x + (Math.random() - 0.5) * 0.02;
        posArr[i * 3 + 1] = Math.random() * height;
        posArr[i * 3 + 2] = airstone.z + (Math.random() - 0.5) * 0.02;
        seedArr[i] = Math.random();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      geo.setAttribute('aSeed', new THREE.BufferAttribute(seedArr, 1));
      this.bubbleUniforms = {
        uTime: SharedUniforms.uTime,
        uBounds: { value: new THREE.Vector3(halfW, height * 0.98, halfD) },
        uRise: { value: 0.22 },
        uSize: { value: 2.4 },
        uWobble: { value: 0.012 },
        uMap: { value: this.bubbleTex },
        uOpacity: { value: 0.85 },
      };
      const mat = new THREE.ShaderMaterial({
        vertexShader: particleVert, fragmentShader: particleFrag,
        uniforms: this.bubbleUniforms,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      this.bubbles = new THREE.Points(geo, mat);
      this.bubbles.position.y = floorY;
      this.bubbles.frustumCulled = false;
      this.group.add(this.bubbles);
      this.disposables.push(geo, mat);
    } else {
      this.bubbles = null;
    }
  }

  // Called every frame: day/night interpolation + ray billboarding.
  update(dayFactor: number, camera: THREE.Camera): void {
    const m = this.mood;
    const sunCol = new THREE.Color(m.sun).lerp(new THREE.Color(m.sunNight), 1 - dayFactor);
    this.sun.color.copy(sunCol);
    this.sun.intensity = THREE.MathUtils.lerp(0.18, m.sunIntensity, dayFactor);
    this.hemi.color.set(m.hemi);
    this.hemi.intensity = THREE.MathUtils.lerp(0.06, m.hemiIntensity, dayFactor);
    this.fill.intensity = THREE.MathUtils.lerp(0.06, 0.25, dayFactor);

    // Caustics dim at night; water color darkens.
    SharedUniforms.uCausticIntensity.value = m.caustic * THREE.MathUtils.lerp(0.12, 1, dayFactor);
    SharedUniforms.uSunTint.value.copy(sunCol);
    const fogCol = new THREE.Color(m.fog[this.water === 'saltwater' ? 'sw' : 'fw']);
    fogCol.multiplyScalar(THREE.MathUtils.lerp(0.18, 1, dayFactor));
    this.fog.color.copy(fogCol);
    if (this.surfaceUniforms) {
      (this.surfaceUniforms.uBright.value as number) = THREE.MathUtils.lerp(0.12, 1, dayFactor);
      this.surfaceUniforms.uBright.value = THREE.MathUtils.lerp(0.12, 1, dayFactor);
      (this.surfaceUniforms.uDeep.value as THREE.Color).copy(fogCol);
    }

    // God rays: billboard toward the camera around Y, drift slowly, fade at night.
    const t = SharedUniforms.uTime.value;
    for (const ray of this.rays) {
      const seed = ray.userData.driftSeed as number;
      ray.position.x += Math.sin(t * 0.05 + seed) * 0.0004;
      ray.rotation.y = Math.atan2(camera.position.x - ray.position.x, camera.position.z - ray.position.z);
      const mat = ray.material as THREE.ShaderMaterial;
      mat.uniforms.uIntensity.value = (0.3 + 0.14 * Math.sin(seed * 40)) * dayFactor * dayFactor;
    }
  }
}
