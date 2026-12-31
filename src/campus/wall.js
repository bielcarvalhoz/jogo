import * as THREE from 'three';
import { mulberry32 } from '../shared/rng.js';

// Muro da matriz. Nas ruas de fora (Av. Dr. Martin Luther King, R. Aurora Soares Barbosa, R. Odete
// Fabri) é de chapisco marrom, com cerca viva passando por cima; ao lado das portarias Bussocaba e
// Wenceslau Brás é pintado de branco. Street View, fev/2024.
export const WALL_BROWN = '#b3a68d', WALL_WHITE = '#d9d6ce';
/** lado, em metros, de uma repetição da textura */
const WALL_TILE = 3;

/** Chapisco: grão fino, manchas de umidade e escorridos; quase branco, porque a cor vem do vértice. */
export function roughcastTexture(renderer) {
  const N = 256, canvas = document.createElement('canvas'), rnd = mulberry32(907); canvas.width = canvas.height = N;
  const g = canvas.getContext('2d');
  g.fillStyle = '#f1efeb'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 22; i++) { const x = rnd() * N, y = rnd() * N, r = 18 + rnd() * 46, fade = g.createRadialGradient(x, y, 0, x, y, r), dark = rnd() < .6; fade.addColorStop(0, dark ? 'rgba(120,108,92,.12)' : 'rgba(255,255,255,.22)'); fade.addColorStop(1, 'rgba(128,118,104,0)'); g.fillStyle = fade; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { g.setTransform(1, 0, 0, 1, ox, oy); g.fillRect(x - r, y - r, 2 * r, 2 * r); } g.setTransform(1, 0, 0, 1, 0, 0); }
  for (let i = 0; i < 5200; i++) { const s = rnd() < .5; g.fillStyle = s ? `rgba(70,60,48,${.05 + rnd() * .13})` : `rgba(255,255,255,${.06 + rnd() * .16})`; const d = 1 + rnd() * 1.6; g.fillRect(rnd() * N, rnd() * N, d, d); }
  for (let i = 0; i < 9; i++) { const x = rnd() * N, w = 2 + rnd() * 5, h = 40 + rnd() * 90, fade = g.createLinearGradient(0, 0, 0, h); fade.addColorStop(0, 'rgba(78,70,58,.09)'); fade.addColorStop(1, 'rgba(78,70,58,0)'); g.fillStyle = fade; g.fillRect(x, 0, w, h); }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = Math.min(4, renderer?.capabilities.getMaxAnisotropy() || 1);
  return map;
}

/**
 * Cerca viva atrás do muro, com a copa passando por cima dele: trechos de ~1,6 m, todos numa malha só.
 * `free(x, z)`: há lugar para ela ali? `inside(x, z)`: dentro do campus.
 */
