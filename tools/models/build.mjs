// Turns downloaded car models (assets/source-models) into light, game-ready ones (public/models).
// Output convention: metres, front towards -z, wheels on y = 0, centred on x and z.
// Materials are named by role ("paint" and "tail" are changed by the game at run time) and each
// wheel is its own node (wheel_fl, wheel_fr, wheel_rl, wheel_rr) with its origin at the hub.
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, dedup, weld, simplifyPrimitive, textureCompress, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const root = new URL('../../', import.meta.url);
const pathOf = (relative) => decodeURIComponent(new URL(relative, root).pathname).replace(/^\/([A-Za-z]:)/, '$1');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

// Plain look per role; "keep" roles reuse the source texture instead.
const LOOKS = {
  paint: { color: [1, 1, 1], metallic: 0.45, roughness: 0.28 },
  glass: { color: [0.012, 0.018, 0.026], metallic: 0.2, roughness: 0.06 },
  trim: { color: [0.022, 0.023, 0.025], metallic: 0.1, roughness: 0.6 },
  chrome: { color: [0.62, 0.64, 0.66], metallic: 0.95, roughness: 0.2 },
  rim: { color: [0.55, 0.57, 0.6], metallic: 0.85, roughness: 0.3 },
  tire: { color: [0.014, 0.014, 0.015], metallic: 0, roughness: 0.9 },
  tail: { color: [0.5, 0.01, 0.01], metallic: 0, roughness: 0.2, emissive: [1, 0.03, 0.02] },
  lamp: { color: [0.85, 0.88, 0.92], metallic: 0.3, roughness: 0.12, emissive: [0.35, 0.36, 0.38] }
};

const CARS = {
  lacetti: {
    flip: true,
    simplify: 0.8,
    role(material) {
      return {
        'Material.006': 'paint', Material4: 'glass', Material8: 'tail', Material14: null, chrome: 'chrome',
        Material5: 'rim', Tread: 'tire', Sidewall: 'tire', Material7: 'chrome', Suspension: 'trim', SideLights: 'trim',
        HeadLights: 'keep', Material11: 'trim', Material___585: 'trim', Material___586: 'trim', Material___593: 'trim', Aerials: null
      }[material];
    },
    wheel: (name) => /_(Material5|Tread|Sidewall)_/.test(name),
    // The bow-tie badge sits just in front of the middle grille bar.
    dropTriangle: (box, name) => /^obj109_/.test(name) && Math.abs(box.min[0]) < 0.105 && Math.abs(box.max[0]) < 0.105 && box.min[1] > 0.52 && box.max[1] < 0.645
  },
  damas: {
    simplify: 0.5,
    role(material) {
      if (material === 'primary') return 'paint';
      if (/^glass/.test(material)) return 'glass';
      if (/^taillight/.test(material)) return 'tailTexture';
      if (/^(headlight|chassis\.(4|6|7|13|19)$|chassis_alpha\.[0-3])/.test(material)) return 'keep';
      if (/^(secondary|wheel\.[34])$/.test(material)) return 'keep';
      if (/^boot_ok\.1$/.test(material)) return null; // DAEWOO and DAMAS lettering
      return 'trim';
    },
    skipNode: (name) => {
      const id = Number(name.split('_')[1]);
      return (id >= 41 && id <= 53) || (id >= 92 && id <= 99); // dashboard, seats, steering wheel
    },
    wheel: (name) => { const id = Number(name.split('_')[1]); return id >= 102 && id <= 107; },
    wheelCopies: { rearZ: 0.88 }
  },
  nexia: {
    flip: true,
    simplify: 0.55,
    role: (material) => ({ Glass: 'glass', Body: 'body', Wheel: 'keep' }[material]),
    wheel: (name) => /^(Tire|Disk)/.test(name),
    nodeRole: (name) => (/^Plane\.001_Glass/.test(name) ? 'skip' : null),
    splitBody: true
  }
};

const transformPoint = (m, [x, y, z], w = 1) => [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r] * w);

