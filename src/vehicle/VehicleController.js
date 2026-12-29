// Arcade vehicle dynamics in world space. Velocity is independent from heading:
// tyres pull the two together, and losing that grip is what a drift is.
const KMH = 3.6;
const WHEELBASE = 2.7;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

export function createVehicleState({ x = 0, z = 0, heading = 0 } = {}) {
  return {
    x, z, heading,
    vx: 0, vz: 0,
    steer: 0,
    yawRate: 0,
    traction: 1,
    boost: 100,
    launch: 0,
    slipstream: 0,
    speed: 0,
    lateralVelocity: 0,
    slipAngle: 0,
    drifting: false
  };
}

// Recomputes the values that depend on velocity; call after a collision changes vx / vz.
export function refreshDerived(state) {
  const forward = -state.vx * Math.sin(state.heading) - state.vz * Math.cos(state.heading);
  state.lateralVelocity = state.vx * Math.cos(state.heading) - state.vz * Math.sin(state.heading);
  state.speed = forward * KMH;
  state.slipAngle = Math.abs(forward) > 3 ? Math.atan2(state.lateralVelocity, Math.abs(forward)) : 0;
  return state;
}

export function updateVehiclePhysics(state, controls, config, dt, offRoad = false) {
  const { throttle, brake, handbrake, steerInput } = controls;
  refreshDerived(state);
  let speed = state.speed;
  let lateral = state.lateralVelocity;
  const boosting = Boolean(controls.boosting) && throttle && state.boost > 0 && speed >= 0;

  // Pedals: brake slows the car first, then selects reverse.
  const draft = state.slipstream * config.slipstreamSpeed;
  const topSpeed = (boosting ? config.maxBoostSpeed : config.maxForwardSpeed) + draft;
  if (throttle && !brake) {
    if (speed < 0) speed = Math.min(0, speed + config.braking * dt);
    else if (speed < topSpeed) {
      const push = (boosting ? config.boostAcceleration : config.acceleration) *
        (1 + state.slipstream * config.slipstreamPush + (state.launch > 0 ? state.launch * config.launchPush : 0));
      const fade = 1 - 0.8 * (speed / topSpeed) ** 2;
      speed = Math.min(topSpeed, speed + push * fade * dt);
    } else speed = Math.max(topSpeed, speed - 30 * dt);
  } else if (brake) {
    if (speed > 0) speed = Math.max(0, speed - config.braking * dt);
    else speed = Math.max(-config.maxReverseSpeed, speed - config.reverseAcceleration * dt);
  } else {
    const drag = (config.coastDrag + Math.abs(speed) * config.rollingDrag) * dt;
    speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - drag);
  }
  if (handbrake) speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - config.handbrakeDrag * dt);
  if (offRoad && Math.abs(speed) > config.offRoadSpeed) speed -= Math.sign(speed) * config.offRoadDrag * dt;

  // Steering is limited by geometry at low speed and by tyre grip at high speed.
  let forward = speed / KMH;
  const maxLateralAcceleration = config.grip * 3.1;
  const geometricYaw = (Math.abs(forward) / WHEELBASE) * Math.tan(config.steeringAngle * 0.75);
  const gripYaw = maxLateralAcceleration / Math.max(4, Math.abs(forward));
  const maxYaw = Math.min(geometricYaw, gripYaw, 2.1);
  state.steer = damp(state.steer, steerInput, steerInput === 0 ? config.steeringResponse * 1.5 : config.steeringResponse, dt);

  state.traction = handbrake
    ? damp(state.traction, 0, 12, dt)
    : Math.min(1, state.traction + config.gripRecovery * dt);
  const looseness = 1 - state.traction;
  // Past about 50 degrees of slip the car stops rotating further, so drifts stay recoverable.
  const intoSlide = Math.sign(state.slipAngle) === Math.sign(state.steer);
  const spinGuard = intoSlide ? clamp(1 - (Math.abs(state.slipAngle) - 0.55) / 0.35, 0, 1) : 1;
  const slideTurn = 1 + looseness * 0.75 * (steerInput === 0 ? 0 : spinGuard);
  const targetYaw = -state.steer * maxYaw * slideTurn * (forward < 0 ? -1 : 1);
  state.yawRate = damp(state.yawRate, targetYaw, 10, dt);

  // Turning the body moves momentum into sideways slip...
  const turn = state.yawRate * dt;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const rotatedForward = forward * cos - lateral * sin;
  lateral = forward * sin + lateral * cos;
  forward = rotatedForward;
  state.heading += turn;

  // ...and the tyres bring it back, returning part of the energy to forward speed.
  const tyreGrip = config.handbrakeGrip + (config.grip * 1.5 - config.handbrakeGrip) * state.traction;
  const kept = lateral * Math.exp(-tyreGrip * dt);
  if (Math.abs(forward) > 2) {
    const recovered = (lateral * lateral - kept * kept) * 0.7;
    forward = Math.sign(forward) * Math.sqrt(forward * forward + recovered);
  }
  lateral = kept;
  forward = clamp(forward, -config.maxReverseSpeed / KMH, (config.maxBoostSpeed + config.slipstreamSpeed) / KMH);

  state.vx = -forward * Math.sin(state.heading) + lateral * Math.cos(state.heading);
  state.vz = -forward * Math.cos(state.heading) - lateral * Math.sin(state.heading);
  state.x += state.vx * dt;
  state.z += state.vz * dt;
  refreshDerived(state);

  // Drifting is the fast way to refill boost.
  state.drifting = state.speed > 45 && Math.abs(state.slipAngle) > 0.2 && !offRoad;
  if (boosting) state.boost = Math.max(0, state.boost - config.boostDrain * dt);
  else state.boost = Math.min(100, state.boost + (state.drifting ? 26 : 4) * dt);
  state.boosting = boosting;
  state.launchLeft = Math.max(0, (state.launchLeft || 0) - dt);
  if (state.launchLeft === 0) state.launch = 0;
  return state;
}
