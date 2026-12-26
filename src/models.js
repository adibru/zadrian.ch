// Small building kit for the scene, adapted from the "Thirteen winters" artifact.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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

export function player(a, b, { coat = false, hair = '#3a3f4a' } = {}) {
  const A = kit(a, {}), B = kit(b, {});
  const leg = x => put(group(box(.3, .62, .34, '#20283a', 0, -.31, 0), box(.34, .2, .5, '#14181f', 0, -.68, .06), ...(coat ? [] : [box(.06, .1, .62, '#dfe8ee', 0, -.83, .06)])), x, .92, 0);
  const L = leg(-.22), r = leg(.22), body = rod(.42, .52, .95, 8, A, 0, 1.38, 0), band = rod(.505, .525, .18, 8, B, 0, 1.08, 0);
  body.scale.z = .72;
  band.scale.z = .73;
  const arm = x => { const m = put(group(rod(.15, .13, .62, 7, A, 0, -.28, 0), mesh(new T.SphereGeometry(.17, 8, 6), B, 0, -.62, 0)), x, 1.76, 0); m.rotation.set(-.7, 0, x * .5); return m; };
  const up = group(body, band, arm(-.48), arm(.48), mesh(new T.SphereGeometry(.27, 12, 10), '#e9b996', 0, 2.1, .02), mesh(new T.SphereGeometry(.31, 12, 8, 0, 6.3, 0, 1.7), coat ? hair : B, 0, 2.14, -.02));
  if (!coat) { const s = put(group(box(.07, 1.9, .07, '#c79a5b'), box(.08, .2, .6, '#c79a5b', 0, -.95, .26)), .18, .98, .72); s.rotation.x = -.5; up.add(s); }
  const g = group(up, L, r);
  g.userData = { L, r, up, A, B };
  return g;
}

const windows = (g, w, h, z, nx, ny, c = '#bfe4f7') => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) g.add(box(w / nx * .62, h / ny * .55, .08, c, (i + .5) * w / nx - w / 2, (j + .55) * h / ny, z)); return g; };
const house = (w, h, d, c, roof) => { const r = mesh(new T.CylinderGeometry(0, 1, h * .42, 4), roof, 0, h * 1.21, 0); r.rotation.y = Math.PI / 4; r.scale.set(w * .82, 1, d * .82); return group(box(w, h, d, c, 0, h / 2, 0), r); };
const person = c => group(rod(.24, .34, 1.05, 8, c, 0, .53, 0), mesh(new T.SphereGeometry(.24, 10, 8), '#e9b996', 0, 1.3, 0));

// A shipping container with ribbed walls. It carries the logo, or the written sign.
export function container(entry, colour = entry.colour ?? '#1e5a96') {
  const g = group(box(1.9, 1.75, 4.2, colour, 0, 1.5, 0), box(1.98, .1, 4.28, colour, 0, 2.38, 0), box(1.98, .1, 4.28, colour, 0, .66, 0));
  for (let k = -9; k <= 9; k++) g.add(box(1.97, 1.6, .06, colour, 0, 1.5, k * .22));
  for (const x of [-.45, .45]) g.add(box(.05, 1.5, .06, '#dfe8ee', x, 1.5, 2.13));
  const map = signTexture(1024, 384, (c, w, h) => { c.fillStyle = colour; c.fillRect(0, 0, w, h); drawSign(c, w, h, entry, '#ffffff', .86); });
  const face = kit('#ffffff', { map }), wide = new T.PlaneGeometry(3.7, 1.39), small = new T.PlaneGeometry(1.8, .675);
  for (const x of [-1, 1]) { const m = new T.Mesh(wide, face); m.position.set(x * 1, 1.5, 0); m.rotation.y = x * Math.PI / 2; g.add(m); }
  const roof = new T.Mesh(small, face);
  roof.position.set(0, 2.44, 1.2);
  roof.rotation.x = -Math.PI / 2;
  g.add(roof);
  return g;
}

