import * as THREE from 'three';
import { mulberry32 } from '../shared/rng.js';
import { ringArea, ringCentroid, distToSegment, pointInPolygon } from '../shared/geo.js';
import { generateProcedural } from './procedural.js';
import { createSidewalkTrees } from './nature.js';
import { makeTreeMeshes } from './vegetation.js';

// Vizinhança leve: com o entorno desligado, a cidade em volta do bairro vira casas em instâncias
// (paredes + telhado, sem textura nem sombra), nas ruas reais e só até `reach` metros da divisa.
// Fica no lugar do descampado; o entorno completo continua sendo a opção do menu.

const LIMITS = { low: { reach: 170, houses: 700, trees: 120 }, med: { reach: 280, houses: 1700, trees: 320 }, high: { reach: 420, houses: 3200, trees: 600 } };
const WALLS = ['#efe6d6', '#e4d3b8', '#dfc3a2', '#f1ede4', '#d8c6b0', '#c9cfcf', '#e9d9c3', '#d9ad8f', '#cdd8d2'];
const TOWERS = ['#e8ebee', '#dfe5ea', '#eeeae0', '#d5dce2'];
const TILES = ['#c9602f', '#b8532a', '#d56b38', '#a94c2a', '#c0693f'], SLABS = ['#a39e94', '#8f8c86', '#b7b1a5', '#7f7f7c', '#c4bfb2'];

export function backdropHouses(world, masks, terrain, { reach, houses }) {
  const ring = world.quarter?.[0];
  if (!ring) return [];
  const away = (x, z) => Math.min(...ring.map((a, i) => { const b = ring[(i + 1) % ring.length]; return distToSegment(x, z, a[0], a[1], b[0], b[1]).d; }));
  const list = [], add = (spec, real) => {
    const r = spec.rings[0], [x, z] = ringCentroid([...r, r[0]]);
    if (pointInPolygon(x, z, world.quarter)) return;
    const d = away(x, z);
    if (d > reach) return;
    // retângulo pela aresta mais longa, com a mesma área da planta
    let L = 0, ux = 1, uz = 0;
    for (let i = 0; i < r.length; i++) { const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length], l = Math.hypot(bx - ax, bz - az); if (l > L) { L = l; ux = (bx - ax) / l; uz = (bz - az) / l; } }
    const us = r.map(([a, b]) => a * ux + b * uz), vs = r.map(([a, b]) => -a * uz + b * ux), W = Math.max(...us) - Math.min(...us), D = Math.max(...vs) - Math.min(...vs);
    const k = Math.sqrt(Math.min(1, Math.abs(ringArea(r)) / (W * D || 1)));
    list.push({ x, z, w: W * k, d: D * k, yaw: Math.atan2(-uz, ux), h: spec.height, away: d - (real ? 60 : 0), area: W * D * k * k });
  };
  for (const b of world.buildings) add({ rings: b.rings, height: parseFloat(b.tags.height) || (parseInt(b.tags['building:levels'], 10) || 2) * 3 + .4 }, true);
  for (const s of generateProcedural(world, masks, terrain, { skipQuarter: true })) add(s, false);
  fillBlocks(world, masks, terrain, ring, reach).forEach((s) => add(s, false));
  return list.sort((a, b) => a.away - b.away).slice(0, houses);
}

