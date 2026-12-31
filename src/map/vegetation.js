import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../shared/rng.js';
import { pointInPolygon } from '../shared/geo.js';
import { LOBES } from './foliage.js';
import { createFoliageCloud, createCanopyCrown, createFoliageMaterial, createFoliageShade, createSidewalkTrees } from './nature.js';
import { bark } from '../shared/surfaces.js';
import { halveTrees } from '../shared/tree-density.js';

// Árvores: as mapeadas no OSM (pontos e fileiras) + preenchimento por densidade em
// matas, praças e áreas verdes reais + arborização de calçada. Tudo em InstancedMesh.
// Dentro do campus Cidade de Deus as árvores vêm das copas reais (ver campus.js).

const DENSITY = { wood: 1 / 40, park: 1 / 110, golf: 1 / 1400, grass: 1 / 260, scrub: 1 / 160, sports: 1 / 700, school: 1 / 600 };
const MAX_TREES = 16000;

/** options.exclude: lista de polígonos (rings) onde não plantar */
export function buildVegetation(world, masks, terrain, options = {}) {
  if (options.enabled === false) {
    const root = new THREE.Group(); root.name = 'vegetacao';
    return { root, count: 0 };
  }
  const rnd = mulberry32(4242);
  const trees = [];
  const excluded = (x, z) => (options.exclude || []).some((rings) => pointInPolygon(x, z, rings));
  const add = (x, z, scale = 1) => {
    if (trees.length >= MAX_TREES || excluded(x, z)) return;
    trees.push({ x, z, s: scale * (0.75 + rnd() * 0.6), r: rnd() * Math.PI * 2, v: rnd() });
  };

  for (const p of world.points) if (p.tags.natural === 'tree') add(p.x, p.z, 1.1);

  for (const row of world.treeRows)
    for (let i = 0; i < row.length - 1; i++) {
      const [ax, az] = row[i], [bx, bz] = row[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < L; s += 7) add(ax + ((bx - ax) * s) / L, az + ((bz - az) * s) / L);
    }

  for (const a of world.areas) {
    if (trees.length >= MAX_TREES) break;
    const dens = DENSITY[a.kind];
    if (!dens) continue;
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const [x, z] of a.rings[0]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    const n = Math.round((maxX - minX) * (maxZ - minZ) * dens);
    for (let i = 0; i < n && trees.length < MAX_TREES; i++) {
      // no golfe, árvores em bosques (aglomerados), não espalhadas no fairway
      const x = minX + rnd() * (maxX - minX), z = minZ + rnd() * (maxZ - minZ);
      if (!pointInPolygon(x, z, a.rings) || masks.tree.get(x, z)) continue;
      if (a.kind === 'golf') {
        for (let k = 0; k < 6; k++) {
          const xx = x + (rnd() - 0.5) * 18, zz = z + (rnd() - 0.5) * 18;
          if (pointInPolygon(xx, zz, a.rings) && !masks.tree.get(xx, zz)) add(xx, zz, 1.2);
        }
      } else add(x, z, a.kind === 'wood' ? 1.2 : 1);
    }
  }

  // Ritmo regular nos passeios; máscara e vias transversais preservam as travessias.
  const streetTrees = trees.length < MAX_TREES ? createSidewalkTrees(world.roads, {
    existing: trees,
    allowed: (x, z) => !excluded(x, z) && !masks.tree.get(x, z),
    size: 0.9,
  }) : [];
  trees.push(...streetTrees.slice(0, Math.max(0, MAX_TREES - trees.length)));

  const reduced = halveTrees(trees);
  const root = makeTreeMeshes(reduced, terrain, { quality: options.quality, sidewalkHeightAt: options.sidewalkHeightAt });
  root.name = 'vegetacao';
  return { root, count: reduced.length };
}

