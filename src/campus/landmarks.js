import { pointInPolygon, SpatialGrid } from '../shared/geo.js';
import { mulberry32 } from '../shared/rng.js';
import { exteriorEdges, referenceEntrance } from './reference.js';
import { createKit, toWorld } from './landmark-kit.js';
import { planStairway, resolveStairway, stairwaySamples, buildStairway } from './stairway.js';
import { planPortaria, fitPortariaRoads, buildPortaria } from './portaria.js';
import { prepareChegada, buildChegada } from './chegada.js';
import { createPainelScreen } from './painel-led.js';
import { ajustaRuaInterna, prepareEsquina, buildEsquina } from './esquina.js';
import { planLot, fitLot, buildLot } from './estacionamento.js';
import { planPedestrianGate, fitPedestrianGate, gradePedestrianGate, buildPedestrianGate } from './portaria-pedestres.js';
import { prepareGoiabinha, gradeGoiabinha, buildGoiabinha } from './portaria-goiabinha.js';
import { prepareVilaYara, gradeVilaYara, buildVilaYara } from './portaria-vila-yara.js';
import { prepareEntradas, buildEntradas } from './entradas.js';
import { planLocomotive, settleLocomotive, buildLocomotive } from './locomotive.js';
import { WALK, prepareAlley, nearestStreet, terraceSamples, planAlleyStair, alleySamples, backDoorFrame, spanAt, buildPrataAccess } from './prata-access.js';

// Marcos levantados com os vídeos e fotos de quem trabalha no campus (10/2026) e com a planta
// oficial: escadaria da mata, beco do Balança, entradas do Prata e a locomotiva 801.
// Fluxo: prepareLandmarks (planta) -> landmarkPlatformLevels + gradeLandmarks (relevo) -> buildLandmarks.

const SIDEWALK = 2.5, FLOOR = 3.6;
const HILLSIDE = new Set(['b1', 'b10', 'b12', 'b25']);   // Cinza, Verde, Marrom e UniBrad: entrada no nível da rua de cima

/** Depois de ler as feições: ajusta vias, abre o beco e marca os prédios com acesso de referência. */
export function prepareLandmarks(C, world) {
  // Eixos de via corrigidos (o traçado do OSM passa rente à fachada errada): mantém as pontas,
  // que são os nós compartilhados com as outras vias, e troca o miolo.
  for (const fix of (C.paths || []).filter((p) => p.kind === 'roadFix')) {
    const road = world?.roads.find((r) => r.id === fix.way);
    if (!road || road.pts.length < 2) continue;
    if (fix.insert) {
      // curva acrescentada no trecho mais próximo (o resto do eixo fica como está)
      let at = 1, best = Infinity;
      for (let i = 1; i < road.pts.length; i++) { const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i], m = fix.pts[0], l2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.max(0, Math.min(1, ((m[0] - ax) * (bx - ax) + (m[1] - az) * (bz - az)) / l2)), d = Math.hypot(m[0] - ax - (bx - ax) * t, m[1] - az - (bz - az) * t); if (d < best) { best = d; at = i; } }
      road.pts.splice(at, 0, ...fix.pts);
    } else road.pts = [road.pts[0], ...fix.pts, road.pts.at(-1)];
  }
  ajustaRuaInterna(C, world);
  const marks = C.landmarks || [];
  const alley = marks.find((m) => m.type === 'beco');
  if (alley) C.alley = prepareAlley(C, alley);
  for (const m of marks) if (m.type === 'entrada') { const b = C.buildings.find((q) => q.planId === m.building); if (b) b.referenceAccess = true; }
  // portarias de cobertura única (Bussocaba, Wenceslau Brás): a marquise cobre todas as pistas da
  // boca, então os cruzamentos de muro daquela portaria não ganham marquise própria
  C.portarias = [];
  for (const gate of marks.filter((m) => m.type === 'portaria')) {
    const P = planPortaria(gate, (x, z) => pointInPolygon(x, z, C.quarter));
    if (world) fitPortariaRoads(P, world, C);
    C.portarias.push(P);
    for (const g of C.gates || []) if (g.num === gate.gate && g.type === 'portaria') { g.combined = true; g.portaria = P; }
  }
  C.portaria = C.portarias[0] || null;
  prepareEsquina(C, world);
  prepareChegada(C, world);   // a rua, o ribeirão e a frente da Agência em volta da Bussocaba
  // pátio de estacionamento levantado: tira as vias do OSM de dentro dele (antes de quem procura vias vizinhas)
  const lot = marks.find((m) => m.type === 'estacionamento');
  if (lot) { C.lot = planLot(lot); if (world) fitLot(C.lot, world); }
  // portaria de pedestres levantada: cobertura, portal e faixa próprios (campus.js só põe o rótulo)
  const pedestrians = marks.find((m) => m.type === 'portaria-pedestres');
  if (pedestrians) { C.pedestrianGate = planPedestrianGate(pedestrians, (x, z) => pointInPolygon(x, z, C.quarter)); if (world) fitPedestrianGate(C.pedestrianGate, world, C); }
  // portaria Goiabinha: muro até a calçada da avenida, rampa descendo para a via interna rebaixada
  const goiabinha = marks.find((m) => m.type === 'portaria-goiabinha');
  if (goiabinha) C.goiabinha = prepareGoiabinha(goiabinha, world, C);
  // portaria Vila Yara: leva o muro até a rua e abre a boca de duas pistas
  const vilaYara = marks.find((m) => m.type === 'portaria-vila-yara');
  if (vilaYara) C.vilaYara = prepareVilaYara(vilaYara, world, C);
  const locomotive = marks.find((m) => m.type === 'locomotiva');
  if (locomotive) C.locomotive = planLocomotive(locomotive);
  prepareEntradas(world, C);
}

