// Small building kit for the scene, adapted from the "Thirteen winters" artifact.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { leafy, peak } from './nature.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const cache = {};
export const kit = (c, o) => (o ? new T.MeshStandardMaterial({ color: c, roughness: .75, ...o }) : (cache[c] ??= new T.MeshStandardMaterial({ color: c, roughness: .75 })));
export const mesh = (g, c, x = 0, y = 0, z = 0) => { const m = new T.Mesh(g, c.isMaterial ? c : kit(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const boxes = {};
const rounded = (w, h, d) => boxes[`${w},${h},${d}`] ??= new RoundedBoxGeometry(w, h, d, 2, Math.min(.07, Math.min(w, h, d) * .3));
export const box = (w, h, d, ...a) => mesh(Math.min(w, h, d) > .1 && Math.max(w, h, d) < 12 ? rounded(w, h, d) : new T.BoxGeometry(w, h, d), ...a);
export const group = (...k) => { const g = new T.Group(); if (k.length) g.add(...k); return g; };
export const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
// Joins the parts of a thing that never move against each other, one mesh for each material. That keeps finer models cheap to draw.
export function bake(g) {
  g.updateMatrixWorld(true);
  const back = g.matrixWorld.clone().invert(), by = new Map();
  g.traverse(o => { if (o.isMesh) by.set(o.material, [...(by.get(o.material) ?? []), o]); });
  g.clear();
  for (const [material, all] of by) {
    const parts = all.map(o => {
      const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const name in q.attributes) if (!['position', 'normal', 'uv'].includes(name)) q.deleteAttribute(name);
      return q.applyMatrix4(back.clone().multiply(o.matrixWorld));
    });
    const o = mesh(mergeGeometries(parts), material);
    o.castShadow = all.some(x => x.castShadow);
    g.add(o);
  }
  return g;
}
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


const lathe = (pts, n = 24) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n);
const limb = (a, b, h) => { const g = new T.CapsuleGeometry(1, 1, 6, 14); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = Math.min(1, Math.max(0, (y + .5))), q = a * k + b * (1 - k); p.setXYZ(i, p.getX(i) * q, y > .5 ? h / 2 + (y - .5) * a : y < -.5 ? -h / 2 + (y + .5) * b : y * h, p.getZ(i) * q); } g.computeVertexNormals(); return g; };
const G = {
  torso: lathe([[0, .93], [.5, .93], [.525, .96], [.52, 1.05], [.49, 1.3], [.47, 1.5], [.475, 1.66], [.45, 1.78], [.36, 1.87], [.2, 1.92], [.13, 1.95], [0, 1.96]], 28),
  band: lathe([[.53, .99], [.536, 1.0], [.527, 1.1], [.521, 1.11]], 28),
  thin: lathe([[.517, 1.15], [.522, 1.155], [.519, 1.19], [.513, 1.195]], 28),
  collar: new T.TorusGeometry(.15, .035, 8, 20),
  upper: limb(.17, .15, .34), fore: limb(.15, .125, .26), cuff: new T.CylinderGeometry(.152, .15, .09, 16),
  glove: new RoundedBoxGeometry(.25, .28, .3, 3, .1), thumb: limb(.06, .05, .1),
  head: new T.SphereGeometry(.235, 22, 18), nose: new T.SphereGeometry(.04, 8, 8), ear: new T.SphereGeometry(.05, 8, 8),
  shell: lathe([[.275, -.06], [.29, -.03], [.292, .05], [.27, .15], [.21, .24], [.11, .29], [0, .3]], 24),
  hair: new T.SphereGeometry(.27, 20, 14, 0, 6.3, 0, 1.75),
  thigh: limb(.2, .165, .3), shin: limb(.165, .13, .3), sock: new T.CylinderGeometry(.168, .16, .08, 16),
  boot: new RoundedBoxGeometry(.25, .22, .44, 3, .08), ankle: limb(.13, .13, .1), blade: new RoundedBoxGeometry(.035, .06, .56, 2, .015), holder: new RoundedBoxGeometry(.05, .07, .34, 2, .02),
  shaft: new RoundedBoxGeometry(.055, 1.75, .075, 2, .015), foot: new RoundedBoxGeometry(.045, .16, .5, 2, .02),
};
export function player(a, b, { coat = false, hair = '#6d5334' } = {}) {
  const A = kit(a, { roughness: .82 }), B = kit(b, { roughness: .82 }), dark = kit('#1c2333', { roughness: .7 }), black = kit('#11151c', { roughness: .45 }), steel = kit('#dfe8ee', { roughness: .15, metalness: .8 }), skin = kit('#e6b18f', { roughness: .6 });
  const leg = x => put(bake(group(mesh(G.thigh, dark, 0, -.14, 0), mesh(G.shin, coat ? dark : A, 0, -.46, 0), ...(coat ? [] : [mesh(G.sock, B, 0, -.42, 0)]), mesh(G.ankle, black, 0, -.6, 0), mesh(G.boot, black, 0, -.68, .07), ...(coat ? [] : [mesh(G.holder, kit('#e9eef2'), 0, -.81, .05), mesh(G.blade, steel, 0, -.86, .06)]))), x, .92, 0);
  const L = leg(-.22), r = leg(.22), body = group(mesh(G.torso, A), mesh(G.band, B), mesh(G.thin, B));
  body.scale.z = .7;
  const arm = x => { const elbow = put(group(mesh(G.fore, A, 0, -.14, 0), mesh(G.cuff, B, 0, -.2, 0), mesh(coat ? new T.SphereGeometry(.11, 12, 10) : G.glove, coat ? skin : B, 0, -.36, .02)), 0, -.32, 0); elbow.rotation.x = -.55; const m = put(group(mesh(G.upper, A, 0, -.14, 0), mesh(G.cuff, B, 0, -.2, 0), elbow), x, 1.7, 0); bake(m); m.rotation.set(-.4, 0, x * .42); return m; };
  const collar = mesh(G.collar, B, 0, 1.94, 0);
  collar.rotation.x = Math.PI / 2;
  const head = put(group(mesh(G.head, skin), mesh(G.nose, skin, 0, -.01, .235), mesh(G.ear, skin, -.23, -.02, 0), mesh(G.ear, skin, .23, -.02, 0)), 0, 2.16, .02);
  if (coat) { const h = mesh(G.hair, kit(hair, { roughness: .95 }), 0, .03, -.03); h.rotation.x = -.22; head.add(h); }
  else {
    const strap = mesh(new T.TorusGeometry(.235, .014, 6, 20, Math.PI), black, 0, .02, .03); strap.rotation.z = Math.PI;
    head.add(mesh(G.shell, B, 0, .02, -.015), mesh(new RoundedBoxGeometry(.13, .035, .46, 2, .015), B, 0, .3, -.02), strap);
    const visor = mesh(new T.CylinderGeometry(.285, .27, .14, 20, 1, true, -1.15, 2.3), new T.MeshPhysicalMaterial({ color: '#cfe6f3', roughness: .05, transparent: true, opacity: .35, side: T.DoubleSide }), 0, .02, 0); visor.castShadow = false; head.add(visor);
  }
  const up = group(bake(group(body, collar)), arm(-.47), arm(.47), bake(head));
  if (!coat) { const foot = mesh(G.foot, black, 0, -.9, .24), s = put(group(mesh(G.shaft, '#c79a5b'), foot), .18, .98, .72); foot.rotation.x = .12; s.rotation.x = -.5; bake(s); up.add(s); }
  const g = group(up, L, r);
  g.userData = { L, r, up, A, B };
  return g;
}

