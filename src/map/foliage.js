import * as THREE from 'three';
import { mulberry32 } from '../shared/rng.js';
import { softEdges } from '../shared/surfaces.js';

// Folhagem semirrealista: um atlas de ramos com folhas de verdade (forma, nervura e tons), o material com
// luz contínua e folha contra o sol, a copa das árvores e a "casca de folhas" que cobre arbustos e cercas vivas.

export const time = { value: 0 };

let leafMap;
/** células do atlas de ramos (ATLAS x ATLAS) */
const ATLAS = 2, CELL = 512, SIZE = ATLAS * CELL;
/** cada célula: ramos que saem do centro, com folhas alternadas dos dois lados, das escuras (fundo) às claras (frente) */
export function foliageTexture() {
  if (leafMap) return leafMap;
  const real = typeof document !== 'undefined', size = real ? SIZE : 4, data = new Uint8Array(size * size * 4);
  if (real) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    const g = canvas.getContext('2d', { willReadFrequently: true }), rnd = mulberry32(6121);
    const leaf = (x, y, turn, long, wide, light) => {
      const warm = rnd() * .22, c = (k) => `rgb(${light * k * (.92 + warm) | 0},${light * k | 0},${light * k * (.70 - warm * .5) | 0})`;
      g.save(); g.translate(x, y); g.rotate(turn);
      g.fillStyle = c(1); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(long * .42, -wide, long, 0); g.quadraticCurveTo(long * .42, wide, 0, 0); g.fill();
      g.fillStyle = c(.84); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(long * .42, wide, long, 0); g.closePath(); g.fill();   // (metade de baixo, um tom abaixo)
      g.strokeStyle = c(1.22); g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 0); g.lineTo(long * .9, 0); g.stroke();
      g.restore();
    };
    for (let cell = 0; cell < ATLAS * ATLAS; cell++) {
      const cx = (cell % ATLAS + .5) * CELL, cy = (Math.floor(cell / ATLAS) + .5) * CELL, twigs = 11 + cell % 3;
      g.save(); g.beginPath(); g.rect(cx - CELL / 2 + 3, cy - CELL / 2 + 3, CELL - 6, CELL - 6); g.clip();
      for (let layer = 0; layer < 3; layer++) for (let t = 0; t < twigs; t++) {
        const angle = (t + rnd() * .7 + layer * .33) / twigs * Math.PI * 2, reach = CELL * (.485 - layer * .07) * (.70 + rnd() * .30), curl = (rnd() - .5) * 1.1, at = (d) => { const a = angle + curl * d; return [cx + Math.cos(a) * d * reach, cy + Math.sin(a) * d * reach, a + curl * d]; };
        g.strokeStyle = `rgba(74,62,44,${.55 + layer * .15})`; g.lineWidth = 3.2 - layer * .7; g.beginPath(); g.moveTo(cx, cy); for (let k = 1; k <= 8; k++) { const [x, y] = at(k / 8); g.lineTo(x, y); } g.stroke();
        for (let k = 0; k < 20; k++) {
          const d = .08 + .92 * (k + rnd() * .6) / 20, [x, y, a] = at(d), side = k % 2 ? 1 : -1, light = 62 + layer * 44 + rnd() * 62;
          leaf(x, y, a + side * (.55 + rnd() * .55), 25 + rnd() * 16 - d * 5, 7 + rnd() * 4, light);
          if (k === 19) leaf(x, y, a, 30, 8, light + 10);
        }
      }
      g.restore();
    }
    data.set(g.getImageData(0, 0, size, size).data);
    // o fundo transparente leva a cor média das folhas: sem ele a borda filtrada fica com halo escuro
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 40) { data[i] = 132; data[i + 1] = 138; data[i + 2] = 92; }
  } else data.fill(255);
  leafMap = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  leafMap.minFilter = THREE.LinearMipmapLinearFilter; leafMap.magFilter = THREE.LinearFilter;
  leafMap.wrapS = leafMap.wrapT = THREE.RepeatWrapping;
  leafMap.generateMipmaps = true; leafMap.anisotropy = 4;
  leafMap.needsUpdate = true;
  return leafMap;
}
/** cantos de uma carta na célula `i` do atlas */
export const cardUv = (i, u, v) => [(i % ATLAS + .01 + u * .98) / ATLAS, (Math.floor(i / ATLAS) % ATLAS + .01 + v * .98) / ATLAS];

