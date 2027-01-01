import { createEffects } from './Effects.js';

const QUALITY_PRESETS = {
  low: { pixelRatio: 1, shadows: false, shadowMapSize: 512, shadowReach: 40, effects: false },
  medium: { pixelRatio: 1.2, shadows: true, shadowMapSize: 2048, shadowReach: 60, effects: true, samples: 0 },
  high: { pixelRatio: 2, shadows: true, shadowMapSize: 4096, shadowReach: 100, effects: true, samples: 4 }
};

export function createGraphicsManager({ THREE, renderer, shadowLight, setDetail }) {
  let quality = 'medium';
  let effects = null;
  let scale = 1;
  let last = 0;
  let average = 16;
  let steadyFrames = 0;

  const applySize = () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_PRESETS[quality].pixelRatio) * scale);
    renderer.setSize(window.innerWidth, window.innerHeight);
    effects?.resize();
  };

  // A slower graphics chip gets a slightly softer picture instead of a stuttering one.
  function adapt() {
    const now = performance.now();
    const frame = now - last;
    last = now;
    if (frame > 120) {
      steadyFrames = 0; // Back from another tab, a menu or a pause in loading.
      return;
    }
    average += (frame - average) * 0.04;
    if (++steadyFrames < 260 || average < 20 || scale < 0.7) return;
    scale *= 0.88;
    steadyFrames = 0;
    average = 16;
    applySize();
  }

  function setQuality(nextQuality) {
    quality = Object.hasOwn(QUALITY_PRESETS, nextQuality) ? nextQuality : 'medium';
    const preset = QUALITY_PRESETS[quality];
    scale = 1;
    steadyFrames = 0;

    // Toggling the light (not the renderer) lets three.js rebuild affected shaders itself.
    shadowLight.castShadow = preset.shadows;
    shadowLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    shadowLight.shadow.map?.dispose();
    shadowLight.shadow.map = null;
    const reach = preset.shadowReach;
    Object.assign(shadowLight.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 480 });
    shadowLight.shadow.camera.updateProjectionMatrix();
    setDetail(preset.effects);
    effects?.dispose();
    effects = null;
    applySize();
    effects = preset.effects ? createEffects(THREE, renderer, preset.samples) : null;
    return quality;
  }

  function render(scene, camera) {
    adapt();
    if (effects) effects.render(scene, camera);
    else renderer.render(scene, camera);
  }

  return { setQuality, getQuality: () => quality, resize: applySize, render };
}
