import * as THREE from 'three';
import { distToSegment } from '../shared/geo.js';
import { toWorld } from './landmark-kit.js';

// Entradas refeitas com as fotos do chão feitas DENTRO da matriz e publicadas no Google Maps:
//  - CTI: foto 360 no calçamento em frente (mar/2019): via de paver com borda de tijolo, jardim,
//    letreiro no bloco reto e a esplanada clara sob a marquise em asa (a marquise é do modelo, predios.py);
//  - Museu: foto da frente (mai/2023): patamar com degraus, canteiro de pedra com palmeira, busto e canhões;
//  - Prédio Cristo: a vela de alvenaria laranja com o versículo e a imagem do Cristo (posição aproximada).

const GRASS = '#5d9440', CONCRETE = '#d0ccc2', HEDGE = '#3f7d3a', HEDGE_DARK = '#2f6130', SHRUB = '#5b8f3a', CURB = '#d8d4c9', BRICK = '#a8584a', STEEL = '#aeb6b9', STONE = '#8d887d', BRONZE = '#a8894a', IRON = '#23272a', ORANGE = '#d9623c', WHITE = '#f1efe8';
const ROAD = .24;

const CTI = {
  via: 'way/549773534', de: [172.5, -91.3], meia: 3.9,
  // eixo medido na vista de topo, onde o do OSM encosta no jardim da locomotiva
  eixo: [[[186.4, -79.1], [187.3, -80.3]], [[190.6, -74.3], [192, -76.1]]],
  // muro da fachada reta, onde fica o letreiro, e o tambor
  parede: [[175, -97], [180.3, -108.2]], tambor: [187, -122.5, 15.9],
  // jardim plano entre a via e o prédio, e a esplanada clara sob a marquise
  jardim: [[206, -108], [206.5, -92], [204, -79], [200, -71.6], [195.3, -78.4], [190.2, -83.3], [182.2, -89], [176, -93.8], [175.3, -97]],
  esplanada: [[190.2, -103.6], [193.6, -103.9], [198, -102.2], [203.2, -97], [203.4, -85], [200.4, -76.5], [196.4, -77.6], [191.8, -84], [189.9, -92]],
  balizadores: [[197.2, -90.6], [199.1, -88.6], [200.9, -86.4], [202.4, -84]], palmeiras: [[204.6, -99, 6.5], [205.8, -94, 7.5], [205.4, -88.5, 6], [204.8, -82.5, 7]],
};

/** Antes das vias: o trecho em frente ao CTI vira calçamento próprio (sem malha de asfalto nem calçada). */
export function prepareEntradas(world, C) {
  for (const id of ['b0', 'b31']) { const b = C.buildings.find((q) => q.planId === id); if (b) b.referenceAccess = true; }
  const road = world?.roads.find((r) => r.id === CTI.via), at = road ? road.pts.findIndex((p) => Math.hypot(p[0] - CTI.de[0], p[1] - CTI.de[1]) < 2) : -1;
  if (at < 1) return;
  const tail = { ...road, id: `${road.id}/paver`, w: CTI.meia * 2, hidden: true, sidewalkSide: 2, pts: road.pts.slice(at).map((p) => { const fix = CTI.eixo.find(([a]) => Math.hypot(p[0] - a[0], p[1] - a[1]) < 1.5); return fix ? fix[1] : p; }) };
  road.pts = road.pts.slice(0, at + 1);
  world.roads.push(tail); C.ctiPaver = tail;
}

