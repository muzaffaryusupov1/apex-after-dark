import { createTrack, wrapAngle } from '../src/world/Track.js';
import { TASHKENT_TRACK } from '../src/world/tracks/tashkent.js';
import { VEHICLE_CATALOG } from '../src/vehicle/VehicleCatalog.js';
import { VEHICLE_CONFIG } from '../src/vehicle/VehicleConfig.js';
import { buildSpeedProfile } from '../src/race/RivalAI.js';

export const track = createTrack(TASHKENT_TRACK);
export const configFor = (vehicle = VEHICLE_CATALOG[0]) => ({ ...VEHICLE_CONFIG, ...vehicle.handling });
export const fullTuning = { engine: 3, tires: 3, brakes: 3, nitro: 3 };
export const idle = { throttle: false, brake: false, handbrake: false, boosting: false, steerInput: 0 };

// Keyboard-like driver: digital steering and pedals, aiming at a point ahead on the road.
export function createDriver(config, skill = 0.8) {
  const speeds = buildSpeedProfile(track, config.grip * 3.1 * skill, 400, 14);
  return (race) => {
    const { player } = race;
    const kmh = Math.max(0, player.speed);
    const target = track.pointAt(race.progress + 9 + kmh * 0.085, 0);
    const desired = Math.atan2(-(target.x - player.x), -(target.z - player.z));
    const error = wrapAngle(desired - player.heading);
    const limit = speeds[Math.floor(track.wrapDistance(race.progress) / track.spacing) % speeds.length] * 3.6;
    return {
      throttle: kmh < limit, brake: kmh > limit + 6, handbrake: false,
      boosting: player.boost > 30 && kmh < limit - 40,
      steerInput: Math.abs(error) < 0.03 ? 0 : -Math.sign(error)
    };
  };
}
