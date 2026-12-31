import * as THREE from 'three';
import { mulberry32 } from '../shared/rng.js';
import { softEdges } from '../shared/surfaces.js';
import { pointInPolygon, distToSegment, SpatialGrid } from '../shared/geo.js';
import { time, cardUv } from './foliage.js';
export { createCanopyCrown, createFoliageMaterial, createFoliageShade } from './foliage.js';

// WebGL adaptations of Bruno Simon's folio-2025, following sato-agents-lab.
// Reference, attribution and asset license: docs/nature-reference.md.
export function updateNature(seconds, reducedMotion = false) {
  time.value = reducedMotion ? 0 : seconds;
}

/** Rotated leaf cards distributed through a shell; no opaque sphere inside. */
export function createFoliageCloud(count = 64) {
  const rnd = mulberry32(3187), positions = [], normals = [], uvs = [], indices = [];
  const axis = new THREE.Vector3(0, 1, 0), card = new THREE.Vector3(), radial = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    // Uniform sphere directions; 1-random³ biases leaves towards the shell.
    const azimuth = rnd() * Math.PI * 2, height = rnd() * 2 - 1;
    const radius = 1 - rnd() ** 3, spread = Math.sqrt(1 - height * height);
    const center = new THREE.Vector3(Math.cos(azimuth) * spread, height, Math.sin(azimuth) * spread).multiplyScalar(radius);
    radial.copy(center).normalize();
    const angle = rnd() * Math.PI * 2, turn = (i % 3 - 1) * Math.PI / 3;
    for (const [x, y, u, v] of [[-0.4, -0.4, 0, 0], [0.4, -0.4, 1, 0], [0.4, 0.4, 1, 1], [-0.4, 0.4, 0, 1]]) {
      card.set(x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle), 0);
      card.applyAxisAngle(axis, turn).add(center);
      positions.push(card.x, card.y, card.z);
      card.copy(radial).lerp(new THREE.Vector3(0, 0, 1).applyAxisAngle(axis, turn), 0.15).normalize();
      normals.push(card.x, card.y, card.z);
      uvs.push(...cardUv(i, u, v));
    }
    const a = i * 4;
    indices.push(a, a + 1, a + 2, a, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

function roadGrid(roads, margin) {
  const grid = new SpatialGrid(24);
  for (const road of roads) {
    if (road.bridge) continue;
    for (let i = 0; i < road.pts.length - 1; i++) {
      const [ax, az] = road.pts[i], [bx, bz] = road.pts[i + 1];
      grid.insertBox({ road, ax, az, bx, bz }, Math.min(ax, bx) - margin, Math.min(az, bz) - margin, Math.max(ax, bx) + margin, Math.max(az, bz) + margin);
    }
  }
  return grid;
}

/** Regular sidewalk spacing follows the whole polyline, including its bends. */
export function createSidewalkTrees(roads, { allowed = () => true, clearance = () => true, eligible = () => true, existing = [], spacing = 11, size = 0.85, sidewalkWidth = 2.4 } = {}) {
  const trees = [], occupied = new SpatialGrid(8), grid = roadGrid(roads, 14), rnd = mulberry32(7821);
  const register = (tree) => occupied.insertBox(tree, tree.x, tree.z, tree.x, tree.z);
  for (const tree of existing) register(tree);
  for (const road of roads) {
    if (road.kind === 'foot' || road.bridge || road.highway === 'motorway' || !eligible(road)) continue;
    let travelled = 0, next = spacing * 0.6;
    const total = road.pts.slice(1).reduce((length, point, i) => length + Math.hypot(point[0] - road.pts[i][0], point[1] - road.pts[i][1]), 0);
    // prepareCampus runs before the sidewalk meshes assign their crossing list.
    const crossings = road.sidewalkCrossings ? [...road.sidewalkCrossings] : [];
    if (!road.sidewalkCrossings && road.internal && road.name && total >= 32 && !['parking_aisle', 'driveway'].includes(road.tags?.service)) {
      for (let at = Math.min(25, total / 2); at < total - 10; at += 85) crossings.push(at);
    }
    for (let i = 0; i < road.pts.length - 1; i++) {
      const [ax, az] = road.pts[i], [bx, bz] = road.pts[i + 1], length = Math.hypot(bx - ax, bz - az);
      if (length < 0.01) continue;
      const tx = (bx - ax) / length, tz = (bz - az) / length;
      while (next <= travelled + length) {
        const distance = next - travelled;
        if (next <= total - 5 && !crossings.some((at) => Math.abs(next - at) < 3.5)) for (const side of [-1, 1]) {
          const width = road.tags?.service === 'parking_aisle' ? 1.4 : sidewalkWidth;
          const offset = road.w / 2 + width * 0.6;
          const x = ax + tx * distance - tz * offset * side, z = az + tz * distance + tx * offset * side;
          if (!allowed(x, z) || !clearance(x, z)) continue;
          // Includes crossing footpaths and other roads, so trunks never block a junction.
          if ([...grid.query(x, z)].some((segment) => distToSegment(x, z, segment.ax, segment.az, segment.bx, segment.bz).d < segment.road.w / 2 + 0.8)) continue;
          if ([...occupied.query(x, z, 4)].some((tree) => Math.hypot(tree.x - x, tree.z - z) < 4)) continue;
          const tree = { x, z, s: size * (0.92 + rnd() * 0.16), r: rnd() * Math.PI * 2, v: rnd(), sidewalk: true, sidewalkYaw: -Math.atan2(tz, tx) };
          trees.push(tree);
          register(tree);
        }
        next += spacing;
      }
      travelled += length;
    }
  }
  return trees;
}

/** touceira: três cartas cruzadas, cada uma com dezenas de folhas finas desenhadas (y vai de 0 a 1) */
function tuftGeometry() {
  const pos = [], uv = [], nor = [];
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3 + .2, c = Math.cos(a) * .24, s = Math.sin(a) * .24, o = (k - 1) * .06, lean = .05;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pos.push(c * (u * 2 - 1) - s * (o + lean * v) * 4, v, s * (u * 2 - 1) + c * (o + lean * v) * 4); uv.push((k + u) / 3, v); nor.push(0, 1, 0); }
  }
  const attribute = (list, n) => new THREE.Float32BufferAttribute(list, n);
  return { position: attribute(pos, 3), uv: attribute(uv, 2), normal: attribute(nor, 3) };
}

