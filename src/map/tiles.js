import * as THREE from 'three';
import { weathered } from '../shared/surfaces.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Malhas estáticas grandes (guias, calçadas, marcos, bases) cobrem o bairro inteiro numa chamada só:
// de qualquer ponto a placa processa tudo, inclusive no passe de sombra. Aqui elas viram ladrilhos que
// dividem os mesmos vértices, e o corte por campo de visão descarta o que está fora da tela.

const v = new THREE.Vector3();

/** separa os triângulos numa grade de `side` × `side` ladrilhos; o primeiro fica no próprio objeto, os outros viram filhos dele */
export function tileMesh(mesh, side = 3) {
  const source = mesh.geometry, pos = source.attributes.position, index = source.index;
  if (!source.boundingBox) source.computeBoundingBox();
  const { min, max } = source.boundingBox, w = (max.x - min.x) / side || 1, d = (max.z - min.z) / side || 1;
  const count = (index ? index.count : pos.count) / 3, at = (i) => (index ? index.getX(i) : i), groups = new Map();
  for (let t = 0; t < count; t++) {
    const a = at(t * 3), b = at(t * 3 + 1), c = at(t * 3 + 2);
    v.set(pos.getX(a) + pos.getX(b) + pos.getX(c), 0, pos.getZ(a) + pos.getZ(b) + pos.getZ(c)).multiplyScalar(1 / 3);
    const key = Math.min(side - 1, Math.floor((v.x - min.x) / w)) + side * Math.min(side - 1, Math.floor((v.z - min.z) / d));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(a, b, c);
  }
  if (groups.size < 2) return 1;
  const Index = pos.count > 65535 ? Uint32Array : Uint16Array, tiles = [...groups.values()].map((list) => {
    const g = new THREE.BufferGeometry();
    for (const name in source.attributes) g.setAttribute(name, source.attributes[name]);
    g.setIndex(new THREE.BufferAttribute(new Index(list), 1));
    const box = g.boundingBox = new THREE.Box3();
    for (const i of list) box.expandByPoint(v.fromBufferAttribute(pos, i));
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    return g;
  });
  mesh.geometry = tiles[0];
  for (const g of tiles.slice(1)) {
    const tile = new THREE.Mesh(g, mesh.material);
    tile.name = mesh.name; tile.castShadow = mesh.castShadow; tile.receiveShadow = mesh.receiveShadow; tile.renderOrder = mesh.renderOrder;
    Object.assign(tile.userData, mesh.userData);
    mesh.add(tile);
  }
  return tiles.length;
}

/** ladrilha as malhas estáticas grandes e espalhadas da cena: uns `share` triângulos por ladrilho, para não trocar triângulo por chamada */
export function tileStaticMeshes(root, { share = 6000, triangles = 12000, radius = 180 } = {}) {
  const picked = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.children.length || o.userData.dynamic || o.userData.tiled) return;
    const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position?.count || 0) / 3;
    if (n < triangles || g.morphAttributes.position) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (g.boundingSphere.radius > radius) picked.push(o);
  });
  let tiles = 0;
  for (const mesh of picked) { const g = mesh.geometry; tiles += tileMesh(mesh, Math.min(4, Math.ceil(Math.sqrt((g.index ? g.index.count : g.attributes.position.count) / 3 / share)))); }
  return { meshes: picked.length, tiles };
}

/**
 * Índices da malha do relevo com blocos quase planos simplificados em leque. A borda de todo bloco
 * mantém os vértices originais, então blocos de tamanhos diferentes se encontram sem fresta.
 * tolerance: desvio máximo em metros aceito no bloco (negativo: grade completa); skip(i, j): célula que não é desenhada.
 */
