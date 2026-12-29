// What each engine sounds like. gears: top speed of every gear in km/h.
// uneven: difference between cylinders (burble); rasp: noise in the exhaust; drive: aggression;
// brightness: how much the sound opens up under throttle, in Hz; crackle: exhaust pops.
const exhaust = (...bands) => bands.map(([frequency, gain, width]) => ({ frequency, gain, width }));

export const ENGINE_PROFILES = {
  // Tiny three-cylinder: thin and buzzy.
  damaska: {
    cylinders: 3, idle: 950, redline: 6000, gears: [28, 52, 82, 116, 185],
    uneven: 0.2, rasp: 0.32, drive: 0.9, brightness: 2600, crackle: 0, volume: 0.75,
    resonances: exhaust([230, 1.5, 2.5], [620, 1.6, 3], [1500, 1, 3])
  },
  // Plain family four-cylinder.
  neksa: {
    cylinders: 4, idle: 850, redline: 6200, gears: [42, 78, 116, 156, 220],
    uneven: 0.14, rasp: 0.2, drive: 1, brightness: 2200, crackle: 0, volume: 0.8,
    resonances: exhaust([120, 1.6, 2], [340, 1.5, 2.5], [900, 0.6, 2])
  },
  // The same layout with a wide sports exhaust.
  laseta: {
    cylinders: 4, idle: 900, redline: 7000, gears: [48, 86, 126, 168, 240],
    uneven: 0.24, rasp: 0.26, drive: 1.7, brightness: 3200, crackle: 0.16, volume: 0.9,
    resonances: exhaust([88, 2.4, 2], [235, 1.8, 2.2], [680, 0.9, 2])
  },
  // High-revving V8.
  boron: {
    cylinders: 8, idle: 1100, redline: 8600, gears: [78, 124, 172, 222, 275, 345],
    uneven: 0.16, rasp: 0.22, drive: 2.2, brightness: 5200, crackle: 0.3, volume: 1,
    resonances: exhaust([105, 2, 1.8], [420, 1.6, 1.6], [1150, 1.2, 1.8], [2500, 0.6, 2])
  }
};