let bladeMap;
function bladeTexture() {
  if (bladeMap || typeof document === 'undefined') return bladeMap;
  const W = 384, H = 64, canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: true }), rnd = mulberry32(77);
  for (let card = 0; card < 3; card++) for (let k = 0; k < 46; k++) {
    const x = (card + .06 + rnd() * .88) * W / 3, h = H * (.35 + rnd() * .62), lean = (rnd() - .5) * 26, w = 1.1 + rnd() * 1.1, light = 120 + k * 1.6 + rnd() * 50;
    g.fillStyle = `rgb(${light * (.9 + rnd() * .2) | 0},${light | 0},${light * .8 | 0})`;
    g.beginPath(); g.moveTo(x - w, H); g.quadraticCurveTo(x - w * .6 + lean * .3, H - h * .6, x + lean, H - h); g.quadraticCurveTo(x + w * .8 + lean * .3, H - h * .6, x + w, H); g.fill();
  }
  const image = g.getImageData(0, 0, W, H), data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) data.set(image.data.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 30) { data[i] = 150; data[i + 1] = 155; data[i + 2] = 120; }
  bladeMap = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  bladeMap.minFilter = THREE.LinearMipmapLinearFilter; bladeMap.magFilter = THREE.LinearFilter; bladeMap.generateMipmaps = true; bladeMap.needsUpdate = true;
  return bladeMap;
}

function grassMaterial(reach) {
  // (Lambert com a normal para cima: a grama pega a mesma luz e a mesma sombra do chão em que nasce)
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, map: bladeTexture() ?? null, alphaTest: .38, alphaToCoverage: softEdges() });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.natureTime = time; shader.uniforms.grassReach = { value: reach };
    shader.vertexShader = 'attribute vec3 bladeCenter; attribute vec2 bladeSize; attribute vec3 bladeColor; uniform float natureTime; uniform float grassReach; varying float bladeTip; varying vec3 grassColor;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <begin_vertex>', `
      float bladeTurn = fract(bladeCenter.x * 7.31 + bladeCenter.z * 3.17) * 6.283, bladeC = cos(bladeTurn), bladeS = sin(bladeTurn);
      // some aos poucos na distância: dali em diante quem faz a grama é a textura do chão
      float bladeH = bladeSize.x * (1. - smoothstep(grassReach * .55, grassReach, distance(cameraPosition.xz, bladeCenter.xz)));
      vec3 transformed = bladeCenter + vec3((position.x * bladeC - position.z * bladeS) * bladeSize.y, position.y * bladeH, (position.x * bladeS + position.z * bladeC) * bladeSize.y);
      float phase = bladeCenter.x * .49 + bladeCenter.z * .32;
      float gust = sin(natureTime * .85 + phase) * .64 + sin(natureTime * 1.63 + phase * .57) * .36;
      transformed.xz += vec2(gust, sin(natureTime * .73 + phase) * .4) * position.y * bladeH * .16;
      bladeTip = position.y; grassColor = bladeColor;`);
    shader.fragmentShader = 'varying float bladeTip; varying vec3 grassColor;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= grassColor * mix(vec3(.62, .66, .54), vec3(1.22, 1.18, .98), bladeTip);')
      // as folhas são finas: os dois lados recebem a luz de cima
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        vec4 bladeTexel = texture2D(map, vMapUv); vec2 bladeStep = fwidth(vMapUv) * vec2(384., 64.);
        diffuseColor.rgb *= bladeTexel.rgb * 1.25; diffuseColor.a *= bladeTexel.a * (1. + .22 * max(0., log2(max(bladeStep.x, bladeStep.y))));
      #endif`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  material.customProgramCacheKey = () => 'cidade-touceiras-v1';
  material.userData.natureTime = time;
  return material;
}