export function simplifiedGrid(nx, ny, H, { tolerance, skip = () => false, largest = 16 }) {
  const out = [], vertex = (i, j) => j * nx + i;
  const cell = (i, j) => { if (!skip(i, j)) { const a = vertex(i, j), b = vertex(i, j + 1), c = vertex(i + 1, j + 1), d = vertex(i + 1, j); out.push(a, b, d, b, c, d); } };
  const flat = (i, j, n) => {
    const h = n / 2, hc = H(i + h, j + h), limit = tolerance;
    if (limit < 0) return false;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (skip(i + x, j + y)) return false;
    for (let y = 1; y < n; y++) for (let x = 1; x < n; x++) {
      const u = x - h, w = y - h, t = Math.max(Math.abs(u), Math.abs(w)) / h;
      if (!t) continue;
      const bx = i + h + u / t, by = j + h + w / t, x0 = Math.floor(bx + 1e-9), y0 = Math.floor(by + 1e-9), fx = Math.max(0, bx - x0), fy = Math.max(0, by - y0);
      const hb = fx > 1e-9 ? H(x0, y0) * (1 - fx) + H(x0 + 1, y0) * fx : fy > 1e-9 ? H(x0, y0) * (1 - fy) + H(x0, y0 + 1) * fy : H(x0, y0);
      if (Math.abs(hc + (hb - hc) * t - H(i + x, j + y)) > limit) return false;
    }
    return true;
  };
  const block = (i, j, n) => {
    if (n < 4) { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (i + x < nx - 1 && j + y < ny - 1) cell(i + x, j + y); return; }
    if (i + n < nx && j + n < ny && flat(i, j, n)) {
      const c = vertex(i + n / 2, j + n / 2);
      for (let k = 0; k < n; k++) out.push(c, vertex(i + k + 1, j), vertex(i + k, j), c, vertex(i + n, j + k + 1), vertex(i + n, j + k), c, vertex(i + k, j + n), vertex(i + k + 1, j + n), c, vertex(i, j + k), vertex(i, j + k + 1));
      return;
    }
    const h = n / 2;
    for (const [x, y] of [[0, 0], [h, 0], [0, h], [h, h]]) if (i + x < nx - 1 && j + y < ny - 1) block(i + x, j + y, h);
  };
  for (let j = 0; j < ny - 1; j += largest) for (let i = 0; i < nx - 1; i += largest) block(i, j, largest);
  return out;
}

const plain = (o) => {
  const m = o.material;
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.children.length || !o.visible || o.userData.dynamic || o.userData.keepStandard) return false;
  return m?.isMeshStandardMaterial && !m.map && !m.transparent && !m.vertexColors && !m.alphaTest && !m.polygonOffset && !m.flatShading && !m.emissive.getHex() && !!o.geometry.attributes.normal;
};

/**
 * Junta as peças de cor lisa e paradas de `root` em poucas malhas com a cor nos vértices: dezenas de
 * chamadas (e o dobro com a sombra) viram uma por combinação de sombra e face. Peças dentro de um
 * Object3D sem nome ficam fora: são as que se mexem (cancelas).
 */
export function mergePlainMeshes(root) {
  root.updateMatrixWorld(true);
  const groups = new Map(), inverse = root.matrixWorld.clone().invert(), m = new THREE.Matrix4(), color = new THREE.Color();
  const visit = (o) => {
    if (o !== root && !o.name && o.type === 'Object3D' || !o.visible) return;
    if (plain(o)) { const key = `${o.castShadow}|${o.receiveShadow}|${o.material.side}|${!!o.userData.noPaintball}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o); }
    for (const child of o.children) visit(child);
  };
  visit(root);
  let removed = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const parts = list.map((o) => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const name in g.attributes) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      g.applyMatrix4(m.multiplyMatrices(inverse, o.matrixWorld));
      const n = g.attributes.position.count, rgb = new Uint16Array(n * 3);
      color.copy(o.material.color);
      for (let i = 0; i < n; i++) { rgb[i * 3] = color.r * 65535; rgb[i * 3 + 1] = color.g * 65535; rgb[i * 3 + 2] = color.b * 65535; }
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3, true));
      return g;
    });
    const first = list[0], mesh = new THREE.Mesh(mergeGeometries(parts, false), weathered(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: first.material.side })));
    mesh.name = 'pecas-lisas'; mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow;
    if (first.userData.noPaintball) mesh.userData.noPaintball = true;
    for (const o of list) { o.removeFromParent(); o.geometry.dispose(); }
    root.add(mesh); removed += list.length - 1;
  }
  return removed;
}
