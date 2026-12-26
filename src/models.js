// Small building kit for the scene, adapted from the "Thirteen winters" artifact.
import * as T from 'three';

const cache = {};
export const kit = (c, o) => (o ? new T.MeshStandardMaterial({ color: c, roughness: .75, flatShading: true, ...o }) : (cache[c] ??= new T.MeshStandardMaterial({ color: c, roughness: .75, flatShading: true })));
export const mesh = (g, c, x = 0, y = 0, z = 0) => { const m = new T.Mesh(g, c.isMaterial ? c : kit(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
export const box = (w, h, d, ...a) => mesh(new T.BoxGeometry(w, h, d), ...a);
export const group = (...k) => { const g = new T.Group(); if (k.length) g.add(...k); return g; };
export const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
const rod = (a, b, h, n, ...r) => mesh(new T.CylinderGeometry(a, b, h, n), ...r);

export function signTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function player(a, b, { coat = false } = {}) {
  const A = kit(a, {}), B = kit(b, {});
  const leg = x => put(group(box(.3, .62, .34, '#20283a', 0, -.31, 0), box(.34, .2, .5, '#14181f', 0, -.68, .06), ...(coat ? [] : [box(.06, .1, .62, '#dfe8ee', 0, -.83, .06)])), x, .92, 0);
  const L = leg(-.22), r = leg(.22), body = rod(.42, .52, .95, 8, A, 0, 1.38, 0), band = rod(.505, .525, .18, 8, B, 0, 1.08, 0);
  body.scale.z = .72;
  band.scale.z = .73;
  const arm = x => { const m = put(group(rod(.15, .13, .62, 7, A, 0, -.28, 0), mesh(new T.SphereGeometry(.17, 8, 6), B, 0, -.62, 0)), x, 1.76, 0); m.rotation.set(-.7, 0, x * .5); return m; };
  const up = group(body, band, arm(-.48), arm(.48), mesh(new T.SphereGeometry(.27, 12, 10), '#e9b996', 0, 2.1, .02), mesh(new T.SphereGeometry(.31, 12, 8, 0, 6.3, 0, 1.7), coat ? '#3a3f4a' : B, 0, 2.14, -.02));
  if (!coat) { const s = put(group(box(.07, 1.9, .07, '#c79a5b'), box(.08, .2, .6, '#c79a5b', 0, -.95, .26)), .18, .98, .72); s.rotation.x = -.5; up.add(s); }
  const g = group(up, L, r);
  g.userData = { L, r, up, A, B };
  return g;
}

const windows = (g, w, h, z, nx, ny, c = '#bfe4f7') => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) g.add(box(w / nx * .62, h / ny * .55, .08, c, (i + .5) * w / nx - w / 2, (j + .55) * h / ny, z)); return g; };
const house = (w, h, d, c, roof) => { const r = mesh(new T.CylinderGeometry(0, 1, h * .42, 4), roof, 0, h * 1.21, 0); r.rotation.y = Math.PI / 4; r.scale.set(w * .82, 1, d * .82); return group(box(w, h, d, c, 0, h / 2, 0), r); };
const person = c => group(rod(.24, .34, 1.05, 8, c, 0, .53, 0), mesh(new T.SphereGeometry(.24, 10, 8), '#e9b996', 0, 1.3, 0));

const BUILD = {
  school: g => { g.add(windows(house(7, 4.6, 4, '#e7d3a8', '#a2432f'), 6, 4.2, 2.03, 4, 2)); },
  campus: g => { g.add(windows(group(box(8, 5.4, 4, '#4f86b4', 0, 2.7, 0), box(8.4, .3, 4.4, '#e8eef2', 0, 5.5, 0)), 7.6, 5.2, 2.03, 6, 3, '#cfeafa')); },
  workshop: g => { g.add(windows(house(5.4, 3.6, 4, '#c98d6a', '#5b4236'), 4.6, 3.4, 2.03, 3, 1, '#ffe3a1')); },
  factory: g => {
    const b = group(box(8, 3.4, 4.4, '#9fb0c0', 0, 1.7, 0), rod(.4, .5, 3.4, 10, '#7d8d9c', 3.4, 5, -1));
    for (let i = 0; i < 3; i++) { const r = mesh(new T.CylinderGeometry(1.35, 1.35, 4.4, 3), '#5f7488', -2.65 + i * 2.65, 3.9, 0); r.rotation.x = Math.PI / 2; b.add(r); }
    g.add(windows(b, 7, 2.8, 2.23, 5, 1));
  },
  containers: g => {
    const at = [[0, .65], [3.1, .65], [1.5, 1.97], [4.7, 1.97], [3, 3.29], [1.5, 4.61]];
    const all = ['#1f5c99', '#e8b53a', '#3aa089', '#c43a5e', '#5d7fa8', '#d97a1e'].map((c, i) => { const b = group(box(3, 1.3, 1.4, c)); for (let k = -5; k < 6; k++) b.add(box(.07, 1.1, .05, '#e6ecf0', k * .25, 0, .71)); return put(b, at[i][0] - 3, at[i][1], 0); });
    g.add(...all);
    return t => { all[5].position.y = at[5][1] + Math.max(0, Math.sin(t * .8)) * 1.6; };
  },
  team: g => {
    const all = Array.from({ length: 18 }, (_, i) => put(person(['#c43a5e', '#1f5c99', '#e8b53a', '#3aa089', '#7a4a8a', '#d97a1e'][i % 6]), -3.6 + (i % 6) * 1.05, 0, 3 + Math.floor(i / 6) * 1.4 + (i % 2) * .3));
    g.add(windows(group(box(7.4, 4.4, 4, '#f2ede2', 0, 2.2, 0), box(7.8, .3, 4.4, '#c43a5e', 0, 4.5, 0)), 7, 4.2, 2.03, 5, 2), ...all);
    return t => all.forEach((p, i) => { p.position.y = Math.max(0, Math.sin(t * 3 + i * .7)) * .09; });
  },
  towers: g => { g.add(...[4, 6.5, 9, 6, 8, 5].map((h, i) => { const o = group(box(1.7, h, 3, '#0b7fab', 0, h / 2, 0)); for (let k = 1; k < h - .5; k++) o.add(box(1.3, .42, .06, '#d9f3fb', 0, k, 1.52)); return put(o, i * 1.8 - 4.5, 0, 0); })); },
};

// Buildings face back along the track, toward the visitor. `side` is -1 left of the ice and 1 right of it.
export function buildScenery(g, entry, side) {
  const c = entry.lane === 'school' ? '#1c4fa0' : '#f2b51b', ink = entry.lane === 'school' ? '#fff' : '#0d1f3c';
  const board = put(group(rod(.07, .07, 3.6, 8, '#39465a', -2, 1.8, 0), rod(.07, .07, 3.6, 8, '#39465a', 2, 1.8, 0)), 0, 0, 7.5);
  board.add(mesh(new T.BoxGeometry(5, 1.2, .12), kit('#ffffff', { map: signTexture(800, 192, (k, w, h) => {
    k.fillStyle = c;
    k.fillRect(0, 0, w, h);
    let f = h * .84;
    do { f -= 4; k.font = `800 ${f}px "Saira Condensed","Arial Narrow",sans-serif`; } while (k.measureText(entry.sign).width > w - 40);
    k.fillStyle = ink;
    k.textAlign = 'center';
    k.textBaseline = 'middle';
    k.fillText(entry.sign, w / 2, h * .54);
  }) }), 0, 3.5, 0));
  g.rotation.y = -side * .3;
  g.add(board);
  return BUILD[entry.scenery](g);
}
