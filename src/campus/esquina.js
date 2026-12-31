import { pointInPolygon } from '../shared/geo.js';
import { mulberry32 } from '../shared/rng.js';
import { suavizaVias } from './vias.js';
import { buildPainel } from './painel-led.js';
import { nearestStreet } from './prata-access.js';
import { frameAt, toWorld, rectRing, yawOf } from './landmark-kit.js';

// A esquina logo depois da Portaria Bussocaba: totem no canteiro, largo de piso bege, gramado estreito e a
// grade da pista, com o campo e a arquibancada atrás; à esquerda a ladeira de mata fechada, à direita o caminho
// do Prata. Posições da vista de topo do Google Earth (mai/2024); totem e grade pelo desenho dos que
// aparecem em vídeos públicos do campus. Fluxo: ajustaRuaInterna (vias) -> prepareEsquina -> buildEsquina.

const KERB = '#dcd8cc', GREY = '#63676a', TERRACOTTA = '#b4553f', FENCE = '#1f3f36', LOW_WALL = '#e6e3da';
const WALK = .41;

/** leva os nós da rua interna para o eixo medido (antes de as portarias se ligarem a eles) */
export function ajustaRuaInterna(C, world) {
  const mark = (C.landmarks || []).find((m) => m.nosInternos);
  if (!mark || !world) return;
  for (const [from, to] of mark.nosInternos) for (const road of world.roads) road.pts = road.pts.map((p) => Math.hypot(p[0] - from[0], p[1] - from[1]) < .4 ? [...to] : p);
  const last = mark.nosInternos.at(-1)[1], road = world.roads.find((r) => r.internal !== false && r.pts.some((p, i) => i && i < r.pts.length - 1 && Math.hypot(p[0] - last[0], p[1] - last[1]) < .01));
  if (road && mark.miolo) { const i = road.pts.findIndex((p) => Math.hypot(p[0] - last[0], p[1] - last[1]) < .01), next = road.pts[i + 1], forward = next[0] > last[0]; road.pts.splice(forward ? i + 1 : i, 0, ...(forward ? mark.miolo : [...mark.miolo].reverse())); }
  arredonda(world.roads, [...mark.nosInternos.map(([, to]) => to), ...(mark.miolo || [])]);
  suavizaVias(world, { inside: (x) => x < -60 });   // (o lado da chegada; no resto do bairro há marcos assentados no traçado do OSM)
}

/** curva suave (Catmull-Rom) pelos nós de `chain`: cada via ganha pontos entre dois nós vizinhos, sem tirar os que existem */
function arredonda(roads, chain) {
  const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .02, order = (p) => chain.findIndex((q) => same(p, q));
  // vizinhos de fora da cadeia, para a curva entrar e sair na direção da rua
  const outer = (end, inner) => { for (const r of roads) for (let i = 0; i < r.pts.length; i++) if (same(r.pts[i], end)) for (const q of [r.pts[i - 1], r.pts[i + 1]]) if (q && order(q) < 0) { const a = [end[0] - inner[0], end[1] - inner[1]], b = [q[0] - end[0], q[1] - end[1]]; if (a[0] * b[0] + a[1] * b[1] > .7 * Math.hypot(...a) * Math.hypot(...b)) return q; } return [2 * end[0] - inner[0], 2 * end[1] - inner[1]]; };
  const all = [outer(chain[0], chain[1]), ...chain, outer(chain.at(-1), chain.at(-2))];
  const spline = (a, b, c, d, t) => [0, 1].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3));
  for (const road of roads) for (let i = road.pts.length - 1; i > 0; i--) {
    const a = order(road.pts[i - 1]), b = order(road.pts[i]); if (a < 0 || b < 0 || Math.abs(a - b) !== 1) continue;
    const lo = Math.min(a, b), [p0, p1, p2, p3] = all.slice(lo, lo + 4), n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2)), pts = [];
    for (let k = 1; k < n; k++) pts.push(spline(p0, p1, p2, p3, k / n));
    road.pts.splice(i, 0, ...(a < b ? pts : pts.reverse()));
  }
}

/** pisos pintados e o chão de mata da ladeira */
export function prepareEsquina(C, world) {
  const mark = (C.landmarks || []).find((m) => m.esquina), E = mark?.esquina;
  if (!E || !world) return null;
  const area = (kind, ring, extra) => world.areas.push({ id: 'cdd/esquina', tags: {}, kind, rings: [ring], ...extra });
  area('lawn', E.limpa); area('deck', E.praca, { color: '#c9bda0', plain: true }); area('wood', E.mata);
  return (C.esquina = E);
}