const GRASS = { low: { step: .62, reach: 24 }, med: { step: .36, reach: 38 }, high: { step: .33, reach: 52 } }, PATCH = 16;
const GRASS_TONES = { campus: ['#71883f', .08, .09], lawn: ['#789046', .08, .08], grass: ['#7c9048', .10, .12], park: ['#74924a', .10, .12], scrub: ['#6d7f3f', .2, .26], wood: ['#5b6a36', .16, .3] };

/**
 * Grama de perto: touceiras plantadas em volta de quem olha, em canteiros de 16 m criados e soltos conforme
 * a pessoa anda. `update(posição, tudo)`: um canteiro por quadro, ou todos de uma vez no carregamento.
 */
export function buildCampusGrass(world, masks, terrain, { quality = 'high', inside, reach: far } = {}) {
  const root = new THREE.Group(); root.name = 'grama-campus';
  const state = { root, count: 0, update() {} };
  if (!world.quarter) return state;
  const { step, reach: near } = GRASS[quality] || GRASS.med, reach = far ?? near;
  const areas = world.areas.filter((area) => GRASS_TONES[area.kind]);
  const areaGrid = new SpatialGrid(24), roads = roadGrid(world.roads, 12);
  for (const area of areas) {
    const xs = area.rings[0].map((p) => p[0]), zs = area.rings[0].map((p) => p[1]);
    areaGrid.insertBox(area, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  }
  const material = grassMaterial(reach), tuft = tuftGeometry(), patches = new Map(), color = new THREE.Color();
  const plant = (i, j) => {
    const rnd = mulberry32((i * 7349 ^ j * 9151) >>> 0), centres = [], sizes = [], colors = [], n = Math.ceil(PATCH / step);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const x = i * PATCH + (a + rnd()) * step, z = j * PATCH + (b + rnd()) * step, tone = rnd();
      if (masks.tree.get(x, z)) continue;
      let area; for (const candidate of areaGrid.query(x, z)) if (pointInPolygon(x, z, candidate.rings)) { if (!area || area.kind === 'campus') area = candidate; }
      if (!area || !pointInPolygon(x, z, world.quarter) || (inside && !inside(x, z))) continue;
      let blocked = false;
      for (const segment of roads.query(x, z)) if (distToSegment(x, z, segment.ax, segment.az, segment.bx, segment.bz).d < segment.road.w / 2 + (segment.road.kind === 'foot' ? .35 : 2.65)) { blocked = true; break; }
      if (blocked) continue;
      const [base, low, extra] = GRASS_TONES[area.kind], h = low + extra * tone * tone;
      centres.push(x, terrain.heightAt(x, z) + .01, z); sizes.push(h, .8 + tone * .6 + h * 2);
      color.set(base).offsetHSL((rnd() - .55) * .035, (rnd() - .5) * .10, (rnd() - .5) * .07); colors.push(color.r, color.g, color.b);
    }
    if (!sizes.length) return null;
    const geometry = new THREE.InstancedBufferGeometry();
    for (const name in tuft) geometry.setAttribute(name, tuft[name]);
    geometry.setAttribute('bladeCenter', new THREE.InstancedBufferAttribute(new Float32Array(centres), 3));
    geometry.setAttribute('bladeSize', new THREE.InstancedBufferAttribute(new Float32Array(sizes), 2));
    geometry.setAttribute('bladeColor', new THREE.InstancedBufferAttribute(new Float32Array(colors), 3));
    geometry.instanceCount = sizes.length / 2;
    geometry.boundingBox = new THREE.Box3().setFromArray(centres).expandByScalar(.5);
    geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(geometry, material); mesh.name = 'grama-com-vento'; mesh.receiveShadow = true; mesh.userData.tiled = true;
    return mesh;
  };
  state.update = (eye, all = false) => {
    const i0 = Math.floor((eye.x - reach) / PATCH), i1 = Math.floor((eye.x + reach) / PATCH), j0 = Math.floor((eye.z - reach) / PATCH), j1 = Math.floor((eye.z + reach) / PATCH);
    const away = (i, j) => Math.hypot(Math.max(0, Math.abs(eye.x - (i + .5) * PATCH) - PATCH / 2), Math.max(0, Math.abs(eye.z - (j + .5) * PATCH) - PATCH / 2));
    const wanted = [];
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (away(i, j) < reach && !patches.has(`${i},${j}`)) wanted.push([away(i, j), i, j]);
    wanted.sort((a, b) => a[0] - b[0]);
    for (const [, i, j] of all ? wanted : wanted.slice(0, 1)) { const mesh = plant(i, j); patches.set(`${i},${j}`, { i, j, mesh }); if (mesh) { root.add(mesh); state.count += mesh.geometry.instanceCount; } }
    for (const [key, { i, j, mesh }] of patches) if (away(i, j) > reach + PATCH) { patches.delete(key); if (mesh) { root.remove(mesh); state.count -= mesh.geometry.instanceCount; mesh.geometry.dispose(); } }
  };
  root.userData.update = state.update;
  return state;
}

