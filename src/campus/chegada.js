import { pointInPolygon } from '../shared/geo.js';
import { mulberry32 } from '../shared/rng.js';
import { paintChegada, cellOf } from './esquina.js';
import { alongOf } from './portaria.js';
import { frameAt, toWorld, rectRing, yawOf } from './landmark-kit.js';

// Chegada pela Portaria Bussocaba: o que se vê da R. Aurora Soares Barbosa, onde os jogadores
// nascem. Do lado do campus, passeio de concreto, motos, quiosque vermelho e a frente da Agência; do
// outro, a defensa, o gramado, o Ribeirão Bussocaba no canal de concreto e as duas torres do fundo.
// Posições medidas no Street View (jul/2017 a fev/2024) e em vistas de topo do Google Earth; nenhuma
// imagem entra no jogo. Fluxo: prepareChegada (planta) -> buildChegada (malhas) -> ajustaCopas.

const WHITE = '#f4f3ef', STEEL = '#a9adae', DARK = '#2a2d30', KIOSK = '#b3303a', CHANNEL = '#8b8272', CHANNEL_DARK = '#4a443b', GUTTER = '#b9b4a8';
const WALK = .41, STREET = .24;
const SPAN = [-85, 150];   // trecho tratado da rua, em metros a partir da boca (+ para o sudoeste)

/** referencial da rua: `at(u, o)`; u ao longo do eixo (+ para o sudoeste), o para o lado do campus */
function streetFrame(P) {
  const road = P.rua, pts = road.pts, run = [0];
  for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const zero = alongOf(road, ...P.at(8, -16)), sign = alongOf(road, ...P.at(-12, -9)) > zero ? 1 : -1, campus = -(road.campusSide || 1);
  const at = (u, o) => {
    const d = Math.max(0, Math.min(run.at(-1), zero + u * sign)); let i = 1; while (i < run.length - 1 && run[i] < d) i++;
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = run[i] - run[i - 1] || 1, t = (d - run[i - 1]) / L, dx = (bx - ax) / L, dz = (bz - az) / L;
    return [ax + (bx - ax) * t + dz * campus * o, az + (bz - az) * t - dx * campus * o];
  };
  return { road, at, half: road.w / 2, u: (x, z) => (alongOf(road, x, z) - zero) * sign };
}

/** Banca da calçada: paralela à GUIA (não à portaria), com `livre` metros de passeio na frente toda. +z local = rua. */
function bancaFrame(P, S) {
  const { s, livre, L, D } = P.quiosque, u = S.u(...P.at(s, -5)), a = S.at(u - L / 2, S.half), b = S.at(u + L / 2, S.half), n = S.at(u, S.half + 1), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], f = frameAt(0, 0, yawOf(...d)), z = toWorld(f, 0, 1);
  if (z[0] * (n[0] - m[0]) + z[1] * (n[1] - m[1]) > 0) { d = [-d[0], -d[1]]; f = frameAt(0, 0, yawOf(...d)); z = toWorld(f, 0, 1); }
  // a guia faz uma curva leve ali: a frente parte do ponto dela que mais avança para o campus
  let kerb = 0; for (let k = -L / 2; k <= L / 2; k += .5) { const p = S.at(u + k, S.half); kerb = Math.max(kerb, -((p[0] - m[0]) * z[0] + (p[1] - m[1]) * z[1])); }
  const o = kerb + livre + D / 2;
  return { u, L, D, f: frameAt(m[0] - z[0] * o, m[1] - z[1] * o, f.yaw) };
}