const FRONT = new THREE.Vector3(0, 0, 1), turn = new THREE.Quaternion();
const CARD = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
/** gomos [x, y, z, raio] da copa comum: uma copa é um conjunto deles, como nas árvores de verdade */
export const LOBES = [[0, .10, 0, .62], [.48, -.06, .14, .42], [-.38, .02, .38, .44], [-.14, -.10, -.50, .43], [.26, .26, -.34, .36], [-.44, .20, -.20, .34], [.16, .22, .46, .36]];

/**
 * Copa cheia para as árvores do campus: miolo fechado e irregular, que aparece de qualquer ângulo
 * (de cima inclusive), com ramos em volta. A cor dos vértices escurece por dentro e por baixo.
 * `detail`: miolo dos gomos (1 redondo, 0 facetado, -1 octaedro, para longe); `bare`: só as folhas, sem miolo (sombra)
 */
export function createCanopyCrown(cards = 40, detail = 1, { seed = 911, lobes = LOBES, bare = false } = {}) {
  const rnd = mulberry32(seed), positions = [], normals = [], uvs = [], colors = [];
  const p = new THREE.Vector3(), radial = new THREE.Vector3(), centre = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const push = (v, u, w, shade) => {
    // normal da copa inteira misturada à do gomo: volume com luz contínua
    positions.push(v.x, v.y, v.z); normals.push(n.x, n.y, n.z); uvs.push(u, w); colors.push(shade, shade, shade);
  };
  const total = lobes.reduce((sum, l) => sum + l[3] ** 2, 0), cores = [detail, Math.min(0, detail)].map((d) => (d < 0 ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, d)).attributes.position);
  for (const [lx, ly, lz, lr] of lobes) {
    const core = cores[lr > .6 ? 0 : 1];   // (só o gomo do meio tem miolo redondo: nos outros as folhas cobrem as quinas)
    centre.set(lx, ly, lz);
    for (let i = 0; i < (bare ? 0 : core.count); i++) {
      radial.fromBufferAttribute(core, i).normalize();
      const ripple = .62 + .07 * Math.sin(radial.x * 5 + lx * 9) + .07 * Math.sin(radial.z * 6 + radial.y * 4);
      p.copy(radial).multiplyScalar(lr * ripple).add(centre); n.copy(p).multiplyScalar(.6).add(radial).normalize();
      push(p, 9 + Math.atan2(radial.z, radial.x) * .62, 9 + radial.y * .9, .30 + .30 * (radial.y + 1) / 2);   // (uv > 4: miolo, ver createFoliageMaterial)
    }
    const own = Math.max(3, Math.round(cards * lr ** 2 / total));
    for (let i = 0; i < own; i++) {
      const y = 1 - (i + .5) / own * 1.72, a = i * 2.39996 + rnd() * .6, r = Math.sqrt(Math.max(0, 1 - y * y));
      radial.set(Math.cos(a) * r, y, Math.sin(a) * r);
      const size = lr * (.46 + rnd() * .2), reach = lr * (.62 + rnd() * .34), shade = .56 + .46 * (y + 1) / 2 + rnd() * .16;
      // de frente para fora, com inclinação: cobre o miolo e, de perfil, sobram as cartas vizinhas
      q.setFromUnitVectors(FRONT, radial).multiply(turn.setFromEuler(e.set((rnd() - .5) * 1.5, (rnd() - .5) * 1.5, rnd() * Math.PI)));
      p.copy(radial).multiplyScalar(reach).add(centre); n.copy(p).multiplyScalar(.6).add(radial).normalize();
      const at = p.clone();
      for (const [cx, cy, u, w] of CARD) push(p.set(cx * size, cy * size, 0).applyQuaternion(q).add(at), ...cardUv(i, u, w), shade);
    }
  }
  return pack({ positions, normals, uvs, colors });
}

