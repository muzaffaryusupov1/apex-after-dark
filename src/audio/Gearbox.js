// Turns road speed into engine revs. Only the sound uses it; physics has no gears.
const SHIFT_TIME = 0.17;

export function createGearbox({ idle, redline, gears }) {
  let gear = 0;
  let rpm = idle;
  let shiftLeft = 0;

  function update({ speed, throttle, freeRev = false, dt }) {
    const kmh = Math.abs(speed);
    let shifted = 0;
    if (freeRev || kmh < 3) gear = 0;
    else if (shiftLeft <= 0) {
      if (gear < gears.length - 1 && kmh > gears[gear] * 0.97) shifted = 1;
      // Changing down later than up keeps the gearbox from hunting between two gears.
      else if (gear > 0 && kmh < gears[gear - 1] * (throttle ? 0.8 : 0.62)) shifted = -1;
      if (shifted) {
        gear += shifted;
        shiftLeft = SHIFT_TIME;
      }
    }
    shiftLeft = Math.max(0, shiftLeft - dt);

    let target = (kmh / gears[gear]) * redline;
    if (freeRev) target = throttle ? redline * 0.72 : idle;
    // The clutch slips while pulling away, so revs rise before the car does.
    else if (gear === 0 && throttle) target = Math.max(target, idle + (redline * 0.42 - idle) * Math.min(1, 0.4 + kmh / 12));
    target = Math.min(redline, Math.max(idle, target));
    const rate = shiftLeft > 0 ? 16 : freeRev && !throttle ? 4 : 10;
    rpm += (target - rpm) * (1 - Math.exp(-rate * dt));
    return { rpm, gear, shifted, load: shiftLeft > 0 ? 0 : throttle ? 1 : 0 };
  }

  return { update };
}
