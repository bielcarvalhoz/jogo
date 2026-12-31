import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { simplifiedGrid, tileMesh, mergePlainMeshes } from '../../src/map/tiles.js';

const area = (idx, nx) => { let s = 0; for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => [idx[t + k] % nx, Math.floor(idx[t + k] / nx)]); const v = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); assert.ok(v < 0, 'triangle faces up'); s -= v / 2; } return s; };

test('simplified terrain covers every cell once, stays within tolerance and never cracks', () => {
  const nx = 41, ny = 50, H = (i, j) => (i > 24 ? Math.sin(i * .9) * Math.cos(j * .7) * 2 : i * .1 + j * .05);
  const full = simplifiedGrid(nx, ny, H, { tolerance: -1 }), less = simplifiedGrid(nx, ny, H, { tolerance: .02 });
  assert.equal(area(full, nx), (nx - 1) * (ny - 1)); assert.equal(area(less, nx), (nx - 1) * (ny - 1));
  assert.ok(less.length < full.length * .75);
  // toda aresta interna é dividida por exatamente dois triângulos: sem junção em T
  const edges = new Map();
  for (let t = 0; t < less.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = [less[t + a], less[t + b]].sort((x, y) => x - y).join(); edges.set(k, (edges.get(k) || 0) + 1); }
  for (const [k, n] of edges) { const [a, b] = k.split(',').map((q) => [q % nx, Math.floor(q / nx)]); const rim = (a[0] === b[0] && (a[0] === 0 || a[0] === nx - 1)) || (a[1] === b[1] && (a[1] === 0 || a[1] === ny - 1)); assert.equal(n, rim ? 1 : 2); }
  const hole = simplifiedGrid(nx, ny, H, { tolerance: .02, skip: (i, j) => i < 10 && j < 10 });
  assert.equal(area(hole, nx), (nx - 1) * (ny - 1) - 100);
});

test('tiling keeps triangles and the shared vertices of a large static mesh', () => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial()), before = mesh.geometry.index.count, pos = mesh.geometry.attributes.position;
  assert.equal(tileMesh(mesh, 3), 9);
  const all = [mesh, ...mesh.children];
  assert.equal(all.reduce((n, m) => n + m.geometry.index.count, 0), before);
  for (const m of all) { assert.equal(m.geometry.attributes.position, pos); assert.ok(m.geometry.boundingSphere.radius < 260); }
});

test('plain parts are merged with their colors and placement; moving and textured ones stay', () => {
  const root = new THREE.Group(), box = (color, x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color })); m.position.x = x; m.castShadow = m.receiveShadow = true; return m; };
  const group = new THREE.Group(); group.position.z = 7; group.add(box('#00ff00', 5)); root.add(box('#ff0000', 0), group);
  const gate = new THREE.Object3D(), arm = box('#ffffff', 1); gate.add(arm); root.add(gate);
  assert.equal(mergePlainMeshes(root), 1);
  assert.equal(arm.parent, gate);
  const merged = root.children.find((m) => m.name === 'pecas-lisas'); merged.geometry.computeBoundingBox();
  assert.equal(merged.geometry.boundingBox.max.x, 5.5); assert.equal(merged.geometry.boundingBox.max.z, 7.5);
  assert.deepEqual([merged.geometry.attributes.color.getX(0), merged.geometry.attributes.color.getY(71)], [1, 1]);
});