/**
 * Níveis de plataforma impostos pelos marcos. Prédios em encosta assentam no nível da rua mais
 * baixa e ganham os andares que ficam enterrados do lado alto (o relevo encosta neles depois).
 */
export function landmarkPlatformLevels(C, world, terrain) {
  const levels = new Map(), A = C.alley, roads = world.roads;
  const streetLevel = (x, z, reach = 30) => { const s = nearestStreet(roads, x, z, reach); return s ? terrain.roadHeightAt(s.road, s.x, s.z) : NaN; };
  if (A) {
    const mouth = A.at(A.uA, A.v0 - 2), level = streetLevel(...mouth, 14);
    A.lowLevel = Number.isFinite(level) ? level : terrain.heightAt(...mouth);
    levels.set(A.building, A.lowLevel);
  }
  // Prata: andar zero pela rua de trás (sul); a rua do lado norte fica no -2.
  const back = (C.landmarks || []).find((m) => m.type === 'entrada' && m.id === 'prata-terreo'), prata = back && C.buildings.find((b) => b.planId === back.building);
  const door = prata && backDoorFrame(prata, back);
  if (door) {
    // o andar zero é o nível do chão em frente à porta dos fundos
    const around = prata.rings[0].map(([x, z]) => streetLevel(x, z)).filter(Number.isFinite), front = streetLevel(...door.front) + WALK;
    const base = Math.min(...around) - .3;
    if (around.length && Number.isFinite(front) && front - base > 2) {
      prata.aboveGround ??= prata.height; prata.floorsAbove ??= prata.levels;
      prata.frontLevel = prata.floorZero = front;
      prata.height = prata.floorZero + prata.aboveGround - base;
      prata.levels = prata.floorsAbove + Math.max(1, Math.round((prata.floorZero - base) / FLOOR));
      levels.set(prata.planId, base);
    }
  }
  return levels;
}

/** maior v (lado da rua) onde a reta u = const corta o prédio do beco ou o bloco de arrimo */
function streetSideAt(A, u) {
  const best = spanAt(A, u, [...A.pieces.map((piece) => piece.rings[0]), A.block])[1];
  return Number.isFinite(best) ? best : A.v1;
}

