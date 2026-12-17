// captureMode.ts — headless video-capture entry for the tvOS ambient app.
// Loading the app with  #capture=<preset-slug>&fps=30&secs=70  skips React
// entirely: the engine mounts alone at ultra quality with the cinematic
// camera, detached from requestAnimationFrame, and the puppeteer driver
// (scripts/capture-scene.mjs) steps it frame-by-frame via window.__step(dt)
// and screenshots each frame. Fixed dt = smooth video even though rendering
// and readback run far slower than real time.

import { Engine } from '../engine/Engine';
import { PRESETS } from '../data/presets';

export type CaptureView = 'bordered' | 'fullbleed';

export interface CaptureParams {
  preset: string;
  fps: number;
  secs: number;
  view?: CaptureView;
}

declare global {
  interface Window {
    __step?: (dt: number) => void;
    __frontView?: (
      coverDepth: number,
      overfill: number,
      fit?: 'contain' | 'cover',
      lookFrac?: number,
    ) => void;
    /** Camera pose, so the driver can assert the loop's last frame is framed
     *  exactly like its first (a drifting camera is what broke v1.0.0). */
    __cameraState?: () => { pos: number[]; quat: number[] };
    __captureInfo?: CaptureParams & { presetName: string; view: CaptureView };
    // Behavior regression hooks (scripts/behavior-check.mjs): step the fish
    // sim without rendering, respawn fish, drop food, and read back state.
    __simStep?: (dt: number) => void;
    __rebuildFish?: () => void;
    __reapplyConfig?: () => void;
    __feedWorld?: (x: number, z: number) => void;
    __simSnapshot?: () => ReturnType<Engine['simSnapshot']>;
  }
}

// The two locked framings. Both are motionless — see CameraRig.lockFrontView
// for why the old cinematic glide had to go.
const FRAMINGS: Record<
  CaptureView,
  { coverDepth: number; overfill: number; fit: 'contain' | 'cover'; lookFrac: number }
> = {
  // Whole glass box composed in frame, dark room around it.
  bordered: { coverDepth: 0, overfill: 0.82, fit: 'contain', lookFrac: 0.52 },
  // Pressed against the glass; even the back wall over-fills, so nothing but
  // water ever reaches a frame edge. Aimed just above center to keep the
  // waterline and its caustics in shot — that's what reads as "aquarium"
  // rather than "rocks". Only assigned to big tanks (see SCENE_VIEWS).
  fullbleed: { coverDepth: 1, overfill: 1.04, fit: 'cover', lookFrac: 0.52 },
};

// Six loops, two experiences — split by tank size, because that's what decides
// which framing flatters a scene. Killing the black border requires covering
// the BACK wall, so a small tank forces the camera within ~10cm of the glass:
// an 8-gallon nano full-bleed is half empty midwater, and a 10-gallon betta is
// leaves pressed against the lens. Big tanks have the depth to carry it, and
// the small ones look their best composed whole.
const SCENE_VIEWS: Record<string, CaptureView> = {
  'tang-highway': 'fullbleed',      // 150 gal
  'reef-lagoon': 'fullbleed',       //  75 gal
  'amazon-community': 'fullbleed',  //  55 gal
  'blackwater-stream': 'bordered',  //  29 gal
  'betta-oasis': 'bordered',        //  10 gal
  'nano-planted': 'bordered',       //   8 gal
};

const slugOf = (name: string) => name.toLowerCase().replace(/\s+/g, '-');

export function parseCapture(): CaptureParams | null {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const preset = params.get('capture');
  if (!preset) return null;
  const view = params.get('view');
  return {
    preset,
    fps: Number(params.get('fps')) || 30,
    secs: Number(params.get('secs')) || 70,
    // Explicit &view= overrides the per-scene default (used to preview both).
    view: view === 'bordered' || view === 'fullbleed' ? view : undefined,
  };
}

export function bootCapture(params: CaptureParams): void {
  const preset = PRESETS.find((p) => slugOf(p.name) === params.preset.toLowerCase());
  if (!preset) {
    document.body.textContent = `Unknown capture preset: ${params.preset}`;
    return;
  }

  const host = document.getElementById('root')!;
  host.style.cssText = 'position:fixed;inset:0;background:#04141f';

  const engine = new Engine(host);
  engine.setQuality('ultra');
  // Fixed daylight — the 4-minute day/night cycle would shift brightness
  // across the loop and fight the seam crossfade.
  engine.applyConfig({ ...preset, dayNight: 'day' });
  // Locked camera, no drift of any kind: the loop's last frame must frame the
  // tank exactly like its first or the seam crossfade ghosts (see
  // CameraRig.lockFrontView).
  const view = params.view ?? SCENE_VIEWS[params.preset.toLowerCase()] ?? 'fullbleed';
  const { coverDepth, overfill, fit, lookFrac } = FRAMINGS[view];
  engine.setCameraMode('still');
  engine.captureFrontView(coverDepth, overfill, fit, lookFrac);
  engine.enableExternalDrive();

  window.__step = (dt: number) => engine.advance(dt);
  window.__frontView = (c, o, f, l) => engine.captureFrontView(c, o, f, l);
  window.__cameraState = () => ({
    pos: engine.rig.camera.position.toArray(),
    quat: engine.rig.camera.quaternion.toArray(),
  });
  window.__captureInfo = { ...params, presetName: preset.name, view };
  window.__simStep = (dt: number) => engine.stepSimulation(dt);
  window.__rebuildFish = () => engine.rebuildFish();
  window.__reapplyConfig = () => engine.reapplyConfig();
  window.__feedWorld = (x: number, z: number) => engine.feedWorld(x, z);
  window.__simSnapshot = () => engine.simSnapshot();
}
