import { SpatialGrid } from '../shared/geo.js';

// Porte das árvores do campus. As copas mapeadas no satélite estão a ~5 m uma da outra e o jogo fica
// com parte delas; no lugar real a mata é fechada, com 10 a 17 m de altura. Cada árvore cresce até
// encostar nas vizinhas, com o tronco alto o bastante para se enxergar e andar por baixo.

/** define `copa` (raio) e `tronco` (altura até a copa) de cada árvore, sem entrar em prédio */
export function growCanopy(trees, { blocked = () => false } = {}) {
  const grid = new SpatialGrid(12);
  for (const t of trees) grid.insertBox(t, t.x, t.z, t.x, t.z);
  for (const t of trees) {
    if (t.fixed) continue;
    const near = [...new Set(grid.query(t.x, t.z, 13))].filter((o) => o !== t).map((o) => Math.hypot(o.x - t.x, o.z - t.z)).sort((a, b) => a - b).slice(0, 4);
    const gap = near.length ? near.reduce((s, d) => s + d, 0) / near.length : 9;
    let copa = Math.min(6.2, Math.max(2.9, gap * .92)) * (.9 + t.v * .22);
    if (t.sidewalk) copa = Math.min(copa, 3.9);
    if (t.pink) copa = Math.min(copa, 3.6);
    while (copa > 1.9 && blocked(t.x, t.z, copa * .92)) copa -= .4;
    t.copa = copa;
    t.tronco = 2.7 + copa * .42 + (near.length === 4 && !t.sidewalk ? t.v * 3.2 : t.v * .8);
  }
  return trees;
}