const glass = kit('#a9cfe4', { roughness: .08, metalness: .25, envMapIntensity: 3 });
const windows = (g, w, h, z, nx, ny, c) => {
  const pane = c ? kit(c, { roughness: .1, metalness: .2, envMapIntensity: 3 }) : glass;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const a = w / nx * .62, b = h / ny * .55, x = (i + .5) * w / nx - w / 2, y = (j + .55) * h / ny;
    g.add(box(a + .14, b + .14, .12, '#f4f1ea', x, y, z - .03), box(a, b, .08, pane, x, y, z + .02), box(.05, b, .1, '#f4f1ea', x, y, z + .03), box(a + .26, .08, .24, '#d8d2c4', x, y - b / 2 - .09, z + .04));
  }
  return g;
};
const door = (x, z, c = '#5b4030') => group(box(1.2, 2, .12, '#f4f1ea', x, 1, z), box(1, 1.86, .12, c, x, .95, z + .04), box(.5, .7, .1, glass, x, 1.35, z + .07), box(1.5, .14, .7, '#b9c0c6', x, .07, z + .35));
// A house with a gable roof that stands over the walls, a chimney and a door
const house = (w, h, d, c, roof) => {
  const side = new T.Shape([[-d / 2, 0], [d / 2, 0], [0, h * .42]].map(p => new T.Vector2(...p))), gable = new T.ExtrudeGeometry(side, { depth: w, bevelEnabled: false });
  const top = mesh(gable, c, -w / 2, h, 0), slope = Math.atan2(h * .42, d / 2), long = Math.hypot(h * .42, d / 2) + .5;
  top.rotation.y = Math.PI / 2;
  const tiles = [-1, 1].flatMap(s => Array.from({ length: 7 }, (_, i) => { const o = box(w + .7, .14, long / 7 + .07, i % 2 ? roof : new T.Color(roof).multiplyScalar(.88).getStyle(), 0, h + h * .42 - Math.sin(slope) * long * (i + .5) / 7 + .12, s * Math.cos(slope) * long * (i + .5) / 7); o.rotation.x = s * (slope - .06); return o; }));
  return group(box(w, h, d, c, 0, h / 2, 0), box(w + .12, .5, d + .12, '#b9ad95', 0, .25, 0), top, ...tiles, box(.6, 1.6, .6, '#a08a78', w * .28, h * 1.4, -d * .2), box(.75, .14, .75, '#6d5f54', w * .28, h * 1.4 + .85, -d * .2), door(0, d / 2 + .03));
};
// Someone in the crowd: a coat, a head with hair, and two arms, in one shape for each colour
const FAN = {
  coat: mergeGeometries([lathe([[0, 0], [.27, .02], [.31, .25], [.29, .62], [.22, .86], [.1, .98], [0, 1]], 10), ...[-1, 1].map(s => limb(.09, .08, .42).rotateZ(-s * 2.5).translate(s * .36, 1.02, 0))]),
  head: new T.SphereGeometry(.2, 12, 10).translate(0, 1.18, 0),
  hair: new T.SphereGeometry(.22, 12, 8, 0, 6.3, 0, 1.6).translate(0, 1.21, -.02),
};
const person = (c, i = 0) => bake(group(mesh(FAN.coat, c), mesh(FAN.head, '#e6b18f'), mesh(FAN.hair, ['#4a3524', '#a07c48', '#22201e'][i % 3])));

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
  // Corner fittings, and the bars and handles of the doors
  for (const x of [-.93, .93]) for (const y of [.68, 2.36]) for (const z of [-2.06, 2.06]) g.add(box(.16, .16, .16, '#39465a', x, y, z));
  for (const x of [-.62, -.2, .2, .62]) g.add(rod(.025, .025, 1.6, 6, '#c3ccd4', x, 1.5, 2.17), box(.16, .05, .05, '#c3ccd4', x + .06, 1.25, 2.2));
  return bake(g);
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
  const part = (a, b, c, x, y, z) => new RoundedBoxGeometry(a, b, c, 1, Math.min(.025, b * .4)).translate(x, y, z);
  const spine = new T.CylinderGeometry(h / 2, h / 2, d, 14, 1, false, Math.PI, Math.PI).rotateX(Math.PI / 2).scale(.42, 1, 1).translate(-w / 2 + .03, h / 2, 0);
  const flat = g => (g.index ? g.toNonIndexed() : g);
  return {
    covers: mergeGeometries([part(w, .055, d, 0, .028, 0), part(w, .055, d, 0, h - .028, 0), spine].map(flat)),
    pages: new T.BoxGeometry(w - .16, h - .1, d - .14).translate(.01, h / 2, 0),
    label: mergeGeometries([new T.PlaneGeometry(w * .46, d * .3).rotateX(-Math.PI / 2).translate(w * .06, h + .004, 0), new T.PlaneGeometry(w * .72, .03).rotateX(-Math.PI / 2).translate(w * .06, h + .004, d * .3), new T.PlaneGeometry(w * .72, .03).rotateX(-Math.PI / 2).translate(w * .06, h + .004, -d * .3)]),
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
  school: g => { g.add(bake(windows(house(7, 4.6, 4, '#e7d3a8', '#a2432f'), 6, 4.2, 2.03, 4, 2))); },
  campus: g => { g.add(bake(windows(group(door(0, 2.03, '#2f5f88'), box(8, 5.4, 4, '#4f86b4', 0, 2.7, 0), box(8.4, .3, 4.4, '#e8eef2', 0, 5.5, 0)), 7.6, 5.2, 2.03, 6, 3, '#cfeafa'))); },
  factory: g => {
    const b = group(box(8, 3.4, 4.4, '#9fb0c0', 0, 1.7, 0), rod(.4, .5, 3.4, 24, '#7d8d9c', 3.4, 5, -1));
    for (let i = 0; i < 3; i++) { const r = mesh(new T.CylinderGeometry(1.35, 1.35, 4.4, 3), '#5f7488', -2.65 + i * 2.65, 3.9, 0); r.rotation.x = Math.PI / 2; b.add(r); }
    g.add(bake(windows(b, 7, 2.8, 2.23, 5, 1)));
  },
  containers: (g, e) => {
    const at = [[0, .8], [4.4, .8], [2.2, 2.4], [6.6, .8], [4.4, 2.4], [2.2, 4]];
    const all = at.map(([x, y], i) => { const b = container(e, ['#1e5a96', '#3b7bbe', '#1b2d53', '#238bca', '#1e5a96', '#3b7bbe'][i]); b.rotation.y = Math.PI / 2; return put(group(b), x - 2, y - 1.5, 0); });
    g.add(...all);
    return t => { all[5].position.y = at[5][1] - 1.5 + Math.max(0, Math.sin(t * .8)) * 1.6; };
  },
  team: g => {
    const all = Array.from({ length: 18 }, (_, i) => put(person(['#c43a5e', '#1f5c99', '#e8b53a', '#3aa089', '#7a4a8a', '#d97a1e'][i % 6], i), -3.6 + (i % 6) * 1.05, 0, 3 + Math.floor(i / 6) * 1.4 + (i % 2) * .3));
    g.add(bake(windows(group(door(-2.9, 2.03), box(7.4, 4.4, 4, '#f2ede2', 0, 2.2, 0), box(7.8, .3, 4.4, '#c43a5e', 0, 4.5, 0)), 7, 4.2, 2.03, 5, 2)), ...all);
    return t => all.forEach((p, i) => { p.position.y = Math.max(0, Math.sin(t * 3 + i * .7)) * .09; });
  },
  towers: g => { g.add(...[4, 6.5, 9, 6, 8, 5].map((h, i) => { const o = group(box(1.7, h, 3, '#0b7fab', 0, h / 2, 0)); o.add(box(1.8, .16, 3.1, '#e9eef2', 0, h + .05, 0), box(.7, .4, .9, '#8d99a6', 0, h + .3, -.4)); for (let k = 1; k < h - .5; k += .8) for (const x of [-.42, 0, .42]) o.add(box(.34, .5, .06, glass, x, k, 1.52)); return bake(put(o, i * 1.8 - 4.5, 0, 0)); })); },
};

