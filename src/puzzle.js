// The Puzzle years. You advise and lead: a crew that grows, customers who end up with a platform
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

// Where applications run: two clouds and a rack of servers. Each carries its name.
const PLACES = [
  () => cloud([[0, 0, 1.15], [-1.15, -.25, .8], [1.15, -.2, .85], [-.5, .35, .85], [.65, .3, .75]], '#ffffff'),
  () => cloud([[0, 0, 1.05], [-1.2, -.2, .85], [1.1, -.3, .75], [.45, .35, .9], [-.6, .25, .7]], '#bcd8ec'),
  () => {
    const g = group(box(2.9, 2.2, 1.6, '#2a3342', 0, 0, 0));
    for (let i = 0; i < 4; i++) { g.add(box(2.6, .4, .1, '#4a5668', 0, .78 - i * .52, .8)); for (let k = 0; k < 4; k++) g.add(box(.1, .1, .06, kit(k % 3 ? '#4be08a' : '#ffd23f', { emissive: k % 3 ? '#1fae5c' : '#c99a10', emissiveIntensity: .8 }), -1.1 + k * .24, .78 - i * .52, .87)); }
    return bake(g);
  },
];
const cloud = (puffs, c) => { const white = kit(c, { roughness: 1, emissive: c, emissiveIntensity: .18 }); return bake(group(...puffs.map(([x, y, r]) => mesh(new T.SphereGeometry(r, 22, 16), white, x, y, 0)))); };

const DETAILS = {
  // A project at a customer. You advise with the plan in hand, your crew builds, and the customer ends up with a platform.
  // It stands on Kubernetes, then open source. The words of the layers run from the ground up.
  'customer project'({ labels }) {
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
    const layers = names.slice(0, 3).map((n, i) => {
      const w = 6.6 - i * .5, d = 4.6 - i * .9, o = group(box(w, 1.24, d, colours[i]), box(w + .08, .1, d + .08, '#ffffff', 0, .6, 0));
      bake(o);
      o.add(put(board(n, w * .92, 1, colours[i]), 0, -.03, d / 2 + .02));
      return { o, y: .66 + i * 1.3, z: -1.3 - i * .45 };
    });
    // What the customer runs on it, and the people who use it
    const TOP = 1.3 * layers.length + .06, users = [-1.9, 1.9].map((x, i) => put(worker('#e07b2c', i + 2), 6 + x, TOP, -1.5, x * -.2));
    const apps = [[-.75, 1.1, '#f2b51b'], [.55, 1.5, '#e07b2c']].map(([x, h, c]) => put(box(1.1, h, 1.1, c), 6 + x, TOP + h / 2, -2.3));
    const builders = [[3, .2, 2.2], [9.6, -.4, -2.2], [8.6, 2, 3.4]].map(([x, z, r], i) => put(worker(COATS[i], i), x, 0, z, r));
    const g = group(office, frame, ...layers.map(l => l.o), ...users, ...apps, ...builders, put(advice(), -3.6, 0, 2.6));
    g.position.x = LIGHT ? 4.3 : 7.4;
    if (LIGHT) g.scale.setScalar(.62); // a phone sees less to the sides
    return { object: group(g), update(time, t) {
      // The last step is ticked just before you pass
      const p = (t + (LIGHT ? 1.3 : 1.05)) / .8, done = smooth((p - .82) / .1);
      ticks.forEach((o, i) => o.scale.setScalar(Math.max(.001, smooth((p - (i + .7) / ticks.length) / .12))));
      layers.forEach(({ o, y, z }, i) => { const k = smooth((p - .26 - i * .15) / .16); o.visible = k > .001; o.position.set(6, y + (1 - k) * 7, z); });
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
    const names = list(labels.Environments).slice(0, 3), HIGH = 6.6, places = names.map((n, i) => {
      const x = (i - (names.length - 1) / 2) * 4.6, sign = put(board(n, 3.5, .74, '#0d1f3c'), 0, -1.6, 1.1);
      const apps = colours.filter((_, k) => k !== (i + 1) % 3).map((c, k) => put(box(.62, .62, .62, c), k * .8 - .4, i === 2 ? 1.42 : 1.42 - k * .06, .1));
      return { x, o: group(PLACES[i](), sign, put(box(3.66, .88, .1, '#ffffff'), 0, -1.6, 1.03), ...apps) };
    });
    const start = new T.Vector3(), end = new T.Vector3(), moving = names.flatMap((_, i) => colours.map((c, k) => ({ i, k, o: box(.5, .5, .5, c) }))).filter(m => m.k !== (m.i + 1) % 3);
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
};
export default DETAILS;
