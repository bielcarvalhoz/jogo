import * as THREE from 'three';
import { mulberry32 } from './rng.js';

// Superfícies semirrealistas, todas procedurais: ruído periódico, cor + relevo (mapa de normais) e dois
// remendos de shader que dão desgaste às peças lisas e textura de perto ao chão pintado do relevo.

const DOM = typeof document !== 'undefined';
let detailed = true;
/** aparelho fraco: superfícies só com a cor, sem os remendos de shader */
export const setSurfaceDetail = (on) => { detailed = on; };
/** folhas com borda suavizada pelas amostras do antialias (sem ele, o corte seco evita um contorno escuro) */
export const softEdges = () => detailed;
const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

/** ruído de valor periódico (emenda sem costura), somado em oitavas; devolve size x size em 0..1 */
export function tileNoise(size, { seed = 1, cells = 4, octaves = 5, stretch = 1, gain = .5 } = {}) {
  const out = new Float32Array(size * size); let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++) {
    const nx = Math.min(size, cells << o), ny = Math.max(1, Math.min(size, Math.round((cells << o) / stretch))), rnd = mulberry32(seed + o * 97), grid = Float32Array.from({ length: nx * ny }, rnd);
    for (let y = 0; y < size; y++) {
      const gy = y / size * ny, y0 = Math.floor(gy), fy = gy - y0, sy = fy * fy * (3 - 2 * fy), a = (y0 % ny) * nx, b = ((y0 + 1) % ny) * nx;
      for (let x = 0; x < size; x++) {
        const gx = x / size * nx, x0 = Math.floor(gx), fx = gx - x0, sx = fx * fx * (3 - 2 * fx), i = x0 % nx, j = (x0 + 1) % nx;
        const top = grid[a + i] + (grid[a + j] - grid[a + i]) * sx, low = grid[b + i] + (grid[b + j] - grid[b + i]) * sx;
        out[y * size + x] += (top + (low - top) * sy) * amp;
      }
    }
    total += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

function dataTexture(data, size, { srgb = false, anisotropy = 4 } = {}) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = anisotropy; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}

/** mapa de normais a partir de uma altura periódica (0..1); `strength` em pixels de altura */
export function normalFromHeight(height, size, strength = 2) {
  const data = new Uint8Array(size * size * 4), at = (x, y) => height[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y - 1) - at(x, y + 1)) * strength, l = 1 / Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    data[i] = (dx * l * .5 + .5) * 255; data[i + 1] = (dy * l * .5 + .5) * 255; data[i + 2] = (l * .5 + .5) * 255; data[i + 3] = 255;
  }
  return dataTexture(data, size);
}

const clamp = (v) => v < 0 ? 0 : v > 255 ? 255 : v;
/** `paint(i, x, y)` -> [r, g, b, altura] */
function surface(size, paint, strength) {
  const data = new Uint8Array(size * size * 4), height = new Float32Array(size * size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const [r, g, b, h] = paint(i, x, y), k = i * 4; data[k] = clamp(r); data[k + 1] = clamp(g); data[k + 2] = clamp(b); data[k + 3] = 255; height[i] = h;
  }
  return { map: dataTexture(data, size, { srgb: true }), normalMap: normalFromHeight(height, size, strength) };
}

/** pedrisco do asfalto: só o relevo (a cor vem de roadTexture) — 1 repetição = 2 m */
export const asphaltNormal = () => DOM ? cached('asphalt', () => { const S = 256, a = tileNoise(S, { seed: 11, cells: 64, octaves: 2 }), b = tileNoise(S, { seed: 12, cells: 8, octaves: 3 }), h = new Float32Array(S * S); for (let i = 0; i < h.length; i++) h[i] = a[i] * .8 + b[i] * .2; return normalFromHeight(h, S, 2.6); }) : null;