// Buildings face back along the track, toward the visitor. `side` is -1 left of the ice and 1 right of it.
export function buildScenery(g, entry, side) {
  const colour = entry.colour ?? (entry.lane === 'school' ? '#7b3f8c' : '#1e5a96');
  const square = entry.image && entry.image.naturalWidth < entry.image.naturalHeight * 2, w = square ? 3.6 : 5, h = square ? 3.6 : 1.2;
  const board = put(group(rod(.07, .07, 2.9 + h, 8, '#39465a', -w * .4, 1.45 + h / 2, 0), rod(.07, .07, 2.9 + h, 8, '#39465a', w * .4, 1.45 + h / 2, 0)), square ? 1.5 : 0, 0, 7.5);
  const map = signTexture(w * 160, h * 160, (c, a, b) => { c.fillStyle = colour; c.fillRect(0, 0, a, b); drawSign(c, a, b, entry, '#ffffff', square ? .8 : .84); });
  board.add(box(w + .16, h + .16, .1, '#e9eef2', 0, 2.9 + h / 2, .06), mesh(new T.BoxGeometry(w, h, .14), kit('#ffffff', { map }), 0, 2.9 + h / 2, .1));
  g.rotation.y = -side * .3;
  g.add(board);
  return BUILD[entry.scenery](g, entry);
}