export function createWaterMaterial(rings, { pool = false, color, quality = 'high' } = {}) {
  const points = rings.flat(), xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
  const x0 = Math.min(...xs), z0 = Math.min(...zs), width = Math.max(0.1, Math.max(...xs) - x0), depth = Math.max(0.1, Math.max(...zs) - z0);
  const maxPx = quality === 'low' ? 128 : 256;
  const w = Math.max(8, Math.min(maxPx, Math.ceil(width / 0.7))), h = Math.max(8, Math.min(maxPx, Math.ceil(depth / 0.7)));
  const shore = new Uint8Array(w * h), distanceRange = 12;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + 0.5) / w * width, z = z0 + (j + 0.5) / h * depth;
    let distance = distanceRange;
    for (const ring of rings) for (let k = 0; k < ring.length; k++) {
      const a = ring[k], b = ring[(k + 1) % ring.length];
      distance = Math.min(distance, distToSegment(x, z, a[0], a[1], b[0], b[1]).d);
    }
    shore[j * w + i] = Math.round(distance / distanceRange * 255);
  }
  const texture = new THREE.DataTexture(shore, w, h, THREE.RedFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const shallow = new THREE.Color(pool ? '#6ccdcc' : color || '#5bc2b9');
  const deep = color ? new THREE.Color(color).multiplyScalar(0.55) : new THREE.Color(pool ? '#237cab' : '#13375f');
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { natureTime: time, shoreMap: { value: texture }, waterBounds: { value: new THREE.Vector4(x0, z0, width, depth) }, waterShallow: { value: shallow }, waterDeep: { value: deep } });
    shader.vertexShader = 'varying vec2 vWaterPosition;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWaterPosition = position.xz;');
    shader.fragmentShader = `uniform float natureTime; uniform sampler2D shoreMap; uniform vec4 waterBounds; uniform vec3 waterShallow; uniform vec3 waterDeep; varying vec2 vWaterPosition;
      float waterHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float waterNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(waterHash(i), waterHash(i + vec2(1., 0.)), f.x), mix(waterHash(i + vec2(0., 1.)), waterHash(i + 1.), f.x), f.y); }
      ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float shoreDistance = texture2D(shoreMap, (vWaterPosition - waterBounds.xy) / waterBounds.zw).r * 12.;
      float noise = waterNoise(vWaterPosition * .8);
      float waterDepth = smoothstep(0., 5.5, shoreDistance + noise * .10);
      diffuseColor.rgb = mix(waterShallow, waterDeep, waterDepth * .86);
      diffuseColor.rgb *= .91 + .09 * waterNoise(vWaterPosition * .38);
      float contour = fract(shoreDistance * 1.9 - natureTime * .11 + noise * .14);
      float aa = max(fwidth(contour), .004);
      float ripple = 1. - smoothstep(.018 - aa, .018 + aa, abs(contour - .5));
      ripple *= smoothstep(.1, .3, shoreDistance) * (1. - smoothstep(1.5, 3., shoreDistance));
      ripple *= smoothstep(.29, .43, waterNoise(vWaterPosition * .6 + natureTime * .04));
      float surface = sin(vWaterPosition.x * 3.2 + natureTime * .55 + noise * 3.) * sin(vWaterPosition.y * 3.6 - natureTime * .4);
      diffuseColor.rgb += surface * .018;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .93, .80), ripple * .42);`);
  };
  material.customProgramCacheKey = () => 'cidade-folio-water-v1';
  material.userData.natureTime = time;
  material.userData.shoreMap = texture;
  return material;
}