// ---------------------------------------------------------------- malhas (reutilizadas pelo campus)
const shared = new Map();
/** copa larga e aberta em andares, das árvores altas de pernadas em pé que fecham sobre as ruas da matriz */
const VASE_LOBES = [[0, .34, 0, .5], [.66, .02, .12, .4], [-.52, .1, .46, .42], [-.4, -.04, -.6, .4], [.34, .16, -.56, .42], [.24, .08, .66, .38]];
function sharedAssets(cardCount, detail, vase = false) {
  const key = `${cardCount}:${detail}:${vase}`;
  if (shared.has(key)) return shared.get(key);
  const wood = [];
  /** galho curvo e afinado pelos pontos `path`, com o raio de cada um: anéis ligados, casca em volta (u) e ao longo (v) */
  const limb = (path, radii, sides) => {
    const pts = path.map((p) => new THREE.Vector3(...p)), curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), n = Math.ceil((pts.length - 1) * (sides > 6 ? 1.5 : 1)), pos = [], nor = [], uv = [], idx = [], t = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), c = new THREE.Vector3(); let along = 0, last = null, lastR = radii[0];
    for (let i = 0; i <= n; i++) {
      const k = i / n * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(k)), r = radii[j] + (radii[j + 1] - radii[j]) * (k - j);
      curve.getPoint(i / n, c); curve.getTangent(i / n, t); if (sides > 6) t.set(0, 1, 0);   // (o tronco tem anéis sempre deitados: a base larga não se dobra)
      w.set(0, 0, 1).cross(t).normalize(); if (!w.lengthSq()) w.set(1, 0, 0); u.copy(t).cross(w);
      if (last) along += last.distanceTo(c) + (sides > 6 ? Math.abs(r - lastR) * .8 : 0); lastR = r; last = c.clone();
      for (let s = 0; s <= sides; s++) {
        // tronco com nervuras largas, e não um cano: o raio varia em volta
        const a = s / sides * Math.PI * 2, bump = sides > 6 ? 1 + .09 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5) : 1, x = Math.cos(a) * r * bump, z = Math.sin(a) * r * bump;
        pos.push(c.x + w.x * x + u.x * z, c.y + w.y * x + u.y * z, c.z + w.z * x + u.z * z); nor.push(w.x * Math.cos(a) + u.x * Math.sin(a), w.y * Math.cos(a) + u.y * Math.sin(a), w.z * Math.cos(a) + u.z * Math.sin(a)); uv.push(s / sides * Math.max(1, Math.round(r * 9)), along * 3);
      }
      if (i) for (let s = 0; s < sides; s++) { const p = (i - 1) * (sides + 1) + s, q = p + sides + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
    }
    const g = new THREE.BufferGeometry(); for (const [name, list, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size)); g.setIndex(idx); wood.push(g);
  };
  if (vase) {
    // tronco que logo se abre em pernadas quase em pé, cada uma com um garfo no alto
    limb([[0, 0, 0], [.01, .035, 0], [.03, .14, .01], [.02, .3, 0]], [.40, .28, .235, .20], 8);
    for (let k = 0; k < 8; k++) {
      const a = k * 2.4 + .3, c = Math.cos(a), s = Math.sin(a), lean = k ? .5 + (k * 37 % 10) / 11 : .08, y = .2 + (k * 3 % 4) * .025, sway = (k % 2 ? 1 : -1) * .09, elbow = [c * lean * .5 - s * sway, .62, s * lean * .5 + c * sway], tip = [c * lean * 1.15, 1.04, s * lean * 1.15];
      limb([[c * .05, y, s * .05], [c * lean * .2 + s * sway * .4, .4, s * lean * .2 - c * sway * .4], elbow, tip], [.115, .095, .068, .028], 4);
      limb([elbow, [c * lean * 1.05 - s * .2, .82, s * lean * 1.05 + c * .2], [c * lean * 1.5 - s * .34, 1.0, s * lean * 1.5 + c * .34]], [.05, .034, .016], 3);
    }
  } else if (detail) {
    // tronco com a base alargada que se abre em pernadas tortas, como as sibipirunas e tipuanas da matriz
    limb([[0, 0, 0], [.01, .045, .01], [.05, .2, .02], [.0, .36, .05], [.03, .5, .02]], [.42, .29, .225, .195, .17], 8);
    for (const [x, z, y, s] of [[.95, .22, 1.04, .1], [-.72, .62, 1.0, -.12], [-.2, -.95, 1.02, .09], [.3, .75, 1.06, -.08]]) {
      const mid = [x * .46 - z * s, .72, z * .46 + x * s];
      limb([[.03, .42, .02], [x * .16 + z * s, .55, z * .16 - x * s], mid, [x, y, z]], [.125, .10, .072, .03], 4);
      limb([mid, [x * .8 + z * .28, .88, z * .8 - x * .28], [x * 1.05 + z * .5, 1.02, z * 1.05 - x * .5]], [.052, .034, .015], 3);
    }
    limb([[.03, .46, .02], [.09, .74, -.03], [.06, 1.08, .06]], [.14, .09, .04], 5);
  } else limb([[0, 0, 0], [.04, .4, .02], [0, 1, 0]], [.24, .17, .11], 4);
  const assets = {
    trunkGeo: mergeGeometries(wood), crownGeo: detail ? createCanopyCrown(cardCount, 1, vase ? { seed: 77, lobes: VASE_LOBES } : {}) : createFoliageCloud(cardCount),
    farTrunk: new THREE.CylinderGeometry(0.14, 0.22, 1, 4, 1, true).translate(0, 0.5, 0),
    farGeo: detail ? createCanopyCrown(vase ? 20 : 14, -1, { seed: 77, lobes: vase ? VASE_LOBES : LOBES.slice(0, 4) }) : null, shadeGeo: detail ? createCanopyCrown(vase ? 26 : 18, 0, { bare: true, ...(vase && { lobes: VASE_LOBES }) }) : null,
    trunkMat: barkMaterial(vase ? 0xd8cfc2 : 0xf0e4d2),
    crownMat: createFoliageMaterial({ vertexColors: detail }),
    shadeMat: detail ? createFoliageShade() : null,
    soilGeo: new THREE.BoxGeometry(1.0, 0.06, 1.0),
    soilMat: new THREE.MeshStandardMaterial({ color: 0x493b2c, roughness: 1 }),
  };
  wood.forEach((geometry) => geometry.dispose());
  shared.set(key, assets);
  return assets;
}

