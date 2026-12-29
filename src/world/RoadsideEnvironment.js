export function decorateRoadsideEnvironment(THREE, segments) {
  const buildingGeometry = new THREE.BoxGeometry(1, 1, 1);
  const buildingMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x18232d, roughness: 0.94 }),
    new THREE.MeshStandardMaterial({ color: 0x202a34, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x252c35, roughness: 0.96 })
  ];
  const windowGeometry = new THREE.PlaneGeometry(1.15, 0.72);
  const windowMaterials = [
    new THREE.MeshBasicMaterial({ color: 0xffc477, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ color: 0x73cfff, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ color: 0x9de6d2, side: THREE.DoubleSide })
  ];
  const rooftopGeometry = new THREE.CylinderGeometry(0.55, 0.65, 1.1, 8);
  const rooftopMaterial = new THREE.MeshStandardMaterial({
    color: 0x39444b,
    metalness: 0.35,
    roughness: 0.78
  });

  segments.forEach((segment, index) => {
    if (index % 10 !== 4) return;

    for (const side of [-1, 1]) {
      const width = 7.5 + ((index * 7 + (side > 0 ? 3 : 0)) % 4);
      const height = 5.5 + ((index * 3 + (side > 0 ? 2 : 0)) % 5);
      const depth = 8 + ((index * 5) % 4);
      const centerX = side * 18.5;

      const building = new THREE.Mesh(
        buildingGeometry,
        buildingMaterials[(index + (side > 0 ? 1 : 0)) % buildingMaterials.length]
      );
      building.scale.set(width, height, depth);
      building.position.set(centerX, height / 2 - 0.04, 0);
      building.castShadow = false;
      building.receiveShadow = true;
      segment.add(building);

      const facadeX = side * (18.5 - width / 2 - 0.012);
      const facadeRotation = side < 0 ? Math.PI / 2 : -Math.PI / 2;

      for (let row = 0; row < 2; row++) {
        for (let column = 0; column < 3; column++) {
          const lit = (index + row * 2 + column + (side > 0 ? 1 : 0)) % 4 !== 0;
          if (!lit) continue;

          const windowMesh = new THREE.Mesh(
            windowGeometry,
            windowMaterials[(index + row + column + (side > 0 ? 1 : 0)) % windowMaterials.length]
          );
          windowMesh.position.set(
            facadeX,
            1.8 + row * 2.1,
            (column - 1) * 2.05
          );
          windowMesh.rotation.y = facadeRotation;
          segment.add(windowMesh);
        }
      }

      if (index % 20 === 4) {
        const rooftopUnit = new THREE.Mesh(rooftopGeometry, rooftopMaterial);
        rooftopUnit.position.set(centerX + side * (width * 0.2), height + 0.48, -depth * 0.18);
        segment.add(rooftopUnit);
      }
    }
  });
}
