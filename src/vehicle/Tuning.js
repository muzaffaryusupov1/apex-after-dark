// Upgrades change handling values only; the physics code does not know about them.
export const MAX_UPGRADE_LEVEL = 3;
const LEVEL_PRICES = [300, 600, 1000];

export const UPGRADES = [
  { id: 'engine', name: 'MOTOR', effect: 'Tezlanish va tezlik', stat: 'acceleration' },
  { id: 'tires', name: 'SHINA', effect: 'Burilishda ushlash', stat: 'handling' },
  { id: 'brakes', name: 'TORMOZ', effect: 'Tez to‘xtash', stat: 'braking' },
  { id: 'nitro', name: 'NITRO', effect: 'Uzoqroq va kuchliroq', stat: 'speed' }
];

export const PAINT_PRICE = 150;
export const PAINT_COLORS = [0xf2f3f5, 0x15181c, 0x8d959c, 0xb52e27, 0x176f9d, 0x1f7a4a, 0xd5a12c, 0x6a3fa0];

export const upgradePrice = (level) => (level < MAX_UPGRADE_LEVEL ? LEVEL_PRICES[level] : null);

export function applyTuning(config, levels = {}) {
  const { engine = 0, tires = 0, brakes = 0, nitro = 0 } = levels;
  return {
    ...config,
    acceleration: config.acceleration * (1 + engine * 0.05),
    boostAcceleration: config.boostAcceleration * (1 + engine * 0.03 + nitro * 0.05),
    maxForwardSpeed: config.maxForwardSpeed + engine * 5,
    maxBoostSpeed: config.maxBoostSpeed + engine * 2 + nitro * 5,
    grip: config.grip * (1 + tires * 0.05),
    braking: config.braking * (1 + brakes * 0.08),
    boostDrain: config.boostDrain * (1 - nitro * 0.12)
  };
}

// Rivals wait for slower cars and answer part of a faster one's advantage, so races stay close
// but a better car still pays off. The cap keeps ordinary rivals at believable speeds.
const ORDINARY = { grip: 5.7, acceleration: 23, maxForwardSpeed: 175 };
export const SPORT = { grip: 7.4, acceleration: 40, maxForwardSpeed: 290 };

// "level" is the car the rivals are matched against at normal pace.
export function rivalPaceFor(config, level = ORDINARY) {
  const index = (0.4 * config.grip) / level.grip + (0.3 * config.acceleration) / level.acceleration +
    (0.3 * config.maxForwardSpeed) / level.maxForwardSpeed;
  return Math.min(1.07, 1 + (index - 1) * (index < 1 ? 0.8 : 0.3));
}
