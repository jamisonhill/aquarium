// Bottom toolbar: the always-available quick actions.

import { useStore } from '../state/store';
import { getEngine } from '../engine/engineRef';
import { audioEngine } from '../audio/AudioEngine';
import { isNativeIOS, nativeSaveImage } from '../platform/native';
import { Icon } from './Icon';
import { isTouch, withShortcut } from '../platform/input';
import { useRef, useState } from 'react';

export function Toolbar() {
  const feedMode = useStore((s) => s.feedMode);
  const cameraMode = useStore((s) => s.cameraMode);
  const audioOn = useStore((s) => s.audioOn);
  const panelOpen = useStore((s) => s.panelOpen);
  const config = useStore((s) => s.config);
  const set = useStore((s) => s.set);
  const setConfig = useStore((s) => s.setConfig);
  const showToast = useStore((s) => s.showToast);

  const takePhoto = () => {
    const engine = getEngine();
    if (!engine) return;
    // Briefly hidden UI isn't needed — the canvas capture never includes DOM UI.
    const url = engine.screenshot();
    // In the iOS app an <a download> click does nothing — hand the PNG to the
    // native share sheet instead.
    if (isNativeIOS() && nativeSaveImage(url)) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `aquarium-${(config.name || 'tank').replace(/\s+/g, '-').toLowerCase()}.png`;
    a.click();
    showToast('Saved a snapshot');
  };

  const toggleAudio = async () => {
    const next = !audioOn;
    set({ audioOn: next });
    // start() must happen inside this click handler (autoplay policy).
    await audioEngine.setEnabled(next);
    if (next) {
      audioEngine.setVolume(useStore.getState().audioVolume);
      audioEngine.setMusic(useStore.getState().musicOn);
    }
  };

  const isNight = config.dayNight === 'night';

  // Touch screens can't hover, so a tapped button briefly shows its name
  // instead — it also confirms what the tap just did.
  const [flashed, setFlashed] = useState<string | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout>>();
  const flash = (id: string) => {
    if (!isTouch()) return;
    setFlashed(id);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashed(null), 1400);
  };
  const cls = (id: string, active = false) => [active ? 'active' : '', flashed === id ? 'flash' : ''].join(' ').trim() || undefined;

  // The Fullscreen API is missing on iPhone (Safari and the app's web view),
  // so the button only appears where it actually works.
  const canFullscreen = document.fullscreenEnabled && !isNativeIOS();

  return (
    <div className="toolbar" role="toolbar" aria-label="Aquarium controls" onClickCapture={(e) => {
      const id = (e.target as HTMLElement).closest('button')?.dataset.id;
      if (id) flash(id);
    }}>
      <button
        data-id="feed"
        data-tip={withShortcut('Feed the fish', 'F')}
        aria-label="Feed the fish"
        className={cls('feed', feedMode)}
        aria-pressed={feedMode}
        onClick={() => set({ feedMode: !feedMode })}
      ><Icon name="pellets" /></button>
      <button
        data-id="daynight"
        className={cls('daynight')}
        data-tip={isNight ? 'Switch to day' : 'Switch to night'}
        aria-label={isNight ? 'Switch to day' : 'Switch to night'}
        onClick={() => setConfig({ dayNight: isNight ? 'day' : 'night' })}
      ><Icon name={isNight ? 'sun' : 'moon'} /></button>
      <button
        data-id="camera"
        data-tip={withShortcut('Cinematic camera', 'C')}
        aria-label="Cinematic camera"
        className={cls('camera', cameraMode === 'cinematic')}
        aria-pressed={cameraMode === 'cinematic'}
        onClick={() => set({ cameraMode: cameraMode === 'cinematic' ? 'orbit' : 'cinematic' })}
      ><Icon name="video" /></button>
      <button data-id="sound" className={cls('sound')} data-tip={audioOn ? 'Mute' : 'Sound on'} aria-label="Sound" aria-pressed={audioOn} onClick={toggleAudio}>
        <Icon name={audioOn ? 'speaker' : 'speakerSlash'} />
      </button>
      <button data-id="photo" className={cls('photo')} data-tip={withShortcut('Save a photo', 'P')} aria-label="Save a photo" onClick={takePhoto}><Icon name="camera" /></button>
      <div className="divider" aria-hidden />
      <button
        data-id="screensaver"
        data-tip={withShortcut('Screensaver — hide everything', 'H')}
        aria-label="Screensaver"
        onClick={() => set({ uiHidden: true, cameraMode: 'cinematic', panelOpen: false, selectedFishKey: null, followFishKey: null })}
      ><Icon name="tv" /></button>
      {canFullscreen && (
        <button
          data-tip="Fullscreen"
          aria-label="Fullscreen"
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void document.documentElement.requestFullscreen?.();
          }}
        ><Icon name="fullscreen" /></button>
      )}
      {!panelOpen && (
        <button data-id="build" className={cls('build')} data-tip="Build your tank" aria-label="Build your tank" onClick={() => set({ panelOpen: true })}><Icon name="sliders" /></button>
      )}
    </div>
  );
}
