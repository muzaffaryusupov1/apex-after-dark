// Urgench: the real block around the farmers' market, at full size.
// Metres, x points east, z points south; streets and buildings are in urgench-map.json,
// made by tools/map/build.mjs from OpenStreetMap (© OpenStreetMap contributors, ODbL).
// Lap: west along the canal (Islom Karimov street), north up Yog‘du street, right at the bank,
// down O‘zbekiston street past the market, and right again at the shopping centre.
export const URGENCH_TRACK = {
  id: 'urgench-bozor',
  name: 'URGANCH',
  halfWidth: 7,
  wallOffset: 9,
  points: [
    [228, 204], [181, 216], [104, 236], [-34, 273], [-163, 306], [-311, 324], [-327, 323], [-340, 317], [-350, 305], [-356, 291],
    [-355, 276], [-349, 262], [-321, 220], [-252, 121], [-217, 51], [-197, -32], [-171, -147], [-143, -262], [-130, -329], [-123, -344],
    [-110, -355], [-94, -359], [-77, -356], [-64, -346], [-29, -305], [61, -211], [184, -85], [310, 45], [329, 76], [334, 87],
    [336, 100], [336, 164], [333, 178], [325, 190], [313, 199], [299, 202]
  ],
  canal: {
    width: 7,
    points: [[1190, 196], [787, 207], [352, 218], [238, 219], [216, 223], [115, 248], [97, 253], [-150, 319], [-189, 325], [-396, 350], [-431, 355], [-595, 378], [-1264, 474]]
  },
  // Trolleybus wires hang over Yog‘du street between these two points.
  trolley: { from: [-321, 220], to: [-143, -262] },
  // Well-known buildings, drawn by UrgenchLandmarks.js in place of these map buildings.
  landmarks: [
    { type: 'bank', buildings: [316905949, 1121173782], position: [-172, -377.5], rotation: 0.97 },
    { type: 'mall', buildings: [345533810], position: [275, 130], rotation: 0.02 },
    { type: 'store', buildings: [276926519], position: [-36.7, -235.1], rotation: Math.PI - 0.567 },
    { type: 'office', buildings: [187008082], position: [404.9, 165.7], rotation: 0.02 }
  ],
  // Billboards beside the road, facing the drivers: position along the lap (0..1) and side.
  billboards: [
    { at: 0.13, side: 1, text: 'CHUMOLI — ARZON VA CHIDAMLI' }, { at: 0.36, side: 1, text: 'TUNGI POYGA · URGANCH' },
    { at: 0.6, side: -1, text: 'BO‘RON — 290 KM/S' }, { at: 0.72, side: 1, text: 'BOZORGA XUSH KELIBSIZ' }, { at: 0.88, side: -1, text: 'SHIVIT OSHI · TUXUM BARAK' }
  ],
  signs: [
    'KIYIM-KECHAK', 'TILLA UZUK', 'TELEFONLAR', 'TUXUM BARAK', 'DORIXONA', 'GILAMLAR', 'XORAZM NONI', 'MEVA-SABZAVOT',
    'SOMSA', 'CHOYXONA', 'TO‘Y LIBOSLARI', 'MEBEL', 'QANDOLAT', 'POYABZAL', 'SHIVIT OSHI', 'GULLAR'
  ]
};
