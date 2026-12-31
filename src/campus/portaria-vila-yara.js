import { planPortaria, reach, paintFascia } from './portaria.js';

// Portaria Vila Yara (09), na esquina da Rua Odete Fabri. Diferente das outras: em vez de uma laje
// grande, uma VIGA comprida e fina em cima da boca, vermelha do lado da marca e branca do lado do
// nome, atravessada por dois pórticos vermelhos em "Π". Na esquina fica a recepção, um bloco branco
// de placas horizontais com porta de vidro; à direita, um muro marrom com cerca viva na frente.
// Entre as duas pistas, ilhas com guia bicolor, árvores grandes e portões de correr brancos.
// Posições triangularizadas em duas vistas do Street View (fev/2024) do mesmo ponto da rua.
// `s` = metros ao longo da viga a partir da ponta da recepção; `v` = metros para DENTRO.

const RED = '#c8102e', WHITE = '#f4f3ef', JOINT = '#c4c2bb', DARK = '#2a2f35', HEDGE = '#3f7d3a', HEDGE_DARK = '#33682f', SOIL = '#5b4a39', ISLAND = '#8b8981', PLATE = '#2f6fa3', FRAME = '#8f979c';
const KERB = ['#e9e6dc', '#4b4b48'], STREET = 'asphalt-street', GROUND = 'asphalt-ground', PAVING = 'pavement', PAINT = 'paint';
/** alturas acima do relevo: asfalto, ilha e calçada (as mesmas das vias internas, roads.js) */
const DECK = .22, CURB = .4;

const lineAt = (line, s) => { if (s <= line[0][0]) return line[0][1]; for (let i = 1; i < line.length; i++) if (s <= line[i][0]) return line[i - 1][1] + (line[i][1] - line[i - 1][1]) * (s - line[i - 1][0]) / ((line[i][0] - line[i - 1][0]) || 1); return line.at(-1)[1]; };

/** Antes do muro: leva o limite até o muro real, abre a boca e troca a ponta da via por um pátio de asfalto. */
export function prepareVilaYara(mark, world, C) {
  // o bairro do OSM corta a esquina em linha reta; o muro passa mais perto da rua
  const ring = C.quarter[0], inside = (x, z) => (x - mark.x) * mark.para[0] + (z - mark.z) * mark.para[1] > 0;
  const V = planPortaria(mark, inside);
  V.limite = mark.limite.map(([s, v]) => V.at(s, v));
  let corner = -1, best = 40;
  ring.forEach((p, i) => { const d = Math.hypot(p[0] - mark.canto[0], p[1] - mark.canto[1]); if (d < best) { best = d; corner = i; } });
  if (corner >= 0 && !ring.vilaYara) { ring.splice(corner, 1, ...V.limite); ring.vilaYara = true; }
  if (!world) return V;
  const [a, b] = V.boca, D = V.fundo, road = world.roads.find((r) => r.id === V.entrada);
  if (!road) return V;
  // a via interna para em `encontro`; dali até a rua, um pedaço próprio, sem malha (o asfalto é daqui)
  const street = road.pts.at(-1), join = road.pts.findIndex((p) => Math.hypot(p[0] - V.encontro[0], p[1] - V.encontro[1]) < 2);
  if (join > 0 && !road.vilaYara) {
    road.vilaYara = true;
    const tail = { ...road, id: `${road.id}/boca`, hidden: true, w: b - a, sidewalkSide: 2, pts: [road.pts[join], ...V.eixo.map(([s, v]) => V.at(s, v)), street] };
    road.pts = road.pts.slice(0, join + 1);
    world.roads.push(tail);
  }
  V.via = world.roads.find((r) => r.id === `${road.id}/boca`);
  V.interna = road;
  V.rua = world.roads.filter((r) => r !== V.via && r !== road && r.kind !== 'foot' && !r.bridge && r.pts.some((p) => Math.hypot(p[0] - street[0], p[1] - street[1]) < .5))[0];
  if (!V.rua) return V;
  const table = (limit) => { const out = []; for (let s = V.recepcao[0] - 3; s <= V.limite.length + b + 6; s += .75) { const v = reach(V, V.rua, s, -4, -30, limit); if (v !== null) out.push([s, v]); } return out; };
  V.guia = table(V.rua.w / 2); V.leito = table(V.rua.w / 2 - 1.2);
  if (V.guia.length < 2) return V;
  V.muros = () => C.walls;
  // frente aberta: fora do muro, sem a calçada da rua e sem a cortina do limite do bairro
  const [r0] = V.recepcao, end = V.muroDe, front = [V.at(r0 - .2, 0), V.at(end, 0), V.at(end, -19), V.at(r0 - .2, -19)];
  (C.wallCutouts ||= []).push(front);
  (world.boundaryOpenings ||= []).push(front);
  (world.sidewalkVoids ||= []).push([V.at(r0, .5), V.at(b + 3.4, .5), V.at(b + 3.4, -17), V.at(r0, -17)]);
  (C.wallOpenings ||= []).push({ a: V.at(r0 + .1, 0), b: V.at(end - .1, 0), r: .3 });
  (C.sealLines ||= []).push([V.at(r0 - .2, 0), V.at(end, 0)]);
  world.areas.push({ id: 'cdd/portaria', tags: {}, kind: 'parking', rings: [[V.at(a, -9), V.at(b, -9), V.at(b, 8), V.at(a, 8)]], color: '#4a4c50', plain: true });
  // cancelas nas duas pistas (campus.js desenha os braços e os faz subir)
  const [ix, iz] = V.at(0, 1), [ox, oz] = V.at(0, 0), [gx, gz] = V.at((a + b) / 2, 0), vIn = V.cancelaV;
  const bars = V.cancelas.map(([s0, s1, out]) => { const [x, z] = V.at(s0, vIn), [ex, ez] = V.at(s1, vIn), len = Math.hypot(ex - x, ez - z); return { x, z, hx: (ex - x) / len, hz: (ez - z) / len, len, exit: !!out }; });
  V.lanes = [{ road: V.via, index: 1, order: 1, tx: ix - ox, tz: iz - oz, gx, gz, gateWidth: b - a, width: b - a, cancelas: bars }];
  for (const g of C.gates || []) if (g.num === V.gate) { g.combined = true; g.portaria = V; g.reach = 6; const [x, z] = V.at((a + b) / 2, 0); g.x = x; g.z = z; }
  return V;
}