// A logo in one colour, for painting on coloured walls.
const tinted = (image, w, h, ink) => {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  g.drawImage(image, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = ink;
  g.fillRect(0, 0, c.width, c.height);
  return c;
};

// The front of a club gate or shelter: the club's logo on white, and its name beside it.
export function drawBanner(c, w, h, { image, sign }, ground, ink) {
  c.fillStyle = ground;
  c.fillRect(0, 0, w, h);
  const pad = h * .08, k = image ? Math.min(w * .42 / image.naturalWidth, (h - pad * 4) / image.naturalHeight) : 0;
  const a = image ? image.naturalWidth * k : 0, b = image ? image.naturalHeight * k : 0, badge = image ? a + pad * 2 : 0, gap = image ? pad * 2.5 : 0;
  let f = h * .66;
  do { f -= 4; c.font = `800 ${f}px "Saira Condensed","Arial Narrow",sans-serif`; } while (c.measureText(sign).width + badge + gap > w - pad * 4);
  const x = (w - c.measureText(sign).width - badge - gap) / 2;
  if (image) {
    c.fillStyle = '#ffffff';
    c.fillRect(x, pad, badge, h - pad * 2);
    c.drawImage(image, x + pad, (h - b) / 2, a, b);
  }
  c.fillStyle = ink;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(sign, x + badge + gap, h * .54);
}

export function drawSign(c, w, h, entry, ink, size = .84) {
  if (entry.image) {
    const { naturalWidth: a, naturalHeight: b } = entry.image, k = Math.min(w * size / a, h * size / b);
    c.drawImage(tinted(entry.image, a * k, b * k, ink), (w - a * k) / 2, (h - b * k) / 2, a * k, b * k);
    return;
  }
  let f = h * size;
  do { f -= 4; c.font = `800 ${f}px "Saira Condensed","Arial Narrow",sans-serif`; } while (c.measureText(entry.sign).width > w * .92);
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(entry.sign, w / 2, h * .54);
}

// One closed book: two covers and a spine, and the block of pages between them.
export function bookGeometry(w, h, d) {
  const part = (a, b, c, x, y, z) => new T.BoxGeometry(a, b, c).translate(x, y, z);
  return {
    covers: mergeGeometries([part(w, .06, d, 0, .03, 0), part(w, .06, d, 0, h - .03, 0), part(.08, h, d, -w / 2 + .04, h / 2, 0)]),
    pages: part(w - .16, h - .12, d - .14, .02, h / 2, 0),
  };
}

// What marks a milestone. `update` gets the time and how far the milestone is reached, 0 to 1.
export function trophy(kind) {
  if (kind === 'flags') {
    const map = signTexture(256, 256, (c, w) => { c.fillStyle = '#d2232f'; c.fillRect(0, 0, w, w); c.fillStyle = '#fff'; c.fillRect(w * .4, w * .19, w * .2, w * .62); c.fillRect(w * .19, w * .4, w * .62, w * .2); });
    const cloth = new T.PlaneGeometry(3, 3, 14, 4), rest = cloth.attributes.position.array.slice(), paint = new T.MeshStandardMaterial({ map, side: T.DoubleSide, roughness: .8 });
    const flags = [-1, 1].map(x => { const f = new T.Mesh(cloth, paint); f.position.set(1.55, 5.2, 0); f.castShadow = true; return put(group(rod(.09, .12, 7, 8, '#e8eef2', 0, 3.5, 0), f), x < 0 ? -5.2 : 4.6, 0, 0); });
    return { object: group(...flags), update(t) {
      const a = cloth.attributes.position;
      for (let i = 0; i < a.count; i++) a.array[i * 3 + 2] = Math.sin(rest[i * 3] * 1.6 - t * 4) * .1 * (rest[i * 3] + 1.5);
      a.needsUpdate = true;
      cloth.computeVertexNormals();
    } };
  }
  const roll = () => { const g = group(rod(.3, .3, 2.2, 16, '#fbf6ea'), rod(.33, .33, .28, 16, '#d2232f'), box(.5, .5, .12, '#d2232f', 0, 0, .32)); g.children[0].material = kit('#fbf6ea', { flatShading: false }); g.rotation.z = Math.PI / 2 - .25; return g; };
  const inner = kind === 'diplomas'
    ? group(...[0, 1].map(i => { const g = group(roll()); g.position.set(0, i * 1.05, 0); g.rotation.y = i ? .35 : -.25; return g; }))
    : group(box(2.3, .14, 2.3, '#0d1f3c', 0, 1.1, 0), rod(.72, .8, .7, 20, '#0d1f3c', 0, .7, 0), box(.07, .07, 1.2, '#f2b51b', .55, 1.2, .55), box(.1, .8, .1, '#f2b51b', 1.0, .8, 1.12), put(group(roll()), 0, -.35, .3));
  return { object: group(inner), update(t, k) { inner.position.y = 1 + k * .5 + Math.sin(t * 1.6) * .1; inner.scale.setScalar(.7 + k * .5); inner.rotation.y = Math.sin(t * .7) * .4 + k * Math.PI * 2; } };
}

const BUILD = {
  school: g => { g.add(windows(house(7, 4.6, 4, '#e7d3a8', '#a2432f'), 6, 4.2, 2.03, 4, 2)); },
  campus: g => { g.add(windows(group(box(8, 5.4, 4, '#4f86b4', 0, 2.7, 0), box(8.4, .3, 4.4, '#e8eef2', 0, 5.5, 0)), 7.6, 5.2, 2.03, 6, 3, '#cfeafa')); },
  factory: g => {
    const b = group(box(8, 3.4, 4.4, '#9fb0c0', 0, 1.7, 0), rod(.4, .5, 3.4, 10, '#7d8d9c', 3.4, 5, -1));
    for (let i = 0; i < 3; i++) { const r = mesh(new T.CylinderGeometry(1.35, 1.35, 4.4, 3), '#5f7488', -2.65 + i * 2.65, 3.9, 0); r.rotation.x = Math.PI / 2; b.add(r); }
    g.add(windows(b, 7, 2.8, 2.23, 5, 1));
  },
  containers: (g, e) => {
    const at = [[0, .8], [4.4, .8], [2.2, 2.4], [6.6, .8], [4.4, 2.4], [2.2, 4]];
    const all = at.map(([x, y], i) => { const b = container(e, ['#1e5a96', '#3b7bbe', '#1b2d53', '#238bca', '#1e5a96', '#3b7bbe'][i]); b.rotation.y = Math.PI / 2; return put(group(b), x - 2, y - 1.5, 0); });
    g.add(...all);
    return t => { all[5].position.y = at[5][1] - 1.5 + Math.max(0, Math.sin(t * .8)) * 1.6; };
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
  const colour = entry.colour ?? (entry.lane === 'school' ? '#7b3f8c' : '#1e5a96');
  const square = entry.image && entry.image.naturalWidth < entry.image.naturalHeight * 2, w = square ? 3.6 : 5, h = square ? 3.6 : 1.2;
  const board = put(group(rod(.07, .07, 2.9 + h, 8, '#39465a', -w * .4, 1.45 + h / 2, 0), rod(.07, .07, 2.9 + h, 8, '#39465a', w * .4, 1.45 + h / 2, 0)), square ? 1.5 : 0, 0, 7.5);
  const map = signTexture(w * 160, h * 160, (c, a, b) => { c.fillStyle = colour; c.fillRect(0, 0, a, b); drawSign(c, a, b, entry, '#ffffff', square ? .8 : .84); });
  board.add(mesh(new T.BoxGeometry(w, h, .14), kit('#ffffff', { map }), 0, 2.9 + h / 2, .1));
  g.rotation.y = -side * .3;
  g.add(board);
  return BUILD[entry.scenery](g, entry);
}

// ---------- Details of the time: one object each, named in the Markdown as "Detail"
const crowd = (rows, cols, colours) => {
  const n = rows * cols, body = new T.InstancedMesh(new T.CylinderGeometry(.24, .32, .95, 6), kit('#ffffff', {}), n), head = new T.InstancedMesh(new T.SphereGeometry(.22, 8, 6), kit('#e9b996', {}), n), o = new T.Object3D(), c = new T.Color();
  for (let i = 0; i < n; i++) body.setColorAt(i, c.set(colours[(i * 7 + Math.floor(i / cols) * 3) % colours.length]));
  body.frustumCulled = head.frustumCulled = false;
  return { objects: [body, head], update(t) {
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), k = i % cols, y = r * .62 + .62 + Math.max(0, Math.sin(t * 3 - k * .35 + (i % 3) * .2)) * .32;
      o.position.set(r * .85 + .4, y + .47, (k - (cols - 1) / 2) * .74 + (r % 2) * .3);
      o.updateMatrix();
      body.setMatrixAt(i, o.matrix);
      o.position.y = y + 1.12;
      o.updateMatrix();
      head.setMatrixAt(i, o.matrix);
    }
    body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
  } };
};
const stand = (rows, length) => group(...Array.from({ length: rows }, (_, r) => box(.85, .62 * (r + 1), length, r % 2 ? '#b9c4ce' : '#cbd4dc', r * .85 + .4, .31 * (r + 1), 0)));