/** casca: textura e relevo próprios, repetidos em metros do mundo ao longo do tronco (cada árvore tem uma altura) */
function barkMaterial(color) {
  const { map, normalMap } = bark(), material = new THREE.MeshStandardMaterial({ color: map ? color : 0x857a69, roughness: 1 });
  if (!map) return material;
  material.map = map; material.normalMap = normalMap; material.normalScale.set(1.1, 1.1);
  material.onBeforeCompile = (shader) => { shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
    #ifdef USE_INSTANCING
      float barkAlong = length(instanceMatrix[1].xyz) * .16; vMapUv.y *= barkAlong; vNormalMapUv.y *= barkAlong;
    #endif`); };
  material.customProgramCacheKey = () => 'casca-v1';
  return material;
}

const GREENS = ['#4d6b33', '#587639', '#435f2e', '#63803d', '#3b552b', '#6d8842', '#566f30'].map((c) => new THREE.Color(c));
const IPE = new THREE.Color('#d9579a'); // ipê-rosa florido

/**
 * trees: [{ x, z, s (escala), r (rotação), v (0..1 variação), pink?, copa? (raio), tronco? (altura) }]
 * As copas do campus têm uma versão leve para longe; root.userData.updateLod(posição) alterna por bloco.
 * instâncias agrupadas diretamente em blocos de 84 m (125 m nas árvores simples) (frustum culling por bloco)
 */
export function makeTreeMeshes(trees, terrain, { quality = 'high', detail = false, farOnly = false, vase = false, sidewalkHeightAt } = {}) {
  if (farOnly) detail = true;   // só a copa leve e um tronco simples: vizinhança
  const cardCount = (quality === 'low' ? (detail ? 40 : 16) : quality === 'med' ? (detail ? 64 : 18) : (detail ? 84 : 20)) * (vase ? 1.4 : 1);
  const { trunkGeo, crownGeo, farGeo, shadeGeo, farTrunk, trunkMat, crownMat, shadeMat, soilGeo, soilMat } = sharedAssets(cardCount, detail, vase);
  const block = farOnly ? 260 : detail ? 84 : 125, chunks = new Map(), beds = [];
  for (const t of trees) {
    const k = Math.floor(t.x / block) + ',' + Math.floor(t.z / block);
    if (!chunks.has(k)) chunks.set(k, []);
    chunks.get(k).push(t);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color();
  const root = new THREE.Group(), lod = [];
  for (const list of chunks.values()) {
    const trunk = new THREE.InstancedMesh(farOnly ? farTrunk : trunkGeo, trunkMat, list.length);
    const crown = new THREE.InstancedMesh(farOnly ? farGeo : crownGeo, crownMat, list.length);
    // Query the finished pavement once per tree, not three times per soil/trunk.
    const heights = list.map(t => t.sidewalk ? sidewalkHeightAt?.(t.x, t.z) : undefined);
    list.forEach((t, i) => { if (t.sidewalk && Number.isFinite(heights[i])) beds.push([t, heights[i]]); });
    list.forEach((t, i) => {
      const walkY = heights[i];
      const y = Number.isFinite(walkY) ? walkY : terrain.heightAt(t.x, t.z);
      const h = t.tronco ?? 2.4 * t.s, cr = t.copa ?? 2.15 * t.s, girth = t.copa ? .8 + t.copa * .13 : t.s;
      const flat = t.forma ?? (detail ? .62 + t.v * .22 : .75 + t.v * .25);   // (`forma`: altura da copa em relação ao raio)
      m.compose(p.set(t.x, y - 0.2, t.z), q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.r), sc.set(girth, h + 0.2 + cr * (detail ? .25 + flat * .3 : .25), girth));
      trunk.setMatrixAt(i, m);
      m.compose(p.set(t.x, y + h + cr * (detail ? flat * .72 : .55), t.z), q, sc.set(cr * (1.05 + t.v * 0.2), cr * flat, cr));
      crown.setMatrixAt(i, m);
      if (t.pink) col.copy(IPE).offsetHSL(0, 0, (t.v - 0.5) * 0.08);
      else if (t.roxa) col.set('#4d4238').offsetHSL(0, 0, (t.v - 0.5) * 0.05);   // folhagem arroxeada
      else col.copy(GREENS[Math.min(GREENS.length - 1, Math.floor(t.v * GREENS.length))]).offsetHSL(0, 0, (t.v - 0.5) * 0.06 - 0.025);
      crown.setColorAt(i, col);
    });
    trunk.computeBoundingSphere();
    crown.computeBoundingSphere();
    // The campus retains detailed wood and sun shadows; the surrounding city
    // uses compact silhouettes and no extra forest shadow passes.
    trunk.castShadow = detail && !farOnly;
    // A copa cheia não projeta sombra: quem projeta é a versão leve dela (copas-sombra, abaixo).
    crown.castShadow = false;
    trunk.name = 'troncos';
    crown.name = 'copas';
    trunk.userData.spatiallyPartitioned = crown.userData.spatiallyPartitioned = true;
    root.add(trunk, crown);
    if (farGeo && !farOnly && list.length > 3) {
      const far = new THREE.InstancedMesh(farGeo, crownMat, list.length);
      far.instanceMatrix = crown.instanceMatrix; far.instanceColor = crown.instanceColor;   // mesmas árvores
      far.name = 'copas-longe'; far.visible = false; far.castShadow = false;
      far.userData.spatiallyPartitioned = true;
      far.computeBoundingSphere();
      const stem = new THREE.InstancedMesh(farTrunk, trunkMat, list.length);
      stem.instanceMatrix = trunk.instanceMatrix; stem.boundingSphere = trunk.boundingSphere;
      stem.name = 'troncos-longe'; stem.visible = false; stem.userData.spatiallyPartitioned = true;
      const near = [crown, trunk];
      if (quality !== 'low') {
        // sombra rendilhada das copas: a versão leve, só no passe de sombra e só nos blocos de perto
        const shade = new THREE.InstancedMesh(shadeGeo, shadeMat, list.length);
        shade.instanceMatrix = crown.instanceMatrix; shade.boundingSphere = crown.boundingSphere;
        shade.name = 'copas-sombra'; shade.castShadow = true;
        // (nenhuma instância no passe de cor: a malha só existe para o mapa de sombra)
        shade.onBeforeShadow = () => { shade.count = list.length; }; shade.onBeforeRender = () => { shade.count = 0; }; shade.userData.spatiallyPartitioned = true;
        root.add(shade); near.push(shade);
      }
      root.add(far, stem); lod.push({ near, far: [far, stem], sphere: crown.boundingSphere });
    }
  }
  // canteiros da calçada: poucos triângulos, uma chamada só
  if (beds.length) {
    const soil = new THREE.InstancedMesh(soilGeo, soilMat, beds.length);
    // Soil surface sits 4 cm above the finished pavement, not coplanar with it.
    beds.forEach(([t, top], i) => soil.setMatrixAt(i, m.compose(p.set(t.x, top + 0.01, t.z), q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.sidewalkYaw || 0), sc.set(1, 1, 1))));
    soil.name = 'canteiros-quadrados-arvores'; soil.receiveShadow = true; soil.userData.spatiallyPartitioned = true;
    soil.computeBoundingSphere(); root.add(soil);
  }
  root.userData.updateLod = (position, reach = quality === 'low' ? 52 : quality === 'med' ? 78 : 135) => {
    for (const { near, far, sphere: s } of lod) {
      const away = Math.hypot(s.center.x - position.x, s.center.y - position.y, s.center.z - position.z) - s.radius;
      for (const mesh of far) mesh.visible = away > reach;
      for (const mesh of near) mesh.visible = away <= reach;
    }
  };
  return root;
}

