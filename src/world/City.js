import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BALCONIES, createFacade, createShopfrontTextures, createSignTexture } from './Textures.js';
import { createInstances } from './Instances.js';

const BAY = 3.3;
const FLOOR = 3;
const SHOP_HEIGHT = 3.6;
const TILE = 8; // Bays and floors in one facade texture.
const DETAIL_REACH = 110; // Metres from the circuit.

const FACADES = {
  // Soviet panel blocks, market halls and public buildings, and one-storey houses.
  block: { wall: '#d2c2a4', trim: '#ab9a7c', balconies: true, ornament: true, litRatio: 0.2 },
  hall: { wall: '#dccba6', trim: '#a08a68', litRatio: 0.15 },
  house: { wall: '#cfc0a4', trim: '#b8a684', litRatio: 0.2 }
};

function describe({ levels, area, id }) {
  if (levels >= 4) return { style: 'block', floors: levels };
  if (area > 330 || levels > 1) return { style: 'hall', floors: Math.max(2, levels) };
  return { style: 'house', floors: 1 + (id % 5 === 0 ? 1 : 0) };
}

// Extrudes the outlines from the map: walls in whole window bays, shops at street level, flat roofs.
// Facades that face the circuit also get real balconies and air conditioners.
export function buildCity(THREE, scene, track, map, { cell }) {
  const balconies = [];
  const glazed = [];
  const coolers = [];
  const huts = [];
  const walls = { block: [], hall: [], house: [], shop: [] };
  const roofs = [];
  const spots = [];
  const color = new THREE.Color();

  function addWall(style, [ax, az], [bx, bz], bottom, top, bays, shift, tint) {
    const v = (y) => (style === 'shop' ? (y - bottom) / (top - bottom) : (y - bottom) / (FLOOR * TILE));
    const u0 = shift / TILE;
    const u1 = (shift + bays) / TILE;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([ax, bottom, az, bx, bottom, bz, bx, top, bz, ax, top, az], 3));
    const length = Math.hypot(bx - ax, bz - az) || 1;
    const normal = [(bz - az) / length, 0, -(bx - ax) / length];
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute([...normal, ...normal, ...normal, ...normal], 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([u1, v(bottom), u0, v(bottom), u0, v(top), u1, v(top)], 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute([tint, tint, tint, tint].flatMap((c) => [c.r, c.g, c.b]), 3));
    geometry.setIndex([0, 2, 1, 0, 3, 2]);
    walls[style].push(geometry);
  }

  // Lines the solid balconies up with the ones painted on the facade.
  function addDetails({ from, to, length, bays, shift, base, floors, blocks }) {
    const along = [(from[0] - to[0]) / length, (from[1] - to[1]) / length];
    const normal = [-along[1], along[0]];
    const rotation = Math.atan2(normal[0], normal[1]);
    const tones = ['#93a2a2', '#ad8f6d', '#a4a88e', '#b9b3a2', '#8a7a66', '#c4bfb2'];
    for (let bay = 0; bay < bays; bay++) {
      for (let floor = 0; floor < floors; floor++) {
        const distance = ((bay + 0.5) / bays) * length;
        const place = (offset, y) => ({ x: to[0] + along[0] * (distance + offset), y: base + floor * FLOOR + y, z: to[1] + along[1] * (distance + offset), rotation });
        const column = (shift + bay) % TILE;
        const pick = Math.random();
        if (blocks && BALCONIES.includes(column)) {
          balconies.push({ ...place(0, 0.02), tint: new THREE.Color(tones[Math.floor(Math.random() * tones.length)]) });
          if (pick < 0.55) glazed.push(place(0, 0.02));
        } else if (pick < 0.2 && !(blocks && column === TILE / 2)) coolers.push(place(1.32, 0.7));
      }
    }
  }

  const facesRoad = ([ax, az], [bx, bz]) => {
    const x = (ax + bx) / 2;
    const z = (az + bz) / 2;
    if (track.clearance(x, z) > DETAIL_REACH) return false;
    const road = track.pointAt(track.project(x, z).s);
    const away = Math.hypot(road.x - x, road.z - z) || 1;
    return ((bz - az) * (road.x - x) - (bx - ax) * (road.z - z)) / (away * Math.hypot(bx - ax, bz - az)) > -0.25;
  };

  const replaced = new Set(track.landmarks.flatMap((landmark) => landmark.buildings));
  for (const building of map.buildings) {
    if (replaced.has(building.id)) continue;
    const { outline, id } = building;
    const { style, floors } = describe(building);
    const near = outline.some(([x, z]) => track.clearance(x, z) < 70);
    const shops = near && style !== 'house';
    const base = shops ? SHOP_HEIGHT : 0;
    const height = base + (shops ? floors - 1 : floors) * FLOOR + (style === 'house' ? 0.4 : 0.9);
    const tint = new THREE.Color().setHSL(0.07 + (id % 7) * 0.008, 0.12 + (id % 3) * 0.1, 0.78 + (id % 11) * 0.018);
    outline.forEach((from, i) => {
      const to = outline[(i + 1) % outline.length];
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const bays = Math.max(1, Math.round(length / BAY));
      const plain = length < 1.6 ? 0 : (id + i) % TILE;
      addWall(style, from, to, base, height, length < 1.6 ? 0.05 : bays, plain, tint);
      if (style !== 'house' && length > 6 && facesRoad(from, to)) {
        addDetails({ from, to, length, bays, shift: plain, base, floors: shops ? floors - 1 : floors, blocks: style === 'block' });
      }
      if (!shops) return;
      addWall('shop', from, to, 0, base, length < 1.6 ? 0.05 : bays, plain, tint);
      const x = (from[0] + to[0]) / 2;
      const z = (from[1] + to[1]) / 2;
      if (length < 8 || track.clearance(x, z) > 48) return;
      const normal = [(to[1] - from[1]) / length, -(to[0] - from[0]) / length];
      const road = track.pointAt(track.project(x, z).s);
      const away = Math.hypot(road.x - x, road.z - z);
      if ((normal[0] * (road.x - x) + normal[1] * (road.z - z)) / away < 0.6) return;
      // Long fronts get a row of signs.
      const count = Math.min(6, Math.max(1, Math.floor(length / 15)));
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        const width = Math.min(8.5, (length / count) * 0.75);
        spots.push({
          x: from[0] + (to[0] - from[0]) * t + normal[0] * 0.14, y: SHOP_HEIGHT + width * 0.06,
          z: from[1] + (to[1] - from[1]) * t + normal[1] * 0.14, rotation: Math.atan2(normal[0], normal[1]), scale: width
        });
      }
    });

    if (style === 'block') huts.push({ x: building.centre[0], y: height + 1.1, z: building.centre[1], rotation: Math.atan2(outline[1][0] - outline[0][0], outline[1][1] - outline[0][1]) });

    const contour = outline.map(([x, z]) => new THREE.Vector2(x, z));
    const roof = new THREE.BufferGeometry();
    roof.setAttribute('position', new THREE.Float32BufferAttribute(outline.flatMap(([x, z]) => [x, height, z]), 3));
    roof.setAttribute('normal', new THREE.Float32BufferAttribute(outline.flatMap(() => [0, 1, 0]), 3));
    color.set(style === 'house' ? ['#8d9499', '#7c5a48', '#6f7f86', '#96897a'][id % 4] : '#5c5751');
    roof.setAttribute('color', new THREE.Float32BufferAttribute(outline.flatMap(() => [color.r, color.g, color.b]), 3));
    roof.setIndex(THREE.ShapeUtils.triangulateShape(contour, []).flat().reverse());
    roofs.push(roof);
  }

  for (const [style, geometries] of Object.entries(walls)) {
    const maps = style === 'shop' ? createShopfrontTextures(THREE, TILE, cell * 1.5) : createFacade(THREE, { columns: TILE, floors: TILE, cell, ...FACADES[style] });
    const mesh = new THREE.Mesh(mergeGeometries(geometries), new THREE.MeshStandardMaterial({
      ...maps, emissive: 0xffffff, emissiveIntensity: style === 'shop' ? 1.1 : 0.9, roughness: 1, metalness: 1, vertexColors: true
    }));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const roof = new THREE.Mesh(mergeGeometries(roofs), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  roof.castShadow = true;
  scene.add(roof);

  const shadows = { castShadow: true, receiveShadow: true, cluster: 110 };
  const panel = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  // A balcony: floor slab, front and side panels; some are closed in with glass.
  createInstances(THREE, scene, mergeGeometries([
    new THREE.BoxGeometry(2.95, 0.14, 1.05).translate(0, 0.07, 0.5), new THREE.BoxGeometry(2.95, 0.95, 0.06).translate(0, 0.6, 1),
    ...[-1, 1].map((side) => new THREE.BoxGeometry(0.06, 0.95, 1).translate(side * 1.45, 0.6, 0.5))
  ]), panel, balconies, shadows);
  createInstances(THREE, scene, new THREE.BoxGeometry(2.8, 1.5, 0.9).translate(0, 1.8, 0.48),
    new THREE.MeshStandardMaterial({ color: 0x3b4a58, metalness: 0.75, roughness: 0.12 }), glazed, shadows);
  createInstances(THREE, scene, mergeGeometries([
    ...[-1.4, -0.47, 0.47, 1.4].map((x) => new THREE.BoxGeometry(0.07, 1.5, 0.06).translate(x, 1.8, 0.96)),
    ...[1.08, 2.52].map((y) => new THREE.BoxGeometry(2.88, 0.08, 1).translate(0, y, 0.48))
  ]), new THREE.MeshStandardMaterial({ color: 0xdedcd4, roughness: 0.6 }), glazed, shadows);
  createInstances(THREE, scene, new THREE.BoxGeometry(0.82, 0.56, 0.32).translate(0, 0, 0.2), new THREE.MeshStandardMaterial({ color: 0xd7d6cf, roughness: 0.6 }), coolers, shadows);
  createInstances(THREE, scene, mergeGeometries([new THREE.BoxGeometry(3, 2.2, 5), new THREE.BoxGeometry(0.06, 3.4, 0.06).translate(0.8, 2.4, 1.5), new THREE.BoxGeometry(1.3, 0.05, 0.05).translate(0.8, 3.8, 1.5)]),
    new THREE.MeshStandardMaterial({ color: 0xa49a88, roughness: 0.95 }), huts, shadows);

  const palette = ['#0d5c75', '#8d2430', '#1d6b43', '#6b3f12', '#273a7a', '#7a2a5c'];
  track.signs.forEach((text, i) => {
    const mine = spots.filter((_, index) => index % track.signs.length === i);
    if (mine.length) {
      createInstances(THREE, scene, new THREE.PlaneGeometry(1, 0.1875),
        new THREE.MeshBasicMaterial({ map: createSignTexture(THREE, text, palette[i % palette.length]) }), mine);
    }
  });
}