/** miolo das quadras: o gerador só põe casa de frente para a rua; aqui entram as de fundo de lote */
function fillBlocks(world, masks, terrain, ring, reach) {
  const rnd = mulberry32(90211), out = [], xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), segs = [];
  for (const r of world.roads) if (r.kind !== 'foot') for (let i = 1; i < r.pts.length; i++) segs.push([...r.pts[i - 1], ...r.pts[i]]);
  for (let z = Math.min(...zs) - reach; z < Math.max(...zs) + reach; z += 10) for (let x = Math.min(...xs) - reach; x < Math.max(...xs) + reach; x += 10) {
    const cx = x + rnd() * 5, cz = z + rnd() * 5, w = 6.5 + rnd() * 3, d = 8 + rnd() * 4, levels = rnd() < .5 ? 1 : 2;
    if (masks.build.get(cx, cz) || pointInPolygon(cx, cz, world.quarter)) continue;
    let near = 60, s = null;
    for (const g of segs) { if (Math.min(Math.abs(g[0] - cx), Math.abs(g[2] - cx)) > 90 || Math.min(Math.abs(g[1] - cz), Math.abs(g[3] - cz)) > 90) continue; const k = distToSegment(cx, cz, ...g).d; if (k < near) { near = k; s = g; } }
    if (!s) continue;
    const L = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1, ux = (s[2] - s[0]) / L, uz = (s[3] - s[1]) / L, at = (u, v) => [cx + ux * u - uz * v, cz + uz * u + ux * v];
    let free = true;
    for (let u = -w / 2; free && u <= w / 2 + .01; u += w / 8) for (let v = -d / 2; v <= d / 2 + .01; v += d / 10) if (masks.build.get(...at(u, v))) { free = false; break; }
    if (!free) continue;
    for (let u = -w / 2; u <= w / 2; u += .5) for (let v = -d / 2; v <= d / 2; v += .5) masks.build.set(...at(u, v));
    out.push({ rings: [[at(-w / 2, -d / 2), at(w / 2, -d / 2), at(w / 2, d / 2), at(-w / 2, d / 2)]], height: levels * 3 + .4 });
  }
  return out;
}

/** janelas escuras nas quatro faces, na própria geometria da parede (cor por vértice) */
function paintWindows(box) {
  const pos = [...box.attributes.position.array], nor = [...box.attributes.normal.array], col = new Array(pos.length).fill(1), idx = [...box.index.array];
  const quad = (at, n) => { const b = pos.length / 3; for (const p of at) { pos.push(...p); nor.push(...n); col.push(.13, .16, .19); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const o = .503;
  for (const [a, b] of [[-.36, -.14], [.12, .34]]) {
    quad([[a, .42, o], [b, .42, o], [b, .74, o], [a, .74, o]], [0, 0, 1]); quad([[b, .42, -o], [a, .42, -o], [a, .74, -o], [b, .74, -o]], [0, 0, -1]);
    quad([[o, .42, b], [o, .42, a], [o, .74, a], [o, .74, b]], [1, 0, 0]); quad([[-o, .42, a], [-o, .42, b], [-o, .74, b], [-o, .74, a]], [-1, 0, 0]);
  }
  box.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); box.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); box.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  box.deleteAttribute('uv'); box.setIndex(idx);
}

/** torre de apartamentos: uma fileira de janelas por andar em cada face */
function paintTower(box, rows = 11) {
  const pos = [...box.attributes.position.array], nor = [...box.attributes.normal.array], col = new Array(pos.length).fill(1), idx = [...box.index.array], o = .503;
  for (let k = 0; k < rows; k++) for (const [a, b] of [[-.42, -.1], [.1, .42]]) for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const y0 = (k + .45) / (rows + .5), y1 = (k + .9) / (rows + .5), n = pos.length / 3;
    for (const [u, y] of [[a, y0], [b, y0], [b, y1], [a, y1]]) { pos.push(nx * o + nz * u, y, nz * o - nx * u); nor.push(nx, 0, nz); col.push(.2, .25, .3); }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  box.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); box.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); box.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  box.deleteAttribute('uv'); box.setIndex(idx);
}