/** recorta um polígono pela região onde f(p) >= 0 (f linear) */
const clip = (ring, f) => ring.flatMap((a, i) => { const b = ring[(i + 1) % ring.length], fa = f(a), fb = f(b), out = fa >= 0 ? [a] : []; if (fa >= 0 !== fb >= 0) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } return out; });

/** face do totem: número e nome em pé, sobre cinza, com o pontilhado claro do desenho da sinalização */
const drawTotem = (g, w, h) => {
  g.fillStyle = GREY; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(235,235,230,.5)';
  for (let i = 0; i < 9; i++) for (let j = 0; j < 26; j++) { const r = (1 - j / 26) * 4.2 * (.55 + ((i * 5 + j * 3) % 7) / 10); g.beginPath(); g.arc(w * (.12 + i * .095), h * (.98 - j * .02), r, 0, 6.3); g.fill(); }
  g.fillStyle = '#f3f2ec'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(w * .5)}px Arial`; g.fillText('10', w * .5, h * .1);
  g.save(); g.translate(w * .5, h * .5); g.rotate(-Math.PI / 2); g.font = `600 ${Math.round(w * .27)}px Arial`; g.fillText('portaria bussocaba', 0, 0, h * .6); g.restore();
};
const drawNames = (g, w, h) => {
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `600 ${Math.round(h * .4)}px Arial`;
  g.fillStyle = '#33383f'; g.fillText('prime', w * .02, h * .25); g.fillStyle = '#c8202c'; g.fillText('bradesco', w * .02, h * .75);
};
/** Placas da chegada num atlas só (uma malha): totem e os nomes da fachada da Agência. */
const ATLAS = { size: [1024, 768], totem: [0, 0, 192, 736], nomes: [512, 0, 512, 256] };
export const paintChegada = (g, w, h) => { g.clearRect(0, 0, w, h); for (const [key, draw] of [['totem', drawTotem], ['nomes', drawNames]]) { const [x, y, cw, ch] = ATLAS[key]; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, cw, ch); g.clip(); draw(g, cw, ch); g.restore(); } };
/** recorte da célula `key`, ou de uma parte dela (`part` em frações, v para cima) */
export const cellOf = (key, part = [0, 0, 1, 1]) => { const [W, H] = ATLAS.size, [x, y, w, h] = ATLAS[key]; return { size: ATLAS.size, lit: true, uv: [(x + w * part[0]) / W, 1 - (y + h * (1 - part[1])) / H, (x + w * part[2]) / W, 1 - (y + h * (1 - part[3])) / H] }; };

export function buildEsquina(kit, C, { ground, roads, sidewalkAt, paved: onFloor = () => false }) {
  const E = C.esquina, T = C.track, out = { solids: [], surfaces: [], exclusions: [], trees: [], palms: [] };
  if (!E || !T) return out;
  const rnd = mulberry32(2210), solid = (ring, top, kind) => out.solids.push({ rings: [ring], top, kind });
  const street = (x, z) => { const s = nearestStreet(roads, x, z, 16); return s ? s.d - s.road.w / 2 : Infinity; };
  /** o piso sai da calçada da rua e desce até o nível da pista */
  const level = (x, z) => { const g = ground(x, z), t = Math.max(0, Math.min(1, (T.rOut + 7 - T.radiusAt(x, z)) / 5.5)), s = sidewalkAt?.(x, z); return Number.isFinite(s) ? s + .012 : g + WALK * (1 - t) + .06 * t; };
  const paved = (ring, color, lift = 0) => {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), step = 1.6;
    for (let x = Math.min(...xs); x < Math.max(...xs); x += step) for (let z = Math.min(...zs); z < Math.max(...zs); z += step) {
      const c = clip(clip(clip(clip(ring, (p) => p[0] - x), (p) => x + step - p[0]), (p) => p[1] - z), (p) => z + step - p[1]);
      if (c.length < 3) continue;
      // sobre a calçada da rua o largo fica logo abaixo dela, para a guia listrada aparecer; onde o terreno sobe, acompanha o terreno
      const q = c.map((p) => { const s = sidewalkAt?.(...p), g = ground(...p) + .08; return [p[0], (Number.isFinite(s) ? (g > s + .02 ? g : s - .02) : level(...p)) + lift, p[1]]; });
      for (let i = 1; i < q.length - 1; i++) kit.tri(color, q[0], q[i], q[i + 1], [0, 1, 0]);
      out.surfaces.push({ rings: [c], y: Math.max(...q.map((p) => p[1])) });
    }
  };
  // ---- largo bege com borda de tijolo e o canteiro do totem, de guia clara em curva
  const smooth = (ring, n = 5) => ring.flatMap((p, i) => { const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length], s = [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2], e = [(p[0] + b[0]) / 2, (p[1] + b[1]) / 2]; return Array.from({ length: n }, (_, k) => { const t = k / n, u = 1 - t; return [u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]; }); });
  paved(E.praca, 'pavement');
  E.praca.forEach((a, i) => { const b = E.praca[(i + 1) % E.praca.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 1.2), d = [(b[0] - a[0]) / L * .16, (b[1] - a[1]) / L * .16];
    for (let k = 0; k < n; k++) { const P = (t, o) => { const x = a[0] + (b[0] - a[0]) * t - d[1] * o, z = a[1] + (b[1] - a[1]) * t + d[0] * o; return [x, level(x, z) + .012, z]; }; const m = P((k + .5) / n, 0); if (street(m[0], m[2]) < 2.6) continue; kit.quad('brick', P(k / n, -1), P((k + 1) / n, -1), P((k + 1) / n, 1), P(k / n, 1), [0, 1, 0]); kit.wall(KERB, [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n], .1, ground(m[0], m[2]) - .2, m[1] - .02, ground(m[0], m[2]) - .2, m[1] - .02); } });
  const bed = smooth(E.canteiro), base = Math.max(...bed.map((p) => level(...p)));
  bed.forEach((a, i) => { const b = bed[(i + 1) % bed.length]; kit.wall(KERB, a, b, .3, base - .5, base + .2, base - .5, base + .2); });
  { const c = bed.reduce((s, p) => [s[0] + p[0] / bed.length, s[1] + p[1] / bed.length], [0, 0]); bed.forEach((a, i) => { const b = bed[(i + 1) % bed.length]; kit.tri('lawn', [a[0], base + .15, a[1]], [b[0], base + .15, b[1]], [c[0], base + .22, c[1]], [0, 1, 0]); }); out.surfaces.push({ rings: [bed], y: base + .2 });
    // moita baixa atrás do totem
    for (let k = 0; k < 9; k++) { const a = -.5 + k * .33, r = 1.75 + rnd() * .3; kit.sphere(k % 2 ? '#48692f' : '#547638', frameAt(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * .8, 0, base), 0, .3, 0, .42, .75); } }
  // ---- totem: lâmina cinza com a lateral avermelhada, as duas da mesma altura
  { const [x, z, lx, lz] = E.totem, f = frameAt(x, z, Math.atan2(lx - x, lz - z), base + .15), H = 3.9, W = 1.02, D = .26;
    kit.box('#8d9092', f, 0, .08, 0, W + .5, .16, D + .3); kit.box(GREY, f, -.1, H / 2, 0, W, H, D); kit.box(TERRACOTTA, f, W / 2 - .02, H / 2, 0, .16, H, D + .02);
    for (const s of [-1, 1]) { const P = (u, y) => { const p = toWorld(f, u * s - .1, s * (D / 2 + .012)); return [p[0], f.y + y, p[1]]; }; kit.signCorners('chegada', paintChegada, [P(-W / 2, .02), P(W / 2, .02), P(W / 2, H), P(-W / 2, H)], cellOf('totem')); }
    solid(rectRing(f, -W / 2 - .1, -D / 2, W / 2 + .14, D / 2), f.y + H + .2, 'totem-esquina'); }
  // ---- totem de tela vertical no meio do gramado, sem nada perto
  if (E.painel) out.painel = buildPainel(kit, E.painel, { level, out });
  // ---- grade verde-escura sobre mureta branca em volta da curva da pista, com passagem no largo
  { const ring = T.oval(T.rOut + .75, 60), y0 = T.groundLevel, inside = (p) => pointInPolygon(p[0], p[1], [E.limpa]) || (p[0] < -196 && p[0] > -262 && p[1] < 0 && T.radiusAt(p[0], p[1]) > T.rOut);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.25));
      for (let k = 0; k < n; k++) {
        const p = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], q = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if (!inside(m) || Math.hypot(m[0] - E.portao[0], m[1] - E.portao[1]) < 1.7 || m[0] > E.portao[0] + 9) continue;
        kit.wall(LOW_WALL, p, q, .22, y0 - .4, y0 + .34, y0 - .4, y0 + .34); for (const h of [.46, 1.38]) kit.rail(FENCE, [p[0], y0 + h, p[1]], [q[0], y0 + h, q[1]], .024);
        for (let s = 0; s < 9; s++) { const t = (s + .5) / 9, x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t, ux = (q[0] - p[0]) / (L / n) * .016, uz = (q[1] - p[1]) / (L / n) * .016; kit.quad(FENCE, [x - ux, y0 + .34, z - uz], [x + ux, y0 + .34, z + uz], [x + ux, y0 + 1.5, z + uz], [x - ux, y0 + 1.5, z - uz]); }
        kit.box(FENCE, frameAt(p[0], p[1], yawOf(q[0] - p[0], q[1] - p[1]), y0), 0, .95, 0, .07, 1.25, .07);
        const nx = -(q[1] - p[1]) / (L / n) * .12, nz = (q[0] - p[0]) / (L / n) * .12; solid([[p[0] - nx, p[1] - nz], [q[0] - nx, q[1] - nz], [q[0] + nx, q[1] + nz], [p[0] + nx, p[1] + nz]], y0 + 1.5, 'grade-pista');
      }
    } }
  // ---- postes brancos de braço curvo da rua interna
  for (const [x, z] of E.postes || []) {
    const s = nearestStreet(roads, x, z, 16), y = level(x, z); if (!s) continue;
    const f = frameAt(x, z, yawOf(s.x - x, s.z - z), y); kit.cylinder('#d9dad6', f, 0, 3.4, 0, .1, 6.8, 'y', 8, .07);
    for (const [a, b] of [[[0, 6.8, 0], [.35, 7.7, 0]], [[.35, 7.7, 0], [1.1, 8.25, 0]], [[1.1, 8.25, 0], [2, 8.35, 0]]]) kit.tube('#d9dad6', f, a, b, .05, 6);
    kit.box('#c4c7c6', f, 2.3, 8.33, 0, .7, .12, .26); solid(rectRing(f, -.12, -.12, .12, .12), y + 7, 'poste-esquina');
  }
  // ---- árvores do gramado nos lugares medidos: copas altas, para o campo aparecer por baixo
  out.exclusions.push({ kind: 'gramado-esquina', rings: [E.limpa] });
  const tree = (x, z, copa, tronco, v, forma, moita, vaso) => out.trees.push({ x, z, s: 1.5, r: rnd() * 6.3, v, pink: false, copa, tronco, forma, moita, vaso });
  C.gramadoAberto = (x, z) => pointInPolygon(x, z, [E.limpa]) && !pointInPolygon(x, z, [E.praca]) && (T.radiusAt(x, z) > T.rOut + 1 || T.radiusAt(x, z) < T.rIn - .5);
  for (const [x, z, copa, tronco, v, forma, vaso] of E.arvores) tree(x, z, copa, tronco, v, forma, false, !!vaso);
  // ---- encosta da ladeira: forração alta de folhas do pé da calçada para cima, no lugar do barranco liso
  { const xs = E.mata.map((p) => p[0]), zs = E.mata.map((p) => p[1]), step = 1.5, ok = (x, z) => { const d = street(x, z); return d > 2.9 && d < 17 && pointInPolygon(x, z, [E.mata]) && C.inRegion?.(x, z, .6) !== false && !C.insideSolid?.(x, z, .8) && !C.detailOccupied?.(x, z) && !onFloor(x, z, .5); };
    for (let x = Math.min(...xs); x < Math.max(...xs); x += step) for (let z = Math.min(...zs); z < Math.max(...zs); z += step) {
      if (!ok(x, z) || !ok(x + step, z) || !ok(x, z + step) || !ok(x + step, z + step)) continue;
      const at = (a, b) => [a, ground(a, b) + .12 + .22 * Math.abs(Math.sin(a * 1.3) * Math.cos(b * 1.7)), b];
      kit.quad('mato', at(x, z), at(x + step, z), at(x + step, z + step), at(x, z + step), [0, 1, 0]);
    } }
  // ---- ladeira: sub-bosque fechado até a beira da calçada, com palmeiras e copas altas atrás
  { const xs = E.mata.map((p) => p[0]), zs = E.mata.map((p) => p[1]), step = 3.1;
    for (let x = Math.min(...xs); x < Math.max(...xs); x += step) for (let z = Math.min(...zs); z < Math.max(...zs); z += step) {
      const p = [x + (rnd() - .5) * 2.6, z + (rnd() - .5) * 2.6], d = street(...p);
      if (!pointInPolygon(p[0], p[1], [E.mata]) || d < 3.7 || C.inRegion?.(...p, .6) === false || C.insideSolid?.(...p, 1.5) || C.detailOccupied?.(...p) || onFloor(...p)) continue;
      // três andares: moitas no chão, arvoretas de copa baixa que tapam os troncos e, por cima, as copas altas
      const edge = d < 9, k = rnd();
      if (k < (edge ? .62 : .42)) tree(...p, 1.3 + rnd() * 1.2, .05, rnd(), .8 + rnd() * .55, true);
      else if (k < (edge ? .9 : .82)) tree(...p, 1.9 + rnd() * 1.3, .9 + rnd() * 2.6, rnd(), 1 + rnd() * .5, true);
      else if (k < .92) out.palms.push({ x: p[0], z: p[1], h: 2.6 + rnd() * 4.5, r: rnd() * 6 });
      else tree(...p, 4 + rnd() * 1.4, 8.5 + rnd() * 3.5, rnd(), .7 + rnd() * .2, false, true);
    } }
  return out;
}
