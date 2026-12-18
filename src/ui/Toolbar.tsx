// Bottom toolbar: the always-available quick actions.

import { useStore } from '../state/store';
import { getEngine } from '../engine/engineRef';
import { audioEngine } from '../audio/AudioEngine';
import { isNativeIOS, nativeSaveImage } from '../platform/native';
import { Icon } from './Icon';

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

  return (
    <div className="toolbar" role="toolbar" aria-label="Aquarium controls">
      <button
        data-tip="Feed the fish (F)"
        aria-label="Feed the fish"
        className={feedMode ? 'active' : ''}
        aria-pressed={feedMode}
        onClick={() => set({ feedMode: !feedMode })}
      ><Icon name="pellets" /></button>
      <button
        data-tip={isNight ? 'Switch to day' : 'Switch to night'}
        aria-label={isNight ? 'Switch to day' : 'Switch to night'}
        onClick={() => setConfig({ dayNight: isNight ? 'day' : 'night' })}
      ><Icon name={isNight ? 'sun' : 'moon'} /></button>
      <button
        data-tip="Cinematic camera (C)"
        aria-label="Cinematic camera"
        className={cameraMode === 'cinematic' ? 'active' : ''}
        aria-pressed={cameraMode === 'cinematic'}
        onClick={() => set({ cameraMode: cameraMode === 'cinematic' ? 'orbit' : 'cinematic' })}
      ><Icon name="video" /></button>
      <button data-tip={audioOn ? 'Mute' : 'Sound on'} aria-label="Sound" aria-pressed={audioOn} onClick={toggleAudio}>
        <Icon name={audioOn ? 'speaker' : 'speakerSlash'} />
      </button>
      <button data-tip="Save a photo (P)" aria-label="Save a photo" onClick={takePhoto}><Icon name="camera" /></button>
      <div className="divider" aria-hidden />
      <button
        data-tip="Screensaver — hide everything (H)"
        aria-label="Screensaver"
        onClick={() => set({ uiHidden: true, cameraMode: 'cinematic', panelOpen: false, selectedFishKey: null, followFishKey: null })}
      ><Icon name="tv" /></button>
      {/* The Fullscreen API doesn't exist in the iOS app's web view — and the
          app is already full-screen there — so the button only renders on web. */}
      {!isNativeIOS() && (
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
        <button data-tip="Build your tank" aria-label="Build your tank" onClick={() => set({ panelOpen: true })}><Icon name="sliders" /></button>
      )}
    </div>
  );
}
