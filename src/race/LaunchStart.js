// Rewards pressing the throttle at the moment of "GO". Times are in milliseconds.
const PERFECT_WINDOW = 130;
const GOOD_WINDOW = 320;

export function gradeLaunch(offset) {
  const distance = Math.abs(offset);
  if (distance <= PERFECT_WINDOW) return { strength: 1, text: 'MUKAMMAL START!' };
  if (distance <= GOOD_WINDOW) return { strength: 0.5, text: 'YAXSHI START!' };
  return null;
}

export function createLaunchTimer() {
  let pressedAt = null;
  let decided = false;
  return {
    reset() {
      pressedAt = null;
      decided = false;
    },
    // Call every frame from the countdown on. Returns a grade once, or null.
    update(now, goAt, throttle) {
      if (!throttle) pressedAt = null;
      else if (pressedAt === null) pressedAt = now;
      if (decided || now < goAt) return null;
      if (pressedAt !== null) {
        decided = true;
        return gradeLaunch(pressedAt - goAt);
      }
      if (now - goAt > GOOD_WINDOW) decided = true;
      return null;
    }
  };
}
