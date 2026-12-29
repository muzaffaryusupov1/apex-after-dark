export function createCameraController({ THREE, camera }) {
  const { damp } = THREE.MathUtils;
  const lookAt = new THREE.Vector3();
  let heading = 0;
  let distance = 7;
  let shake = 0;
  let roll = 0;

  function update({ dt, mode, state, hood = { y: 1.5, z: -0.75 } }) {
    const speed = Math.abs(state.speed);
    const boosting = state.boosting ? 1 : 0;
    camera.fov = damp(camera.fov, (mode === 'cockpit' ? 70 : 62) + Math.min(speed / 210, 1) * 12 + boosting * 5 + state.slipstream * 4, 4, dt);

    // Looking partly along the direction of travel makes drifts readable.
    const travel = state.heading - THREE.MathUtils.clamp(state.slipAngle, -0.7, 0.7) * 0.55;
    heading = damp(heading, travel, 6, dt);
    shake = Math.max(0, shake - dt * 2.2);
    const jitter = shake * shake * 0.5 + (speed > 165 ? 0.012 : 0);
    const dx = (Math.random() - 0.5) * jitter;
    const dy = (Math.random() - 0.5) * jitter;

    if (mode === 'cockpit') {
      const sin = Math.sin(state.heading);
      const cos = Math.cos(state.heading);
      camera.position.set(state.x + sin * hood.z + dx, hood.y + dy, state.z + cos * hood.z);
      lookAt.set(state.x - sin * 30, hood.y - 0.4, state.z - cos * 30);
    } else {
      distance = damp(distance, 6.6 + Math.min(speed / 210, 1) * 1.5 + boosting * 0.6, 3, dt);
      const sin = Math.sin(heading);
      const cos = Math.cos(heading);
      camera.position.set(state.x + sin * distance + dx, 2.75 + dy, state.z + cos * distance);
      lookAt.set(state.x - sin * 7, 1.0, state.z - cos * 7);
    }
    camera.lookAt(lookAt);
    roll = damp(roll, state.yawRate * Math.min(speed / 210, 1) * 0.045, 5, dt);
    camera.rotateZ(roll);
    camera.updateProjectionMatrix();
  }

  return {
    update,
    snap(state) {
      heading = state.heading;
      distance = 6.6;
      shake = 0;
      roll = 0;
    },
    addShake(amount) {
      shake = Math.min(1, Math.max(shake, amount));
    }
  };
}
