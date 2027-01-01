// Photo textures (CC0, Poly Haven), loaded once before the world is built.
const NAMES = [
  'sky', 'asphalt', 'asphalt-normal', 'asphalt-rough', 'concrete', 'concrete-normal', 'pavers', 'pavers-normal',
  'dirt', 'dirt-normal', 'plaster', 'bark'
];
const images = new Map();

export async function loadSurfaces(onProgress = () => {}) {
  let done = 0;
  await Promise.all(NAMES.map(async (name) => {
    const image = new Image();
    image.src = import.meta.env.BASE_URL + 'textures/' + name + '.webp';
    try {
      await image.decode();
      images.set(name, image);
    } catch (error) {
      // Plain colours take over, so the game stays playable.
      console.warn('Tekstura yuklanmadi: ' + name, error);
    }
    onProgress(++done / NAMES.length);
  }));
}

export const getSurfaceImage = (name) => images.get(name) ?? null;

function createTexture(THREE, name, color) {
  const image = images.get(name);
  if (!image) return null;
  const texture = new THREE.Texture(image);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 16;
  texture.needsUpdate = true;
  return texture;
}

// Breaks up the repetition of a tiled photo with large soft patches of light and dark.
// wear: { halfWidth, textureLength } also polishes the wheel tracks of a three-lane road.
function addVariation(material, strength, wear) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGround;
        float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float patches(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + 1.0), f.x), f.y);
        }
        float wheelTracks = 0.0;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float mottle = patches(vGround.xz * 0.09) * 0.55 + patches(vGround.xz * 0.37) * 0.3 + patches(vGround.xz * 1.7) * 0.15;
        diffuseColor.rgb *= 1.0 + (mottle - 0.5) * ${strength.toFixed(2)};
        ${wear ? `float lateral = vMapUv.x * ${wear.textureLength.toFixed(1)} - ${wear.halfWidth.toFixed(1)};
        float lane = abs(mod(lateral + ${wear.halfWidth.toFixed(1)}, ${((wear.halfWidth * 2) / 3).toFixed(3)}) - ${(wear.halfWidth / 3).toFixed(3)});
        wheelTracks = exp(-pow((lane - 0.8) / 0.32, 2.0)) * (0.55 + mottle * 0.6);
        diffuseColor.rgb *= 1.0 - wheelTracks * 0.24;` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (mottle - 0.5) * 0.25 - wheelTracks * 0.16, 0.05, 1.0);`);
  };
  material.customProgramCacheKey = () => `variation-${strength}-${wear ? 'wear' : ''}`;
}

// A standard material from a photo surface.
export function createSurface(THREE, name, { variation = 0, wear = null, normalScale = 1, ...options } = {}) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95, ...options });
  material.map = createTexture(THREE, name, true);
  material.normalMap = createTexture(THREE, name + '-normal', false);
  material.roughnessMap = images.has(name + '-rough') ? createTexture(THREE, name + '-rough', false) : null;
  material.normalScale.setScalar(normalScale);
  if (variation && material.map) addVariation(material, variation, wear);
  return material;
}
