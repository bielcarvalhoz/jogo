// Acabamento do traçado das vias internas: o OSM dá poucos nós por curva (a rua vira uma linha
// quebrada) e nada sobre os cantos dos encontros. As curvas entram uma vez, antes de quem procura vias vizinhas.

const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .02;
const drives = (r) => r.internal !== false && r.kind !== 'foot' && !r.bridge;

/**
 * Curvas suaves pelos nós que já existem (nenhum nó sai do lugar): cada trecho vira uma cúbica com as
 * tangentes dos vizinhos, com o desvio da corda limitado a `limit` metros.
 */
export function suavizaVias(world, { step = 2, limit = .9, inside = () => true } = {}) {
  const roads = world.roads.filter(drives), beyond = (road, end, inner) => {
    // continuação natural em outra via, para a curva não quebrar na emenda
    let best = null;
    for (const r of roads) if (r !== road) r.pts.forEach((p, i) => { if (!same(p, end)) return; for (const q of [r.pts[i - 1], r.pts[i + 1]]) if (q) { const a = [end[0] - inner[0], end[1] - inner[1]], b = [q[0] - end[0], q[1] - end[1]], c = (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b) || 1); if (c > .75 && (!best || c > best.c)) best = { c, q: [...q] }; } });
    return best?.q;
  };
  const jobs = roads.map((road) => {
    const p = road.pts, n = p.length; if (n < 2) return null;
    const all = [beyond(road, p[0], p[1]), ...p, beyond(road, p[n - 1], p[n - 2])];
    const dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
    // tangente em cada nó: média das direções vizinhas, pesando mais o trecho curto
    const tangent = p.map((q, i) => { const a = all[i], b = all[i + 2]; if (!a) return dir(q, b); if (!b) return dir(a, q); const u = dir(a, q), v = dir(q, b), x = u[0] / u[2] + v[0] / v[2], z = u[1] / u[2] + v[1] / v[2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
    const out = [p[0]];
    for (let i = 1; i < n; i++) {
      const a = p[i - 1], b = p[i], [ux, uz, L] = dir(a, b), s0 = ux * tangent[i - 1][1] - uz * tangent[i - 1][0], s1 = ux * tangent[i][1] - uz * tangent[i][0];
      if (L > 3 && Math.abs(s0) + Math.abs(s1) > .06 && inside((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) {
        // desvio lateral da cúbica de Hermite, com a tangente enfraquecida até caber no limite
        const off = (t, k) => k * L * ((t ** 3 - 2 * t * t + t) * s0 + (t ** 3 - t * t) * s1), peak = Math.max(...[.2, .33, .5, .67, .8].map((t) => Math.abs(off(t, 1)))), k = Math.min(1, limit / Math.max(peak, 1e-6)), m = Math.max(2, Math.round(L / step));
        for (let j = 1; j < m; j++) { const t = j / m, o = off(t, k); out.push([a[0] + ux * L * t - uz * o, a[1] + uz * L * t + ux * o]); }
      }
      out.push(b);
    }
    return out;
  });
  roads.forEach((road, i) => { if (jobs[i]) road.pts = jobs[i]; });
}