/** palmeiras-imperiais (tronco alto e fino + leque de folhas) */
export function makePalmMeshes(palms, terrain) {
  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.23, 1, 8, 1, true);
  trunkGeo.translate(0, 0.5, 0);
  // Frondes arqueadas e folíolos abertos, como as palmeiras dos jardins reais.
  const leaf = palmFrond();
  const leaves = [];
  for (let k = 0; k < 8; k++) { const g = leaf.clone(); g.rotateY((k / 8) * Math.PI * 2); leaves.push(g); }
  const crownGeo = mergeLeaves(leaves);
  const trunk = new THREE.InstancedMesh(trunkGeo, barkMaterial(0xe2d6c4), palms.length);
  const crown = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ color: 0x5f7c34, roughness: 0.75, flatShading: true, side: THREE.DoubleSide }), palms.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  palms.forEach((pl, i) => {
    const y = terrain.heightAt(pl.x, pl.z);
    const h = pl.h || 12;
    trunk.setMatrixAt(i, m.compose(p.set(pl.x, y - 0.2, pl.z), q.identity(), s.set(1, h, 1)));
    crown.setMatrixAt(i, m.compose(p.set(pl.x, y + h - 0.3, pl.z), q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, pl.r || 0), s.set(1, 1, 1)));
  });
  trunk.castShadow = crown.castShadow = true;
  trunk.computeBoundingSphere();
  crown.computeBoundingSphere();
  const g = new THREE.Group();
  g.name = 'palmeiras';
  g.add(trunk, crown);
  return g;
}

function palmFrond() {
  const positions = [];
  const at = (t, side = 0) => [t * 4.2, Math.sin(t * Math.PI) * 0.65 - t * t * 1.6, side];
  const triangle = (a, b, c) => positions.push(...a, ...b, ...c);
  for (let i = 0; i < 10; i++) {
    const t = i / 10, u = (i + 1) / 10, width = 0.075 * (1 - t) + 0.018;
    const a = at(t, -width), b = at(t, width), c = at(u, width * 0.8), d = at(u, -width * 0.8);
    triangle(a, c, b); triangle(a, d, c);
  }
  for (let i = 1; i < 14; i++) for (const side of [-1, 1]) {
    const t = i / 15, base = at(t, side * 0.025), width = Math.sin(t * Math.PI) * 0.62;
    const tip = at(t + 0.10, side * width); tip[1] -= 0.16;
    const end = at(t + 0.06, side * 0.025);
    triangle(base, tip, end);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function mergeLeaves(geoms) {
  const pos = [];
  for (const g of geoms) {
    const ng = g.index ? g.toNonIndexed() : g;
    pos.push(...ng.attributes.position.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.computeVertexNormals();
  return out;
}
