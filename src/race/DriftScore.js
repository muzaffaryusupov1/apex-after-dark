// Points for sliding: more angle and more road covered sideways give more. A chain of drifts
// raises the multiplier; hitting a wall burns whatever has not been banked yet.
const CHAIN_TIME = 0.9;
const MAX_MULTIPLIER = 4;

export function createDriftScore() {
  const drift = { score: 0, chain: 0, multiplier: 1, best: 0 };
  let slideTime = 0;
  let idleTime = 0;

  function endChain(keep) {
    const points = Math.round(drift.chain * drift.multiplier);
    if (keep) {
      drift.score += points;
      drift.best = Math.max(drift.best, points);
    }
    drift.chain = 0;
    drift.multiplier = 1;
    slideTime = 0;
    idleTime = 0;
    return points;
  }

  // metres: new road covered in this step, so circling on the spot earns nothing.
  // Returns an event when a chain ends.
  function update({ drifting, slipAngle, metres, wallImpact }, dt) {
    if (drift.chain > 0 && wallImpact > 2.5) return { type: 'drift-lost', points: endChain(false) };
    if (drifting) {
      idleTime = 0;
      slideTime += dt;
      drift.chain += Math.max(0, metres) * Math.min(1, Math.abs(slipAngle)) * 20;
      drift.multiplier = Math.min(MAX_MULTIPLIER, 1 + Math.floor(slideTime / 1.4));
    } else if (drift.chain > 0) {
      idleTime += dt;
      if (idleTime > CHAIN_TIME) {
        const points = endChain(true);
        if (points >= 150) return { type: 'drift-banked', points };
      }
    }
    return null;
  }

  return Object.assign(drift, { update, finish: () => endChain(true) });
}
