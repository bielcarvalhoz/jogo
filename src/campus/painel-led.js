import * as THREE from 'three';
import { frameAt, toWorld, rectRing } from './landmark-kit.js';

// Totem de tela vertical do gramado da esquina: tela de LED em pé num poste só, com o relógio redondo em cima e o
// arco fino que liga os dois, como nas fotos públicas do fabricante (nenhuma imagem entra no jogo; medidas estimadas
// pelo módulo de 1,28 × 1,92 m). As propagandas são desenhos próprios, só com o nome: sem logotipo e sem pessoas.

const SCREEN = { w: 1.28, h: 1.92, bottom: .62 }, CLOCK = { r: .42, y: 3.42 }, POST = '#8a4b2c', FRAME = '#26292c', RIM = '#4a2f24', PLATE = '#a9a69e';
const PX = { w: 320, h: 480, clock: 160 }, HOLD = 6, FADE = .7;
const RED = '#cc092f', DEEP = '#8f0a4d';

/** base, poste, moldura, aro do relógio e arco (peças lisas do kit) */
export function buildPainel(kit, spot, { level, out }) {
  const [x, z, lx, lz] = spot, f = frameAt(x, z, Math.atan2(lx - x, lz - z), level(x, z)), mid = SCREEN.bottom + SCREEN.h / 2;
  kit.box(PLATE, f, 0, .04, 0, 1.5, .12, .95);
  kit.box(POST, f, 0, SCREEN.bottom / 2, 0, .18, SCREEN.bottom + .1, .18); kit.box('#6b6e70', f, 0, .12, 0, .34, .05, .34);
  kit.box(FRAME, f, 0, mid, 0, SCREEN.w + .1, SCREEN.h + .1, .2);
  for (const s of [-.07, .07]) kit.box(RIM, f, s, (SCREEN.bottom + SCREEN.h + CLOCK.y - CLOCK.r) / 2, 0, .045, CLOCK.y - CLOCK.r - SCREEN.bottom - SCREEN.h + .1, .06);
  kit.cylinder(RIM, f, 0, CLOCK.y, 0, CLOCK.r + .055, .16, 'z', 28);
  // arco: sai do pé, passa por fora da tela e encosta no aro do relógio
  const arc = (t) => { const a = -.5 * Math.PI + t * Math.PI, u = -.12 - Math.cos(a) * .98, y = .22 + (Math.sin(a) + 1) / 2 * (CLOCK.y - .55); return [u, y, 0]; };
  for (let k = 0; k < 14; k++) kit.tube(RIM, f, arc(k / 14), arc((k + 1) / 14), .032, 6);
  // liríope em volta do pé, baixa, sem encostar na frente da tela
  for (const [u, v, r] of [[-1.25, -.5, .5], [-.7, -.85, .55], [0, -.95, .5], [.7, -.85, .55], [1.25, -.45, .48]]) kit.sphere('#48722f', f, u, .12, v, r, .5);
  out.solids.push({ rings: [rectRing(f, -.72, -.16, .72, .16)], top: f.y + CLOCK.y + CLOCK.r, kind: 'painel-led' });
  out.exclusions.push({ kind: 'painel-led', x, z, radius: 5.5 });
  return f;
}