/** Ajustes finos do relevo, depois da terraplenagem geral do campus e antes de gerar a malha. */
export function gradeLandmarks(world, terrain, C) {
  const roads = world.roads, report = {};
  const bed = (x, z) => { const s = nearestStreet(roads, x, z, 12); return !!s && s.d - s.road.w / 2 <= SIDEWALK + .3; };
  const inBuilding = (x, z, except = []) => C.buildings.some((b) => b.structure !== 'pergola' && !except.includes(b) && pointInPolygon(x, z, b.rings));
  const sidewalkEdge = (p, toward, reach = 26) => {
    for (let t = .25; t <= reach; t += .25) {
      const q = [p[0] + toward[0] * t, p[1] + toward[1] * t], s = nearestStreet(roads, ...q, 12);
      if (s && s.d - s.road.w / 2 <= SIDEWALK) return { t, street: s, y: terrain.roadHeightAt(s.road, s.x, s.z) + WALK };
    }
    return null;
  };

  // Depois de rebaixar uma plataforma, o leito das vias vizinhas volta ao perfil da via (a
  // terraplenagem geral nunca aterra células que tocam a planta de um prédio).
  const restoreBeds = (rings, reach = 34) => {
    const samples = [];
    for (const road of roads) {
      if (!road.internal || road.bridge || road.kind === 'foot') continue;
      for (let i = 1; i < road.pts.length; i++) {
        const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i], L = Math.hypot(bx - ax, bz - az) || 1, d = [(bx - ax) / L, (bz - az) / L], half = road.w / 2 + SIDEWALK;
        for (let t = 0; t <= L; t += 1.4) {
          const x = ax + d[0] * t, z = az + d[1] * t;
          if (!rings.some((ring) => ring.some((p) => Math.hypot(p[0] - x, p[1] - z) < reach))) continue;
          const y = terrain.roadHeightAt(road, x, z) - .03;
          for (let o = -half; o <= half + 1e-6; o += half / 3) samples.push([x - d[1] * o, z + d[0] * o, y]);
        }
      }
    }
    return samples.length ? terrain.gradeProfile(samples, { radius: 1, band: 2, clearance: 0, minClearance: -9, protect: (x, z) => !bed(x, z) }) : null;
  };

  // 1) Balança semienterrado: a rua do Prata encosta na laje; o beco sobe do estacionamento até ela.
  const A = C.alley;
  if (A) {
    const exit = sidewalkEdge(A.at(A.uA, A.v1), [A.nx, A.nz]);
    if (exit) {
      // O relevo sobe para o nível da rua só nos 5 m de trás da planta: da linha para o lado do
      // estacionamento ele fica no nível do térreo (a fachada da frente aparece inteira).
      const inset = 5, front = (x, z) => A.V([x, z]) < streetSideAt(A, A.U([x, z])) - inset - .5;
      const terrace = terraceSamples(roads, terrain, A.at(A.uMin, 0), [A.ux, A.uz], [A.nx, A.nz], A.uMax - A.uMin, { inset, depthAt: (s) => streetSideAt(A, A.uMin + s) });
      report.terrace = terrain.gradeProfile(terrace.samples, { radius: 1.2, band: 4, clearance: .05, minClearance: .02, protect: (x, z) => bed(x, z) || inBuilding(x, z, A.pieces) || front(x, z) || !!C.lot?.rings.some((ring) => pointInPolygon(x, z, [ring])) });
      report.beds = restoreBeds([...A.pieces.map((piece) => piece.rings[0]), A.block]);
      A.stair = planAlleyStair(A, A.lowLevel + .1, exit.y, exit.t);
      report.alley = terrain.gradeProfile(alleySamples(A, A.stair), { radius: 1, band: 2.5, clearance: .3, minClearance: .1, protect: (x, z) => bed(x, z) || !!C.lot?.rings.some((ring) => pointInPolygon(x, z, [ring])) });   // (o pátio do estacionamento fica plano até o pé da escada)
      for (const piece of A.pieces) {
        const platform = terrain.platformFor(piece)?.height ?? A.lowLevel;
        // a laje é estacionamento: fica rente à calçada da rua de trás
        piece.height = Math.max(3.5, Math.min(11, exit.y + .03 - platform)); piece.levels = 2; piece.deckLevel = platform + piece.height;
      }
    }
  }

  // 2) Prata em encosta: o chão em volta acompanha a rua de cada lado (andar zero ao sul, -2 ao norte).
  const prata = C.buildings.find((b) => b.planId === 'b6' && Number.isFinite(b.floorZero));
  if (prata) {
    const samples = [];
    for (const e of exteriorEdges(prata.rings[0])) if (e.L >= 1.5) samples.push(...terraceSamples(roads, terrain, [e.ax, e.az], [e.dx, e.dz], [e.nx, e.nz], e.L, { inset: 4 }).samples);
    report.prata = terrain.gradeProfile(samples, { radius: 1.2, band: 4, clearance: .05, minClearance: .02, protect: (x, z) => bed(x, z) || inBuilding(x, z, [prata]) });
    report.prataBeds = restoreBeds([prata.rings[0]]);
  }

  // 3) Jardim da locomotiva: plano, no nível do gramado.
  if (C.locomotive) {
    const L = C.locomotive = settleLocomotive(C.locomotive, (x, z) => { const s = nearestStreet(roads, x, z, 20); return s ? s.d - s.road.w / 2 : Infinity; });
    // nível do jardim: o das vias em volta (o gramado real é plano, rente ao calçamento)
    const around = roads.filter((r) => r.internal && !r.bridge && r.kind !== 'foot').map((r) => nearestStreet([r], L.x, L.z, 32)).filter(Boolean).map((s) => terrain.roadHeightAt(s.road, s.x, s.z));
    const level = around.length ? around.reduce((sum, y) => sum + y, 0) / around.length + .1 : terrain.heightAt(L.x, L.z), samples = [];
    for (let x = -17; x <= 15; x += 1.5) for (let z = -5; z <= 5; z += 1.25) samples.push([...toWorld(L.frame, x, z), level]);
    report.locomotive = terrain.gradeProfile(samples, { radius: 8.5, band: 7, clearance: 0, minClearance: -.4, protect: (x, z) => bed(x, z) || inBuilding(x, z) });
  }

  if (C.vilaYara) report.vilaYara = gradeVilaYara(C.vilaYara, terrain, inBuilding);

  // Prédios na encosta: a rua da entrada passa de 1 a 5 m acima do piso de baixo, medido no lado de trás. O
  // platô cortava a frente inteira nesse nível e a porta ficava no fundo de uma vala; aqui o passeio volta ao nível da rua.
  report.frontages = [];
  for (const b of C.buildings) {
    if (!HILLSIDE.has(b.planId)) continue;
    const e = referenceEntrance(b, roads, (x, z) => (C.inRegion?.(x, z, .3) ?? true) && !inBuilding(x, z));
    if (!e?.road || e.clearance > 12) continue;
    const samples = [];
    const at = (u, v) => [e.x + e.dx * u + e.nx * v, e.z + e.dz * u + e.nz * v];
    const level = (x, z) => { const s = nearestStreet([e.road], x, z, 60); return s ? terrain.roadHeightAt(e.road, s.x, s.z) : null; }, door = level(...at(0, 0));
    if (door === null) continue;
    // do outro lado da rua para cá: o leito também sobe (a via flutuava sobre a vala); em frente à porta, um patamar plano
    for (let u = -e.L / 2; u <= e.L / 2; u += 1.5) for (let v = -5; v <= e.clearance + e.road.w + 3; v += 1.3) {
      const [x, z] = at(u, v), y = level(x, z);
      if (y === null) continue;
      const flat = v < e.clearance - SIDEWALK ? 1 - Math.min(1, Math.max(0, (Math.abs(u) - 6) / 6)) : 0;
      samples.push([x, z, y + (door - y) * flat - (v < e.clearance ? .03 : .08)]);
    }
    const other = C.buildings.filter((q) => q !== b && !q.gateBuilding);
    report.frontages.push({ id: b.planId, ...terrain.gradeProfile(samples, { radius: 1.5, band: 3.5, clearance: 0, minClearance: 0, protect: (x, z) => other.some((q) => q.rings?.[0] && pointInPolygon(x, z, q.rings)) }) });
  }

  // Museu: o jardim da frente fica no nível da rua (o SRTM abria ali um buraco de 4 m entre a via e a casa)
  const museu = C.buildings.find((b) => b.planId === 'b31');
  if (museu) {
    const samples = [];
    for (let x = 118; x <= 150; x += 1.4) for (let z = -124; z <= -102; z += 1.4) {
      const s = nearestStreet(roads, x, z, 16);
      if (inBuilding(x, z) || !s) continue;
      const y = terrain.roadHeightAt(s.road, s.x, s.z), t = Math.min(1, Math.max(0, (s.d - s.road.w / 2 - SIDEWALK) / 5));
      if (bed(x, z)) samples.push([x, z, y - .03]);   // (o leito também sobe: a via flutuava sobre o buraco)
      else if (z > s.z) samples.push([x, z, y + .1 + (Math.max(y, 48.95) - y - .1) * t]);
    }
    report.museu = terrain.gradeProfile(samples, { radius: 1.6, band: 3, clearance: 0, minClearance: 0, protect: (x, z) => inBuilding(x, z) });
  }

  // Portaria de pedestres: a calçada da rua e o saguão ficam um lance abaixo do estacionamento.
  if (C.pedestrianGate) {
    const leito = (x, z) => { const s = nearestStreet(roads.filter((r) => r.kind !== 'foot'), x, z, 14); return !!s && s.d - s.road.w / 2 <= .4; };
    report.pedestrianGate = gradePedestrianGate(C.pedestrianGate, terrain, { roadLevel: (road, x, z) => { const s = road && nearestStreet([road], x, z, 40); return s ? terrain.roadHeightAt(road, s.x, s.z) : undefined; }, protect: (x, z) => leito(x, z) || inBuilding(x, z) });
  }

  // Portaria Goiabinha: o lado de dentro do muro abaixo da avenida, sob as vias internas rebaixadas pelo platô tardio.
  if (C.goiabinha) report.goiabinha = gradeGoiabinha(C.goiabinha, terrain, { roads: roads.filter((r) => r.internal && !r.bridge && r.kind !== 'foot'), protect: (x, z) => inBuilding(x, z) });

  // 4) Escadarias: corte/aterro sob lances, patamares e passarela.
  C.stairways = [];
  for (const path of (C.paths || []).filter((p) => p.kind === 'stairway')) {
    const walk = (C.paths || []).find((p) => p.kind === 'walkway' && p.from === path.id), points = [...path.pts, ...(walk ? walk.pts.slice(1) : [])];
    // topo e fim encostam na borda externa da calçada das vias internas
    const snap = (p, reach) => {
      const s = nearestStreet(roads, ...p, reach);
      if (!s) return { p, y: terrain.heightAt(...p) + (walk?.endLift ?? 0) };   // (endLift: chega numa calçada feita por outro marco)
      const dx = p[0] - s.x, dz = p[1] - s.z, L = Math.hypot(dx, dz) || 1, off = s.road.w / 2 + SIDEWALK + .02;
      return { p: [s.x + dx / L * off, s.z + dz / L * off], y: terrain.roadHeightAt(s.road, s.x, s.z) + WALK, street: s };
    };
    const top = snap(points[0], 14), end = walk ? snap(points.at(-1), 9) : null;
    points[0] = top.p; if (end) points[points.length - 1] = end.p;
    const options = { width: path.width ?? 3, rampWidth: walk?.width ?? 2.2, plaza: path.plaza ?? -1, plazaRadius: path.plazaRadius ?? 2.7, ramps: walk ? walk.pts.length - 1 : 0 };
    let plan = planStairway(points, options);
    // Degraus suficientes para o desnível real do barranco: espelho perto de 18 cm e piso entre
    // 25 e 30 cm (o eixo vem da planta; o número de degraus, do relevo).
    // (o pé da escada não desce abaixo do fim da passarela: ela é plana, como no vídeo)
    const foot = plan.flights.at(-1).b, drop = top.y - Math.max(terrain.heightAt(...foot), end ? end.y : -Infinity) - .05, run = plan.flights.reduce((sum, f) => sum + f.run, 0);
    const tread = Math.max(.25, Math.min(.3, run / Math.ceil(drop / .18)));
    if (Math.abs(tread - plan.flights[0].tread) > .004) plan = planStairway(points, { ...options, tread });
    const riser = Math.max(.14, Math.min(.2, drop / plan.risers));
    const S = resolveStairway(plan, { topY: top.y, riser, endY: end ? end.y : top.y - plan.risers * riser });
    S.id = path.id; S.name = path.name; S.sawtoothFrom = path.sawtoothFrom ?? Infinity;
    S.grading = terrain.gradeProfile(stairwaySamples(S), { radius: 3.5, band: 9, clearance: .35, minClearance: .12, protect: (x, z) => bed(x, z) || inBuilding(x, z) });
    C.stairways.push(S);
  }
  report.stairways = C.stairways.map((S) => ({ id: S.id, risers: S.risers, riser: S.riser, topY: S.topY, bottomY: S.bottomY, endY: S.endY, ...S.grading }));
  // Pátio de estacionamento: volta ao nível do platô onde os cortes vizinhos (beco, plataformas) deixaram calombos.
  if (C.lot && C.plateauLevel) {
    const samples = [], gate = C.pedestrianGate;
    // (inclui a frente do Balança junto ao beco: a malha do relevo tem ~6 m e a encosta de dentro da planta vazava para as vagas)
    const L = C.lot, under = L.calcada ? [[L.at(L.calcada[1] - 8, -10.5), L.at(L.calcada[1] + 3.6, -10.5), L.at(L.calcada[1] + 3.6, .4), L.at(L.calcada[1] - 8, .4)]] : [];
    // (e o chão sob o terraço do fundo: o barranco não pode vazar para dentro do pátio)
    if (L.terraco && L.muroFundo) under.push([...L.muroFundo.filter((p) => p[0] <= L.terraco[1]).map(([u, v]) => L.at(Math.max(u, L.terraco[0] + 4), v)), L.at(L.terraco[1], L.terraco[2]), L.at(L.terraco[0] + 4, L.terraco[2])]);   // (a 4 m da escada do beco, que se apoia no terreno)
    for (const ring of [...C.lot.rings, ...under]) { const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
      for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1.5) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 1.5) { const level = C.plateauLevel(x, z); if (level !== undefined && pointInPolygon(x, z, [ring]) && Math.abs(terrain.heightAt(x, z) - level) > .04 && !(gate && Math.hypot(x - gate.frame.x, z - gate.frame.z) < 30)) samples.push([x, z, level]); } }
    report.lot = terrain.gradeProfile(samples, { radius: 1.6, band: 1.2, clearance: 0, minClearance: -9, protect: (x, z) => inBuilding(x, z, C.alley?.pieces || []) });
  }
  return report;
}

