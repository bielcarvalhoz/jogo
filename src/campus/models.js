import * as THREE from 'three';
import { weathered } from '../shared/surfaces.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Prédios modelados no Blender (scripts/blender) com as medidas das vistas 3D do lugar real.
// A malha é só visual: colisão, entradas, placas e servidor continuam saindo do geojson do campus.
// Sem o arquivo, o jogo monta os prédios pelo construtor de sempre.

/** baixa as malhas: Map(nome do modelo -> Mesh), ou null se não der */
export async function loadCampusModels(base) {
  try {
    const response = await fetch(`${base}models/campus/predios.glb.gz`);
    if (!response.ok) return null;
    let data = await response.arrayBuffer();
    // (alguns servidores já entregam o .gz aberto)
    const [a, b] = new Uint8Array(data, 0, 2);
    if (a === 0x1f && b === 0x8b) data = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const { scene } = await new GLTFLoader().parseAsync(data, '');
    const meshes = new Map(scene.children.map((mesh) => [mesh.name, mesh]));
    return meshes.size ? meshes : null;
  } catch { return null; }
}

/** y do jogo para uma altitude do Earth (o ajuste do controle altimétrico vem no geojson) */
export const modelLevel = (terrain, b, altitude) => altitude + (b.ajuste || 0) - terrain.base;

/** volumes de colisão de um prédio modelado, com o topo já no y do jogo */
export function modelVolumes(terrain, b) {
  return (b.solidos || []).map((s) => ({ ring: s.anel, rings: [s.anel], top: modelLevel(terrain, b, s.topo), rim: s.borda || 0 }));
}

/** monta as malhas (um material só) e os letreiros que dependem de fonte */
export function createModelSet(models, terrain) {
  const root = new THREE.Group(); root.name = 'predios-modelados';
  const material = weathered(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }));
  const add = (b) => {
    const mesh = models?.get(b.modelo);
    if (!mesh || mesh.parent === root) return false;   // (dois silos, uma malha só)
    // a malha guarda altitudes do Earth; só o nível muda
    mesh.position.y = modelLevel(terrain, b, mesh.userData.altitude ??= mesh.position.y);
    mesh.material = material;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = `modelo-${b.modelo}`;
    mesh.updateMatrix();
    root.add(mesh);
    for (const sign of SIGNS[b.modelo] || []) root.add(signMesh(sign, terrain, b));
    return true;
  };
  return { root, add };
}

const canvasTexture = (w, h, paint) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
};
// Letreiros só com o nome do lugar, sem logotipo (README).
// posição [x, altitude, z], tamanho, rumo da normal (ou `deitado`: no chão, com o rumo da leitura)
const SIGNS = {
  b17: [{
    at: [-74.52, 801.2, -111.61], size: [31, 6.2], normal: [.4493, -.8934],
    paint: (g, w, h) => {
      g.fillStyle = '#d3182f'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff'; g.font = `bold ${h * .84}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('Bradesco', w / 2, h * .53, w * .92);
    }, px: [1024, 205],
  }],
  b38: [{
    at: [100.83, 756.78, 83.88], size: [29, 6.4], flat: [.829, -.5592],
    paint: (g, w, h) => { g.fillStyle = '#23282c'; g.font = `bold ${h * .8}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('131.675 MHz', w / 2, h * .54, w * .97); }, px: [1024, 226],
  }],
};
function signMesh(s, terrain, b) {
  const map = canvasTexture(...s.px, s.paint);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...s.size), new THREE.MeshBasicMaterial({ map, transparent: !!s.flat, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.position.set(s.at[0], modelLevel(terrain, b, s.at[1]), s.at[2]);
  if (s.flat) { mesh.rotation.order = 'YXZ'; mesh.rotation.set(-Math.PI / 2, Math.atan2(-s.flat[1], s.flat[0]), 0); }
  else mesh.rotation.y = Math.atan2(s.normal[0], s.normal[1]);
  mesh.name = `letreiro-${b.modelo}`;
  return mesh;
}