/** Planta: gramado e canal do outro lado da rua, sem calçada ali, e a frente da Agência fora do muro. */
export function prepareChegada(C, world) {
  const P = (C.portarias || []).find((p) => p.ruaReal && p.rua?.widened);
  if (!P || !world) return null;
  const S = streetFrame(P), line = (o, u0, u1, step = 5) => { const out = []; for (let u = u0; u <= u1; u += step) out.push(S.at(u, o)); return out; };
  S.road.plainKerb = true;   // (guia de concreto lisa na rua; a bicolor é das vias internas)
  const avenue = world.roads.find((r) => r.id === 'way/662732204'), creeks = world.waterways.filter((w) => /Bussocaba/.test(w.tags?.name || ''));
  for (const w of creeks) w.channel = true;
  const area = (kind, ring, extra) => world.areas.push({ id: 'cdd/chegada', tags: {}, kind, rings: [ring], ...extra });
  if (avenue) {
    // faixa entre a rua e a avenida da outra margem, e o terreno das torres depois dela
    const [a, b] = [S.at(SPAN[0], 0), S.at(SPAN[1], 0)], near = (p) => avenue.pts.reduce((m, q, i) => Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(avenue.pts[m][0] - p[0], avenue.pts[m][1] - p[1]) ? i : m, 0);
    const i0 = near(a), i1 = near(b), far = avenue.pts.slice(Math.min(i0, i1), Math.max(i0, i1) + 1); if (i0 < i1) far.reverse();
    area('grass', [...line(-S.half - .4, ...SPAN), ...far]);
    area('grass', [...line(-S.half - .9, ...SPAN), ...line(-S.half - 4, ...SPAN).reverse()], { over: true });   // (por cima da calçada pintada)
    area('grass', [...far, [far.at(-1)[0] - 60, far.at(-1)[1] - 30], [far[0][0] - 80, far[0][1] - 60]]);
  }
  for (let u = SPAN[0]; u < SPAN[1]; u += 5) (world.sidewalkVoids ||= []).push([S.at(u - 1.4, -S.half + .05), S.at(u + 6.4, -S.half + .05), S.at(u + 6.4, -S.half - 3.4), S.at(u - 1.4, -S.half - 3.4)]);
  // a Agência dá direto para a rua: o muro só volta depois dela (os lados do recorte correm por dentro do prédio)
  if (P.frenteAgencia) {
    const ring = P.frenteAgencia.map(([s, v]) => P.at(s, v));
    (C.wallCutouts ||= []).push(ring); (world.boundaryOpenings ||= []).push(ring);
    area('deck', P.largoAgencia.map(([s, v]) => P.at(s, v)), { color: '#aeaaa1', plain: true });
  }
  if (P.recuoMuro) { const ring = P.recuoMuro.map(([s, v]) => P.at(s, v)); (C.wallCutouts ||= []).push(ring); (world.boundaryOpenings ||= []).push(ring); }   // o muro branco recua em relação ao passeio
  if (P.quiosque) {
    const K = S.quiosque = bancaFrame(P, S), side = (x, o) => toWorld(K.f, x, o);
    // o muro contorna a banca por trás: ela fica encaixada nele e a calçada inteira passa livre na frente
    const ring = [side(-K.L / 2, K.D / 2 + 2.2), side(K.L / 2, K.D / 2 + 2.2), side(K.L / 2, -K.D / 2 - .12), side(-K.L / 2, -K.D / 2 - .12)]; (C.wallCutouts ||= []).push(ring); (world.boundaryOpenings ||= []).push(ring);
    S.road.poleAnchor = S.at(K.u + K.L / 2 + 5, 0); S.road.poleCross = true;   // (nenhum poste na frente dela)
  }
  return (C.chegada = { P, S, creeks });
}

/** perfil [x, y] extrudado na largura `w`, com as bordas chanfradas: carenagem, banco e para-lama das motos */
function shell(kit, f, color, profile, w, bevel = .86) {
  const n = profile.length, c = profile.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
  const at = (x, y, z) => { const p = toWorld(f, x, z); return [p[0], f.y + y, p[1]]; }, dir = (x, z) => { const o = toWorld(f, 0, 0), p = toWorld(f, x, z); return [p[0] - o[0], 0, p[1] - o[1]]; };
  const inner = profile.map(([x, y]) => [c[0] + (x - c[0]) * bevel, c[1] + (y - c[1]) * bevel]), z0 = w / 2, z1 = w / 2 * .66;
  for (let i = 0; i < n; i++) {
    const a = profile[i], b = profile[(i + 1) % n], ia = inner[i], ib = inner[(i + 1) % n], m = dir((a[0] + b[0]) / 2 - c[0], 0); m[1] = (a[1] + b[1]) / 2 - c[1];
    kit.quad(color, at(...a, -z1), at(...b, -z1), at(...b, z1), at(...a, z1), m);
    for (const s of [-1, 1]) { const side = dir(0, s); kit.quad(color, at(...a, z1 * s), at(...b, z1 * s), at(...ib, z0 * s), at(...ia, z0 * s), [m[0] + side[0], m[1], m[2] + side[2]]); kit.tri(color, at(...c, z0 * s), at(...ia, z0 * s), at(...ib, z0 * s), side); }
  }
}

