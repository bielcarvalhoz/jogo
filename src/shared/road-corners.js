import { distToSegment } from './geo.js';

// Encontros de vias: os braços de cada nó e o canto arredondado entre dois braços vizinhos (geometria pura).

/** arma os braços de cada encontro de vias: [{ node, arms: [{ road, line, angle }] }], com a linha de cada braço a partir do nó */
export function encontros(roads, reach = 45) {
  const nodes = new Map(), key = (p) => `${Math.round(p[0] * 50)},${Math.round(p[1] * 50)}`;
  for (const road of roads) road.pts.forEach((p, i) => { const k = key(p); if (!nodes.has(k)) nodes.set(k, { node: p, uses: [] }); nodes.get(k).uses.push([road, i]); });
  const out = [];
  for (const { node, uses } of nodes.values()) {
    if (uses.length < 2) continue;
    const arms = [];
    for (const [road, i] of uses) for (const s of [-1, 1]) {
      const line = [node]; let L = 0;
      for (let j = i + s; j >= 0 && j < road.pts.length && L < reach; j += s) {
        const a = line.at(-1), b = road.pts[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / .6));
        for (let k = 1; k <= n; k++) line.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
        L += l;
      }
      if (L < 4) continue;
      const q = line[Math.min(line.length - 1, 5)]; arms.push({ road, line, angle: Math.atan2(q[1] - node[1], q[0] - node[0]) });
    }
    if (arms.length >= 3) out.push({ node, arms: arms.sort((a, b) => a.angle - b.angle) });
  }
  return out;
}

const offsetLine = (line, o) => line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * o, p[1] + (b[0] - a[0]) / l * o]; });
/** último cruzamento das duas linhas: uma via que sai em curva pode encostar na outra mais de uma vez antes de se afastar */
function crossing(A, B) {
  let last = null;
  for (let i = 1; i < A.length; i++) for (let j = 1; j < B.length; j++) {
    const [p, q, r, s] = [A[i - 1], A[i], B[j - 1], B[j]], ux = q[0] - p[0], uz = q[1] - p[1], vx = s[0] - r[0], vz = s[1] - r[1], d = ux * vz - uz * vx;
    if (Math.abs(d) < 1e-9) continue;
    const t = ((r[0] - p[0]) * vz - (r[1] - p[1]) * vx) / d, k = ((r[0] - p[0]) * uz - (r[1] - p[1]) * ux) / d;
    if (t >= 0 && t <= 1 && k >= 0 && k <= 1) last = [p[0] + ux * t, p[1] + uz * t];
  }
  return last;
}
const nearest = (line, p) => { let best = null; for (let i = 1; i < line.length; i++) { const q = distToSegment(p[0], p[1], ...line[i - 1], ...line[i]); if (!best || q.d < best.d) best = q; } return [best.cx, best.cz]; };

/**
 * Canto arredondado entre dois braços vizinhos: o arco de raio `R` que encosta nas duas bordas de pista,
 * mesmo com as vias em curva. `apex`: onde as bordas se cruzam; `arc(r)`: pontos do arco no raio pedido.
 */
export function cantos(roads) {
  const out = [];
  for (const { arms } of encontros(roads)) arms.forEach((A, i) => {
    const B = arms[(i + 1) % arms.length]; let gap = B.angle - A.angle; if (gap <= 0) gap += Math.PI * 2;
    if (gap < .2 || gap > 2.7) return;
    const R = gap > .95 ? 3.2 : 1.5, ha = A.road.w / 2, hb = B.road.w / 2;
    const apex = crossing(offsetLine(A.line, ha), offsetLine(B.line, -hb)), centre = crossing(offsetLine(A.line, ha + R), offsetLine(B.line, -hb - R));
    if (!apex || !centre) return;
    const ta = nearest(A.line, centre), tb = nearest(B.line, centre), a0 = Math.atan2(ta[1] - centre[1], ta[0] - centre[0]); let turn = Math.atan2(tb[1] - centre[1], tb[0] - centre[0]) - a0;
    const mid = Math.atan2(apex[1] - centre[1], apex[0] - centre[0]) - a0, wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v)); turn = wrap(turn); if (wrap(mid) * turn < 0) return;
    const n = Math.max(4, Math.ceil(Math.abs(turn) * R / .5));
    // boca: do nó até o bico, tudo entre os dois eixos é pista
    const mouth = [], reach = Math.hypot(apex[0] - A.line[0][0], apex[1] - A.line[0][1]);
    for (let k = 1; k < Math.min(A.line.length, B.line.length) && k * .6 < reach + .6; k++) mouth.push([A.line[k - 1], A.line[k], B.line[k], B.line[k - 1]]);
    // e dali até o arco, a faixa junto de cada pista (as bordas são curvas: um leque reto deixaria lascas de guia)
    if (gap < .95) for (const [line, inner, edge, touch] of [[A.line, ha - .2, ha + R, ta], [B.line, .2 - hb, -hb - R, tb]]) {
      const side = offsetLine(line, edge), rim = offsetLine(line, inner), along = (p) => line.reduce((best, q, k) => Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(line[best][0] - p[0], line[best][1] - p[1]) ? k : best, 0), end = along(touch);
      for (let k = Math.max(1, along(nearest(line, apex)) - 2); k < end; k++) mouth.push([rim[k - 1], rim[k], side[k], side[k - 1]]);
    }
    // miolo do bico: enquanto as duas calçadas (2,5 m) ainda estão a menos de 3 m uma da outra, o vão entre elas é piso
    const fill = [], la = offsetLine(A.line, ha + 2.45), lb = offsetLine(B.line, -hb - 2.45), count = Math.min(la.length, lb.length);
    for (let k = 1; k < count; k++) {
      const gap = (p) => { let d = Infinity; for (let j = 1; j < B.line.length; j++) d = Math.min(d, distToSegment(p[0], p[1], ...B.line[j - 1], ...B.line[j]).d); return d - hb - 2.45; }, g0 = gap(la[k - 1]), g1 = gap(la[k]);
      if (Math.max(g0, g1) <= .02 || k * .6 < Math.hypot(centre[0] - A.line[0][0], centre[1] - A.line[0][1])) continue;
      if (Math.min(g0, g1) > 3) break;
      fill.push([la[k - 1], la[k], lb[k], lb[k - 1]]);
    }
    out.push({ apex, centre, R, fill, mouth, roads: [A.road, B.road], arc: (r) => Array.from({ length: n + 1 }, (_, k) => [centre[0] + Math.cos(a0 + turn * k / n) * r, centre[1] + Math.sin(a0 + turn * k / n) * r]) });
  });
  return out;
}
