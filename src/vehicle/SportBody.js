import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The BO‘RON: an original mid-engined sports car. Every panel is sampled from two smooth
// surfaces (body and cabin), so lamps and vents always follow the shape. Front is -z.
export const SPORT_WHEELS = { radius: 0.36, width: 0.3, x: 0.8, front: -1.36, rear: 1.34 };
const NOSE = -2.22;
const TAIL = 2.2;
const SILL = 0.2;
const ARCH = SPORT_WHEELS.radius + 0.055;

// Smooth curve through [position, value] pairs.
function curve(points) {
  return (t) => {
    if (t <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [a, from] = points[i - 1];
      const [b, to] = points[i];
      if (t > b) continue;
      const k = (t - a) / (b - a);
      return from + (to - from) * k * k * (3 - 2 * k);
    }
    return points.at(-1)[1];
  };
}

const halfWidth = curve([[NOSE, 0.7], [-1.95, 0.9], [-1.36, 1.0], [-0.4, 0.93], [0.4, 0.95], [1.34, 1.04], [TAIL, 0.93]]);
const shoulder = curve([[NOSE, 0.5], [-1.36, 0.83], [-0.5, 0.75], [0.3, 0.77], [1.3, 0.92], [TAIL, 0.87]]);
const centre = curve([[NOSE, 0.5], [-1.5, 0.67], [-0.8, 0.77], [0.6, 0.82], [1.4, 0.9], [TAIL, 0.9]]);
const roof = curve([[-1.02, 0.7], [-0.05, 1.15], [0.35, 1.16], [1.75, 0.86]]);
const cabinWidth = curve([[-1.02, 0.66], [-0.2, 0.76], [0.6, 0.74], [1.75, 0.5]]);

function lowerEdge(z) {
  let edge = SILL;
  for (const hub of [SPORT_WHEELS.front, SPORT_WHEELS.rear]) {
    const reach = ARCH * ARCH - (z - hub) ** 2;
    if (reach > 0) edge = Math.max(edge, SPORT_WHEELS.radius + Math.sqrt(reach));
  }
  return edge;
}

// v: 0 lower edge, 0.5 shoulder line, 1 centre line.
function bodyPoint(v, z) {
  const width = halfWidth(z);
  const top = shoulder(z);
  if (v <= 0.5) {
    const y = lowerEdge(z) + (top - lowerEdge(z)) * v * 2;
    const height = (y - SILL) / (top - SILL);
    return [width * (0.95 + 0.05 * Math.sin(Math.min(1, height * 1.25) * Math.PI)) - 0.03 * height ** 4, y];
  }
  const k = (v - 0.5) * 2;
  const x = (width * 0.95 - 0.03) * Math.cos(k * Math.PI / 2);
  const swell = Math.sin(k * Math.PI) * 0.035;
  return [x, top + (centre(z) - top) * k * k * (3 - 2 * k) + swell];
}

function cabinPoint(v, z) {
  const base = 0.66;
  const top = Math.max(base + 0.01, roof(z));
  const width = cabinWidth(z);
  if (v <= 0.5) {
    const k = v * 2;
    return [width - 0.2 * k * k, base + (top - 0.05 - base) * k];
  }
  const angle = (v - 0.5) * Math.PI;
  return [(width - 0.2) * Math.cos(angle), top - 0.05 + 0.05 * Math.sin(angle)];
}

