import test from 'node:test';
import assert from 'node:assert/strict';
import { suavizaVias } from '../../src/campus/vias.js';
import { encontros, cantos } from '../../src/shared/road-corners.js';
import { fitLot } from '../../src/campus/estacionamento.js';
import { distToSegment } from '../../src/shared/geo.js';

const road = (id, pts, w = 5) => ({ id, pts, w, internal: true, kind: 'local', highway: 'service' });
const turnOf = (pts) => Math.max(...pts.slice(1, -1).map((p, i) => { const a = pts[i], b = pts[i + 2], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]]; return Math.acos(Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v)))); }));

test('street curves keep every surveyed node, bend gently and stay within the allowed offset', () => {
  const nodes = [[0, 0], [20, 0], [36, 10], [50, 28]], a = road('a', nodes.map((p) => [...p])), straight = road('b', [[0, 50], [40, 50]]);
  suavizaVias({ roads: [a, straight] });
  for (const n of nodes) assert.ok(a.pts.some((p) => Math.hypot(p[0] - n[0], p[1] - n[1]) < 1e-9), 'nó do OSM preservado');
  assert.ok(turnOf(a.pts) < turnOf(nodes) * .55, 'sem quina');
  for (const p of a.pts) assert.ok(Math.min(...nodes.slice(1).map((n, i) => distToSegment(...p, ...nodes[i], ...n).d)) < .92);
  assert.equal(straight.pts.length, 2, 'rua reta fica como está');
});

test('a fork gets rounded corners tangent to both carriageways', () => {
  const main = road('a', [[-40, 0], [0, 0], [40, 0]]), branch = road('b', [[0, 0], [30, 14], [40, 18]]);
  assert.equal(encontros([main, branch]).length, 1);
  const list = cantos([main, branch]);
  assert.equal(list.length, 1, 'só o lado agudo; o outro é quase uma reta');
  for (const c of list) for (const p of c.arc(c.R)) {
    const edge = Math.min(...[main, branch].map((r) => Math.min(...r.pts.slice(1).map((q, i) => distToSegment(...p, ...r.pts[i], ...q).d)) - r.w / 2));
    assert.ok(edge > -.12, `o arco nunca entra na pista (${edge.toFixed(2)}, raio ${c.R}, em ${p})`);
  }
});

test('a street cut by the parking yard enters the yard a little instead of stopping at its last node or at the slanted edge', () => {
  const ring = [[20, -10], [60, -10], [60, 10], [20, 10]], world = { roads: [road('a', [[0, 0], [9, 0], [30, 0]])], areas: [] };
  fitLot({ rings: [ring], at: (u, v) => [u, v], fileiras: [], rnd: () => .5 }, world);
  const end = world.roads[0].pts.at(-1);
  assert.ok(end[0] > 20.5 && end[0] <= 22.3, `ponta em ${end}`);
});