/** motocicleta de rua parada, de frente para +x; `bag`: baú quadrado de entrega, sem marca */
function motorcycle(kit, f, tint, bag) {
  const BLACK = '#1b1c1e', METAL = '#8d9193';
  for (const x of [-.64, .68]) { kit.cylinder(BLACK, f, x, .31, 0, .31, .12, 'z', 16); kit.cylinder(METAL, f, x, .31, 0, .21, .125, 'z', 12); kit.cylinder(BLACK, f, x, .31, 0, .17, .13, 'z', 12); kit.cylinder(METAL, f, x, .31, 0, .06, .16, 'z', 8); }
  // quadro, motor, escape e balança
  for (const s of [-1, 1]) { kit.tube(BLACK, f, [-.64, .31, .1 * s], [-.12, .44, .1 * s], .03); kit.tube(METAL, f, [.68, .31, .1 * s], [.42, 1.02, .09 * s], .028); kit.tube(BLACK, f, [-.55, .42, .11 * s], [-.42, .8, .11 * s], .022); }
  kit.tube(BLACK, f, [.42, .92, 0], [.2, .3, 0], .035); kit.tube(BLACK, f, [.2, .3, 0], [-.2, .28, 0], .035);
  shell(kit, f, '#4a4d50', [[-.2, .28], [.2, .26], [.26, .46], [.12, .66], [-.12, .64], [-.24, .46]], .26);
  kit.tube(METAL, f, [.18, .36, .13], [-.1, .24, .15], .025); kit.tube(METAL, f, [-.1, .24, .15], [-.8, .4, .16], .042);
  // tanque, laterais, banco e rabeta
  shell(kit, f, tint, [[-.12, .74], [.3, .7], [.42, .88], [.34, 1.02], [.1, 1.04], [-.12, .9]], .3);
  shell(kit, f, tint, [[-.5, .62], [-.1, .56], [-.08, .78], [-.52, .8]], .22);
  shell(kit, f, BLACK, [[-.78, .86], [-.5, .78], [-.08, .78], [-.06, .9], [-.42, .88], [-.8, .96]], .27);
  shell(kit, f, tint, [[-.92, .82], [-.5, .74], [-.5, .84], [-.9, .94]], .18);
  kit.box('#a3202a', f, -.94, .86, 0, .03, .07, .13);
  // para-lamas, farol, guidão e retrovisores
  shell(kit, f, tint, [[.4, .6], [.56, .7], [.78, .7], [.96, .56], [.9, .54], [.76, .64], [.58, .64], [.44, .55]], .15, 1);
  shell(kit, f, BLACK, [[-.96, .5], [-.86, .66], [-.6, .7], [-.6, .65], [-.82, .6], [-.9, .48]], .15, 1);
  shell(kit, f, tint, [[.42, .9], [.58, .92], [.56, 1.1], [.4, 1.16]], .24); kit.cylinder('#dfe2e3', f, .575, 1, 0, .08, .03, 'x', 10);
  for (const s of [-1, 1]) { kit.tube(BLACK, f, [.4, 1.1, 0], [.34, 1.16, .2 * s], .02); kit.tube(BLACK, f, [.34, 1.16, .2 * s], [.24, 1.14, .37 * s], .025); kit.tube(BLACK, f, [.36, 1.15, .22 * s], [.36, 1.32, .3 * s], .01, 3); kit.box(BLACK, f, .35, 1.34, .32 * s, .02, .07, .11); }
  kit.tube(BLACK, f, [-.02, .3, -.12], [-.1, .02, -.26], .015, 3);
  if (bag) { kit.box(BLACK, f, -.72, .97, 0, .42, .03, .3); kit.box(bag, f, -.72, 1.21, 0, .44, .46, .46); kit.box(BLACK, f, -.72, 1.445, 0, .45, .025, .47); }
}