export function buildEntradas(kit, C, { ground, terrain, roads }) {
  const solids = [], surfaces = [], exclusions = [], entrances = [], palms = [], trees = [];
  const surface = (ring, y) => surfaces.push({ rings: [ring], y });
  /** polígono qualquer no nível y, com a saia até o chão; pisável */
  const slab = (color, ring, y, { skirt = CURB, walk = true } = {}) => {
    for (const t of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), [])) { const q = t.map((i) => ring[i]); kit.tri(color, ...q.map((p) => [p[0], y, p[1]]), [0, 1, 0]); if (walk) surface(q, y); }
    if (skirt) ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; const low = (p) => Math.min(ground(...p), y) - .3; kit.quad(skirt, [a[0], y, a[1]], [b[0], y, b[1]], [b[0], low(b), b[1]], [a[0], low(a), a[1]]); });
  };
  /** cerca viva baixa ao longo de uma linha, em blocos de tons alternados */
  const hedge = (line, y, height, width, tones = [HEDGE, HEDGE_DARK], solid = true) => {
    let k = 0;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.3)), m = [-(b[1] - a[1]) / L * width / 2, (b[0] - a[0]) / L * width / 2], at = (t, s) => [a[0] + (b[0] - a[0]) * t + m[0] * s, a[1] + (b[1] - a[1]) * t + m[1] * s];
      for (let j = 0; j < n; j++, k++) { const ring = [at(j / n, -1), at((j + 1) / n, -1), at((j + 1) / n, 1), at(j / n, 1)]; kit.prism(tones[k % tones.length], ring, y - .1, y + height * (.88 + (k * 7 % 5) * .05)); if (solid && height > .5) solids.push({ rings: [ring], top: y + height, kind: 'sebe' }); }
    }
  };

  // ======== CTI
  const cti = C.buildings.find((b) => b.planId === 'b0'), via = C.ctiPaver;
  if (cti && via) {
    const level = (x, z) => (terrain.roadHeightAt ? terrain.roadHeightAt(via, x, z) : ground(x, z)) + ROAD, Y = level(...via.pts[1]) + .3, half = CTI.meia;
    // ---- via de paver com borda de tijolo e guia clara dos dois lados
    const pts = []; via.pts.forEach((p, i) => { if (!i) return pts.push(p); const a = via.pts[i - 1], L = Math.hypot(p[0] - a[0], p[1] - a[1]), n = Math.ceil(L / 1.6); for (let k = 1; k <= n; k++) pts.push([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]); });
    const street = roads.find((r) => r !== via && !r.hidden && r.pts.some((p) => Math.hypot(p[0] - via.pts.at(-1)[0], p[1] - via.pts.at(-1)[1]) < .5));
    const inStreet = (x, z) => street && street.pts.some((p, i) => i && distToSegment(x, z, ...street.pts[i - 1], ...p).d < street.w / 2 + .1);
    const normal = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; });
    const width = (i) => half * Math.min(1, .62 + i * .1);   // (alarga da via de trás para o calçamento)
    const node = (i, o, lift) => { const x = pts[i][0] + normal[i][0] * o, z = pts[i][1] + normal[i][1] * o; return [x, level(x, z) + lift, z]; };
    for (let i = 1; i < pts.length; i++) {
      if (inStreet(...pts[i])) break;
      const w0 = width(i - 1), w1 = width(i);
      for (const [u, v] of [[-1, 0], [0, 1]]) { const q = [node(i - 1, u * w0, .01), node(i, u * w1, .01), node(i, v * w1, .01), node(i - 1, v * w0, .01)]; kit.quad('paver', ...q, [0, 1, 0]); surface(q.map((p) => [p[0], p[2]]), Math.max(...q.map((p) => p[1]))); }
      for (const s of [-1, 1]) {
        kit.quad(BRICK, node(i - 1, s * (w0 - .55), .035), node(i, s * (w1 - .55), .035), node(i, s * w1, .035), node(i - 1, s * w0, .035), [0, 1, 0]);
        const a = node(i - 1, s * (w0 + .09), 0), b = node(i, s * (w1 + .09), 0); kit.wall(CURB, [a[0], a[2]], [b[0], b[2]], .18, a[1] - .5, a[1] + .14, b[1] - .5, b[1] + .14);
      }
    }
    // ---- jardim, esplanada e a sebe que acompanha a via
    const [tx, tz, tr] = CTI.tambor, arc = Array.from({ length: 11 }, (_, k) => { const a = (113 - 95 * k / 10) * Math.PI / 180; return [tx + Math.cos(a) * tr, tz + Math.sin(a) * tr]; });
    slab(GRASS, [CTI.parede[1], ...arc, ...CTI.jardim], Y);
    slab(CONCRETE, CTI.esplanada, Y + .04, { skirt: null });
    hedge([[177.3, -93.7], [183.2, -89.4], [190, -84.4]], Y, .42, 1.5, [SHRUB, HEDGE, '#4a8a3f']);
    hedge([[177, -95.6], [183.6, -90.8], [189, -86.8]], Y, .6, 1.1);
    hedge([[196.2, -78.6], [199.4, -74]], Y, .42, 1.4, [SHRUB, HEDGE]);
    hedge([[204.8, -104], [205.2, -92], [203.6, -80]], Y, .75, 1.1);
    // moita alta ao pé do bloco reto e o canteiro redondo junto ao pilar
    for (let k = 0; k < 9; k++) { const t = .06 + k * .11, [a, b] = CTI.parede, x = a[0] + (b[0] - a[0]) * t + 1.3, z = a[1] + (b[1] - a[1]) * t + .55; kit.sphere(k % 2 ? SHRUB : HEDGE, { x, y: Y, z, yaw: k }, 0, .55 + (k % 3) * .12, 0, .85, .95); }
    { const ring = Array.from({ length: 16 }, (_, i) => [190.4 + Math.cos(i * Math.PI / 8) * 1.7, -98.4 + Math.sin(i * Math.PI / 8) * 2.6]); kit.prism(CURB, ring, Y - .1, Y + .2); kit.prism(HEDGE, ring.map(([x, z]) => [190.4 + (x - 190.4) * .85, -98.4 + (z + 98.4) * .85]), Y + .1, Y + .5); }
    for (const [x, z] of CTI.balizadores) { kit.cylinder(STEEL, { x, y: Y, z, yaw: 0 }, 0, .42, 0, .17, .8, 'y', 12); solids.push({ rings: [[[x - .17, z - .17], [x + .17, z - .17], [x + .17, z + .17], [x - .17, z + .17]]], top: Y + .85, kind: 'balizador' }); }
    for (const [x, z, h] of CTI.palmeiras) palms.push({ x, z, h, r: x % 6 });
    // ---- letreiro (só o nome, em letras pretas) no bloco reto
    { const [a, b] = CTI.parede, L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], out = [-d[1], d[0]], at = (t, y) => [a[0] + d[0] * t + out[0] * .12, y, a[1] + d[1] * t + out[1] * .12];
      const y0 = Y + 8, y1 = Y + 9.75, t0 = L * .555 - 2.7, t1 = L * .555 + 2.7;
      kit.signCorners('cti-nome', (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#1d2124'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${Math.round(h * .42)}px Arial`; g.fillText('TECNOLOGIA', w / 2, h * .27, w * .8); g.fillText('DA INFORMAÇÃO', w / 2, h * .75, w * .98); }, [at(t0, y0), at(t1, y0), at(t1, y1), at(t0, y1)], { size: [768, 250], lit: true }); }
    exclusions.push({ kind: 'cti-jardim', rings: [[CTI.parede[1], [187, -105], [203.8, -106], [204, -79], [199, -69], [190, -71], [182, -80], [169, -90], [172, -97]]] });
    entrances.push({ name: cti.name, x: 193.8, z: -86, yaw: Math.atan2(0, 1), frontage: { x: 192.2, z: -103.4, nx: .08, nz: .997, dx: -.997, dz: .08, L: 14, clearance: 26 } });
  }

  // ======== Museu: patamar e degraus da porta em arco. `u` ao longo da fachada, da porta para o busto (de leste
  // para oeste: quem chega vê a porta à esquerda, como na foto), `v` para fora (norte)
  const museu = C.buildings.find((b) => b.planId === 'b31');
  if (museu) {
    const r = 12 * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), at = (u, v) => [110.5 + (45 - u) * c + (1 + v) * s, -108.5 + (45 - u) * s - (1 + v) * c], rect = (u0, u1, v0, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
    const base = Math.max(...[[16, 3], [20, 4], [27, 3]].map((p) => ground(...at(...p)))), F = 49.77, rise = Math.max(.12, F - base), steps = Math.max(2, Math.round(rise / .16)), dh = rise / steps;
    const plate = (color, ring, y) => { kit.prism(color, ring, Math.min(...ring.map((p) => ground(...p))) - .3, y); surface(ring, y); };
    plate('#aaa59a', rect(15.6, 29.4, .02, 2.3), F);
    for (let k = 1; k < steps; k++) plate(k % 2 ? '#9c978c' : '#a5a095', rect(15.6, 20.6, 2.3 + (k - 1) * .34, 2.3 + k * .34), F - k * dh);
    for (const u of [15.7, 20.5]) { const p = [at(u, .3), at(u, 2.2), at(u, 2.3 + steps * .34)], y = [F, F, base]; for (let i = 1; i < 3; i++) for (const h of [.5, .95]) kit.rail(STEEL, [p[i - 1][0], y[i - 1] + h, p[i - 1][1]], [p[i][0], y[i] + h, p[i][1]], .03); p.forEach((q, i) => kit.rail(STEEL, [q[0], y[i], q[1]], [q[0], y[i] + .95, q[1]], .03)); }
    // canteiro de pedra com a palmeira em touceira
    const bed = rect(21, 23.6, 1.1, 2.9); kit.prism(STONE, bed, Math.min(...bed.map((p) => ground(...p))) - .3, F + .6); solids.push({ rings: [bed], top: F + .6, kind: 'canteiro-museu' });
    const [px, pz] = at(22.3, 2);
    for (let k = 0; k < 6; k++) { const a = k * 1.05, bx = px + Math.cos(a) * .35, bz = pz + Math.sin(a) * .35, hx = px + Math.cos(a) * 1.1, hz = pz + Math.sin(a) * 1.1, h = 2.4 + (k % 3) * .5; kit.rail('#8a9a5a', [bx, F + .5, bz], [hx, F + h, hz], .06);
      for (let j = 0; j < 6; j++) { const q = a + (j - 2.5) * .55, tip = [hx + Math.cos(q) * 1.5, F + h + .15 - (j % 2) * .35, hz + Math.sin(q) * 1.5], mid = [hx + Math.cos(q) * .75, F + h + .65, hz + Math.sin(q) * .75], w = [-Math.sin(q) * .24, 0, Math.cos(q) * .24]; const P = (p, m) => [p[0] + w[0] * m, p[1], p[2] + w[2] * m]; kit.quad(j % 2 ? '#4f9040' : '#5fa04a', P([hx, F + h, hz], .3), P(mid, 1), P(mid, -1), P([hx, F + h, hz], -.3)); kit.tri(j % 2 ? '#4f9040' : '#5fa04a', P(mid, 1), tip, P(mid, -1)); } }
    // busto dourado no pedestal de pedra, entre dois canhõezinhos
    const [bx, bz] = at(25.6, 1.4), b = { x: bx, y: F, z: bz, yaw: -r };
    kit.box('#b39b7c', b, 0, .75, 0, .6, 1.5, .6); kit.box('#2e2f31', b, 0, .85, -.31, .34, .26, .02); kit.box(BRONZE, b, 0, 1.6, 0, .56, .24, .3); kit.sphere(BRONZE, b, 0, 1.95, 0, .19, 1.3);
    solids.push({ rings: [rect(25.3, 25.9, 1.1, 1.7)], top: F + 2.2, kind: 'busto-museu' });
    for (const u of [24.2, 27]) { const [x, z] = at(u, 1.5), q = { x, y: F, z, yaw: -r }; kit.box('#4b3526', q, 0, .2, 0, .34, .24, .7); kit.cylinder(IRON, q, 0, .42, -.12, .1, .85, 'z', 10); for (const w of [-.2, .2]) for (const d of [-.22, .22]) kit.cylinder(IRON, q, w, .12, d, .12, .05, 'x', 10); }
    exclusions.push({ kind: 'museu', rings: [rect(14.5, 30, -.2, 7)] });
    const [ex, ez] = at(18.2, 7), [dx, dz] = at(18.2, 0); entrances.push({ name: museu.name, x: ex, z: ez, yaw: Math.atan2(ex - dx, ez - dz), frontage: { x: dx, z: dz, nx: s, nz: -c, dx: c, dz: s, L: 14, clearance: 8 } });
  }

  // ======== Marfim: pátio de asfalto com vagas em frente à marquise
  const marfim = C.buildings.find((b) => b.planId === 'b16');
  if (marfim) {
    const a = [240, -162], b = [247, -181], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], at = (t, v) => [a[0] + d[0] * t + d[1] * v, a[1] + d[1] * t - d[0] * v], node = (t, v, lift) => { const [x, z] = at(t, v); return [x, ground(x, z) + lift, z]; };
    for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { const t0 = .6 + i * 2.35, t1 = t0 + 2.35, v0 = 3.8 + j * 1.6, v1 = v0 + 1.6; kit.quad('asphalt-ground', node(t0, v0, .05), node(t1, v0, .05), node(t1, v1, .05), node(t0, v1, .05), [0, 1, 0]); }
    for (let i = 0; i <= 5; i++) { const t = 1 + i * 2.6; kit.quad('#d9a92b', node(t, 3.9, .07), node(t + .12, 3.9, .07), node(t + .12, 8.3, .07), node(t, 8.3, .07), [0, 1, 0]); }
  }

  // ======== UniBrad: o nome no vidro espelhado, ao lado da porta (só o nome)
  const uni = C.buildings.find((b) => b.planId === 'b25'), base = uni && terrain.platformFor?.(uni);
  if (base) {
    const a = [256, -121], b = [225, -137], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], at = (t, y) => [a[0] + d[0] * t - d[1] * -.09 * -1, base.height + y, a[1] + d[1] * t + d[0] * -.09];
    kit.signCorners('unibrad-nome', (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f4f5f5'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(h * .8)}px Arial`; g.fillText('unibrad', w / 2, h / 2); }, [at(12.4, 3.5), at(8, 3.5), at(8, 4.8), at(12.4, 4.8)], { size: [512, 134], lit: true });
  }

  // ======== Prédio Cristo: vela laranja, imagem do Cristo e banco. A foto não dá a posição: gramado livre ao lado do bloco menor
  { const spots = []; for (const radius of [8, 12, 16, 20, 24]) for (let a = 0; a < 16; a++) spots.push([-4 + Math.cos(a * Math.PI / 8) * radius, -262 + Math.sin(a * Math.PI / 8) * radius]);
    const free = ([x, z]) => (C.inRegion?.(x, z, 5) ?? true) && !C.insideSolid?.(x, z, 5) && (C.RI?.clearance(x, z).d ?? 9) > 6, spot = spots.find(free);
    if (spot) {
      const [x, z] = spot, y = ground(x, z), f = { x, y, z, yaw: .55 }, P = (a, b, h) => { const [wx, wz] = toWorld(f, a, b); return [wx, y + h, wz]; };
      // triângulo alto de um lado, 16 cm de espessura, com a sebe de capim no pé
      const tri = [[-3.4, 4.1], [4.2, .2], [-1.9, -.2]];
      for (const d of [-.09, .09]) kit.tri(ORANGE, ...tri.map(([a, h]) => P(a, d, h)), null);
      tri.forEach(([a, h], i) => { const [a2, h2] = tri[(i + 1) % 3]; kit.quad('#c4532f', P(a, -.09, h), P(a2, -.09, h2), P(a2, .09, h2), P(a, .09, h)); });
      kit.signCorners('cristo-versiculo', (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#2b2320'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(h * .2)}px Arial`; ['EU SOU A LUZ DO MUNDO.', 'QUEM ME SEGUE NÃO ANDARÁ', 'EM TREVAS. JOÃO 8, 12'].forEach((t, i) => g.fillText(t, 6, h * (.2 + i * .3), w - 12)); }, [P(-2.05, .11, 1.05), P(.65, .11, 1.05), P(.65, .11, 1.8), P(-2.05, .11, 1.8)], { size: [512, 142], lit: true });
      for (let k = 0; k < 12; k++) kit.sphere(k % 2 ? SHRUB : HEDGE_DARK, f, -2.6 + k * .58, .3, k % 3 * .16 + .25, .42, 1.15);
      kit.box(WHITE, f, -.6, .5, 2.6, 3.2, .12, .5); for (const a of [-1.7, .5]) kit.box(CONCRETE, f, a, -.05, 2.6, .45, 1, .4);
      // imagem de braços abertos num pedestal
      kit.box(CONCRETE, f, -5.4, .4, -1.2, 1.2, 2.8, 1.2); kit.cylinder(WHITE, f, -5.4, 2.75, -1.2, .42, 1.9, 'y', 10, .26); kit.sphere(WHITE, f, -5.4, 4.05, -1.2, .2, 1.25); kit.box(WHITE, f, -5.4, 3.5, -1.2, 2.1, .24, .26);
      solids.push({ rings: [[toWorld(f, -6, -1.8), toWorld(f, -4.8, -1.8), toWorld(f, -4.8, -.6), toWorld(f, -6, -.6)]], top: y + 4.3, kind: 'imagem-cristo' }, { rings: [[toWorld(f, -3.4, -.15), toWorld(f, 4.2, -.15), toWorld(f, 4.2, .9), toWorld(f, -3.4, .9)]], top: y + 2.2, kind: 'vela-cristo' });
      exclusions.push({ kind: 'cristo', rings: [[toWorld(f, -7, -3), toWorld(f, 5.5, -3), toWorld(f, 5.5, 8), toWorld(f, -7, 8)]] });
      C.cristo = { x, z, yaw: f.yaw };
    } }
  return { solids, surfaces, exclusions, entrances, palms, trees };
}