/** placas de concreto com junta gasta e manchas: `count` placas por lado do ladrilho */
export const slabs = (key, count, [r0, g0, b0], { seam = .0035, tile = 4, seed = 31 } = {}) => !DOM ? {} : cached(`slabs-${key}`, () => {
  const S = 512, stain = tileNoise(S, { seed, cells: 3, octaves: 5 }), fine = tileNoise(S, { seed: seed + 1, cells: 96, octaves: 2 }), wob = tileNoise(S, { seed: seed + 2, cells: 24, octaves: 2 }), rnd = mulberry32(seed + 3), tone = Array.from({ length: count * count }, () => (rnd() - .5) * 20), w = seam / tile * count;
  return surface(S, (i, x, y) => {
    const u = x / S * count, v = y / S * count, cx = Math.floor(u), cy = Math.floor(v), j = Math.min(u - cx, 1 - u + cx, v - cy, 1 - v + cy), edge = Math.max(0, Math.min(1, (j - w * (.7 + wob[i])) / (w * 1.4))), t = tone[cy * count + cx] + (stain[i] - .5) * 62 + (fine[i] - .5) * 34, k = .62 + .38 * edge;
    return [(r0 + t) * k, (g0 + t * .97) * k, (b0 + t * .9) * k, edge * .75 + fine[i] * .22 + stain[i] * .06];
  }, 3);
});

/** casca: placas compridas com fendas fundas, na vertical — v = ao longo do tronco */
export const bark = () => DOM ? cached('bark', () => {
  const S = 256, ridge = tileNoise(S, { seed: 71, cells: 14, octaves: 4, stretch: 3.5 }), fine = tileNoise(S, { seed: 72, cells: 32, octaves: 3, stretch: 3 }), moss = tileNoise(S, { seed: 73, cells: 2, octaves: 4 });
  return surface(S, (i) => {
    const crack = Math.min(1, Math.abs(ridge[i] - .5) * 7.5), plate = Math.pow(crack, .7), t = 84 + plate * 44 + (fine[i] - .5) * 58, m = Math.max(0, moss[i] - .54) * 1.5;
    return [t * (1.02 - m * .30), t * (.95 + m * .04), t * (.85 - m * .16), plate * .7 + fine[i] * .3];
  }, 3);
}) : {};

/**
 * Mapa de detalhe que os remendos de shader leem, por metro do mundo:
 * R manchas suaves, G pedrisco, B capim visto de cima, A escorridos verticais.
 */
export const detailMap = () => cached('detail', () => {
  const S = 512, soft = tileNoise(S, { seed: 5, cells: 4, octaves: 6 }), grit = tileNoise(S, { seed: 6, cells: 128, octaves: 2 }), run = tileNoise(S, { seed: 7, cells: 24, octaves: 3, stretch: 12 }), data = new Uint8Array(S * S * 4), blades = new Float32Array(S * S).fill(.22), rnd = mulberry32(8);
  // capim: riscos curtos em todas as direções, dos escuros (fundo) aos claros (frente)
  for (let k = 0; k < 15000; k++) {
    const light = .12 + .88 * k / 15000 * (.55 + rnd() * .45), a = rnd() * 6.283, long = 7 + rnd() * 13, bend = (rnd() - .5) * .09; let x = rnd() * S, y = rnd() * S, d = a;
    for (let t = 0; t < long; t++) { const i = ((y | 0) & (S - 1)) * S + ((x | 0) & (S - 1)); blades[i] = light * (.7 + .3 * t / long); x += Math.cos(d); y += Math.sin(d); d += bend; }
  }
  for (let i = 0; i < S * S; i++) { const k = i * 4; data[k] = clamp((soft[i] - .5) * 520 + 128); data[k + 1] = grit[i] * 255; data[k + 2] = blades[i] * 255; data[k + 3] = run[i] * 255; }
  return dataTexture(data, S, { anisotropy: 4 });
});

const WORLD = `
  vec4 surfaceWorld = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    surfaceWorld = instanceMatrix * surfaceWorld;
  #endif
  vSurface = (modelMatrix * surfaceWorld).xyz;`;