function pack({ positions, normals, uvs, colors }) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, list, k] of [['position', positions, 3], ['normal', normals, 3], ['uv', uvs, 2], ['color', colors, 3]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, k));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Casca de folhas sobre um volume simples (arbusto, sebe, cerca viva): o volume fica escuro, como miolo, e
 * ramos pequenos cobrem cada face. `triangles`: [x, y, z] × 3 por face, para fora; `tint(i)`: cor da face i.
 */
export function leafShell(triangles, tint, { density = 24, size = .2, seed = 517 } = {}) {
  const rnd = mulberry32(seed), out = { positions: [], normals: [], uvs: [], colors: [] };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), l = new THREE.Vector3(), p = new THREE.Vector3(), at = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
  const push = (v, u, w, color, k) => { out.positions.push(v.x, v.y, v.z); out.normals.push(l.x, l.y, l.z); out.uvs.push(u, w); out.colors.push(color.r * k, color.g * k, color.b * k); };
  // primeiro todo o miolo, depois as cartas embaralhadas: de longe basta desenhar o começo da lista (leafVolumes)
  const cards = [];
  for (let t = 0; t < triangles.length; t += 9) {
    a.fromArray(triangles, t); b.fromArray(triangles, t + 3); c.fromArray(triangles, t + 6);
    n.copy(b).sub(a).cross(p.copy(c).sub(a)); const area = n.length() / 2; if (area < 1e-6) continue; n.normalize();
    const color = tint(t / 9); l.copy(n);
    for (const v of [a, b, c]) push(v, 1025 + (v.x + v.z) * .7, 9 + (v.y + v.z * .4) * .7, color, .27);
    if (n.y < -.5) continue;
    for (let k = Math.floor(area * density + rnd()); k > 0; k--) cards.push([rnd(), t, k]);
  }
  const core = out.positions.length / 3;
  cards.sort((x, y) => x[0] - y[0]);
  let last = -1, color;
  for (const [, t, k] of cards) {
    if (t !== last) { a.fromArray(triangles, t); b.fromArray(triangles, t + 3); c.fromArray(triangles, t + 6); n.copy(b).sub(a).cross(p.copy(c).sub(a)).normalize(); color = tint(t / 9); last = t; }
    {
      let u = rnd(), w = rnd(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
      at.copy(a).addScaledVector(p.copy(b).sub(a), u).addScaledVector(p.copy(c).sub(a), w).addScaledVector(n, .02 + rnd() * size * .5);
      const s = size * (.75 + rnd() * .6); q.setFromUnitVectors(FRONT, n).multiply(turn.setFromEuler(e.set((rnd() - .5) * 1.5, (rnd() - .5) * 1.5, rnd() * Math.PI * 2)));
      l.copy(n).addScaledVector(UP, .35 + rnd() * .3).normalize();
      const shade = .72 + rnd() * .38, i = k + (t / 9 | 0);
      for (const [cx, cy, cu, cv] of CARD) push(p.set(cx * s, cy * s, 0).applyQuaternion(q).add(at), ...cardUv(i, cu, cv), color, shade);
    }
  }
  const geometry = pack(out); geometry.userData.core = core;
  return geometry;
}

/** arbustos, sebes e forração em blocos de `cell` metros: de perto todas as folhas, de longe só parte delas sobre o miolo */
export function leafVolumes(triangles, tint, { cell = 46, name = 'folhagem', shadow = true, ...options } = {}) {
  const root = new THREE.Group(), blocks = new Map(), material = createFoliageMaterial({ vertexColors: true }); root.name = name;
  for (let t = 0; t < triangles.length; t += 9) {
    const key = `${Math.floor((triangles[t] + triangles[t + 3] + triangles[t + 6]) / 3 / cell)},${Math.floor((triangles[t + 2] + triangles[t + 5] + triangles[t + 8]) / 3 / cell)}`;
    if (!blocks.has(key)) blocks.set(key, []); blocks.get(key).push(t);
  }
  for (const list of blocks.values()) {
    const geometry = leafShell(list.flatMap((t) => triangles.slice(t, t + 9)), (i) => tint(list[i] / 9), options), { core } = geometry.userData, all = geometry.attributes.position.count, { center, radius } = geometry.boundingSphere;
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.castShadow = shadow; mesh.userData.tiled = true;
    const thin = (camera) => { const d = Math.max(0, Math.hypot(camera.position.x - center.x, camera.position.z - center.z) - radius), k = d < 22 ? 1 : d < 50 ? .55 : d < 95 ? .28 : .1; geometry.setDrawRange(0, core + Math.floor((all - core) / 6 * k) * 6); };
    mesh.onBeforeRender = (renderer, scene, camera) => thin(camera);
    root.add(mesh);
  }
  return root;
}

