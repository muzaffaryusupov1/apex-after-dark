// Draws one geometry many times. transforms: { x, y, z, rotation, scale, tint }.
// cluster: size in metres of the squares the copies are grouped into. Each group is skipped when it
// is out of view, which pays off for detailed shapes spread over the whole map.
export function createInstances(THREE, scene, geometry, material, transforms, { castShadow = false, receiveShadow = false, cluster = 0 } = {}) {
  if (!cluster) return addMesh(transforms, false);
  const groups = new Map();
  for (const transform of transforms) {
    const key = Math.floor(transform.x / cluster) + ':' + Math.floor(transform.z / cluster);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(transform);
  }
  const result = new THREE.Group();
  for (const group of groups.values()) result.add(addMesh(group, true));
  scene.add(result);
  return result;

  function addMesh(items, culled) {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    const dummy = new THREE.Object3D();
    items.forEach(({ x, y = 0, z, rotation = 0, scale = 1, tint }, i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rotation, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (tint) mesh.setColorAt(i, tint);
    });
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.frustumCulled = culled;
    if (culled) mesh.computeBoundingSphere();
    else scene.add(mesh);
    return mesh;
  }
}