export function createSportBody(THREE, paintColor) {
  const paint = new THREE.MeshStandardMaterial({ color: paintColor, metalness: 0.45, roughness: 0.26 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b131b, metalness: 0.6, roughness: 0.08 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0d1013, metalness: 0.35, roughness: 0.5 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x080a0c, roughness: 0.94 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xc3cad0, metalness: 0.7, roughness: 0.3 });
  const headlamp = new THREE.MeshBasicMaterial({ color: 0xe8f5ff });
  const taillamp = new THREE.MeshBasicMaterial({ color: 0x8a1010 });
  const parts = new Map();
  const add = (material, geometry) => {
    if (!parts.has(material)) parts.set(material, []);
    parts.get(material).push(geometry.index ? geometry.toNonIndexed() : geometry);
  };

  // A strip of a surface on both sides of the car, lifted slightly off it.
  // "slant" moves the strip along the car as it climbs.
  function panel(surface, material, [v0, v1], [z0, z1], { lift = 0, slant = 0, rows = 6, columns = 10 } = {}) {
    const positions = [];
    const index = [];
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const v = v0 + (v1 - v0) * (row / rows);
        const z = z0 + (z1 - z0) * (column / columns) + slant * (row / rows);
        const [x, y] = surface(v, z);
        positions.push(x + lift * Math.min(1, (1 - v) * 4), y + (v > 0.4 ? lift : 0), z);
        if (row === rows || column === columns) continue;
        const a = row * (columns + 1) + column;
        index.push(a, a + columns + 1, a + 1, a + 1, a + columns + 1, a + columns + 2);
      }
    }
    for (const side of [1, -1]) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions.map((value, i) => (i % 3 === 0 ? value * side : value)), 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(positions.length / 3 * 2), 2));
      geometry.setIndex(side === 1 ? index : [...index].reverse());
      geometry.computeVertexNormals();
      if (v1 === 1) {
        // Both halves meet at the centre line: remove the crease there.
        const normal = geometry.getAttribute('normal');
        for (let i = rows * (columns + 1); i < normal.count; i++) {
          const length = Math.hypot(normal.getY(i), normal.getZ(i)) || 1;
          normal.setXYZ(i, 0, normal.getY(i) / length, normal.getZ(i) / length);
        }
      }
      add(material, geometry);
    }
  }

  function box(material, w, h, d, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) {
    const geometry = new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    add(material, geometry);
  }

  function endCap(z, direction) {
    const outline = [];
    for (let i = 0; i <= 16; i++) outline.push(bodyPoint(i / 16, z));
    const shape = new THREE.Shape();
    outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    [...outline].reverse().forEach(([x, y]) => shape.lineTo(-x, y));
    const geometry = new THREE.ShapeGeometry(shape);
    if (direction < 0) geometry.rotateY(Math.PI);
    add(dark, geometry.translate(0, 0, z));
  }

  panel(bodyPoint, paint, [0, 1], [NOSE, TAIL], { rows: 22, columns: 150 });
  endCap(NOSE, -1);
  endCap(TAIL, 1);

  // Cabin: glass all round with a painted roof and rear pillars.
  panel(cabinPoint, glass, [0, 1], [-1.02, 1.75], { rows: 12, columns: 50 });
  panel(cabinPoint, paint, [0.44, 1], [-0.08, 0.62], { lift: 0.008, rows: 8, columns: 12 });
  panel(cabinPoint, paint, [0, 0.5], [0.62, 1.7], { lift: 0.008, rows: 8, columns: 14, slant: -0.1 });
  for (let i = 0; i < 4; i++) panel(cabinPoint, dark, [0.62, 1], [0.86 + i * 0.17, 0.95 + i * 0.17], { lift: 0.012, columns: 2 });

  // Lamps, bonnet vents and side intakes lie on the body surface.
  panel(bodyPoint, dark, [0.5, 0.68], [-2.04, -1.72], { lift: 0.006, slant: 0.1 });
  panel(bodyPoint, headlamp, [0.52, 0.57], [-2.02, -1.74], { lift: 0.014, slant: 0.03 });
  panel(bodyPoint, headlamp, [0.61, 0.65], [-1.96, -1.8], { lift: 0.014, slant: 0.03 });
  panel(bodyPoint, dark, [0.74, 0.88], [-1.42, -1.3], { lift: 0.008, slant: 0.2 });
  panel(bodyPoint, dark, [0.14, 0.42], [0.42, 0.72], { lift: 0.012, slant: 0.16 });
  panel(bodyPoint, dark, [0.03, 0.47], [-0.62, -0.605], { lift: 0.004, slant: 0.05, columns: 1 });
  panel(bodyPoint, dark, [0.03, 0.47], [0.36, 0.375], { lift: 0.004, slant: 0.05, columns: 1 });

  // Underbody fills the space between the wheels.
  box(dark, 1.28, 0.28, 3.9, 0, 0.32, 0.1);
  box(dark, 1.84, 0.07, 1.75, 0, 0.2, 0);

  // Wheel arch liners, facing inwards.
  for (const z of [SPORT_WHEELS.front, SPORT_WHEELS.rear]) {
    for (const side of [-1, 1]) {
      const liner = new THREE.CylinderGeometry(ARCH, ARCH, 0.36, 24, 1, true, 0, Math.PI).toNonIndexed().rotateZ(Math.PI / 2);
      const position = liner.getAttribute('position');
      for (let i = 0; i < position.count; i += 3) {
        const [x, y, depth] = [position.getX(i), position.getY(i), position.getZ(i)];
        position.setXYZ(i, position.getX(i + 1), position.getY(i + 1), position.getZ(i + 1));
        position.setXYZ(i + 1, x, y, depth);
      }
      liner.computeVertexNormals();
      add(dark, liner.translate(side * 0.8, SPORT_WHEELS.radius, z));
    }
  }

  // Nose: splitter, centre bar and outer blades.
  box(dark, 1.72, 0.035, 0.42, 0, 0.17, NOSE + 0.12);
  box(paint, 0.5, 0.05, 0.08, 0, 0.36, NOSE - 0.02);
  for (const side of [-1, 1]) {
    box(paint, 0.05, 0.27, 0.12, side * 0.42, 0.33, NOSE - 0.01, { rz: side * 0.35 });
    box(dark, 0.07, 0.09, 1.8, side * 0.95, 0.19, 0);
    box(dark, 0.22, 0.03, 0.05, side * 0.76, 0.86, -0.54);
    box(paint, 0.18, 0.1, 0.13, side * 0.9, 0.9, -0.55, { ry: side * 0.15 });
    box(paint, 0.05, 0.22, 0.2, side * 0.62, 0.98, 1.98, { rx: -0.2 });
    box(paint, 0.03, 0.14, 0.34, side * 0.92, 1.1, 2.05);
    box(taillamp, 0.34, 0.05, 0.03, side * 0.62, 0.7, TAIL + 0.012);
    box(taillamp, 0.05, 0.16, 0.03, side * 0.8, 0.65, TAIL + 0.012);
    for (const x of [0.12, 0.3]) add(rim, new THREE.CylinderGeometry(0.065, 0.065, 0.12, 14, 1, true).rotateX(Math.PI / 2).translate(side * x, 0.44, TAIL + 0.05));
  }
  box(taillamp, 0.92, 0.022, 0.03, 0, 0.7, TAIL + 0.012);
  box(paint, 1.84, 0.035, 0.32, 0, 1.11, 2.05, { rx: 0.12 });
  box(paint, 1.5, 0.1, 0.06, 0, 0.56, TAIL + 0.01);
  for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) box(dark, 0.025, 0.16, 0.36, x, 0.24, TAIL - 0.06);

  const body = new THREE.Group();
  for (const [material, geometries] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    geometries.forEach((geometry) => geometry.dispose());
    mesh.castShadow = material !== headlamp && material !== taillamp;
    mesh.receiveShadow = true;
    body.add(mesh);
  }
  return { body, wheel: createWheelParts(THREE, { rubber, dark, rim }), taillamp };
}

// Returns a function that builds one wheel; all four share the geometry.
function createWheelParts(THREE, { rubber, dark, rim }) {
  const { radius, width } = SPORT_WHEELS;
  const across = (geometry) => geometry.rotateZ(Math.PI / 2);
  const spokes = [];
  for (let i = 0; i < 10; i++) {
    const lean = i % 2 ? 0.13 : -0.13;
    spokes.push(new THREE.BoxGeometry(width + 0.02, 0.24, 0.028).translate(0, 0.14, 0).rotateX(Math.floor(i / 2) * Math.PI * 0.4 + lean));
  }
  spokes.push(across(new THREE.CylinderGeometry(0.055, 0.055, width + 0.03, 14)));
  spokes.push(across(new THREE.CylinderGeometry(0.275, 0.275, width + 0.012, 32, 1, true)));
  const parts = [
    [across(new THREE.CylinderGeometry(radius, radius, width, 32)), rubber],
    [across(new THREE.CylinderGeometry(0.265, 0.265, width + 0.006, 28)), dark],
    [mergeGeometries(spokes.map((geometry) => geometry.toNonIndexed())), rim]
  ];
  return () => parts.map(([geometry, material]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = material === rubber;
    return mesh;
  });
}