/** Rampa única e suave da rua até a via interna: o relevo descia tudo em 4 m, logo atrás dos portões. */
export function gradeVilaYara(V, terrain, protect) {
  if (!V.guia) return null;
  const D = V.fundo, h = (v) => terrain.heightAt(...V.at((V.boca[0] + V.boca[1]) / 2, v)), y0 = h(0), y1 = h(D), samples = [];
  for (let v = 0; v <= D; v += 1.2) for (let s = V.boca[0] - 4; s <= V.boca[1] + 7; s += 1.2) samples.push([...V.at(s, v), y0 + (y1 - y0) * v / D]);
  return terrain.gradeProfile(samples, { radius: 1.5, band: 5, clearance: 0, minClearance: 0, protect: (x, z) => protect(x, z) || V.local(x, z)[1] < -1 });
}

const paintName = (g, w, h) => { g.fillStyle = RED; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${Math.round(h * .19)}px Arial`; g.fillText('bradesco', w / 2, h * .52, w * .86); };
const paintStreet = (g, w, h) => { g.fillStyle = PLATE; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${Math.round(h * .32)}px Arial`; g.fillText('Rua Odete Fabri', w / 2, h * .52, w * .9); };
const paintSlow = (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(240,238,229,.9)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${Math.round(h * .74)}px Arial`; g.fillText('REDUZA', w / 2, h / 2, w * .94); };

export function buildVilaYara(kit, V, { ground, streetMesh = true }) {
  const solids = [], surfaces = [], exclusions = [], trees = [];
  if (!V.guia || V.guia.length < 2) return { solids, surfaces, exclusions, trees };
  const f = { ...V.frame, y: 0 }, half = V.half, X = (s) => s - half, z = (v) => v * V.inward, [a, b] = V.boca, D = V.fundo;
  const g = (s, v) => ground(...V.at(s, v)), P = (s, v, y) => { const [x, zz] = V.at(s, v); return [x, y, zz]; }, node = (s, v, lift) => P(s, v, g(s, v) + lift);
  const solid = (s0, v0, s1, v1, top, kind) => solids.push({ rings: [[V.at(s0, v0), V.at(s1, v0), V.at(s1, v1), V.at(s0, v1)]], top, kind });
  const cell = (color, q) => { kit.quad(color, ...q, [0, 1, 0]); surfaces.push({ rings: [q.map((p) => [p[0], p[2]])], y: Math.max(...q.map((p) => p[1])) }); };
  /** piso que acompanha o relevo entre lo(s) e hi(s) */
  const floor = (color, s0, s1, lo, hi, lift, step = 1.5) => {
    const n = Math.max(1, Math.ceil((s1 - s0) / step));
    for (let i = 0; i < n; i++) {
      const sa = s0 + (s1 - s0) * i / n, sb = s0 + (s1 - s0) * (i + 1) / n, sm = (sa + sb) / 2, m = Math.max(1, Math.ceil(Math.abs(hi(sm) - lo(sm)) / step)), at = (s, k) => node(s, lo(s) + (hi(s) - lo(s)) * k / m, lift);
      for (let k = 0; k < m; k++) cell(color, [at(sa, k), at(sb, k), at(sb, k + 1), at(sa, k + 1)]);
    }
  };
  const kerb = (line) => {
    let block = 0;
    for (let i = 1; i < line.length; i++) {
      const p = line[i - 1], q = line[i], length = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(length / 1.1));
      if (length < .05) continue;
      const end = (t) => { const s = p[0] + (q[0] - p[0]) * t, v = p[1] + (q[1] - p[1]) * t, y = g(s, v); return [V.at(s, v), y - .1, y + CURB + .012]; };
      for (let k = 0; k < n; k++) { const [pa, ba, ta] = end(k / n), [pb, bb, tb] = end((k + 1) / n); kit.wall(KERB[block++ % 2], pa, pb, .18, ba, ta, bb, tb); }
    }
  };
  const stripe = (s, v, ds, dv, long, wide) => {
    const n = Math.hypot(ds, dv) || 1, p = [ds / n * long / 2, dv / n * long / 2], q = [-dv / n * wide / 2, ds / n * wide / 2];
    kit.quad(PAINT, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => node(s + p[0] * i + q[0] * j, v + p[1] * i + q[1] * j, DECK + .045)), [0, 1, 0]);
  };

  const guia = (s) => lineAt(V.guia, s), leito = (s) => lineAt(V.leito, s), asphalt = streetMesh ? STREET : GROUND, [r0, r1] = V.recepcao;
  // ---- asfalto da boca, do leito da rua até a via interna (que é mais estreita: as bordas convergem)
  floor(asphalt, a, b + 3.4, leito, () => 0, DECK + .005);
  { const [e0, e1] = V.fim; for (let v = 0; v < D - 1e-6; v += 1.5) { const w = Math.min(D, v + 1.5), L = (u) => a + (e0 - a) * u / D, R = (u) => b + (e1 - b) * u / D; for (const [i, j] of [[0, .5], [.5, 1]]) cell(asphalt, [node(L(v) + (R(v) - L(v)) * i, v, DECK + .005), node(L(v) + (R(v) - L(v)) * j, v, DECK + .005), node(L(w) + (R(w) - L(w)) * j, w, DECK + .005), node(L(w) + (R(w) - L(w)) * i, w, DECK + .005)]); }
    kerb([[a, 0], [e0, D]]); kerb([[b, 5], [b + (e1 - b), D]]); }
  // ---- calçada da esquina, em volta da recepção; a guia faz a curva da rua para a pista de entrada
  { const turn = [[a, 0], [a, guia(a) + 3.2], [a - .5, guia(a) + 1.5], [a - 1.7, guia(a - 1.7) + .35]];
    const edge = (s) => s <= a - 1.7 ? guia(s) + .05 : lineAt([[a - 1.7, guia(a - 1.7) + .35], [a - .5, guia(a) + 1.5], [a, guia(a) + 3.2]], s);
    floor(PAVING, r0 - .2, a, edge, () => 3.4, CURB - .01, 1.2);
    floor(asphalt, a - 2, a, leito, edge, DECK + .004, .5);
    kerb(turn); const along = []; for (let s = a - 1.7; s >= r0 - .2; s -= 1) along.push([s, guia(s) + .05]); if (along.length > 1) kerb([[a - 1.7, guia(a - 1.7) + .35], ...along]); }
  // ---- calçada da direita, da ilha das árvores até o muro (portão de pedestres)
  { const s0 = b + 3.4, s1 = V.muroDe + 1.4;
    floor(PAVING, s0, s1, (s) => guia(s) + .05, () => 1.4, CURB - .01, 1.2); kerb([[s0, 0], [s0, guia(s0) + .05]]);
    const along = []; for (let s = s0; s <= s1 + .01; s += 1) along.push([s, guia(s) + .05]); kerb(along); }
  // ---- ilhas com guia bicolor e bico arredondado para a rua
  for (const { s: [s0, s1], v: [v0, v1] } of V.ilhas) {
    const r = (s1 - s0) / 2, m = (s0 + s1) / 2, nose = Array.from({ length: 7 }, (_, i) => { const t = Math.PI * i / 6; return [m - Math.cos(t) * r, v0 + r - Math.sin(t) * r]; });
    for (let i = 1; i < nose.length; i++) cell(ISLAND, [node(m, v0 + r, CURB), node(...nose[i - 1], CURB), node(...nose[i], CURB), node(m, v0 + r, CURB)]);
    floor(ISLAND, s0, s1, () => v0 + r, () => v1, CURB, 1.6);
    kerb([[s0, v1], ...nose, [s1, v1], [s0, v1]]);
  }
  // ---- viga e pórticos vermelhos
  const y0 = g(V.length / 2, 0), under = y0 + 3.95, top = under + 1.12, [v0, v1] = V.viga;
  kit.box(WHITE, f, X(V.length / 2), (under + top) / 2, z((v0 + v1) / 2), V.length, top - under, v1 - v0);
  kit.box(RED, f, X(V.length * V.marcaFim / 2), (under + top) / 2, z(v1 + .01), V.length * V.marcaFim, top - under, .03);
  kit.sign('portaria-vila-yara', paintFascia('Portaria Vila Yara', V.marcaFim, .06), f, X(V.length / 2), (under + top) / 2, z(v0 - .02), V.length, top - under, { reverse: V.inward > 0, size: [2048, 116] });
  for (const s of V.porticos) {
    const [p0, p1] = V.pernas, head = top + 1.05;
    for (const v of [p0, p1]) { const y = g(s, v) - .2; kit.box(RED, f, X(s), (y + head) / 2, z(v), .52, head - y, .52); solid(s - .28, v - .28, s + .28, v + .28, head, 'pilar-portaria'); }
    kit.box(RED, f, X(s), head - .3, z((p0 + p1) / 2), .52, .6, p1 - p0);
  }
  // ---- blocos brancos de placas horizontais: recepção da esquina (com porta de vidro) e os dois apoios
  const block = ([s0, s1, w0, w1, h], joints = 5) => {
    const y = Math.min(g(s0, w0), g(s1, w0), g(s0, w1), g(s1, w1)) - .25, roof = Math.max(g((s0 + s1) / 2, (w0 + w1) / 2), y) + CURB + h;
    kit.box(WHITE, f, X((s0 + s1) / 2), (y + roof) / 2, z((w0 + w1) / 2), s1 - s0, roof - y, w1 - w0);
    for (let k = 1; k < joints; k++) kit.box(JOINT, f, X((s0 + s1) / 2), roof - h * k / joints, z((w0 + w1) / 2), s1 - s0 + .02, .025, w1 - w0 + .02);
    solid(s0, w0, s1, w1, roof, 'recepcao-vila-yara');
    return { y: roof - h, roof };
  };
  { const R = V.recepcao, { y, roof } = block(R, 6), d0 = R[2] + .55, d1 = d0 + 2.5;
    kit.box('glass', f, X(r1) + .02, y + 1.42, z((d0 + d1) / 2), .05, 2.84, d1 - d0);
    for (const v of [d0, (d0 + d1) / 2, d1]) kit.box(FRAME, f, X(r1) + .05, y + 1.42, z(v), .05, 2.84, .06);
    kit.box(FRAME, f, X(r1) + .05, y + 2.86, z((d0 + d1) / 2), .05, .07, d1 - d0 + .06);
    const at = { ...f, x: V.at(r1 + .06, d0 + .45)[0], z: V.at(r1 + .06, d0 + .45)[1], yaw: f.yaw + Math.PI / 2 };
    kit.box(RED, f, X(r1) + .03, roof - 1.15, z(d0 + .45), .06, 1.5, 1.15);
    kit.sign('vila-yara-nome', paintName, at, 0, roof - 1.15, .01, 1.15, 1.5, { size: [256, 334] });
    kit.sign('vila-yara-rua', paintStreet, f, X(r1 - .75), y + 3.05, z(R[2] - .02), .95, .42, { reverse: V.inward > 0, size: [256, 112] }); }
  block(V.apoio, 5);
  { const S = V.vidro, { y } = block(S, 4); kit.box('glass', f, X((S[0] + S[1]) / 2), y + 1.75, z(S[2] - .02), S[1] - S[0] - 1.1, 1.15, .05); }
  // ---- portões de correr brancos, recolhidos ao longo das ilhas, e o de pedestres, fechado
  for (const [s, v, length, axis] of V.portoes) {
    const along = axis === 'v', y = g(s, v) + CURB, h = 1.95, end = along ? [s, v + length] : [s + length, v], at = (t) => [X(s + (end[0] - s) * t), z(v + (end[1] - v) * t)];
    for (const k of [.12, h * .5, h]) kit.tube(WHITE, f, [at(0)[0], y + k, at(0)[1]], [at(1)[0], y + k, at(1)[1]], .045, 5);
    const n = Math.round(length / .2);
    for (let i = 0; i <= n; i++) { const [px, pz] = at(i / n); kit.tube(WHITE, f, [px, y + .1, pz], [px, y + h, pz], i % n ? .018 : .05, 4); }
    solid(Math.min(s, end[0]) - .06, Math.min(v, end[1]) - .06, Math.max(s, end[0]) + .06, Math.max(v, end[1]) + .06, y + h, 'portao-vila-yara');
  }
  // ---- pintura: faixa de pedestres de guia a guia, REDUZA na entrada, seta e as linhas da boca
  for (let s = a + .7; s < b + 3.1; s += .95) stripe(s, guia(s) + 2.2, 0, 1, 3.2, .45);
  for (const [s, v] of V.reduza) { const q = [[-1.05, -1.7], [1.05, -1.7], [1.05, 1.7], [-1.05, 1.7]].map(([i, j]) => node(s + i, v + j, DECK + .05)); kit.signCorners('vila-yara-reduza', paintSlow, V.inward > 0 ? [q[1], q[0], q[3], q[2]] : q, { size: [256, 96], lit: true }); }
  for (const [s, v, dir] of V.setas) { stripe(s, v, 0, 1, 1.5, .16); const tip = node(s, v + dir * 1.35, DECK + .045); kit.tri(PAINT, node(s - .34, v + dir * .7, DECK + .045), node(s + .34, v + dir * .7, DECK + .045), tip, [0, 1, 0]); }
  // ---- cerca viva aparada diante do muro da direita, com uma falha no pé da figueira
  const [fx, fz] = V.figueira;
  for (const wall of V.muros?.() || []) for (let i = 1; i < wall.length; i++) {
    const p = wall[i - 1], q = wall[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], [cx, cz] = V.at(V.muroDe, -9), side = Math.sign((cx - p[0]) * -d[1] + (cz - p[1]) * d[0]) || 1, n = [-d[1] * side, d[0] * side];
    const parts = Math.max(1, Math.round(L / 2.2)), at = (t, o) => [p[0] + d[0] * L * t + n[0] * o, p[1] + d[1] * L * t + n[1] * o];
    for (let k = 0; k < parts; k++) {
      const [mx, mz] = at((k + .5) / parts, .7), [s, v] = V.local(mx, mz);
      if (s < V.muroDe + 1 || v > -1 || Math.hypot(mx - fx, mz - fz) < 4 || Math.hypot(mx - V.at(V.muroDe, 0)[0], mz - V.at(V.muroDe, 0)[1]) > V.cercaAte) continue;
      const ring = [at(k / parts, .16), at((k + 1) / parts, .16), at((k + 1) / parts, .95), at(k / parts, .95)], y = Math.min(...ring.map((r) => ground(...r)));
      kit.prism(k % 2 ? HEDGE : HEDGE_DARK, ring, y - .1, y + 1.45 + (k % 3) * .05); solids.push({ rings: [ring], top: y + 1.45, kind: 'cerca-viva' });
    }
  }
  // ---- canteiros e árvores grandes da entrada; a figueira da calçada
  for (const [s, v, size] of V.arvores) {
    const ring = Array.from({ length: 8 }, (_, i) => V.at(s + Math.cos(i * Math.PI / 4) * .85, v + Math.sin(i * Math.PI / 4) * .85)), y = g(s, v) + CURB;
    kit.prism(SOIL, ring, y - .3, y + .02);
    const [x, zz] = V.at(s, v); trees.push({ x, z: zz, s: size, r: s, v: .35 });
  }
  { const [x, zz, size] = V.figueira; trees.push({ x, z: zz, s: size, r: 1, v: .6 }); }
  exclusions.push({ kind: 'portaria-vila-yara', rings: [[V.at(r0 - 1, guia(0) - 1), V.at(V.muroDe + 1, guia(b) - 1), V.at(V.muroDe + 1, 8), V.at(r0 - 1, 8)]] }, { kind: 'portaria-vila-yara', rings: [[V.at(a - .5, 6), V.at(b + 1, 6), V.at(V.fim[1] + 1, D), V.at(V.fim[0] - 1, D)]] });
  return { solids, surfaces, exclusions, trees, top };
}
