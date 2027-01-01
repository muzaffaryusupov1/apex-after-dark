// The map file as polygons and streets, with the distance questions the world builder asks.
// Pure geometry, no rendering.
const pairs = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]);

export function segmentDistance([ax, az], [bx, bz], x, z) {
  const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
  return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z);
}

export function pathDistance(points, x, z) {
  let nearest = Infinity;
  for (let i = 1; i < points.length; i++) nearest = Math.min(nearest, segmentDistance(points[i - 1], points[i], x, z));
  return nearest;
}

const signedArea = (points) => points.reduce((sum, [x, z], i) => {
  const [nx, nz] = points[(i + 1) % points.length];
  return sum + x * nz - nx * z;
}, 0) / 2;

export function createCityMap(data, track) {
  const buildings = data.buildings.map(({ id, levels, points }) => {
    const outline = pairs(points);
    const area = signedArea(outline);
    if (area < 0) outline.reverse(); // One direction for all, so the outside is always on the same side.
    const centre = [0, 1].map((axis) => outline.reduce((sum, point) => sum + point[axis], 0) / outline.length);
    const radius = Math.max(...outline.map(([x, z]) => Math.hypot(x - centre[0], z - centre[1])));
    return { id, levels, outline, area: Math.abs(area), centre, radius };
  });
  const roads = data.roads.map(({ width, points }) => ({ width, points: pairs(points) }));

  // Negative inside a building.
  function buildingDistance(x, z) {
    let nearest = Infinity;
    for (const { outline, centre, radius } of buildings) {
      if (Math.hypot(x - centre[0], z - centre[1]) - radius > Math.min(nearest, 30)) continue;
      let inside = false;
      for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
        const [ax, az] = outline[i];
        const [bx, bz] = outline[j];
        if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
      }
      const distance = pathDistance([...outline, outline[0]], x, z);
      nearest = Math.min(nearest, inside ? -distance : distance);
    }
    return nearest;
  }

  // From the edge of the nearest side street; negative on it.
  const roadDistance = (x, z) => Math.min(...roads.map(({ width, points }) => pathDistance(points, x, z) - width / 2));
  // From the water's edge; negative over the canal.
  const canalDistance = (x, z) => pathDistance(track.canal.points, x, z) - track.canal.width / 2;

  return { buildings, roads, buildingDistance, roadDistance, canalDistance };
}
