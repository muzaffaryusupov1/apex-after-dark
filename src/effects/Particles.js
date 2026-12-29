const CAPACITY = 160;

// One pooled point cloud for tyre smoke and wall sparks.
export function createParticles(THREE, scene) {
  const position = new Float32Array(CAPACITY * 3);
  const color = new Float32Array(CAPACITY * 4);
  const size = new Float32Array(CAPACITY);
  const particles = Array.from({ length: CAPACITY }, () => ({ life: 0 }));
  let next = 0;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(color, 4));
  geometry.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { scale: { value: 500 } },
    vertexShader: `attribute float size; attribute vec4 tint; varying vec4 vTint; uniform float scale;
      void main(){ vTint = tint; vec4 p = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = size * scale / max(0.1, -p.z); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec4 vTint;
      void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = vTint.a * smoothstep(1.0, 0.2, d);
      if (a < 0.01) discard; gl_FragColor = vec4(vTint.rgb, a); }`
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  function emit(options) {
    Object.assign(particles[next], options, { age: 0 });
    next = (next + 1) % CAPACITY;
  }
  const spread = (amount) => (Math.random() - 0.5) * amount;

  return {
    smoke(x, z, strength) {
      emit({ x: x + spread(0.3), y: 0.25, z: z + spread(0.3), vx: spread(1.2), vy: 0.9, vz: spread(1.2),
        life: 0.9, size: 0.8, grow: 3.2, rgb: [0.8, 0.79, 0.82], alpha: 0.3 * strength, gravity: 0 });
    },
    sparks(x, z, vx, vz, amount) {
      for (let i = 0; i < amount; i++) {
        emit({ x: x + spread(0.4), y: 0.4 + Math.random() * 0.5, z: z + spread(0.4),
          vx: vx * 0.6 + spread(8), vy: Math.random() * 5, vz: vz * 0.6 + spread(8),
          life: 0.45, size: 0.14, grow: 0, rgb: [1, 0.72, 0.3], alpha: 1, gravity: 14 });
      }
    },
    clear() {
      for (const particle of particles) particle.life = 0;
    },
    update(dt, viewportHeight) {
      material.uniforms.scale.value = viewportHeight;
      particles.forEach((p, i) => {
        if (p.life > 0) p.age += dt;
        const alive = p.life > 0 && p.age < p.life;
        if (alive) {
          p.vy -= p.gravity * dt;
          p.x += p.vx * dt;
          p.y = Math.max(0.05, p.y + p.vy * dt);
          p.z += p.vz * dt;
          position.set([p.x, p.y, p.z], i * 3);
          color.set([...p.rgb, p.alpha * (1 - p.age / p.life)], i * 4);
        } else color[i * 4 + 3] = 0;
        size[i] = alive ? p.size + p.grow * p.age : 0;
      });
      for (const name of ['position', 'tint', 'size']) geometry.attributes[name].needsUpdate = true;
    }
  };
}