/** Mata em volta de uma escadaria: árvores dos dois lados do eixo, fora dos pisos e das vias. */
function groveAround(S, C, roads) {
  const rnd = mulberry32(8011), trees = [], pts = S.path;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az), d = [(bx - ax) / L, (bz - az) / L];
    for (let s = 1; s < L; s += 2.6) for (const side of [-1, 1]) for (const ring of [0, 1]) {
      const off = side * (4.6 + ring * 5.2 + rnd() * 3.6), along = s + (rnd() - .5) * 2.4;
      const x = ax + d[0] * along - d[1] * off, z = az + d[1] * along + d[0] * off, street = nearestStreet(roads, x, z, 12);
      if (street && street.d - street.road.w / 2 < SIDEWALK + 1.2) continue;
      if (C.insideSolid?.(x, z, 1.6) || (C.inRegion && !C.inRegion(x, z, .4)) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3.1)) continue;
      trees.push({ x, z, s: 1.05 + rnd() * .55, r: rnd() * Math.PI * 2, v: rnd(), pink: false, grove: true });
    }
  }
  return trees;
}

/** Malhas, pisos, colisão e áreas sem árvores/carros dos marcos. */
/** `rendered(road)`: se a via ganha malha 3D (sem o entorno, as ruas de fora são só pintura no relevo) */
export function buildLandmarks(C, { renderer, terrain, world, roads, rendered }) {
  const kit = createKit(renderer), solids = [], surfaces = [], exclusions = [], entrances = [], trees = [], palms = [];
  const ground = (x, z) => terrain.heightAt(x, z), sidewalkAt = roads?.sidewalkHeightAt, surfaceAt = roads?.surfaceHeightAt;
  const take = (part) => { solids.push(...part.solids); surfaces.push(...part.surfaces); exclusions.push(...part.exclusions); if (part.entrances) entrances.push(...part.entrances); if (part.trees) trees.push(...part.trees.map((t) => ({ ...t, fixed: true }))); if (part.palms) palms.push(...part.palms); return part; };
  const plan = { stairways: [], portarias: [], locomotive: C.locomotive || null, alley: C.alley || null };

  for (const planned of C.stairways || []) {
    // cota real da calçada (a terraplenagem usou a estimativa do perfil da via)
    const first = planned.flights[0], head = planned.path[0], tail = planned.path.at(-1), last = planned.ramps.at(-1);
    const yTop = sidewalkAt?.(head[0] - first.d[0] * .5, head[1] - first.d[1] * .5), yEnd = last ? sidewalkAt?.(tail[0] + last.d[0] * .5, tail[1] + last.d[1] * .5) : NaN;
    const topY = Number.isFinite(yTop) && Math.abs(yTop - planned.topY) < .6 ? yTop : planned.topY;
    const endY = Number.isFinite(yEnd) && Math.abs(yEnd - planned.endY) < .6 ? yEnd : planned.endY + (topY - planned.topY);
    const S = resolveStairway(planned, { topY, riser: planned.riser, endY });
    take(buildStairway(kit, S, { ground, sawtoothFrom: planned.sawtoothFrom }));
    trees.push(...groveAround(S, C, world.roads));
    plan.stairways.push(S);
  }
  const roadClearance = (x, z) => { const s = nearestStreet(world.roads, x, z, 20); return s ? s.d - s.road.w / 2 : Infinity; };
  if (C.locomotive) plan.locomotive = { ...C.locomotive, ...take(buildLocomotive(kit, C.locomotive, { ground, clearance: roadClearance })) };
  plan.portarias = (C.portarias || []).map((P) => ({ ...P, ...take(buildPortaria(kit, P, { ground, clearance: roadClearance, surfaceAt, streetMesh: !rendered || !P.rua || rendered(P.rua) })) }));
  plan.portaria = plan.portarias[0] || null;
  if (C.lot) plan.lot = { ...C.lot, ...take(buildLot(kit, C.lot, { ground })) };
  if (C.pedestrianGate) plan.pedestrianGate = { ...C.pedestrianGate, ...take(buildPedestrianGate(kit, C.pedestrianGate, { ground, surfaceAt })) };
  if (C.goiabinha) plan.goiabinha = { ...C.goiabinha, ...take(buildGoiabinha(kit, C.goiabinha, { ground, streetMesh: !rendered || !C.goiabinha.avenida || rendered(C.goiabinha.avenida) })) };
  if (C.vilaYara) plan.vilaYara = { ...C.vilaYara, ...take(buildVilaYara(kit, C.vilaYara, { ground, streetMesh: !rendered || !C.vilaYara.rua || rendered(C.vilaYara.rua) })) };
  take(buildChegada(kit, C, { ground, surfaceAt, sidewalkAt }));
  // pisos já feitos (portaria, largo da Agência): a mata da ladeira não nasce em cima deles
  const floors = new SpatialGrid(6); for (const s of surfaces) { const xs = s.rings[0].map((p) => p[0]), zs = s.rings[0].map((p) => p[1]); floors.insertBox(s, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)); }
  const paved = (x, z, margin = .9) => [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]].some(([dx, dz]) => Number.isFinite(sidewalkAt?.(x + dx, z + dz)) || [...floors.query(x + dx, z + dz)].some((s) => pointInPolygon(x + dx, z + dz, s.rings)));
  const painel = take(buildEsquina(kit, C, { ground, roads: world.roads, sidewalkAt, paved })).painel;
  take(buildEntradas(kit, C, { ground, terrain, roads: world.roads }));
  // (o beco do Balança começa no asfalto do pátio)
  const lotAt = (x, z) => { let y = -Infinity; for (const s of plan.lot?.surfaces || []) if (s.y > y && pointInPolygon(x, z, s.rings)) y = s.y; return y; };
  const access = take(buildPrataAccess(kit, C, { ground, roads: world.roads, surfaceAt: (x, z, maxY) => Math.max(surfaceAt?.(x, z, maxY) ?? -Infinity, lotAt(x, z)), sidewalkAt }));
  plan.access = access.notes;

  const root = kit.finish('marcos-cidade-de-deus');
  if (painel) { const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches; plan.painel = createPainelScreen(painel, { reduced }); root.add(plan.painel.mesh); }
  const index = new SpatialGrid(8);
  for (const surface of surfaces) {
    // Pisos vizinhos (degrau/patamar) dividem uma aresta exata: alarga cada um 3 cm a partir do
    // centro para a consulta nunca cair na junta. Todos os pisos dos marcos são convexos.
    const ring = surface.rings[0], cx = ring.reduce((sum, p) => sum + p[0], 0) / ring.length, cz = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
    surface.rings = [ring.map(([x, z]) => { const d = Math.hypot(x - cx, z - cz) || 1; return [x + (x - cx) / d * .03, z + (z - cz) / d * .03]; })];
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of surface.rings[0]) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    index.insertBox(surface, x0, z0, x1, z1);
  }
  const surfaceHeightAt = (x, z, maxY = Infinity) => {
    let height = -Infinity;
    for (const surface of index.query(x, z)) if (surface.y <= maxY && surface.y > height && pointInPolygon(x, z, surface.rings)) height = surface.y;
    return height;
  };
  // a mata não invade pisos (o zigue-zague traz um lance para perto do recuo lateral de outro)
  const onFloor = (x, z) => [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].some(([dx, dz]) => Number.isFinite(surfaceHeightAt(x + dx, z + dz)));
  for (let i = trees.length - 1; i >= 0; i--) if (!trees[i].fixed && onFloor(trees[i].x, trees[i].z)) trees.splice(i, 1);
  const stats = { ...root.userData.stats, stairways: plan.stairways.length, risers: plan.stairways.reduce((sum, S) => sum + S.risers, 0), locomotive: !!C.locomotive, alley: !!C.alley?.stair, surfaces: surfaces.length, solids: solids.length, groveTrees: trees.length };
  root.userData.landmarks = stats;
  return { root, plan, stats, solids, surfaces, exclusions, entrances, trees, palms, surfaceHeightAt };
}
