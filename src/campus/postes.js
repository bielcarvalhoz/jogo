import * as THREE from 'three';
import { pointInPolygon } from '../shared/geo.js';
import { createKit } from './landmark-kit.js';

// Postes de concreto com luminária e a fiação das ruas que encostam no bairro (R. Aurora Soares
// Barbosa, Av. Dr. Martin Luther King, R. Venceslau Brás, R. Odete Fabri): do lado do muro, no
// meio-fio, como no Street View. Uma malha para os postes e uma de linhas para os fios.

const SPAN = 31, HEIGHT = 9.2, CONCRETE = '#a9a59b', STEEL = '#7c8286', LAMP = '#e9e6da';

/** `roads`: vias com `border` (surroundings.js); `addSolid(rings, top)`: colisão */
export function buildStreetPoles(world, terrain, { addSolid } = {}) {
  const kit = createKit(null), wires = [], quarter = world.quarter, voids = world.sidewalkVoids || [];
  let count = 0;
  for (const r of world.roads) {
    if (!r.border || r.pts.length < 2) continue;
    // o lado do bairro é o que fica mais vezes dentro dele a 12 m do eixo
    const samples = [];
    let run = r.poleAnchor ? alongRoad(r, r.poleAnchor) % SPAN : SPAN / 2;   // (`poleAnchor`: ponto do eixo onde há um poste medido)
    for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], L = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / L, tz = (bz - az) / L;
      for (; run < L; run += SPAN) samples.push({ x: ax + tx * run, z: az + tz * run, tx, tz });
      run -= L;
    }
    const inside = (s, side) => pointInPolygon(s.x - s.tz * side * 12, s.z + s.tx * side * 12, quarter);
    const side = samples.reduce((sum, s) => sum + (inside(s, 1) ? 1 : 0) - (inside(s, -1) ? 1 : 0), 0) >= 0 ? 1 : -1;
    let last = null;
    for (const s of samples) {
      if (!r.border(s.x, s.z)) { last = null; continue; }
      const off = side * (r.w / 2 + .55), x = s.x - s.tz * off, z = s.z + s.tx * off;
      const crossing = world.roads.some((q) => q !== r && q.kind !== 'foot' && q.pts.some((p, i) => i && distance(x, z, q.pts[i - 1], p) < q.w / 2 + 1));
      if (crossing || voids.some((ring) => pointInPolygon(x, z, [ring]))) { if (!r.poleCross) last = null; continue; }   // (`poleCross`: a fiação passa por cima da boca)
      const y = terrain.heightAt(x, z), f = { x, y, z, yaw: Math.atan2(-s.tz, s.tx) }, out = -side;   // `out`: sinal do +z local que aponta para a rua
      kit.cylinder(CONCRETE, f, 0, HEIGHT / 2, 0, .17, HEIGHT + .4, 'y', 8, .1);
      kit.box(STEEL, f, 0, HEIGHT - .35, 0, .1, .1, 1.9);
      kit.tube(STEEL, f, [0, HEIGHT - 1.7, 0], [0, HEIGHT - 1.1, out * 1.9], .035, 5);
      kit.box(LAMP, f, 0, HEIGHT - 1.08, out * 2.1, .2, .1, .55);
      if (count % 3 === 1) { kit.cylinder('#8a8d8c', f, .32, HEIGHT - 2.4, 0, .24, .85, 'y', 10); }   // transformador
      addSolid?.([[[x - .17, z - .17], [x + .17, z - .17], [x + .17, z + .17], [x - .17, z + .17]]], y + HEIGHT);
      const ends = [[-.85, HEIGHT - .25], [0, HEIGHT - .25], [.85, HEIGHT - .25], [.12, HEIGHT - 2.1], [.12, HEIGHT - 2.7], [.12, HEIGHT - 3]].map(([w, h]) => [x - s.tz * w, y + h, z + s.tx * w]);
      if (last && Math.hypot(x - last.x, z - last.z) < SPAN * (r.poleCross ? 2.2 : 1.4)) ends.forEach((b, k) => {
        const a = last.ends[k], sag = k < 3 ? .55 : .8 + k * .08, n = 6;
        const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
        for (let i = 0; i < n; i++) wires.push(...at(i / n), ...at((i + 1) / n));
      });
      last = { x, z, ends }; count++;
    }
  }
  const root = kit.finish('postes-rua');
  if (wires.length) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#2b2d2f', transparent: true, opacity: .8 }));
    lines.name = 'fios-rua'; root.add(lines);
  }
  root.userData.noPaintball = true;
  return { root, count };
}

function alongRoad(r, [x, z]) { let best = Infinity, at = 0, run = 0; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / L ** 2)), d = Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - z); if (d < best) { best = d; at = run + L * t; } run += L; } return at; }

function distance(x, z, [ax, az], [bx, bz]) {
  const l2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2));
  return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
}
