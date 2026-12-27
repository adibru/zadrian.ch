// Details of the working years: Puzzle ITC, then Cisco. At Puzzle you advise and lead: a crew that grows, customers who end up with a platform
// built on Kubernetes and open source. You never build it yourself. All words come from content/site.md.
import * as T from 'three';
import { bake, box, group, kit, mesh, player, put, signTexture } from './models.js';
import { LIGHT } from './nature.js';

const BLUE = '#1e5a96', KUBE = '#326ce5';
const smooth = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const list = text => text.split(',').map(x => x.trim()).filter(Boolean);
const FONT = '"Saira Condensed","Arial Narrow",sans-serif';

function board(text, w, h, ground, ink = '#ffffff') {
  const map = signTexture(Math.round(w * 200), Math.round(h * 200), (c, W, H) => {
    let f = H * .74;
    c.fillStyle = ground;
    c.fillRect(0, 0, W, H);
    do { c.font = `800 ${f}px ${FONT}`; f -= 3; } while (c.measureText(text).width > W * .9 && f > 12);
    c.fillStyle = ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, W / 2, H * .54);
  });
  return new T.Mesh(new T.PlaneGeometry(w, h), kit('#ffffff', { map }));
}

// A layer of a platform. It shows its words, or a logo on a white disc when the Markdown says "logo some-name".
// A logo needs more height than a line of text. Stacks the layers and returns them with the height of the stack.
function pile(names, size, colours, images, high) {
  let top = 0;
  const layers = names.map((name, i) => {
    const [w, d] = size(i), logo = name.match(/^logo (\S+)$/)?.[1], image = images[logo], h = image ? high * 1.5 : high, o = group(box(w, h, d, colours[i]), box(w + .08, .1, d + .08, '#ffffff', 0, h / 2 - .02, 0));
    bake(o);
    if (image) {
      const map = signTexture(512, 512, (c, W) => {
        const k = W * .66 / Math.max(image.naturalWidth, image.naturalHeight), iw = image.naturalWidth * k, ih = image.naturalHeight * k;
        c.fillStyle = '#ffffff';
        c.fillRect(0, 0, W, W);
        c.drawImage(image, (W - iw) / 2, (W - ih) / 2, iw, ih);
      });
      o.add(put(new T.Mesh(new T.CircleGeometry(h * .44, 40), kit('#ffffff', { map })), 0, -.05, d / 2 + .02));
    } else if (name) o.add(put(board(logo ?? name, w * .9, high * .8, colours[i]), 0, -.03, d / 2 + .02));
    const y = top + h / 2 + .04;
    top += h + .06;
    return { o, y, z: -i * .45 };
  });
  return { layers, top };
}

// A container seen from its long side
function cargo(colour) {
  const g = group(box(4.2, 1.75, 1.9, colour, 0, .95, 0), box(4.28, .1, 1.98, colour, 0, 1.84, 0), box(4.28, .1, 1.98, colour, 0, .08, 0));
  for (let k = -9; k <= 9; k++) g.add(box(.06, 1.6, 1.97, colour, k * .22, .95, 0));
  for (const x of [-2.06, 2.06]) for (const y of [.1, 1.82]) for (const z of [-.93, .93]) g.add(box(.16, .16, .16, '#39465a', x, y, z));
  return bake(g);
}

const COATS = [BLUE, '#2f86c4', '#17a06c', '#f2b51b', '#e07b2c', '#7b3f8c', BLUE, '#2f86c4'], HAIRS = ['#4a3524', '#a07c48', '#22201e', '#c9a45c', '#6d5334'];
const worker = (coat, i) => bake(player(coat, '#ffffff', { coat: true, hair: HAIRS[i % HAIRS.length] }));

// The wheel of a ship with seven spokes: Kubernetes is Greek for the person who steers
export function helm() {
  const blue = kit(KUBE, { roughness: .4 }), wheel = group(mesh(new T.TorusGeometry(.72, .085, 12, 40), blue), mesh(new T.CylinderGeometry(.2, .2, .2, 20).rotateX(Math.PI / 2), blue));
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2, spoke = mesh(new T.CylinderGeometry(.04, .055, 1.02, 10), '#ffffff', Math.sin(a) * .5, Math.cos(a) * .5, 0), grip = mesh(new T.CapsuleGeometry(.065, .16, 4, 10), blue, Math.sin(a) * .95, Math.cos(a) * .95, 0);
    spoke.rotation.z = grip.rotation.z = -a;
    wheel.add(spoke, grip);
  }
  bake(wheel);
  wheel.position.set(0, 1.62, 0);
  return { object: group(wheel, box(.2, 1.6, .2, '#39465a', 0, .8, -.18), box(.7, .12, .5, '#39465a', 0, .06, -.18)), turn(a) { wheel.rotation.z = a; } };
}