export function buildBackdrop(world, masks, terrain, { quality = 'med', addSolid } = {}) {
  const root = new THREE.Group(); root.name = 'vizinhanca-leve';
  const limit = LIMITS[quality] || LIMITS.med, houses = backdropHouses(world, masks, terrain, limit), rnd = mulberry32(5501);
  if (!houses.length) return { root, count: 0 };
  // caixa sem fundo e telhado de duas águas com beiral, ambos de lado 1
  const wall = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  wall.setIndex([...wall.index.array].filter((_, i) => Math.floor(i / 6) !== 3));
  const tower = wall.clone();
  paintWindows(wall); paintTower(tower);
  const gable = new THREE.BufferGeometry(), e = .54, P = [[-e, 0, -e], [e, 0, -e], [e, 0, e], [-e, 0, e], [-e, 1, 0], [e, 1, 0]];
  gable.setAttribute('position', new THREE.Float32BufferAttribute([[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [0, 3, 4], [2, 1, 5]].flat().flatMap((i) => P[i]), 3));
  gable.computeVertexNormals();
  const slab = new THREE.BoxGeometry(1.03, 1, 1.03).translate(0, .5, 0);
  slab.setIndex([...slab.index.array].filter((_, i) => Math.floor(i / 6) !== 3));
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95 }), painted = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, vertexColors: true }), color = new THREE.Color();
  const chunks = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = THREE.Object3D.DEFAULT_UP, p = new THREE.Vector3(), s = new THREE.Vector3();
  for (const h of houses) {
    const key = `${Math.floor(h.x / 380)},${Math.floor(h.z / 380)}`, tile = h.area < 260 && h.h < 11 && rnd() < .66;
    if (!chunks.has(key)) chunks.set(key, { wall: [], tower: [], gable: [], slab: [] });
    const c = chunks.get(key), ground = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = a * h.w / 2, v = b * h.d / 2; return terrain.heightAt(h.x + u * Math.cos(h.yaw) + v * Math.sin(h.yaw), h.z - u * Math.sin(h.yaw) + v * Math.cos(h.yaw)); });
    const y = Math.min(...ground) - .3, top = Math.max(...ground) * .5 + Math.min(...ground) * .5 + h.h;
    (h.h > 17 ? c.tower : c.wall).push([h, y, top - y, h.h > 17 ? TOWERS[Math.floor(rnd() * TOWERS.length)] : WALLS[Math.floor(rnd() * WALLS.length)], h.w, h.d, h.yaw]);
    // a cumeeira corre pelo lado maior
    if (tile) { const long = h.w >= h.d; c.gable.push([h, top, Math.min(h.w, h.d) * .22, TILES[Math.floor(rnd() * TILES.length)], long ? h.w : h.d, long ? h.d : h.w, long ? h.yaw : h.yaw + Math.PI / 2]); }
    else c.slab.push([h, top, .35, SLABS[Math.floor(rnd() * SLABS.length)], h.w, h.d, h.yaw]);
    addSolid?.([[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = a * h.w / 2, v = b * h.d / 2; return [h.x + u * Math.cos(h.yaw) + v * Math.sin(h.yaw), h.z - u * Math.sin(h.yaw) + v * Math.cos(h.yaw)]; })], top);
  }
  for (const parts of chunks.values()) for (const [name, geometry] of [['wall', wall], ['tower', tower], ['gable', gable], ['slab', slab]]) {
    const list = parts[name];
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(geometry, name === 'wall' || name === 'tower' ? painted : material, list.length);
    list.forEach(([h, y, height, tint, w, d, yaw], i) => {
      mesh.setMatrixAt(i, m.compose(p.set(h.x, y, h.z), q.setFromAxisAngle(up, yaw), s.set(w, height, d)));
      mesh.setColorAt(i, color.set(tint).offsetHSL(0, 0, (rnd() - .5) * .05));
    });
    mesh.name = `casas-${name}`; mesh.userData.spatiallyPartitioned = true; mesh.userData.noPaintball = true;
    mesh.computeBoundingSphere(); root.add(mesh);
  }
  const step = Math.max(1, Math.round(1200 / limit.trees)), near = new Set(houses.map((h) => `${Math.round(h.x / 40)},${Math.round(h.z / 40)}`));
  const trees = createSidewalkTrees(world.roads, { eligible: (r) => !r.internal && r.highway !== 'service', spacing: 9 * step, allowed: (x, z) => !pointInPolygon(x, z, world.quarter) && near.has(`${Math.round(x / 40)},${Math.round(z / 40)}`) }).slice(0, limit.trees);
  for (const t of trees) { t.sidewalk = false; t.copa = 2.6 + t.v * 2.4; t.tronco = 2.6 + t.v * 1.6; t.pink = t.v > .95; }
  const forest = makeTreeMeshes(trees, terrain, { farOnly: true }); forest.name = 'arvores-vizinhanca'; root.add(forest);
  return { root, count: houses.length, trees: trees.length };
}
