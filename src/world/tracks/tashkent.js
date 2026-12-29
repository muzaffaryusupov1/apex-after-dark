// Closed circuit, in metres. The start straight runs towards -z.
// A new city is a new file with the same shape: points, widths, landmarks and signs.
export const TASHKENT_TRACK = {
  id: 'tashkent',
  name: 'TOSHKENT',
  halfWidth: 7,
  wallOffset: 9,
  points: [
    [0, 0], [0, -160], [0, -330], [45, -440], [150, -480], [260, -490],
    [345, -550], [410, -640], [520, -670], [610, -600], [610, -480],
    [545, -385], [530, -280], [590, -180], [610, -60], [540, 45],
    [420, 70], [310, 20], [200, 40], [140, 130], [50, 150], [3, 90]
  ],
  // Position along the lap (0..1), side (-1 left, 1 right) and distance from the road centre.
  landmarks: [
    { type: 'hotel', at: 0.055, side: 1, distance: 48 },
    { type: 'tower', at: 0.3, side: -1, distance: 120 },
    { type: 'dome', at: 0.59, side: 1, distance: 52 }
  ],
  signs: ['OSH MARKAZI', 'CHOYXONA', 'ISSIQ NON', 'SOMSA', 'DORIXONA', 'GULLAR', 'KABOB', 'SARTAROSHXONA']
};