// ---------- Details of the time: one object each, named in the Markdown as "Detail"
const crowd = (rows, cols, colours) => {
  const n = rows * cols, o = new T.Object3D(), c = new T.Color(), HAIR = ['#4a3524', '#a07c48', '#22201e', '#d2232f', '#f0b81c'];
  const all = ['coat', 'head', 'hair'].map((k, j) => { const m = new T.InstancedMesh(FAN[k], kit(j === 1 ? '#e6b18f' : '#ffffff', {}), n); m.frustumCulled = false; m.receiveShadow = true; return m; });
  for (let i = 0; i < n; i++) { all[0].setColorAt(i, c.set(colours[(i * 7 + Math.floor(i / cols) * 3) % colours.length])); all[2].setColorAt(i, c.set(HAIR[(i * 11) % 5])); }
  return { objects: all, update(t) {
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), k = i % cols;
      o.position.set(r * .85 + .4, r * .62 + .62 + Math.max(0, Math.sin(t * 3 - k * .35 + (i % 3) * .2)) * .32, (k - (cols - 1) / 2) * .74 + (r % 2) * .3);
      o.rotation.y = -Math.PI / 2 + Math.sin(i * 7) * .3;
      o.updateMatrix();
      all.forEach(m => m.setMatrixAt(i, o.matrix));
    }
    all.forEach(m => { m.instanceMatrix.needsUpdate = true; });
  } };
};
const stand = (rows, length) => group(...Array.from({ length: rows }, (_, r) => box(.85, .62 * (r + 1), length, r % 2 ? '#b9c4ce' : '#cbd4dc', r * .85 + .4, .31 * (r + 1), 0)));