// The crew stands in its own car. `joins` holds the dates on which somebody comes on board.
export function crew(joins) {
  const people = joins.map((t, i) => {
    const o = worker(COATS[i % COATS.length], i);
    o.position.set(i % 2 ? .43 : -.43, .77, -1.45 + Math.floor(i / 2) * .95);
    o.rotation.y = Math.PI + (i % 3 - 1) * .25;
    return { t, o, y: .77 };
  });
  return { object: group(...people.map(p => p.o)), update(t, time, gone) {
    people.forEach(({ t: from, o, y }, i) => {
      const k = smooth((t - from) / .06) * (1 - gone);
      o.visible = k > .01;
      o.scale.setScalar(Math.max(.01, k * (.88 + (i * 3 % 4) * .04)));
      o.position.y = y + Math.sin(k * Math.PI) * .9 + Math.abs(Math.sin(time * 1.6 + i * 1.3)) * .03;
    });
  } };
}

// You and a customer over the plan
const advice = () => {
  const plan = signTexture(256, 180, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); [[KUBE, 118], ['#17804a', 74], ['#0d1f3c', 30]].forEach(([k, y], i) => { c.fillStyle = k; c.fillRect(40 + i * 14, y, w - 80 - i * 28, 34); }); });
  const sheet = put(mesh(new T.BoxGeometry(1.05, .74, .03), kit('#ffffff', { map: plan })), 0, 1.5, .12);
  sheet.rotation.x = -.5;
  return group(put(worker('#0d1f3c', 1), -.78, 0, 0, 1.15), put(worker('#e07b2c', 2), .78, 0, 0, -1.15), sheet);
};

// Where applications run: two clouds and a rack of servers. No words: a globe marks the cloud for everyone,
// a padlock the private one.
const PLACES = [
  () => cloud([[0, 0, 1.15], [-1.15, -.25, .8], [1.15, -.2, .85], [-.5, .35, .85], [.65, .3, .75]], '#ffffff', globe()),
  () => cloud([[0, 0, 1.05], [-1.2, -.2, .85], [1.1, -.3, .75], [.45, .35, .9], [-.6, .25, .7]], '#bcd8ec', padlock()),
  () => {
    const g = group(box(2.9, 2.2, 1.6, '#2a3342', 0, 0, 0));
    for (let i = 0; i < 4; i++) { g.add(box(2.6, .4, .1, '#4a5668', 0, .78 - i * .52, .8)); for (let k = 0; k < 4; k++) g.add(box(.1, .1, .06, kit(k % 3 ? '#4be08a' : '#ffd23f', { emissive: k % 3 ? '#1fae5c' : '#c99a10', emissiveIntensity: .8 }), -1.1 + k * .24, .78 - i * .52, .87)); }
    return bake(g);
  },
];
const cloud = (puffs, c, badge) => { const white = kit(c, { roughness: 1, emissive: c, emissiveIntensity: .18 }); return group(bake(group(...puffs.map(([x, y, r]) => mesh(new T.SphereGeometry(r, 22, 16), white, x, y, 0)))), put(badge, 0, -.42, 1.3)); };
const globe = () => {
  const line = kit('#ffffff', { roughness: .5 }), ring = (r, y, turn) => { const m = mesh(new T.TorusGeometry(r, .035, 8, 32), line, 0, y, 0); if (turn === null) m.rotation.x = Math.PI / 2; else m.rotation.y = turn; return m; };
  return bake(group(mesh(new T.SphereGeometry(.7, 28, 20), kit('#1f7fd1', { roughness: .4 })), ring(.71, 0, null), ring(.61, .36, null), ring(.61, -.36, null), ring(.71, 0, .3), ring(.71, 0, 1.35), ring(.71, 0, 2.4)));
};
const padlock = () => {
  const gold = kit('#f2b51b', { roughness: .35, metalness: .3 }), dark = kit('#0d1f3c');
  return bake(group(box(1.15, .9, .4, gold, 0, -.2, 0), mesh(new T.TorusGeometry(.36, .09, 10, 24, Math.PI), kit('#5c6878', { roughness: .3, metalness: .6 }), 0, .26, 0), mesh(new T.CylinderGeometry(.12, .12, .06, 16).rotateX(Math.PI / 2), dark, 0, -.12, .21), box(.1, .3, .06, dark, 0, -.3, .21)));
};