// Labels triangles that share vertices. "key" decides which vertices count as the same one.
function connectedPieces(indices, key) {
  const parent = new Map();
  const find = (a) => {
    while (parent.get(a) !== a) { parent.set(a, parent.get(parent.get(a))); a = parent.get(a); }
    return a;
  };
  const keys = indices.map(key);
  for (const k of keys) if (!parent.has(k)) parent.set(k, k);
  for (let i = 0; i < keys.length; i += 3) {
    parent.set(find(keys[i]), find(keys[i + 1]));
    parent.set(find(keys[i + 1]), find(keys[i + 2]));
  }
  const pieces = new Map();
  for (let i = 0; i < keys.length; i += 3) {
    const id = find(keys[i]);
    if (!pieces.has(id)) pieces.set(id, []);
    pieces.get(id).push(i);
  }
  return [...pieces.values()];
}

const boxOf = (points) => ({
  min: [0, 1, 2].map((a) => points.reduce((v, p) => Math.min(v, p[a]), Infinity)),
  max: [0, 1, 2].map((a) => points.reduce((v, p) => Math.max(v, p[a]), -Infinity))
});

// The Nexia paints everything into one rusty texture; each UV island is classified by its colour.
async function createIslandClassifier(material) {
  const { data, info } = await sharp(Buffer.from(material.getBaseColorTexture().getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const sample = (u, v) => {
    const x = Math.min(info.width - 1, Math.floor((u - Math.floor(u)) * info.width));
    const y = Math.min(info.height - 1, Math.floor((v - Math.floor(v)) * info.height));
    const i = (y * info.width + x) * 3;
    return [data[i], data[i + 1], data[i + 2]];
  };
  return (triangles) => {
    let blue = 0, light = 0, total = 0;
    for (const { points, uvs } of triangles) {
      const [a, b, c] = points;
      const u = [0, 1, 2].map((i) => b[i] - a[i]);
      const v = [0, 1, 2].map((i) => c[i] - a[i]);
      const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
      for (const w of [[1 / 3, 1 / 3], [0.6, 0.2], [0.2, 0.6], [0.2, 0.2]]) {
        const s = 1 - w[0] - w[1];
        const [r, g, bl] = sample(...[0, 1].map((k) => uvs[0][k] * s + uvs[1][k] * w[0] + uvs[2][k] * w[1]));
        total += area;
        if (bl > r + 12) blue += area;
        if (r > 125 && Math.abs(r - bl) < 25) light += area;
      }
    }
    if (blue / total > 0.4) return 'paint';
    const box = boxOf(triangles.flatMap(({ points }) => points));
    const [x, y, z] = [0, 1, 2].map((a) => (box.min[a] + box.max[a]) / 2);
    if (z > 1.5 && y > 0.6 && Math.abs(x) > 0.4 && box.max[1] - box.min[1] > 0.12) return 'tail';
    if (light / total > 0.5) return z < -1.4 && y > 0.5 ? 'lamp' : 'chrome';
    return 'trim';
  };
}

async function build(name) {
  const car = CARS[name];
  const source = await io.read(pathOf(`assets/source-models/${name}.glb`));
  const buckets = new Map(); // "target|role" -> { target, role, material, triangles }
  const wheels = [];
  const add = (target, role, material, triangle) => {
    const key = target + '|' + role + (role === 'keep' || role === 'tailTexture' ? ':' + material.getName() : '');
    if (!buckets.has(key)) buckets.set(key, { target, role, material, triangles: [] });
    buckets.get(key).triangles.push(triangle);
  };

  for (const node of source.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh || car.skipNode?.(node.getName()) || car.nodeRole?.(node.getName()) === 'skip') continue;
    const matrix = node.getWorldMatrix();
    for (const primitive of mesh.listPrimitives()) {
      const material = primitive.getMaterial();
      const role = car.role(material.getName());
      if (role === undefined) throw new Error(`${name}: no role for ${material.getName()}`);
      if (role === null) continue;
      const position = primitive.getAttribute('POSITION');
      const normal = primitive.getAttribute('NORMAL');
      const uv = primitive.getAttribute('TEXCOORD_0');
      const move = material.getBaseColorTextureInfo()?.getExtension('KHR_texture_transform');
      const [ox, oy] = move?.getOffset() ?? [0, 0];
      const [sx, sy] = move?.getScale() ?? [1, 1];
      const turn = car.flip ? -1 : 1;
      const read = (i) => {
        const p = transformPoint(matrix, position.getElement(i, []));
        const n = normal ? transformPoint(matrix, normal.getElement(i, []), 0) : [0, 1, 0];
        const size = Math.hypot(...n) || 1;
        const t = uv ? uv.getElement(i, []) : [0, 0];
        return { p: [p[0] * turn, p[1], p[2] * turn], n: [n[0] * turn / size, n[1] / size, n[2] * turn / size], t: [t[0] * sx + ox, t[1] * sy + oy] };
      };
      const indices = primitive.getIndices() ? [...primitive.getIndices().getArray()] : Array.from({ length: position.getCount() }, (_, i) => i);
      const vertices = new Map();
      const at = (i) => { if (!vertices.has(i)) vertices.set(i, read(i)); return vertices.get(i); };
      const triangle = (i) => [at(indices[i]), at(indices[i + 1]), at(indices[i + 2])];

      let target = 'body';
      if (car.wheel(node.getName())) {
        const box = boxOf(indices.map((i) => at(i).p));
        const center = [0, 1, 2].map((a) => (box.min[a] + box.max[a]) / 2);
        target = 'wheel_' + (center[2] < 0 ? 'f' : 'r') + (center[0] < 0 ? 'l' : 'r');
        let wheel = wheels.find((item) => item.target === target);
        if (!wheel) wheels.push(wheel = { target, points: [] });
        wheel.points.push(box.min, box.max);
      }

      if (role === 'body' && car.splitBody && target === 'body') {
        const classify = await createIslandClassifier(material);
        const islands = connectedPieces(indices, (i) => at(i).p.map((x) => x.toFixed(4)).join() + '|' + at(i).t.map((x) => x.toFixed(4)).join());
        for (const island of islands) {
          const triangles = island.map(triangle);
          const kind = classify(triangles.map((t) => ({ points: t.map((v) => v.p), uvs: t.map((v) => v.t) })));
          for (const t of triangles) add(target, kind, material, t);
        }
        continue;
      }
      let dropped = 0;
      for (let i = 0; i < indices.length; i += 3) {
        const t = triangle(i);
        if (car.dropTriangle?.(boxOf(t.map((v) => v.p)), node.getName())) dropped++;
        else add(target, role === 'body' ? 'chrome' : role, material, t);
      }
      if (dropped) console.log(`${name}: removed ${dropped} badge triangles from ${node.getName()}`);
    }
  }

  // Hub positions; a model with a single wheel gets the other three as copies.
  const hubs = new Map(wheels.map(({ target, points }) => {
    const box = boxOf(points);
    return [target, [0, 1, 2].map((a) => (box.min[a] + box.max[a]) / 2)];
  }));
  if (car.wheelCopies) {
    const [from, hub] = [...hubs][0];
    const originals = [...buckets.values()].filter((bucket) => bucket.target === from);
    for (const target of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']) {
      if (target === from) continue;
      const side = (target.endsWith('l') ? -1 : 1) * Math.sign(hub[0]);
      const center = [hub[0] * side, hub[1], target[6] === 'f' ? hub[2] : car.wheelCopies.rearZ];
      hubs.set(target, center);
      for (const bucket of originals) {
        for (const t of bucket.triangles) {
          // Turning by 180 degrees (not mirroring) keeps the outer face outwards and triangles front-facing.
          add(target, bucket.role, bucket.material, t.map((v) => ({
            p: v.p.map((x, a) => (x - hub[a]) * (a === 1 ? 1 : side) + center[a]), n: [v.n[0] * side, v.n[1], v.n[2] * side], t: v.t
          })));
        }
      }
    }
  }

  const everything = [...buckets.values()].flatMap((bucket) => bucket.triangles.flat().map((v) => v.p));
  const bodyBox = boxOf([...buckets.values()].filter((b) => b.target === 'body' && b.role === 'paint').flatMap((b) => b.triangles.flat().map((v) => v.p)));
  const shift = [-(bodyBox.min[0] + bodyBox.max[0]) / 2, -boxOf(everything).min[1], -(bodyBox.min[2] + bodyBox.max[2]) / 2];

  const output = new Document();
  const buffer = output.createBuffer();
  const scene = output.createScene(name);
  const targets = new Map();
  const materials = new Map();
  const textures = new Map();
  const materialFor = ({ role, material }) => {
    const textured = role === 'keep' || role === 'tailTexture';
    const id = role === 'tailTexture' ? 'tail' : textured ? 'tex_' + material.getName() : role;
    if (materials.has(id)) return materials.get(id);
    const result = output.createMaterial(id);
    if (textured) {
      const image = material.getBaseColorTexture();
      if (image) {
        if (!textures.has(image)) textures.set(image, output.createTexture(material.getName()).setImage(image.getImage()).setMimeType(image.getMimeType()));
        result.setBaseColorTexture(textures.get(image));
      }
      result.setBaseColorFactor(material.getBaseColorFactor()).setMetallicFactor(0.1).setRoughnessFactor(0.45);
      if (material.getAlphaMode() === 'BLEND') result.setAlphaMode(role === 'tailTexture' ? 'OPAQUE' : 'BLEND');
      if (role === 'tailTexture') result.setEmissiveTexture(textures.get(image)).setEmissiveFactor([1, 1, 1]);
    } else {
      const look = LOOKS[role];
      result.setBaseColorFactor([...look.color, 1]).setMetallicFactor(look.metallic).setRoughnessFactor(look.roughness);
      if (look.emissive) result.setEmissiveFactor(look.emissive);
    }
    materials.set(id, result);
    return result;
  };

  for (const bucket of buckets.values()) {
    if (!targets.has(bucket.target)) {
      const mesh = output.createMesh(bucket.target);
      const node = output.createNode(bucket.target).setMesh(mesh);
      const hub = hubs.get(bucket.target);
      if (hub) node.setTranslation(hub.map((x, a) => x + shift[a]));
      scene.addChild(node);
      targets.set(bucket.target, { mesh, origin: hub ?? shift.map((x) => -x) });
    }
    const { mesh, origin } = targets.get(bucket.target);
    const list = bucket.triangles.flat();
    const attribute = (type, get) => output.createAccessor().setType(type).setArray(new Float32Array(list.flatMap(get))).setBuffer(buffer);
    const material = materialFor(bucket);
    const primitive = output.createPrimitive().setMaterial(material)
      .setAttribute('POSITION', attribute('VEC3', (v) => v.p.map((x, a) => x - origin[a])))
      .setAttribute('NORMAL', attribute('VEC3', (v) => v.n));
    if (material.getBaseColorTexture()) primitive.setAttribute('TEXCOORD_0', attribute('VEC2', (v) => v.t));
    mesh.addPrimitive(primitive);
  }

  output.getRoot().getAsset().extras = { ...source.getRoot().getAsset().extras, changes: 'badges removed, simplified, repainted' };
  await output.transform(
    weld(),
    // Painted panels keep every vertex: simplifying them creases the reflections.
    (document) => {
      for (const mesh of document.getRoot().listMeshes()) {
        for (const primitive of mesh.listPrimitives()) {
          if (primitive.getMaterial().getName() !== 'paint') simplifyPrimitive(primitive, { simplifier: MeshoptSimplifier, ratio: car.simplify, error: 0.0012 });
        }
      }
    },
    dedup(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 85 }),
    reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14 })
  );
  output.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const file = pathOf(`public/models/${name}.glb`);
  await io.write(file, output);
  const triangles = output.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0);
  console.log(name, 'triangles', triangles, 'size', (await io.writeBinary(output)).length / 1024 | 0, 'KB', 'roles', [...materials.keys()].join(' '),
    'hubs', JSON.stringify([...hubs].map(([k, h]) => [k, ...h.map((x, a) => +(x + shift[a]).toFixed(2))])));
}

const only = process.argv.slice(2);
await Promise.all(Object.keys(CARS).filter((name) => !only.length || only.includes(name)).map(build));