function patch(material, key, body, roughness = '') {
  if (!DOM || !detailed) return material;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.surfaceDetail = { value: detailMap() };
    shader.vertexShader = 'varying vec3 vSurface;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n${WORLD}`);
    shader.fragmentShader = 'varying vec3 vSurface; uniform sampler2D surfaceDetail;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${body}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${roughness}`);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

/** desgaste das peças lisas paradas: manchas, grão fino e escorridos nas faces em pé */
export const weathered = (material) => patch(material, 'superficie-gasta-v1', `
  vec3 surfaceN = abs(normalize(cross(dFdx(vSurface), dFdy(vSurface))));
  bool surfaceTop = surfaceN.y > .62;
  vec2 surfaceUv = surfaceTop ? vSurface.xz : vec2(surfaceN.x > surfaceN.z ? vSurface.z : vSurface.x, vSurface.y);
  vec4 surfaceNear = texture2D(surfaceDetail, surfaceUv * .62), surfaceFar = texture2D(surfaceDetail, surfaceUv * .13 + .37);
  float surfaceTone = .86 + .15 * surfaceNear.r + .13 * surfaceFar.r + .06 * (surfaceNear.g - .5);
  if (!surfaceTop) surfaceTone *= .93 + .14 * texture2D(surfaceDetail, surfaceUv * vec2(.23, .11)).a;
  diffuseColor.rgb *= surfaceTone;`, 'roughnessFactor = clamp(roughnessFactor + (surfaceNear.r - .5) * .22, .05, 1.);');

/** asfalto: pedrisco de perto, manchas largas e trincas finas; a cor e as faixas vêm da textura da via */
export const asphalt = (material) => patch(material, 'asfalto-v1', `
  vec4 roadNear = texture2D(surfaceDetail, vSurface.xz * .71), roadFar = texture2D(surfaceDetail, vSurface.zx * .047 + .13), roadMid = texture2D(surfaceDetail, vSurface.xz * .19 + .4);
  float roadFade = 1. - smoothstep(6., 45., distance(cameraPosition, vSurface));
  float roadCrack = (1. - smoothstep(.008, .030, abs(roadMid.r - .5))) * smoothstep(.56, .72, roadFar.r) * .22;
  diffuseColor.rgb *= (.80 + .22 * roadFar.r + .16 * (roadMid.r - .5) + .34 * (roadNear.g - .5) * roadFade) * (1. - roadCrack);`);

/** chão pintado do relevo: capim onde é verde, pedrisco onde não é; de longe some no tom médio */
export const groundDetail = (material) => patch(material, 'chao-com-detalhe-v1', `
  float groundGreen = smoothstep(.004, .035, diffuseColor.g - diffuseColor.r);
  // na encosta íngreme a projeção de cima esticaria o desenho: usa a face mais de frente
  vec3 groundN = abs(normalize(cross(dFdx(vSurface), dFdy(vSurface))));
  vec2 groundUv = groundN.y > .55 ? vSurface.xz : groundN.x > groundN.z ? vSurface.zy : vSurface.xy;
  vec4 groundNear = texture2D(surfaceDetail, groundUv * .52), groundMid = texture2D(surfaceDetail, groundUv.yx * .083 + .21);
  float groundFade = 1. - smoothstep(12., 70., distance(cameraPosition, vSurface));
  float groundBlade = mix(1., .42 + 1.22 * groundNear.b, .35 + .65 * groundFade);
  vec3 groundGrass = diffuseColor.rgb * groundBlade * mix(vec3(.92, .96, .86), vec3(1.34, 1.20, 1.0), groundMid.r);
  vec3 groundDirt = diffuseColor.rgb * (.80 + .26 * groundNear.r + .22 * (groundNear.g - .5) * groundFade + .12 * groundMid.r);
  diffuseColor.rgb = mix(groundDirt, groundGrass, groundGreen);`);