export function buildChegada(kit, C, { ground, surfaceAt, sidewalkAt }) {
  const A = C.chegada, out = { solids: [], surfaces: [], exclusions: [], trees: [], palms: [] };
  if (!A) return out;
  const { P, S } = A, rnd = mulberry32(1072), { at, half } = S;
  const solid = (ring, top, kind) => out.solids.push({ rings: [ring], top, kind });
  const road = (x, z) => { const y = surfaceAt?.(x, z, 1e9); return Number.isFinite(y) ? y : ground(x, z) + STREET; };
  const g3 = (p, lift = 0) => [p[0], ground(...p) + lift, p[1]], r3 = (p, lift = 0) => [p[0], road(...p) + lift, p[1]];

  // ---- faixa exclusiva da outra ponta da rua: duas linhas vermelhas contínuas
  for (const o of [-half + .5, -half + 3.75]) for (let u = SPAN[0]; u < SPAN[1]; u += 2) kit.quad('paint-red', r3(at(u, o - .08), .05), r3(at(u + 2, o - .08), .05), r3(at(u + 2, o + .08), .05), r3(at(u, o + .08), .05), [0, 1, 0]);
  // ---- sarjeta de concreto e defensa metálica no lugar da calçada
  for (let u = SPAN[0]; u < SPAN[1]; u += 2) {
    const n = u + 2, e = -half + .1;
    kit.quad(GUTTER, r3(at(u, e), .03), r3(at(n, e), .03), r3(at(n, e - .6), .03), r3(at(u, e - .6), .03), [0, 1, 0]);
    const p = at(u, e - 1.15), q = at(n, e - 1.15), yp = ground(...p) + STREET, yq = ground(...q) + STREET;
    kit.box('#7f8486', frameAt(p[0], p[1], 0, yp), 0, .3, 0, .12, .8, .12);
    for (const [h, w, k] of [[.5, .12, .02], [.66, .1, 0], [.8, .12, .02]]) kit.wall(STEEL, at(u, e - 1.06 + k), at(n, e - 1.06 + k), .05, yp + h - w / 2, yp + h + w / 2, yq + h - w / 2, yq + h + w / 2);
    solid([at(u, e - 1), at(n, e - 1), at(n, e - 1.25), at(u, e - 1.25)], Math.max(yp, yq) + .9, 'defensa');
  }
  // ---- ribeirão: canal retangular de concreto, travado por vigas
  for (const creek of A.creeks) {
    const pts = creek.pts, mid = at(30, -20), hw = creek.w / 2; let k = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az) || 1, d = [(bx - ax) / L, (bz - az) / L], n = Math.max(1, Math.round(L / 3));
      for (let j = 0; j < n; j++) {
        const t0 = L * j / n, t1 = L * (j + 1) / n, W = (t, o) => [ax + d[0] * t - d[1] * o, az + d[1] * t + d[0] * o];
        if (Math.hypot(W(t0, 0)[0] - mid[0], W(t0, 0)[1] - mid[1]) > 130) continue;
        const y0 = Math.max(ground(...W(t0, -hw)), ground(...W(t0, hw)), ground(...W(t0, 0))), y1 = Math.max(ground(...W(t1, -hw)), ground(...W(t1, hw)), ground(...W(t1, 0))), P3 = (t, o, y) => { const p = W(t, o); return [p[0], y, p[1]]; };
        kit.quad(CHANNEL_DARK, P3(t0, -hw, y0 + .05), P3(t1, -hw, y1 + .05), P3(t1, hw, y1 + .05), P3(t0, hw, y0 + .05), [0, 1, 0]);
        kit.quad('#39403c', P3(t0, -1.2, y0 + .08), P3(t1, -1.2, y1 + .08), P3(t1, 1.2, y1 + .08), P3(t0, 1.2, y0 + .08), [0, 1, 0]);
        for (const o of [-hw, hw]) { kit.wall(k % 3 ? CHANNEL : '#7d7465', W(t0, o), W(t1, o), .35, y0 - .8, y0 + .42, y1 - .8, y1 + .42); solid([W(t0, o - .2), W(t1, o - .2), W(t1, o + .2), W(t0, o + .2)], Math.max(y0, y1) + .42, 'canal'); }
        kit.box('#968d7d', frameAt(...W(t0, 0), yawOf(-d[1], d[0]), y0), 0, .3, 0, hw * 2, .22, .32); k++;
      }
    }
  }
  // ---- passeio de concreto do quiosque até a portaria, com a faixa de tijolo e as placas alinhadas com a guia
  { const a = at(0, half), b = at(20, half); kit.align('concrete', [b[0] - a[0], b[1] - a[1]]); }
  { const first = S.u(...P.at(-1.6, -9.5)), depth = (u) => { if (u < first) return half + 2.7; let o = half + 2; while (o < half + 9 && !(C.inRegion?.(...at(u, o + .35), 0) ?? o > half + 4)) o += .2; return o + .2; };
    const y = (p) => { const s = sidewalkAt?.(p[0], p[1]); return (Number.isFinite(s) ? s : ground(...p) + WALK) + .02; }, pt = (u, o, lift = 0) => { const p = at(u, o); return [p[0], y(p) + lift, p[1]]; };
    for (let u = first - 4; u < first + 66; u += 2) {
      const d0 = depth(u), d1 = depth(u + 2), rows = 3;
      for (let j = 0; j < rows; j++) { const o = (d, k) => half + .16 + (d - half - .16) * k / rows, q = [pt(u, o(d0, j)), pt(u + 2, o(d1, j)), pt(u + 2, o(d1, j + 1)), pt(u, o(d0, j + 1))]; kit.quad('concrete', ...q, [0, 1, 0]); out.surfaces.push({ rings: [q.map((p) => [p[0], p[2]])], y: Math.max(...q.map((p) => p[1])) }); }
      kit.quad('brick', pt(u, half + 2.1, .012), pt(u + 2, half + 2.1, .012), pt(u + 2, half + 2.5, .012), pt(u, half + 2.5, .012), [0, 1, 0]);
    }
  }
  // ---- motos estacionadas de frente para o muro
  const TINTS = [['#2f7d3c', '#2aa6a0'], ['#23262b', null], ['#c2571f', '#b8252d'], ['#2a5a35', null], ['#30343b', null], ['#8b1f26', null], ['#25282d', null]];
  (P.motos || []).forEach(([s, v], i) => { const p = P.at(s, v), q = P.at(s + .35, v + 1), f = frameAt(p[0], p[1], yawOf(q[0] - p[0], q[1] - p[1]) + (rnd() - .5) * .3, ground(...p) + WALK + .02), [tint, bag] = TINTS[i % TINTS.length]; motorcycle(kit, f, tint, bag); solid(rectRing(f, -.9, -.32, .9, .32), f.y + 1.1, 'moto'); });
  // ---- placa vermelha das motos e o painel laranja entre os cones
  if (P.placaMotos) { const p = P.at(...P.placaMotos), f = { ...P.frame, x: p[0], z: p[1], y: ground(...p) + WALK }; kit.cylinder('#c9ccca', f, 0, 1.25, 0, .035, 2.5, 'y', 6); kit.box('#c0303a', f, 0, 2.35, 0, .5, .72, .04); kit.box('#f3efe9', f, 0, 2.42, -.03 * P.inward, .3, .3, .02); }
  for (const [s, v] of P.paineis || []) { const p = P.at(s, v), f = { ...P.frame, x: p[0], z: p[1], y: ground(...p) + STREET }; kit.box('#e2552f', f, 0, .95, 0, .75, 1.3, .06); kit.box('#f4efe8', f, 0, 1.2, 0, .55, .22, .08); for (const x of [-.32, .32]) kit.box(DARK, f, x, .15, 0, .06, .3, .4); solid(rectRing(f, -.4, -.1, .4, .1), f.y + 1.6, 'painel'); }
  // ---- quiosque vermelho encostado no muro, com toldo para a rua
  if (P.quiosque) {
    const { L, D, f: place } = S.quiosque, c = [place.x, place.z], H = 2.9, corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => toWorld(place, i * L / 2, j * D / 2)), f = { ...place, y: Math.max(...corner.map((p) => ground(...p))) + WALK };
    // o depósito fechado (−x local) fica do lado da portaria; Zs: + = rua
    const gate = P.at(0, 0), to = (x) => { const p = toWorld(place, x, 0); return Math.hypot(p[0] - gate[0], p[1] - gate[1]); }, turned = to(1) < to(-1), Zs = (z) => turned ? -z : z;
    if (turned) f.yaw += Math.PI;
    for (const [i, j] of [[-1, 0], [1, 0], [0, -1]]) kit.box('#8f8a80', f, i * (L / 2 - .1), -.4, Zs(j * (D / 2 - .1)), i ? .2 : L, .8, i ? D : .2);   // embasamento até o chão
    kit.box('#a52530', f, 0, H / 2, Zs(-D / 2 + .1), L, H, .2); kit.box(KIOSK, f, -L / 2 + .85, H / 2, 0, 1.7, H, D); kit.box(KIOSK, f, L / 2 - .1, H / 2, 0, .2, H, D);
    kit.box(WHITE, f, .85, .5, Zs(D / 2 - .15), L - 2, 1, .3); kit.box('#d9d4c8', f, .85, 1.03, Zs(D / 2 - .05), L - 1.9, .07, .6); kit.box('#5b4a40', f, .85, 1.5, Zs(-D / 2 + .3), L - 2, 1.9, .2);
    kit.box('#e9e6dd', f, -.6, 1.75, Zs(D / 2 - .3), 1.3, 1.35, .1); for (const x of [.4, 1.7]) kit.box('glass', f, x, 1.75, Zs(D / 2 - .25), 1.15, 1.2, .06); kit.box('#d6cfc2', f, 2.2, 1.3, Zs(.1), .8, .5, .6);
    for (const x of [-L / 2 + 1.75, .4, 1.75, L / 2 - .15]) kit.box('#b0202b', f, x, H / 2, Zs(D / 2), .1, H, .1);
    kit.box('#b3222d', f, 0, H + .1, 0, L + .3, .22, D + .3); kit.box('#7d3f3d', f, 0, H + .23, 0, L + .1, .06, D + .1);
    const t = (x, y, z) => { const p = toWorld(f, x, Zs(z)); return [p[0], f.y + y, p[1]]; };
    kit.quad('#d2303c', t(-L / 2 + 1.7, H - .1, D / 2), t(L / 2 + .1, H - .1, D / 2), t(L / 2 + .1, H - .62, D / 2 + 1.5), t(-L / 2 + 1.7, H - .62, D / 2 + 1.5), [0, 1, 0]);
    kit.quad('#b3222d', t(-L / 2 + 1.7, H - .62, D / 2 + 1.5), t(L / 2 + .1, H - .62, D / 2 + 1.5), t(L / 2 + .1, H - .82, D / 2 + 1.5), t(-L / 2 + 1.7, H - .82, D / 2 + 1.5));
    for (let k = 0; k < 16; k++) kit.box('#e7b6b4', f, -L / 2 - .01, 1.5 + rnd() * 1.15, (rnd() - .5) * D * .85, .03, .07 + rnd() * .07, .07 + rnd() * .1);   // folhagem clara pintada na ponta
    for (const x of [-L / 2 + .35, -L / 2 + 1.2]) kit.box('#e7b6b4', f, x, 2.35, Zs(D / 2 + .01), .16, .1, .02);
    solid(rectRing(f, -L / 2, -D / 2, L / 2, D / 2), f.y + H + .25, 'quiosque-rua'); out.exclusions.push({ kind: 'quiosque-rua', x: c[0], z: c[1], radius: 3.2 });
  }
  // ---- pilaretes com corrente ao longo da frente da Agência
  for (const line of P.correntes || []) {
    let last = null;
    for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.9));
      for (let k = i > 1 ? 1 : 0; k <= n; k++) { const p = P.at(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n), s = sidewalkAt?.(...p), y = Number.isFinite(s) ? s : ground(...p) + WALK; kit.cylinder('#e4e2dc', frameAt(p[0], p[1], 0, y), 0, .45, 0, .045, .9, 'y', 6);
        if (last) for (let q = 0; q < 4; q++) { const c = (t) => [last[0] + (p[0] - last[0]) * t, last[1] + (y - last[1]) * t + .82 - .2 * 4 * t * (1 - t), last[2] + (p[1] - last[2]) * t]; kit.rail('#d6d4cd', c(q / 4), c((q + 1) / 4), .018); }
        last = [p[0], y, p[1]]; } }
  }
  // ---- Agência: letreiros em relevo e canteiros da frente
  if (P.agencia) {
    const [[ox, oz], ang] = [P.agencia.origem, P.agencia.rumo * Math.PI / 180], ux = Math.cos(ang), uz = Math.sin(ang), B = (u, w) => [ox + ux * u - uz * w, oz + uz * u + ux * w], y = P.agencia.piso, wide = 23.3;
    const letters = (a, b, y0, h, uv) => { const p = B(...a), q = B(...b); kit.signCorners('chegada', paintChegada, [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y0 + h, q[1]], [p[0], y0 + h, p[1]]], cellOf('nomes', uv)); };
    letters([6.2, wide + .07], [9.55, wide + .07], y + 4.75, 1.35, [0, .5, .62, 1]); letters([-.07, 9.4], [-.07, 15.4], y + 4.75, 1.5, [0, 0, 1, .5]);
    for (const [w0, w1] of [[4.2, 7.6], [16.2, 20.4]]) { const a = B(-2.6, w0), b = B(-2.6, w1), g = Math.max(ground(...a), ground(...b)); kit.wall(WHITE, a, b, 1.5, g - .3, g + .55, g - .3, g + .55); kit.wall('#48722f', a, b, 1.25, g + .5, g + 1.15, g + .5, g + 1.1); solid([B(-3.3, w0), B(-3.3, w1), B(-1.9, w1), B(-1.9, w0)], g + 1.1, 'canteiro-agencia'); }
  }
  // ---- as duas torres de apartamentos do outro lado do ribeirão
  for (const [x, z, turn] of P.torres || []) {
    const f = frameAt(x, z, turn * Math.PI / 180, ground(x, z)), W = 21, D = 17, H = 77, floors = 26, step = (H - 4) / floors;
    kit.box('#d9d8d2', f, 0, 2, 0, W + 8, 4, D + 8); kit.box('#ebeae5', f, 0, H / 2 + 2, 0, W, H, D); kit.box('#cfcfca', f, 0, H + 4, 0, W * .5, 4, D * .5);
    const face = (axis, side, u0, u1, k) => { const e = .04, y0 = 6 + k * step, o = side * ((axis ? W : D) / 2 + e), c = (u, y) => { const p = toWorld(f, axis ? o : u, axis ? u : o); return [p[0], f.y + y, p[1]]; }, n = toWorld({ ...f, x: 0, z: 0 }, axis ? side : 0, axis ? 0 : side); kit.quad('#5d676d', c(u0, y0), c(u1, y0), c(u1, y0 + 1.5), c(u0, y0 + 1.5), [n[0], 0, n[1]]); };
    for (let k = 0; k < floors; k++) { for (const side of [-1, 1]) { for (const u of [-8.2, -3.6, 1.4, 6]) face(0, side, u, u + 2.2, k); for (const u of [-6.4, -1.2, 4]) face(1, side, u, u + 2.2, k); } }
    for (const side of [-1, 1]) for (const u of [-9.6, -.6, 9.6]) kit.box('#c9c7c0', f, u, H / 2 + 2, side * D / 2, .7, H, .5);
    solid(rectRing(f, -W / 2, -D / 2, W / 2, D / 2), f.y + H, 'torre');
  }
  // ---- árvores: maciço alto por trás do muro, copadas e mudas no gramado do ribeirão
  const tree = (p, copa, tronco, v = rnd(), forma, roxa) => out.trees.push({ x: p[0], z: p[1], s: 1.6, r: rnd() * 6.3, v, pink: false, copa, tronco, forma, roxa });
  for (const [u, o, copa, tronco, v, forma, roxa] of P.arvoresRibeirao || []) tree(at(u, o), copa, tronco, v, forma, roxa);
  for (const [s, v, copa, tronco, tone, forma] of P.arvoresMuro || []) tree(P.at(s, v), copa, tronco, tone, forma);
  for (const [x, z, copa, tronco, tone, forma] of P.eucaliptos || []) tree([x, z], copa, tronco, tone, forma);
  return out;
}

/** Mata atrás da portaria: copas mais altas, que escondem o Azul como na foto, e nada de ipê rosa ali. */
export function ajustaCopas(C) {
  const A = C.chegada;
  if (!A?.P.mata) return;
  const { P } = A, forest = P.mata.map(([x, z]) => [x, z]);
  for (const t of C.trees) {
    if (Math.hypot(t.x - P.frame.x, t.z - P.frame.z) < 95) t.pink = false;
    if (t.fixed || !pointInPolygon(t.x, t.z, [forest])) continue;
    t.copa = Math.min(5.4, (t.copa ?? 3.6) * 1.12); t.tronco = Math.max(t.tronco ?? 4, 6.5 + t.v * 4.5);
  }
}
