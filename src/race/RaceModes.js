import { RIVAL_PROFILES, SPORT_RIVAL_PROFILES } from './RivalAI.js';

// One entry per card in the race menu. rewards: by place, or by medal (gold, silver, bronze, none).
// Records are kept per mode; "record" says whether a lower time or a higher score is better.
export const RACE_MODES = [
  {
    id: 'sprint', name: '1 AYLANA', text: '3 raqib bilan tezkor poyga.',
    rivals: RIVAL_PROFILES, laps: 1, rewards: [1200, 800, 550, 350], record: 'time'
  },
  {
    id: 'circuit', name: '3 AYLANA', text: 'Uzun poyga, mukofoti ham katta.',
    rivals: RIVAL_PROFILES, laps: 3, rewards: [3200, 2100, 1400, 900], record: 'time'
  },
  {
    id: 'knockout', name: 'OXIRGISI CHIQADI', text: 'Har 20 soniyada oxirgi mashina chiqadi.',
    rivals: RIVAL_PROFILES, laps: Infinity, knockoutEvery: 20, rewards: [1600, 900, 500, 100], record: null
  },
  {
    id: 'timetrial', name: 'SONIYA', text: 'O‘z arvohingiz bilan vaqtga poyga.',
    rivals: [], laps: 1, ghost: true, medals: 'time', rewards: [900, 600, 350, 150], record: 'time', perCar: true
  },
  {
    id: 'drift', name: 'DRIFT', text: 'Sirpanib ochko yig‘ing. Devorga urilsangiz, kuyadi.',
    rivals: [], laps: 1, drift: true, medals: 'score', rewards: [1200, 750, 400, 150], record: 'score'
  },
  {
    id: 'supercar', name: 'SUPERKARLAR', text: 'Hamma BO‘RONda. 2 aylana.',
    rivals: SPORT_RIVAL_PROFILES, laps: 2, requires: 'boron', rewards: [5000, 3000, 1800, 900], record: 'time'
  }
];

export const getRaceMode = (id) => RACE_MODES.find((mode) => mode.id === id) || RACE_MODES[0];

// Time trial: seconds for gold, silver and bronze in an untuned car.
export const TIME_MEDALS = {
  damaska: [74, 78, 85],
  neksa: [67, 71, 78],
  laseta: [62.5, 66, 73],
  boron: [54.5, 58, 65]
};
export const DRIFT_MEDALS = [4500, 2500, 1000];
export const MEDAL_NAMES = ['OLTIN', 'KUMUSH', 'BRONZA', 'MEDALSIZ'];

// Index into mode.rewards (and MEDAL_NAMES for solo modes).
export function resultRank(mode, race, vehicleId) {
  if (mode.medals === 'time') {
    const rank = TIME_MEDALS[vehicleId].findIndex((limit) => race.elapsed <= limit);
    return rank < 0 ? 3 : rank;
  }
  if (mode.medals === 'score') {
    const rank = DRIFT_MEDALS.findIndex((limit) => race.drift.score >= limit);
    return rank < 0 ? 3 : rank;
  }
  return race.position - 1;
}