function plane() {
  const blade = (pts, c, y, depth = .1) => { const m = mesh(new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }), c, 0, y, 0); m.rotation.x = Math.PI / 2; return m; };
  const body = mesh(lathe([[0, -4.6], [.12, -4.5], [.3, -3.6], [.5, -2.2], [.5, 3], [.42, 3.7], [.22, 4.25], [0, 4.4]], 24), '#ffffff');
  body.rotation.z = -Math.PI / 2;
  const tail = blade([[-4.5, 0], [-3.4, 0], [-4.2, 1.7], [-4.8, 1.7]], '#d2232f', .35);
  tail.rotation.x = 0;
  tail.position.z = -.05;
  const g = group(body, tail, blade([[.9, 0], [-.7, 4.6], [-1.3, 4.6], [-.9, 0], [-1.3, -4.6], [-.7, -4.6]], '#dfe6eb', -.1), blade([[-3.6, 0], [-4.3, 1.6], [-4.7, 1.6], [-4.5, 0], [-4.7, -1.6], [-4.3, -1.6]], '#dfe6eb', .15));
  for (const z of [-1.7, 1.7]) { const e = mesh(new T.CapsuleGeometry(.24, .7, 6, 14), '#8d99a6', .25, -.42, z); e.rotation.z = Math.PI / 2; g.add(e); }
  for (const z of [-.49, .49]) for (let x = -2; x < 3; x += .34) g.add(box(.14, .16, .03, '#22364f', x, .14, z));
  return bake(g);
}

