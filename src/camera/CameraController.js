export function createCameraController({ THREE, camera, car }) {
  function update({ dt, mode, speed, steerAngle }) {
    const speedAbs = Math.abs(speed);
    const targetFov = mode === 'cockpit' ? 68 : 65 + Math.min(speedAbs / 270, 1) * 5;
    camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4, dt);
    camera.updateProjectionMatrix();

    if (mode === 'cockpit') {
      const cockpitPosition = car.localToWorld(new THREE.Vector3(0, 1.52, -1.18));
      const cockpitLookAt = car.localToWorld(new THREE.Vector3(0, 1.48, -32));
      camera.position.x = THREE.MathUtils.damp(camera.position.x, cockpitPosition.x, 12, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, cockpitPosition.y, 12, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, cockpitPosition.z, 12, dt);
      camera.lookAt(cockpitLookAt);
      return;
    }

    const chasePosition = new THREE.Vector3(
      car.position.x * 0.42 + steerAngle * 0.9,
      5.15 + speedAbs * 0.0025,
      11 + speedAbs * 0.006
    );
    const chaseLookAt = new THREE.Vector3(car.position.x * 0.55, 0.8, -8);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, chasePosition.x, 2.4, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, chasePosition.y, 2, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, chasePosition.z, 2, dt);
    camera.lookAt(chaseLookAt);
  }

  return { update };
}