const DETAILS = {
  // A project at a customer. You advise with the plan in hand, your crew builds, and the customer ends up with a platform.
  // It stands on Kubernetes, then open source. The words and logos of the layers run from the ground up.
  'customer project'({ labels, images }) {
    const steps = list(labels['Project steps']), names = list(labels.Layers), colours = [KUBE, '#17804a', '#0d1f3c'];
    const glass = kit('#9cc3d8', { roughness: .1, metalness: .2, envMapIntensity: 2.4 });
    const office = group(box(10, 7.4, 6, '#d9d3c6', 0, 3.7, 0), box(10.4, .35, 6.4, '#8d8779', 0, 7.5, 0), box(1.7, 2.5, .2, '#39465a', 0, 1.25, 3));
    for (const y of [1.9, 4.2, 6.2]) for (const x of [-3.9, -2.3, 2.3, 3.9]) office.add(box(1.25, 1.35, .12, glass, x, y, 3.02));
    for (const y of [4.2, 6.2]) office.add(box(1.7, 1.35, .12, glass, 0, y, 3.02));
    bake(office);
    office.position.set(10, 0, -9);
    // The board of the project
    const H = 1 + steps.length * .78, frame = group(box(4.4, H + .24, .14, '#39465a', 0, 1.1 + H / 2, 0), box(.16, 1.4, .16, '#39465a', -1.8, .6, -.05), box(.16, 1.4, .16, '#39465a', 1.8, .6, -.05));
    frame.add(put(board(labels.Project, 4.16, .86, BLUE), 0, .65 + H, .09));
    const ticks = steps.map((s, i) => {
      const y = .65 + H - .84 - i * .78, line = put(board(s, 3.1, .7, '#ffffff', '#0d1f3c'), .52, y, .09);
      const tick = put(group(put(box(.13, .3, .09, '#17a06c'), -.13, -.07, 0), put(box(.13, .56, .09, '#17a06c'), .08, .03, 0)), -1.52, y, .16);
      tick.children[0].rotation.z = .75;
      tick.children[1].rotation.z = -.65;
      frame.add(put(box(.62, .62, .06, '#eaf4f9'), -1.52, y, .08), line, tick);
      return tick;
    });
    frame.add(put(box(4.16, .1 + steps.length * .78, .04, '#ffffff'), 0, 1.18 + steps.length * .39, .06));
    put(frame, 0, 0, 1.5, -.16);
    const { layers, top: TOP } = pile(names.slice(0, 3), i => [6.6 - i * .5, 4.6 - i * .9], colours, images, 1.24);
    // What the customer runs on it, and the people who use it
    const users = [-1.9, 1.9].map((x, i) => put(worker('#e07b2c', i + 2), 6 + x, TOP, -1.5, x * -.2));
    const apps = [[-.75, 1.1, '#f2b51b'], [.55, 1.5, '#e07b2c']].map(([x, h, c]) => put(box(1.1, h, 1.1, c), 6 + x, TOP + h / 2, -2.3));
    const builders = [[3, .2, 2.2], [9.6, -.4, -2.2], [8.6, 2, 3.4]].map(([x, z, r], i) => put(worker(COATS[i], i), x, 0, z, r));
    const g = group(office, frame, ...layers.map(l => l.o), ...users, ...apps, ...builders, put(advice(), -3.6, 0, 2.6));
    g.position.x = LIGHT ? 4.3 : 7.4;
    if (LIGHT) g.scale.setScalar(.62); // a phone sees less to the sides
    return { object: group(g), update(time, t) {
      // The last step is ticked just before you pass
      const p = (t + (LIGHT ? 1.3 : 1.05)) / .8, done = smooth((p - .82) / .1);
      ticks.forEach((o, i) => o.scale.setScalar(Math.max(.001, smooth((p - (i + .7) / ticks.length) / .12))));
      layers.forEach(({ o, y, z }, i) => { const k = smooth((p - .26 - i * .15) / .16); o.visible = k > .001; o.position.set(6, y + (1 - k) * 7, z - 1.3); });
      [...users, ...apps].forEach(o => { o.visible = done > .01; o.scale.setScalar(Math.max(.01, done)); });
      users.forEach((o, i) => { o.position.y = TOP + Math.max(0, Math.sin(time * 4 + i)) * .15; });
      builders.forEach((o, i) => { o.position.y = Math.max(0, Math.sin(time * 5 + i)) * .08 * (1 - done); });
    } };
  },
  // Platform engineering: the crew lays one platform. The teams put their applications on it, and from there
  // the applications run in different environments, in a cloud or on servers.
  platform({ labels }) {
    const W = 13, D = 6, y = 1.3, tiles = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) tiles.push({ i: i + j, o: put(box(W / 4 - .06, .5, D / 2 - .06, (i + j) % 2 ? '#c3ccd4' : '#d8e0e6'), (i - 1.5) * W / 4, y - .25, (j - .5) * -D / 2) });
    const base = group(...[-5.6, -1.9, 1.9, 5.6].flatMap(x => [-2, 2].map(z => box(.6, y - .4, .6, '#39465a', x, (y - .4) / 2, z))), box(W, .12, .2, '#f2b51b', 0, y + .02, D / 2 - .12), box(W, y - .1, .16, BLUE, 0, y / 2, D / 2 + .02));
    bake(base);
    base.add(put(board(labels.Platform, W * .72, y - .25, BLUE), 0, y / 2 - .02, D / 2 + .12));
    // Three teams, each with its own colour and its own load
    const colours = ['#17804a', '#e07b2c', '#7b3f8c'], loads = colours.map((c, i) => ({ x: (i - 1) * 4.35, o: cargo(c) }));
    const teams = colours.flatMap((c, i) => [-.75, .75].map((d, k) => ({ i, o: put(worker(c, i * 2 + k), (i - 1) * 4.35 + d, y, 1.75, Math.PI + d * .5) })));
    const builders = [[-5.4, 4.7, 2.4], [-3.6, 4.9, 2.9]].map(([x, z, r], i) => put(worker(BLUE, i), x, 0, z, r));
    // Applications on their way from the platform to every environment
    const HIGH = 6.6, places = PLACES.map((place, i) => {
      const x = (i - (PLACES.length - 1) / 2) * 4.6;
      const apps = colours.filter((_, k) => k !== (i + 1) % 3).map((c, k) => put(box(.62, .62, .62, c), k * .8 - .4, i === 2 ? 1.42 : 1.42 - k * .06, .1));
      return { x, o: group(place(), ...apps) };
    });
    const start = new T.Vector3(), end = new T.Vector3(), moving = PLACES.flatMap((_, i) => colours.map((c, k) => ({ i, k, o: box(.5, .5, .5, c) }))).filter(m => m.k !== (m.i + 1) % 3);
    const g = group(...places.map(q => q.o), ...moving.map(q => q.o), base, ...tiles.map(q => q.o), ...loads.map(l => l.o), ...teams.map(q => q.o), ...builders, put(advice(), LIGHT ? 5.9 : 7.6, 0, 4));
    g.position.x = LIGHT ? -5.8 : -12.5;
    if (LIGHT) g.scale.setScalar(.6);
    g.rotation.y = .14;
    return { object: group(g), update(time, t) {
      const p = (t + (LIGHT ? 1.35 : 1.15)) / .85;
      tiles.forEach(({ i, o }) => { const k = smooth((p - i * .08) / .14); o.visible = k > .001; o.position.y = y - .25 + (1 - k) * 4; });
      loads.forEach(({ x, o }, i) => { const k = smooth((p - .5 - i * .13) / .16); o.visible = k > .001; o.position.set(x, y + (1 - k) * 5, -.9); });
      const open = smooth((p - .72) / .16);
      places.forEach(({ x, o }, i) => { const k = smooth((p - .6 - i * .08) / .16); o.visible = k > .01; o.scale.setScalar(Math.max(.01, k)); o.position.set(x, HIGH + (i === 2 ? 0 : Math.sin(time * .8 + i) * .14), -3.4); });
      moving.forEach(({ i, k, o }, n) => {
        const q = (time * .22 + n * .37) % 1, s = open * Math.min(1, q * 6, (1 - q) * 6);
        o.visible = s > .01;
        o.scale.setScalar(Math.max(.01, s));
        o.position.lerpVectors(start.set((k - 1) * 4.35, y + 1.9, -1.9), end.set(places[i].x, HIGH - .4, -4.7), q);
        o.rotation.y = q * 3;
      });
      teams.forEach(({ i, o }, n) => { const k = smooth((p - .42 - i * .13) / .1); o.visible = k > .01; o.scale.setScalar(Math.max(.01, k)); o.position.y = y + Math.max(0, Math.sin(time * 4 + n)) * .12; });
    } };
  },
  // AI workloads need a platform too: graphics cards on Kubernetes, fed by the network of the AI story across the track
  'AI workloads'({ labels, images }) {
    const names = list(labels['AI layers']), colours = [KUBE, '#6b45d6'], X = LIGHT ? -6.4 : -11, size = LIGHT ? .62 : 1;
    const { layers, top: TOP } = pile(colours.map((_, i) => names[i] ?? ''), i => [9.4 - i * .8, 4.8 - i * .9], colours, images, 1.34);
    const glow = kit('#b79bff', { emissive: '#8b5cf6', emissiveIntensity: 1.1 }), fans = [];
    const cards = [-2.8, 0, 2.8].map(x => {
      const card = bake(group(box(2.4, 1.7, .9, '#1c2333', 0, .9, 0), box(2.44, .1, .94, glow, 0, 1.72, 0), box(2.44, .1, .94, glow, 0, .1, 0)));
      for (const f of [-.58, .58]) {
        const fan = group(mesh(new T.TorusGeometry(.46, .05, 8, 26), glow), mesh(new T.CylinderGeometry(.12, .12, .1, 14).rotateX(Math.PI / 2), glow));
        for (let k = 0; k < 7; k++) { const blade = box(.13, .34, .03, '#8d99a6', Math.sin(k * .898) * .27, Math.cos(k * .898) * .27, 0); blade.rotation.z = -k * .898 + .35; fan.add(blade); }
        bake(fan);
        fan.position.set(f, .9, .5);
        fans.push(fan);
        card.add(fan);
      }
      return put(card, x, TOP, -.5);
    });
    const stack = group(...layers.map(l => l.o), ...cards);
    put(stack, X, 0, 0, .14);
    stack.scale.setScalar(size);
    // The arch from the network to the cards, high enough for the train
    const from = LIGHT ? 4.5 : 5.8, N = 26, curve = new T.QuadraticBezierCurve3(new T.Vector3(from, 3.4, 0), new T.Vector3((from + X) / 2, LIGHT ? 9.6 : 10.4, 0), new T.Vector3(X, (TOP + 1.9) * size, -.4)), dots = curve.getPoints(N);
    const violet = kit('#7a4fe0', { roughness: .35 }), nodes = dots.map((p, i) => mesh(new T.SphereGeometry(i % 3 ? .1 : .17, 12, 9), violet, p.x, p.y + Math.sin(i * 2.1) * .18, p.z));
    const wires = nodes.slice(1).map((b, i) => { const a = nodes[i].position, v = b.position.clone().sub(a), w = mesh(new T.CylinderGeometry(.03, .03, v.length(), 6), violet); w.position.copy(a).addScaledVector(v, .5); w.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); return w; });
    const pulses = Array.from({ length: 5 }, () => mesh(new T.SphereGeometry(.15, 10, 8), new T.MeshBasicMaterial({ color: '#ffd23f' })));
    return { object: group(group(stack, ...nodes, ...wires, ...pulses)), update(time, t) {
      const p = (t + (LIGHT ? 1.35 : 1.15)) / .8;
      layers.forEach(({ o, y, z }, i) => { const k = smooth((p - i * .16) / .16); o.visible = k > .001; o.position.set(0, y + (1 - k) * 6, z); });
      cards.forEach((o, i) => { const k = smooth((p - .34 - i * .08) / .14); o.visible = k > .001; o.position.y = TOP + (1 - k) * 5; });
      // The arch grows from the network toward the cards
      const reach = smooth((p - .5) / .35) * (N + 1);
      nodes.forEach((o, i) => { o.visible = i < reach && t < .15; });
      wires.forEach((o, i) => { o.visible = i + 1 < reach && t < .15; });
      const on = p > .85 && t < .15;
      pulses.forEach((o, i) => { o.visible = on; if (on) curve.getPoint((time * .25 + i / pulses.length) % 1, o.position); });
      fans.forEach((f, i) => { f.rotation.z = -time * (on ? 7 : 1) - i; });
    } };
  },
  // A bee on the roof of the building of its entry. Our own drawing, not one of the official bees.
  bee() {
    const yellow = kit('#ffc928', { roughness: .55 }), black = kit('#1b1b22', { roughness: .5 }), white = kit('#ffffff', { roughness: .2 }), bee = new T.Group();
    const body = new T.SphereGeometry(.78, 30, 22).scale(1, .95, 1.3), at = body.attributes.position, tint = new Float32Array(at.count * 3), c = new T.Color();
    for (let i = 0; i < at.count; i++) { const z = at.getZ(i); c.set(z < -.62 || (z > -.38 && z < -.02) || (z > .24 && z < .56) ? '#1b1b22' : '#ffc928'); tint.set([c.r, c.g, c.b], i * 3); }
    body.setAttribute('color', new T.BufferAttribute(tint, 3));
    bee.add(mesh(body, new T.MeshStandardMaterial({ vertexColors: true, roughness: .55 })));
    const head = group(mesh(new T.SphereGeometry(.56, 26, 20), yellow), ...[-.23, .23].flatMap(x => [mesh(new T.SphereGeometry(.17, 18, 14), white, x, .1, .43), mesh(new T.SphereGeometry(.095, 14, 10), black, x * .95, .1, .56), mesh(new T.SphereGeometry(.08, 12, 8), black, x * 1.5, .98, .22)]));
    for (const s of [-1, 1]) { const feeler = mesh(new T.CylinderGeometry(.03, .03, .5, 8), black, s * .27, .74, .16); feeler.rotation.set(.25, 0, -s * .28); head.add(feeler); }
    const smile = mesh(new T.TorusGeometry(.17, .025, 8, 16, Math.PI), black, 0, -.1, .52);
    smile.rotation.z = Math.PI;
    head.add(smile);
    bake(head);
    head.position.set(0, .18, 1.2);
    const sting = mesh(new T.ConeGeometry(.12, .36, 12).rotateX(-Math.PI / 2), black, 0, 0, -1.12);
    const film = new T.MeshStandardMaterial({ color: '#dff1fb', transparent: true, opacity: .72, roughness: .15, side: T.DoubleSide, depthWrite: false });
    const wings = [-1, 1].flatMap(s => [[1.15, .52, .1], [.8, .38, -.42]].map(([l, d, z]) => { const m = mesh(new T.SphereGeometry(1, 18, 10).scale(l / 2, .03, d), film, s * l / 2, 0, 0), hinge = put(group(m), s * .3, .68, z); m.rotation.y = s * .3; hinge.userData.s = s; return hinge; }));
    const legs = [-1, 1].flatMap(s => [-.35, .05, .45].map(z => { const m = mesh(new T.CapsuleGeometry(.05, .24, 4, 8), black, s * .36, -.78, z); m.rotation.z = s * .3; return m; }));
    bee.add(head, sting, ...wings, ...legs);
    bee.scale.setScalar(.8);
    return { object: group(bee), roof: true, update(time) {
      // It sits, and now and then it takes off for a moment
      const up = smooth((Math.sin(time * .55) - .1) / .6);
      bee.position.set(Math.sin(time * .9) * .6 * up, .74 + up * (.7 + Math.sin(time * 2.1) * .2), .4);
      bee.rotation.set(.1, -.35 + Math.sin(time * .5) * .4, Math.sin(time * 1.4) * .08 * up);
      wings.forEach(h => { h.rotation.z = h.userData.s * (.45 + Math.sin(time * 42) * (.08 + .45 * up)); });
    } };
  },
};
export default DETAILS;
