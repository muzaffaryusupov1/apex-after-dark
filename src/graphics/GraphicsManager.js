const QUALITY_PRESETS = {
  low: { pixelRatio: 1, shadows: false, shadowMapSize: 256 },
  medium: { pixelRatio: 1.35, shadows: true, shadowMapSize: 512 },
  high: { pixelRatio: 1.8, shadows: true, shadowMapSize: 1024 }
};

export function createGraphicsManager({ renderer, shadowLight }) {
  let quality = 'medium';

  function setQuality(nextQuality) {
    quality = Object.hasOwn(QUALITY_PRESETS, nextQuality) ? nextQuality : 'medium';
    const preset = QUALITY_PRESETS[quality];
    const deviceRatio = window.devicePixelRatio || 1;

    renderer.setPixelRatio(Math.min(deviceRatio, preset.pixelRatio));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = preset.shadows;

    if (shadowLight?.shadow) {
      shadowLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      shadowLight.shadow.needsUpdate = true;
    }

    return quality;
  }

  return {
    setQuality,
    getQuality: () => quality
  };
}