export function wallHedgeGeometry(walls, heightAt, { free, inside, height = 2.6 }) {
  const rnd = mulberry32(3301), pos = [], colors = [], tones = ['#3f7d3a', '#33682f', '#4a8a3f', '#2f6130'].map((c) => new THREE.Color(c));
  for (const wall of walls) for (let i = 1; i < wall.length; i++) {
    const [ax, az] = wall[i - 1], [bx, bz] = wall[i], L = Math.hypot(bx - ax, bz - az);
    if (L < 1) continue;
    const d = [(bx - ax) / L, (bz - az) / L], side = inside((ax + bx) / 2 - d[1], (az + bz) / 2 + d[0]) ? 1 : -1, n = [-d[1] * side, d[0] * side], parts = Math.max(1, Math.round(L / 1.6));
    let last = null;
    for (let k = 0; k <= parts; k++) {
      const t = L * k / parts, x = ax + d[0] * t, z = az + d[1] * t;
      if (!free(x + n[0] * .8, z + n[1] * .8)) { last = null; continue; }
      const y = heightAt(x, z) + height, top = y + .45 + rnd() * .55, w = .95 + rnd() * .5, P = (o, h) => [x + n[0] * o, h, z + n[1] * o];
      // seção: base de dentro, ombro, crista e a borda que cai um pouco sobre o muro
      const section = [P(-.2, y - .02), P(-.16, y + .28), P(.35, top), P(w, y + .25), P(w + .1, y - 1.9)];
      if (last) { const tone = tones[Math.floor(rnd() * 4)]; for (let q = 1; q < section.length; q++) for (const p of side > 0 ? [last[q - 1], section[q], section[q - 1], last[q - 1], last[q], section[q]] : [last[q - 1], section[q - 1], section[q], last[q - 1], section[q], last[q]]) { pos.push(...p); colors.push(tone.r, tone.g, tone.b); } }
      last = section;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geometry.computeVertexNormals();
  return geometry;
}

/** Continuous mitered wall: adjacent segments share a join, with no overlapping caps. */
/** `paints`: trechos pintados de branco, [{ x, z, r }] (perto das portarias); o resto é chapisco marrom. */
export function campusWallGeometry(walls, heightAt, height = 2.6, thickness = .24, paints = []) {
  const pos = [], colors = [], uvs = [];
  const brown = new THREE.Color(WALL_BROWN), white = new THREE.Color(WALL_WHITE), cap = new THREE.Color('#8f8473'), whiteCap = new THREE.Color('#b8b2a6');
  // u = metros ao longo do muro, v = altura acima da base: a textura do chapisco não estica nas rampas
  const quad = (a, b, c, d, color, u0 = 0, u1 = 0, v0 = 0, v1 = 0) => {
    const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...[a, b, c, d][k]); colors.push(color.r, color.g, color.b); uvs.push(uv[k][0] / WALL_TILE, uv[k][1] / WALL_TILE); }
  };
  for (const input of walls) {
    const points = [];
    for (const p of input) if (!points.length || Math.hypot(p[0] - points.at(-1)[0], p[1] - points.at(-1)[1]) > .01) points.push(p);
    if (points.length < 2) continue;
    const closed = Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]) < .01;
    const normals = points.slice(1).map((p, i) => {
      const a = points[i], length = Math.hypot(p[0] - a[0], p[1] - a[1]);
      return [-(p[1] - a[1]) / length, (p[0] - a[0]) / length];
    });
    const joins = points.map((p, i) => {
      const before = normals[i - 1] || (closed ? normals.at(-1) : normals[0]);
      const after = normals[i] || (closed ? normals[0] : normals.at(-1));
      let nx = before[0] + after[0], nz = before[1] + after[1];
      const len = Math.hypot(nx, nz);
      if (len < .05) { nx = after[0]; nz = after[1]; } else { nx /= len; nz /= len; }
      const extent = Math.min(thickness * 1.5, thickness / 2 / Math.max(.25, nx * after[0] + nz * after[1]));
      const h = heightAt(...p);
      return { left: [p[0] + nx * extent, p[1] + nz * extent], right: [p[0] - nx * extent, p[1] - nz * extent], bottom: h - .35, top: h + height + .12 };
    });
    const vertex = (j, sideName, level) => [j[sideName][0], j[level], j[sideName][1]];
    let run = 0;
    for (let i = 1; i < joins.length; i++) {
      const a = joins[i - 1], b = joins[i], mx = (points[i - 1][0] + points[i][0]) / 2, mz = (points[i - 1][1] + points[i][1]) / 2;
      const painted = paints.some((p) => Math.hypot(mx - p.x, mz - p.z) < p.r), side = painted ? white : brown, top = painted ? whiteCap : cap;
      const u0 = run, u1 = run += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]), v1 = height + .47;
      quad(vertex(a, 'left', 'bottom'), vertex(b, 'left', 'bottom'), vertex(b, 'left', 'top'), vertex(a, 'left', 'top'), side, u0, u1, 0, v1);
      quad(vertex(b, 'right', 'bottom'), vertex(a, 'right', 'bottom'), vertex(a, 'right', 'top'), vertex(b, 'right', 'top'), side, u1, u0, 0, v1);
      quad(vertex(a, 'left', 'top'), vertex(b, 'left', 'top'), vertex(b, 'right', 'top'), vertex(a, 'right', 'top'), top);
    }
    if (!closed) {
      const a = joins[0], b = joins.at(-1);
      quad(vertex(a, 'right', 'bottom'), vertex(a, 'left', 'bottom'), vertex(a, 'left', 'top'), vertex(a, 'right', 'top'), brown);
      quad(vertex(b, 'left', 'bottom'), vertex(b, 'right', 'bottom'), vertex(b, 'right', 'top'), vertex(b, 'left', 'top'), brown);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