/** luz contínua (sol + céu), folha acesa contra o sol e cartas que somem quando ficam de perfil */
export function createFoliageMaterial({ vertexColors = false } = {}) {
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors, map: foliageTexture(), alphaTest: .42, side: THREE.DoubleSide, toneMapped: false, alphaToCoverage: softEdges() });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.natureTime = time;
    shader.vertexShader = 'uniform float natureTime; varying vec3 vLeafNormal; varying vec2 vLeafUv; varying vec3 vLeafWorld;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      mat3 leafBasis = mat3(modelMatrix);
      vec4 leafPosition = vec4(position, 1.);
      #ifdef USE_INSTANCING
        leafBasis = leafBasis * mat3(instanceMatrix);
        leafPosition = instanceMatrix * leafPosition;
      #endif
      vLeafNormal = normalize(leafBasis * normal);
      vLeafWorld = (modelMatrix * leafPosition).xyz;
      float phase = vLeafWorld.x * .49 + vLeafWorld.z * .32;
      vLeafUv = uv;
      transformed.xz += vec2(sin(natureTime * .85 + phase), sin(natureTime * .73 + phase) * .4) * .025;`);
    shader.fragmentShader = 'varying vec3 vLeafNormal; varying vec2 vLeafUv; varying vec3 vLeafWorld;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec4 leafTexel = texture2D(map, vLeafUv);
      vec3 leafView = normalize(vLeafWorld - cameraPosition);
      // longe, a média do mipmap comeria as folhas: a cobertura cresce com o nível
      vec2 leafStep = fwidth(vLeafUv) * ${SIZE}.;
      float leafLevel = max(0., log2(max(leafStep.x, leafStep.y)));
      diffuseColor.rgb *= mix(leafTexel.rgb * 1.75, vec3(.86, .90, .62), min(.7, leafLevel * .10));
      diffuseColor.a *= leafTexel.a * (1. + leafLevel * (vLeafUv.x > 4. ? .5 : .20));   // (uv > 4: miolo, mais fechado)
      if (vLeafUv.x > 500.) diffuseColor.a = 1.;   // (miolo de arbusto e sebe: fechado)
      if (vLeafUv.x < 4.) diffuseColor.a *= smoothstep(.06, .34, abs(dot(normalize(cross(dFdx(vLeafWorld), dFdy(vLeafWorld))), leafView)));
      // tons de galho a galho: um pouco mais amarelo aqui, mais fechado ali
      float leafTone = sin(vLeafWorld.x * 1.7 + vLeafWorld.y * 2.3) * sin(vLeafWorld.z * 1.9 - vLeafWorld.y * 1.1);
      diffuseColor.rgb *= vec3(1. + leafTone * .11, 1. + leafTone * .04, 1. - leafTone * .10);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 leafSun = normalize(vec3(.336, .766, -.548)), leafN = normalize(vLeafNormal);
      float leafLight = pow(clamp(dot(leafN, leafSun) * .58 + .42, 0., 1.), 1.5);
      float leafGlow = pow(max(0., dot(leafView, leafSun)), 3.) * (.35 + .65 * leafLight);
      outgoingLight = diffuseColor.rgb * (vec3(.34, .41, .42) * (.72 + .28 * leafN.y) + vec3(1.28, 1.15, .84) * leafLight + vec3(.55, .60, .10) * leafGlow);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'cidade-folhagem-v3';
  material.userData.natureTime = time;
  return material;
}

/** só projeta sombra: não escreve cor nem profundidade */
export function createFoliageShade() {
  return new THREE.MeshBasicMaterial({ map: foliageTexture(), alphaTest: .45, side: THREE.DoubleSide, colorWrite: false, depthWrite: false });
}
