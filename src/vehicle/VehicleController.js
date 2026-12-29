import { clamp, damp } from 'three/src/math/MathUtils.js';

export function updateVehiclePhysics({
  dt,
  throttle,
  brake,
  boosting,
  handbrake,
  steerInput,
  speed,
  boost,
  steerAngle,
  lateralVelocity,
  offset,
  config,
  THREE
}) {
  // Pedals: S brakes while moving forward, then selects reverse after stopping.
  if (throttle) {
    if (speed < 0) speed = Math.min(0, speed + config.braking * dt);
    else speed += (boosting ? config.boostAcceleration : config.acceleration) * dt;
  } else if (brake) {
    if (speed > 0) speed = Math.max(0, speed - config.braking * dt);
    else speed -= config.reverseAcceleration * dt;
  } else {
    const drag = config.coastDrag + Math.abs(speed) * config.rollingDrag;
    if (speed > 0) speed = Math.max(0, speed - drag * dt);
    else speed = Math.min(0, speed + drag * dt);
  }

  speed = THREE.MathUtils.clamp(
    speed,
    -config.maxReverseSpeed,
    boosting ? 270 : config.maxForwardSpeed
  );

  if (boosting) boost = Math.max(0, boost - 27 * dt);
  else boost = Math.min(100, boost + 10 * dt);

  const direction = speed < 0 ? -1 : 1;
  const speedFactor = THREE.MathUtils.clamp(Math.abs(speed) / 75, 0.16, 1);
  const targetSteer = steerInput * config.steeringAngle * speedFactor;
  steerAngle = THREE.MathUtils.damp(
    steerAngle,
    targetSteer,
    handbrake ? 6.5 : config.steeringResponse,
    dt
  );

  // Lateral grip controls how quickly the car settles after steering or drifting.
  const grip = handbrake ? config.handbrakeGrip : config.grip;
  const lateralForce = Math.sin(steerAngle) * speed * 0.064 * direction;
  lateralVelocity += lateralForce * dt * 5.0;
  lateralVelocity *= Math.exp(-grip * dt);
  if (handbrake && Math.abs(steerInput) > 0) {
    lateralVelocity += steerInput * Math.abs(speed) * 0.022 * dt * direction;
  }

  offset += lateralVelocity * dt;
  offset = THREE.MathUtils.clamp(offset, -4.45, 4.45);

  return { speed, boost, steerAngle, lateralVelocity, offset };
}