const text = (g, s, x, y, size, weight = 700, color = '#fff', align = 'left') => { g.fillStyle = color; g.font = `${weight} ${size}px Arial, sans-serif`; g.textAlign = align; g.fillText(s, x, y); };
const wash = (g, w, h, a, b, tilt = .4) => { const c = g.createLinearGradient(0, 0, w * tilt, h); c.addColorStop(0, a); c.addColorStop(1, b); g.fillStyle = c; g.fillRect(0, 0, w, h); };
const name = (g, w, h, color = '#fff') => text(g, 'bradesco', w * .09, h * .93, 34, 700, color);
/** propagandas: (contexto, largura, altura) */
const ADS = [
  (g, w, h) => { wash(g, w, h, '#e3173e', RED); text(g, 'sou', w * .09, h * .40, 116, 800); text(g, 'bradesco', w * .09, h * .54, 58, 700); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(w * .1, h * .60, w * .22, 5); text(g, 'Cidade de Deus', w * .09, h * .93, 25, 400); },
  (g, w, h) => {
    // cartão por aproximação
    wash(g, w, h, DEEP, RED, .9); text(g, 'Aproximou,', w * .09, h * .14, 44); text(g, 'pagou.', w * .09, h * .23, 44);
    g.save(); g.translate(w * .5, h * .52); g.rotate(-.24); const c = g.createLinearGradient(-110, -70, 110, 70); c.addColorStop(0, '#f6f1ee'); c.addColorStop(1, '#d9ccc8'); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.roundRect(-108, -62, 226, 140, 14); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(-113, -70, 226, 140, 14); g.fill();
    g.fillStyle = '#c9a45a'; g.beginPath(); g.roundRect(-92, -24, 38, 29, 5); g.fill(); g.strokeStyle = '#8f7436'; g.lineWidth = 1.5; g.strokeRect(-83, -24, 20, 29); g.fillStyle = RED; g.fillRect(-113, 38, 226, 14); text(g, 'bradesco', -92, -40, 22, 700, RED); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 7; g.lineCap = 'round'; for (const r of [24, 44, 64]) { g.beginPath(); g.arc(w * .80, h * .32, r, -2.5, -1.1); g.stroke(); }
    name(g, w, h); },
  (g, w, h) => {
    // aplicativo
    wash(g, w, h, '#fbf7f4', '#ecdfdc'); text(g, 'O banco inteiro', w * .09, h * .11, 35, 700, RED); text(g, 'no seu bolso', w * .09, h * .185, 35, 700, RED);
    g.fillStyle = '#1d2024'; g.beginPath(); g.roundRect(w * .27, h * .25, w * .46, h * .57, 22); g.fill(); g.save(); g.beginPath(); g.roundRect(w * .295, h * .267, w * .41, h * .536, 15); g.clip(); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); wash(g, w, h * .42, RED, DEEP, 1); g.restore();
    text(g, 'olá!', w * .335, h * .34, 21, 700); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(w * .335, h * .37, w * .2, 6);
    ['#cc092f', '#8f0a4d', '#e06a2c', '#3c7a86', '#cc092f', '#5f6670'].forEach((c, i) => { const x = w * (.385 + (i % 3) * .115), y = h * (.50 + Math.floor(i / 3) * .1); g.fillStyle = c; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.fillStyle = '#d8d4d2'; g.fillRect(x - 12, y + 19, 24, 4); }); g.fillStyle = '#eee9e6'; g.fillRect(w * .335, h * .71, w * .33, 26);
    name(g, w, h, RED); },
  (g, w, h) => {
    // investimentos: barras que sobem
    wash(g, w, h, '#a80a3e', '#4c0b3f', .2); text(g, 'Seu futuro', w * .09, h * .15, 44); text(g, 'começa agora', w * .09, h * .24, 40);
    for (let i = 0; i < 6; i++) { const bh = h * (.07 + i * i * .0115 + i * .018), x = w * (.10 + i * .137); g.fillStyle = i === 5 ? '#ffffff' : `rgba(255,255,255,${.22 + i * .09})`; g.beginPath(); g.roundRect(x, h * .80 - bh, w * .10, bh, 5); g.fill(); }
    g.strokeStyle = '#ffb3a6'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 6; i++) { const y = h * (.68 - i * i * .0115 - i * .018); if (i) g.lineTo(w * (.15 + i * .137), y); else g.moveTo(w * .15, y); } g.stroke(); name(g, w, h); },
];