const clamp01 = v => Math.min(1, Math.max(.001, v));
export const DETAIL = {
  planes() {
    const a = plane(), b = plane();
    return { object: group(a, b), update(t) {
      [a, b].forEach((p, i) => { const k = (t * .045 + .3 + i * .5) % 1; p.position.set(-70 + 140 * k, 9 + k * 17, -34 - i * 16); p.rotation.z = .16; });
    } };
  },
  mountains() {
    return { object: group(peak(-58, 0, 62), peak(-74, -44, 84), peak(-56, -76, 56), peak(62, 14, 60), peak(66, -34, 78), peak(58, -84, 58)) };
  },
  // The road tunnel through the Gotthard: a portal in the rock, and cars that come and go
  'gotthard tunnel'({ labels }) {
    const arch = r => { const s = new T.Shape(); s.moveTo(-r, 0); s.lineTo(-r, 2.6); s.absarc(0, 2.6, r, Math.PI, 0, true); s.lineTo(r, 0); return s; };
    const wall = new T.Shape([[-6.2, -1], [-6.2, 4.2], [-4.6, 7.4], [4.6, 7.4], [6.2, 4.2], [6.2, -1]].map(p => new T.Vector2(...p)));
    wall.holes.push(new T.Path(arch(3.3).getPoints(24)));
    const lining = new T.Shape(arch(3.75).getPoints(24));
    lining.holes.push(new T.Path(arch(3.3).getPoints(24)));
    const stone = kit('#b7b2a6', { roughness: .95 }), dark = kit('#14171c', { roughness: 1, envMapIntensity: .1, side: T.DoubleSide }), light = kit('#ffe2a0', { emissive: '#ffcf70', emissiveIntensity: 1.6 });
    const portal = group(mesh(new T.ExtrudeGeometry(wall, { depth: 1, bevelEnabled: true, bevelSize: .08, bevelThickness: .08, bevelSegments: 2 }), stone, 0, 0, -1), mesh(new T.ExtrudeGeometry(lining, { depth: .35, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }), '#8d8779', 0, 0, .05));
    const tube = new T.CylinderGeometry(3.32, 3.32, 16, 24, 1, true).rotateX(Math.PI / 2).translate(0, 2.6, -8.6);
    // Round above, upright walls below
    for (let p = tube.attributes.position, i = 0; i < p.count; i++) if (p.getY(i) < 2.59) p.setX(i, 3.32 * (Math.sign(Math.round(p.getX(i) * 100)) || 1));
    portal.add(mesh(tube, dark), box(6.6, .1, 16, '#2b3036', 0, 0, -8.6), mesh(new T.CircleGeometry(3.4, 24), dark, 0, 2.6, -16), box(12.6, .3, 1.5, '#d8d3c6', 0, 7.55, -.5));
    // Rock over the tube, so it still looks like a mountain from the side
    const cover = new T.CylinderGeometry(6.6, 5.4, 17, 30, 14, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), q = cover.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), n = 1 + .09 * Math.sin(x * 1.7 + z * 1.1) + .07 * Math.sin(y * 2.3 - z * 1.9); q.setXYZ(i, x * n, y * n * 1.12 - .3, z - 9.4); }
    cover.computeVertexNormals();
    portal.add(mesh(cover, kit('#6a7078', { roughness: 1, flatShading: true, side: T.DoubleSide })));
    for (let z = -1.5; z > -15; z -= 2.2) for (const x of [-1.5, 1.5]) portal.add(box(.5, .08, 1.1, light, x, 5.35, z));
    const map = signTexture(1024, 150, (c, w, h) => { c.fillStyle = '#1f6b3a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.font = `800 ${h * .72}px "Saira Condensed","Arial Narrow",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(labels.Tunnel, w / 2, h * .54); });
    portal.add(mesh(new T.BoxGeometry(6, .88, .12), kit('#ffffff', { map }), 0, 6.75, .2));
    // The road fades out before it reaches the ice
    const lane = signTexture(256, 1024, (c, w, h) => {
      c.fillStyle = '#4c5157'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 5000; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.09)'; c.fillRect((i * 97) % w, (i * 389) % h, 2, 2); }
      c.fillStyle = '#f2f2ee';
      for (let y = 0; y < h; y += 64) c.fillRect(w / 2 - 3, y, 6, 34);
      c.fillRect(14, 0, 5, h); c.fillRect(w - 19, 0, 5, h);
      c.globalCompositeOperation = 'destination-in';
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#000'); g.addColorStop(.72, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    const road = new T.Mesh(new T.PlaneGeometry(6.4, 34).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: lane, transparent: true, roughness: .9 }));
    road.position.set(0, .09, 17);
    road.receiveShadow = true;
    const car = c => bake(group(box(1.5, .5, 3.3, c, 0, .55, 0), mesh(new RoundedBoxGeometry(1.32, .55, 1.8, 4, .2), glass, 0, 1, -.1), box(1.2, .07, 1.3, c, 0, 1.29, -.1), ...[-.72, .72].flatMap(x => [-1.05, 1.05].map(z => { const w = mesh(new T.CylinderGeometry(.3, .3, .2, 18), '#1a1d22', x, .32, z); w.rotation.z = Math.PI / 2; return w; })), ...[-.5, .5].flatMap(x => [box(.3, .14, .08, light, x, .62, 1.64), box(.3, .14, .08, kit('#d2232f', { emissive: '#d2232f', emissiveIntensity: .7 }), x, .62, -1.64)])));
    const cars = ['#d2232f', '#e9eef2', '#1e5a96', '#f2b51b'].map(car);
    const rock = group(peak(4, -30, 25), peak(26, -40, 42));
    const g = group(rock, bake(portal), road, ...cars);
    g.position.set(14.5, 0, 0);
    g.rotation.y = -.16;
    return { object: group(g), road: g, update(t) {
      cars.forEach((c, i) => {
        const out = i % 2 === 0, k = (t * .07 + i * .27) % 1, z = -15 + 42 * (out ? k : 1 - k);
        c.position.set(out ? -1.5 : 1.5, .1, z);
        c.rotation.y = out ? 0 : Math.PI;
        c.scale.setScalar(clamp01((27 - z) / 4));
      });
    } };
  },
  'full terrace'() {
    const sides = [-1, 1].map(s => { const c = crowd(8, 20, ['#d2232f', '#f0b81c', '#1a1a1a', '#d2232f', '#f3f3f3']); const g = group(bake(stand(8, 15.4)), ...c.objects); g.position.x = s * 7.6; g.rotation.y = s < 0 ? Math.PI : 0; return { g, c }; });
    return { object: group(...sides.map(s => s.g)), update: t => sides.forEach(s => s.c.update(t)) };
  },
  'empty stands'() {
    const g = stand(5, 7);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 8; k++) g.add(box(.42, .08, .56, '#d2232f', r * .85 + .3, .62 * (r + 1) + .22, (k - 3.5) * .84), box(.08, .44, .56, '#d2232f', r * .85 + .52, .62 * (r + 1) + .42, (k - 3.5) * .84));
    g.position.set(5.7, 0, -1);
    return { object: group(bake(g)) };
  },
  'tower PC'() {
    const beige = '#d9cfb8', g = group(box(3.4, .16, 1.7, '#b98a56', 0, 1.3, 0), box(.16, 1.3, 1.5, '#6d7787', -1.5, .65, 0), box(.16, 1.3, 1.5, '#6d7787', 1.5, .65, 0), box(1.5, 1.25, 1.2, beige, -.35, 2.1, -.1), box(1.2, .92, .06, kit('#2f7fa8', { emissive: '#2f7fa8', emissiveIntensity: .6 }), -.35, 2.13, .52), box(.62, 1.6, 1.3, beige, 1.05, 2.18, -.05), box(.44, .08, .05, '#6b6452', 1.05, 2.72, .62), box(.44, .08, .05, '#6b6452', 1.05, 2.5, .62), box(1.2, .07, .4, beige, -.35, 1.42, .66));
    g.scale.setScalar(1.35);
    return { object: put(bake(group(g)), -11.2, 0, 0, .3) };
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
    const leaf = mesh(leafy(3), '#4d8a52', 0, -.1, 0);
    leaf.scale.setScalar(.32);
    const plant = group(rod(.26, .2, .5, 10, '#c46a3f', 0, .25, 0), leaf);
    return { object: put(group(box(6.4, .16, 5, '#c79a5b', 0, .08, 0), box(6.4, 4.6, .16, '#f2ede2', 0, 2.3, -2.4), box(.16, 4.6, 5, '#e4dccb', 3.12, 2.3, 0), box(4.2, .14, 1.5, '#8a6a4a', 0, 1.65, -.9), box(.14, 1.6, 1.3, '#6d7787', -1.9, .85, -.9), box(.14, 1.6, 1.3, '#6d7787', 1.9, .85, -.9), box(3.5, 2.26, .1, '#20283a', 0, 3.1, -1.2), box(.3, .4, .3, '#20283a', 0, 1.85, -1.2), screen, box(.9, .14, .9, '#39465a', 0, .95, .8), rod(.08, .08, .8, 8, '#39465a', 0, .5, .8), put(plant, -2.5, .16, -1.6), you), 8.6, 0, 0, -.32), update(t) { you.userData.up.rotation.y = Math.sin(t * .9) * .15; } };
  },
};

// The name and number on the back of a player, bent around the torso.
export function backNumber(name) {
  const maps = {}, geo = new T.PlaneGeometry(.86, .78, 16, 8), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, -.15 * (x / .43) ** 2); }
  geo.computeVertexNormals();
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ transparent: true, roughness: .8 }));
  m.position.set(0, 1.49, -.385);
  m.rotation.y = Math.PI;
  return { mesh: m, set(number, ink, named) {
    m.visible = named;
    if (!named) return;
    const map = maps[number + ink] ??= signTexture(400, 370, (c, w, h) => {
      const font = size => { c.font = `800 ${size}px "Saira Condensed","Arial Narrow",sans-serif`; };
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = ink;
      // Tall letters, because the camera looks down on you from far behind
      font(100);
      const wide = Math.min(1, w * .94 / c.measureText(name).width);
      c.setTransform(wide, 0, 0, 1.25, w / 2, h * .19);
      c.fillText(name, 0, 0);
      c.setTransform(1, 0, 0, 1, 0, 0);
      font(h * .66);
      if (number !== null) c.fillText(number, w / 2, h * .7);
    });
    if (m.material.map !== map) { m.material.map = map; m.material.needsUpdate = true; }
  } };
}
