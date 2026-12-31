import { pointInPolygon, ringCentroid, distToSegment } from '../shared/geo.js';

/** ruas que encostam no bairro (muros e portarias dão para elas) têm guia, calçada e pintura como as de dentro */
const BORDER = 14;

/** Keep the full world for terrain/map data, but omit surrounding 3D assets. */
export function renderWorldFor(world, surroundings = 'off') {
  if (surroundings !== 'off' || !world.quarter) return world;
  const inside = (p) => pointInPolygon(p[0], p[1], world.quarter);
  const ring = world.quarter[0];
  const near = (x, z, limit) => ring.some((a, j) => { const b = ring[(j + 1) % ring.length]; return distToSegment(x, z, a[0], a[1], b[0], b[1]).d < limit; });
  const borders = (r) => r.pts.some((p, i) => {
    const n = r.pts[i + 1] || p, steps = Math.max(1, Math.ceil(Math.hypot(n[0] - p[0], n[1] - p[1]) / 12));
    for (let k = 0; k < steps; k++) if (near(p[0] + (n[0] - p[0]) * k / steps, p[1] + (n[1] - p[1]) * k / steps, BORDER)) return true;
    return false;
  });
  const roads = world.roads.filter(r => r.internal || r.pts.some(inside) || borders(r));
  for (const r of roads) if (!r.internal && !r.bridge && r.kind !== 'foot' && r.highway !== 'service') r.border = (x, z) => near(x, z, BORDER + 10);
  const polygonInside = (item) => inside(ringCentroid(item.rings[0]));
  return {
    ...world,
    buildings: world.buildings.filter(polygonInside),
    areas: world.areas.filter(polygonInside),
    roads,
    barriers: world.barriers.filter(r => r.pts.some(inside)),
    treeRows: world.treeRows.filter(r => r.some(inside)),
    waterways: world.waterways.filter(r => r.pts.some(inside)),
    points: world.points.filter(p => inside([p.x, p.z])),
  };
}
