import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// Golden-hour look: cooler shadows, warmer lights, soft contrast and darker corners.
const GRADE = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() {
      vec3 color = texture2D(tDiffuse, vUv).rgb;
      float light = dot(color, vec3(0.2126, 0.7152, 0.0722));
      color = mix(color, color * color * (3.0 - 2.0 * color), 0.28);
      color *= mix(vec3(0.95, 1.0, 1.08), vec3(1.05, 1.0, 0.94), smoothstep(0.1, 0.75, light));
      color = mix(vec3(light), color, 1.06);
      vec2 edge = vUv - 0.5;
      color *= 1.0 - dot(edge, edge) * 0.42;
      gl_FragColor = vec4(color, 1.0);
    }`
};

export function createEffects(THREE, renderer, samples) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples });
  const composer = new EffectComposer(renderer, target);
  const scenePass = new RenderPass(null, null);
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.22, 0.7, 1);
  composer.addPass(scenePass);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass(GRADE));
  // Without multisampling the edges are smoothed afterwards, which costs far less.
  const smoothing = samples ? null : new ShaderPass(FXAAShader);
  if (smoothing) composer.addPass(smoothing);

  function resize() {
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(window.innerWidth, window.innerHeight);
    renderer.getDrawingBufferSize(size);
    smoothing?.uniforms.resolution.value.set(1 / size.x, 1 / size.y);
  }
  resize();

  return {
    resize,
    render(scene, camera) {
      scenePass.scene = scene;
      scenePass.camera = camera;
      composer.render();
    },
    dispose() {
      composer.passes.forEach((pass) => pass.dispose?.());
      composer.dispose();
    }
  };
}