function drawClock(g, x, y, S, date) {
  const r = S / 2, minutes = date.getMinutes(), hours = date.getHours() % 12 + minutes / 60;
  g.save(); g.translate(x + r, y + r); g.fillStyle = '#f3f1ea'; g.fillRect(-r, -r, S, S); g.strokeStyle = g.fillStyle = '#23211f'; g.lineCap = 'butt';
  for (let k = 0; k < 60; k++) { const a = k * Math.PI / 30, big = !(k % 5); g.lineWidth = big ? 4 : 1.4; g.beginPath(); g.moveTo(Math.sin(a) * r * .9, -Math.cos(a) * r * .9); g.lineTo(Math.sin(a) * r * (big ? .8 : .85), -Math.cos(a) * r * (big ? .8 : .85)); g.stroke(); }
  g.font = `600 ${S * .13}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let k = 1; k <= 12; k++) g.fillText(k, Math.sin(k * Math.PI / 6) * r * .64, -Math.cos(k * Math.PI / 6) * r * .64 + 1);
  for (const [a, l, w] of [[hours * Math.PI / 6, .44, 7], [minutes * Math.PI / 30, .7, 4.5]]) { g.lineWidth = w; g.beginPath(); g.moveTo(-Math.sin(a) * r * .1, Math.cos(a) * r * .1); g.lineTo(Math.sin(a) * r * l, -Math.cos(a) * r * l); g.stroke(); }
  g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.restore();
}

/**
 * Tela e mostradores dos dois lados numa malha só, com uma textura desenhada em canvas. `update(t, olho)` troca a
 * propaganda a cada poucos segundos e só redesenha quando algo muda e há alguém por perto.
 */
export function createPainelScreen(f, { reduced = false } = {}) {
  const pos = [], uv = [], W = 512, H = 512, uvOf = (x, y) => [x / W, 1 - y / H];
  const face = (side, points, map) => { for (const i of points) { const [u, y, a, b] = map[i], p = toWorld(f, u * side, .108 * side); pos.push(p[0], f.y + y, p[1]); uv.push(...uvOf(a, b)); } };
  for (const side of [1, -1]) {
    const x = SCREEN.w / 2, y0 = SCREEN.bottom, y1 = y0 + SCREEN.h; face(side, [0, 1, 2, 0, 2, 3], [[-x, y0, 0, PX.h], [x, y0, PX.w, PX.h], [x, y1, PX.w, 0], [-x, y1, 0, 0]]);
    const n = 28, c = PX.clock / 2, disc = [[0, CLOCK.y, PX.w + 16 + c, c]]; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; disc.push([Math.cos(a) * CLOCK.r, CLOCK.y + Math.sin(a) * CLOCK.r, PX.w + 16 + c + Math.cos(a) * c * .98, c - Math.sin(a) * c * .98]); }
    face(side, Array.from({ length: n }, (_, k) => [0, k + 1, (k + 1) % n + 1]).flat(), disc);
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.computeVertexNormals();
  const real = typeof document !== 'undefined', canvas = real ? document.createElement('canvas') : null; let map = null, g = null, slides = [];
  if (real) {
    canvas.width = W; canvas.height = H; g = canvas.getContext('2d'); map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    slides = ADS.map((draw) => { const c = document.createElement('canvas'); c.width = PX.w; c.height = PX.h; draw(c.getContext('2d'), PX.w, PX.h); return c; });
  }
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, toneMapped: false })); mesh.name = 'painel-led-tela'; mesh.userData.dynamic = true; mesh.userData.noPaintball = true;
  let shown = -1, minute = -1;
  const update = (t, eye) => {
    if (!g || !(t >= 0) || (eye && Math.hypot(eye.x - f.x, eye.z - f.z) > 90 && shown >= 0)) return;
    const turn = Math.floor(t / HOLD), rest = t - turn * HOLD, blend = reduced || rest > FADE ? 1 : rest / FADE, key = turn + blend, now = new Date();
    if (key === shown && now.getMinutes() === minute) return;
    const n = slides.length; g.globalAlpha = 1; g.drawImage(slides[(turn + n - 1) % n], 0, 0); g.globalAlpha = blend; g.drawImage(slides[turn % n], 0, 0); g.globalAlpha = 1;
    if (now.getMinutes() !== minute) { minute = now.getMinutes(); drawClock(g, PX.w + 16, 0, PX.clock, now); }
    shown = key; map.needsUpdate = true;
  };
  update(FADE + .01, null);
  return { mesh, update, ads: ADS.length };
}