function plane() {
  const wing = box(1.5, .1, 8.6, '#e4ebf0', -.2, -.1, 0), tail = box(1, 1.6, .12, '#d2232f', -3.6, .95, 0), g = group(rod(.5, .5, 7, 14, '#ffffff'), mesh(new T.ConeGeometry(.5, 1.2, 14), '#ffffff', 0, 4.1, 0), mesh(new T.ConeGeometry(.5, 1.6, 14), '#ffffff', 0, -4.3, 0));
  g.children[2].rotation.x = Math.PI;
  g.rotation.z = -Math.PI / 2;
  return group(g, wing, tail, box(.8, .08, 3, '#e4ebf0', -3.8, .2, 0), rod(.26, .26, 1, 10, '#8d99a6', 0, -.45, 2), rod(.26, .26, 1, 10, '#8d99a6', 0, -.45, -2));
}

export const DETAIL = {
  planes() {
    const a = plane(), b = plane();
    return { object: group(a, b), update(t) {
      [a, b].forEach((p, i) => { const k = (t * .045 + .3 + i * .5) % 1; p.position.set(-70 + 140 * k, 9 + k * 17, -34 - i * 16); p.rotation.z = .16; });
    } };
  },
  mountains() {
    const peak = (x, z, h) => { const w = h * .62, y = -2; return group(mesh(new T.ConeGeometry(w, h, 6), '#75869a', x, y + h / 2, z), mesh(new T.ConeGeometry(w * .7, h * .7, 6), '#ffffff', x, y + h * .655, z)); };
    return { object: group(peak(-46, -6, 46), peak(-64, -40, 62), peak(-42, -62, 40), peak(47, -14, 50), peak(66, -48, 64), peak(43, -70, 42)) };
  },
  'full terrace'() {
    const sides = [-1, 1].map(s => { const c = crowd(8, 20, ['#d2232f', '#f0b81c', '#1a1a1a', '#d2232f', '#f3f3f3']); const g = group(stand(8, 15.4), ...c.objects); g.position.x = s * 7.6; g.rotation.y = s < 0 ? Math.PI : 0; return { g, c }; });
    return { object: group(...sides.map(s => s.g)), update: t => sides.forEach(s => s.c.update(t)) };
  },
  'empty stands'() {
    const g = stand(5, 7);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 8; k++) g.add(box(.42, .08, .56, '#d2232f', r * .85 + .3, .62 * (r + 1) + .22, (k - 3.5) * .84), box(.08, .44, .56, '#d2232f', r * .85 + .52, .62 * (r + 1) + .42, (k - 3.5) * .84));
    g.position.set(5.7, 0, -1);
    return { object: group(g) };
  },
  'tower PC'() {
    const beige = '#d9cfb8', g = group(box(3.4, .16, 1.7, '#b98a56', 0, 1.3, 0), box(.16, 1.3, 1.5, '#6d7787', -1.5, .65, 0), box(.16, 1.3, 1.5, '#6d7787', 1.5, .65, 0), box(1.5, 1.25, 1.2, beige, -.35, 2.1, -.1), box(1.2, .92, .06, kit('#2f7fa8', { emissive: '#2f7fa8', emissiveIntensity: .6 }), -.35, 2.13, .52), box(.62, 1.6, 1.3, beige, 1.05, 2.18, -.05), box(.44, .08, .05, '#6b6452', 1.05, 2.72, .62), box(.44, .08, .05, '#6b6452', 1.05, 2.5, .62), box(1.2, .07, .4, beige, -.35, 1.42, .66));
    g.scale.setScalar(1.35);
    return { object: put(group(g), -11.2, 0, 0, .3) };
  },
  laptop() {
    const lid = box(2.6, 1.7, .08, '#aab4be', 0, .85, 0), code = signTexture(320, 200, (c, w, h) => { c.fillStyle = '#12203a'; c.fillRect(0, 0, w, h); ['#6fd3a8', '#f2b51b', '#8fc4ef', '#e693ad'].forEach((x, i) => { for (let r = i; r < 10; r += 4) { c.fillStyle = x; c.fillRect(18 + (r % 3) * 20, 14 + r * 18, 90 + (r * 47) % 130, 9); } }); });
    const screen = new T.Mesh(new T.PlaneGeometry(2.4, 1.5), new T.MeshBasicMaterial({ map: code }));
    screen.position.set(0, .85, .05);
    const top = put(group(lid, screen), 0, 1.5, -.75);
    top.rotation.x = -.22;
    return { object: put(group(box(3.4, .16, 2.4, '#b98a56', 0, 1.35, 0), box(.16, 1.3, 2, '#6d7787', -1.5, .65, 0), box(.16, 1.3, 2, '#6d7787', 1.5, .65, 0), box(2.6, .1, 1.6, '#c3ccd4', 0, 1.48, .05), box(2.2, .03, .8, '#39465a', 0, 1.54, -.15), top), -11, 0, 0, .3) };
  },
  'home office'() {
    const call = signTexture(480, 300, (c, w, h) => {
      c.fillStyle = '#12203a';
      c.fillRect(0, 0, w, h);
      ['#3b7bbe', '#69b978', '#f2b51b', '#e693ad', '#46bcc0', '#c4822f'].forEach((x, i) => {
        const a = 10 + (i % 3) * 156, b = 10 + Math.floor(i / 3) * 143;
        c.fillStyle = x; c.fillRect(a, b, 148, 135);
        c.fillStyle = '#1b2d53'; c.beginPath(); c.ellipse(a + 74, b + 135, 50, 46, 0, Math.PI, 0); c.fill();
        c.fillStyle = ['#e9b996', '#c98f67', '#f0c8a8'][i % 3]; c.beginPath(); c.arc(a + 74, b + 62, 27, 0, 7); c.fill();
        c.fillStyle = ['#3a2a1c', '#a07c48', '#1a1a1a'][i % 3]; c.beginPath(); c.arc(a + 74, b + 56, 28, Math.PI, 0); c.fill();
      });
    });
    const screen = new T.Mesh(new T.PlaneGeometry(3.3, 2.06), new T.MeshBasicMaterial({ map: call }));
    screen.position.set(0, 3.1, -1.12);
    const you = player('#1e5a96', '#e9eef2', { coat: true, hair: '#a07c48' });
    you.position.set(0, .15, .75);
    you.rotation.y = Math.PI;
    you.userData.L.rotation.x = you.userData.r.rotation.x = -1.4;
    const plant = group(rod(.26, .2, .5, 10, '#c46a3f', 0, .25, 0), mesh(new T.IcosahedronGeometry(.55, 0), '#4d8a52', 0, .95, 0));
    return { object: put(group(box(6.4, .16, 5, '#c79a5b', 0, .08, 0), box(6.4, 4.6, .16, '#f2ede2', 0, 2.3, -2.4), box(.16, 4.6, 5, '#e4dccb', 3.12, 2.3, 0), box(4.2, .14, 1.5, '#8a6a4a', 0, 1.65, -.9), box(.14, 1.6, 1.3, '#6d7787', -1.9, .85, -.9), box(.14, 1.6, 1.3, '#6d7787', 1.9, .85, -.9), box(3.5, 2.26, .1, '#20283a', 0, 3.1, -1.2), box(.3, .4, .3, '#20283a', 0, 1.85, -1.2), screen, box(.9, .14, .9, '#39465a', 0, .95, .8), rod(.08, .08, .8, 8, '#39465a', 0, .5, .8), put(plant, -2.5, .16, -1.6), you), 8.6, 0, 0, -.32), update(t) { you.userData.up.rotation.y = Math.sin(t * .9) * .15; } };
  },
};

// A jersey number for the back of a player.
export function backNumber() {
  const maps = {}, m = new T.Mesh(new T.PlaneGeometry(.62, .56), new T.MeshStandardMaterial({ transparent: true, roughness: .8 }));
  m.position.set(0, 1.45, -.385);
  m.rotation.y = Math.PI;
  return { mesh: m, set(number, ink) {
    m.visible = number !== null;
    if (number === null) return;
    const map = maps[number + ink] ??= signTexture(160, 144, (c, w, h) => { c.font = `800 ${h * .98}px "Saira Condensed","Arial Narrow",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; c.fillText(number, w / 2, h * .54); });
    if (m.material.map !== map) { m.material.map = map; m.material.needsUpdate = true; }
  } };
}
