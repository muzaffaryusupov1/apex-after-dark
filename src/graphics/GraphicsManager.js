const QUALITY_PRESETS = {
  low: { pixelRatio: 1, shadows: false, shadowMapSize: 512 },
  medium: { pixelRatio: 1.35, shadows: true, shadowMapSize: 1024 },
  high: { pixelRatio: 2, shadows: true, shadowMapSize: 2048 }
};

export function createGraphicsManager({ renderer, shadowLight }) {
  let quality = 'medium';

  function setQuality(nextQuality) {
    quality = Object.hasOwn(QUALITY_PRESETS, nextQuality) ? nextQuality : 'medium';
    const preset = QUALITY_PRESETS[quality];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
    renderer.setSize(window.innerWidth, window.innerHeight);

    // Toggling the light (not the renderer) lets three.js rebuild affected shaders itself.
    shadowLight.castShadow = preset.shadows;
    shadowLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    shadowLight.shadow.map?.dispose();
    shadowLight.shadow.map = null;
    return quality;
  }

  return { setQuality, getQuality: () => quality };
}
