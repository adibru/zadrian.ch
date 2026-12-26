// The 3D scene. One axis is time: a point at date t lies at z = -(t - FROM) * S.
// The hockey ice runs down the middle, school on the left as a path of books, side jobs on rails on the right.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LIGHT, NOISE, conifer, foliage, grass, gravel, leafy, soil } from './nature.js';
import { aiStory } from './story.js';
import PUZZLE, { crew, helm } from './puzzle.js';
import { DETAIL, bake, backNumber, bookGeometry, buildScenery, box, container, drawBanner, drawSign, group, kit, mesh, player, put, signTexture, trophy } from './models.js';

const S = 30;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const ICE_HALF = 3.6, FLAT = 21;

export async function createScene(host, { entries, name, leagues, total, labels, FROM, TO, HAND, ICE, SHOWN, logoUrl }) {
  const R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFShadowMap;
  host.append(R.domElement);
  await Promise.race([document.fonts.load('800 60px "Saira Condensed"'), new Promise(r => setTimeout(r, 2000))]).catch(() => {});

  // Logos named in the Markdown. A missing one falls back to the written sign.
  const images = {};
  await Promise.all([...new Set(entries.flatMap(e => [e.logo, ...e.stops.map(x => x.logo), ...e.boards.map(x => x.logo)]).filter(Boolean))].map(async name => {
    const url = logoUrl(name), img = new Image();
    if (!url) return console.warn(`No file for the logo "${name}" in content/logos.`);
    img.src = url;
    try { await img.decode(); images[name] = img; } catch { console.warn(`The logo "${name}" could not be read.`); }
  }));
  for (const e of entries) { e.image = images[e.logo] ?? null; for (const x of [...e.stops, ...e.boards]) x.image = images[x.logo] ?? null; }

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, .3, 1600);
  scene.fog = new T.Fog('#ffffff', 50, 170);
  const hemi = new T.HemisphereLight('#ffffff', '#9fb6c8', .62), sun = new T.DirectionalLight('#fff3de', 2.5);
  sun.castShadow = true;
  sun.shadow.radius = 2.5;
  sun.shadow.mapSize.setScalar(LIGHT ? 1024 : 2048);
  sun.shadow.bias = -.0008;
  sun.shadow.normalBias = .05;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 34, bottom: -26, near: 1, far: 100 });
  scene.add(hemi, sun, sun.target);
  // A soft room of light, so ice, glass and metal have something to reflect
  const pm = new T.PMREMGenerator(R);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .16;

  const cx = t => 6 * Math.sin((t - FROM) * .5), cz = t => -(t - FROM) * S;
  const at = (t, u = 0, y = 0) => new T.Vector3(cx(t) + u, y, cz(t));
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const std = (color, o) => new T.MeshStandardMaterial({ color, roughness: .8, ...o });

  // The sideways place of each track. The main work track leaves the right side and takes the middle.
  const side = { school: () => -7.4, work: () => 7.8 };
  const mainU = t => mix(5.4, 0, smooth((t - HAND) / .75));
  const trackU = e => (e.main ? mainU : e.lane === 'school' ? side.school : side.work);

  function strip(a, b, u0, u1, y, material, u = () => 0) {
    const n = Math.max(2, Math.ceil((b - a) * 16)), p = [], uv = [], ix = [];
    for (let i = 0; i <= n; i++) {
      const t = mix(a, b, i / n);
      for (const [o, k] of [[u0, 0], [u1, 1]]) { const q = at(t, u(t) + o, y); p.push(q.x, q.y, q.z); uv.push(k, i / n); }
      if (i < n) { const j = i * 2; ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    const o = new T.Mesh(g, material);
    o.receiveShadow = true;
    scene.add(o);
    return o;
  }

  // An upright side for a strip, such as the web of a rail
  function wall(a, b, o, y0, y1, material, u = () => 0) {
    const g = strip(a, b, o, o, 0, material, u).geometry, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, i % 2 ? y1 : y0);
    g.computeVertexNormals();
  }

  // ---------- Ice, with skate marks, years and club names painted in
  const START = FROM - 1.2;
  const marks = signTexture(1024, 2048, (c, w, h) => {
    c.fillStyle = '#c3dfec';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      c.strokeStyle = `rgba(${rnd() < .5 ? '255,255,255' : '105,160,190'},${.25 + rnd() * .45})`;
      c.lineWidth = .6 + rnd() * 1.1;
      const x = rnd() * w, y = rnd() * h, b = rnd() * 160 - 80;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + b, y + 90, x + b * .4, y + 200 + rnd() * 160);
      c.stroke();
    }
  });
  marks.wrapT = T.RepeatWrapping;
  marks.repeat.set(1, Math.round((ICE - START) * 2));
  strip(START, ICE, -ICE_HALF, ICE_HALF, 0, std('#ffffff', { map: marks, bumpMap: marks, bumpScale: 1.2, roughness: .16, metalness: .05, envMapIntensity: 2.5 }));
  const paint = c => std(c, { roughness: .3, transparent: true, opacity: .85 });
  const word = (text, color, t, len, half, u) => strip(t, t + len, -half, half, .03, std('#ffffff', {
    transparent: true, opacity: .85, depthWrite: false,
    map: signTexture(1024, 400, (c, w, h) => {
      let f = 360;
      do { f -= 8; c.font = `800 ${f}px "Saira Condensed","Arial Narrow",sans-serif`; } while (c.measureText(text).width > w - 50);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = color;
      c.fillText(text, w / 2, h / 2 + 8);
    }),
  }), u);
  for (let y = Math.ceil(FROM); y <= TO; y++) {
    if (y < ICE) { strip(y, y + .012, -3.5, 3.5, .025, paint('#d2232f')); word(String(y), '#d2232f', y + .03, .07, 2.4); }
    else word(String(y), '#0d1f3c', y, .08, 2.2, () => -4.2);
  }

  // Club gates: you skate through one each time the jersey changes, then it sinks out of the view
  const light = c => { const { r, g, b } = new T.Color(c); return .2126 * r + .7152 * g + .0722 * b; };
  const readable = (ink, ground) => { const [a, b] = [light(ink), light(ground)].sort((x, y) => y - x); return (a + .05) / (b + .05) >= 3 ? ink : '#ffffff'; };
  const clubs = entries.filter(e => e.lane === 'hockey'), gates = [];
  for (const e of clubs) {
    const [a, b] = e.colours, g = group(box(.5, 5.6, .5, a, -4.7, 2.8, 0), box(.5, 5.6, .5, a, 4.7, 2.8, 0), box(9.9, .22, .6, b, 0, 6.8, 0));
    g.add(mesh(new T.BoxGeometry(9.9, 2.3, .3), std('#ffffff', { map: signTexture(1376, 320, (c, w, h) => drawBanner(c, w, h, e, a, readable(b, a))) }), 0, 5.55, 0));
    for (const x of [-4.7, 4.7]) g.add(box(1, .16, 1, '#39465a', x, .1, 0), box(.62, .12, .62, b, x, .95, 0), box(.62, .12, .62, b, x, 4.2, 0));
    for (const x of [-3, 0, 3]) g.add(box(.3, .12, .5, '#39465a', x, 7, .25), mesh(new T.SphereGeometry(.13, 12, 8), std('#fff6d8', { emissive: '#ffe9a8', emissiveIntensity: 1 }), x, 6.92, .5));
    bake(g);
    g.position.copy(at(e.start + .14));
    scene.add(g);
    gates.push({ g, t: e.start + .14 });
  }

  // A stop on the way, such as a loan: a small shelter beside the ice, and no line across it
  for (const stop of clubs.flatMap(e => e.stops)) {
    const face = signTexture(1008, 336, (c, w, h) => drawBanner(c, w, h, stop, '#0d1f3c', '#ffffff'));
    const board = mesh(new T.BoxGeometry(4.2, 1.4, .12), std('#ffffff', { map: face }), 0, 3.05, .7);
    scene.add(put(group(board, box(3.8, .14, 1.7, '#5f7488', 0, 2.3, 0), box(3.4, 2, .1, '#bfe4f7', 0, 1.25, -.7), box(.12, 2.3, .12, '#39465a', -1.7, 1.15, .6), box(.12, 2.3, .12, '#39465a', 1.7, 1.15, .6), box(2.6, .14, .6, '#b98a56', 0, .7, -.3)), cx(stop.start) + 6.3, .15, cz(stop.start + .1), -.35));
  }

  // Games per league, on a sign beside the ice where the last season in that league ends
  const board = (w, h, draw) => mesh(new T.BoxGeometry(w, h, .16), std('#ffffff', { map: signTexture(Math.round(w * 240), Math.round(h * 240), (c, W, H) => {
    c.fillStyle = '#0d1f3c';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#d2232f';
    c.fillRect(0, 0, W, 34);
    c.textBaseline = 'middle';
    draw((text, x, y, size, align = 'left', ink = '#ffffff') => { c.font = `800 ${size}px "Saira Condensed","Arial Narrow",sans-serif`; c.textAlign = align; c.fillStyle = ink; c.fillText(text, x, y); }, W, H);
  }) }));
  const post = (x, h) => box(.16, h, .16, '#39465a', x, h / 2, -.16);
  for (const l of leagues.filter(l => l.end < ICE - .01)) {
    const face = board(3.7, 2.3, (write, w, h) => { write(l.league, w / 2, h * .27, 135, 'center'); write(String(l.games), w / 2, h * .57, 240, 'center', '#f2c21b'); write(labels.Games, w / 2, h * .86, 105, 'center'); });
    face.position.y = 3;
    scene.add(put(group(face, post(-1.4, 3.8), post(1.4, 3.8)), cx(l.end - .2) + 6, .1, cz(l.end - .2), -.35));
  }
  // The scoreboard at the end of the ice lists every league. It sinks once you have passed it, like the gates.
  const rows = [...leagues].sort((a, b) => b.games - a.games), high = .62 * (rows.length + 1) + .55;
  const score = board(5.4, high, (write, w) => [...rows.map(l => [l.league, l.games]), [labels.Total, total.games]].forEach(([name, n], i) => {
    const last = i === rows.length, y = 34 + 150 * (i + .62);
    write(name, 50, y, 122, 'left', last ? '#f2c21b' : '#ffffff');
    write(last ? `${n} ${labels.Games}` : String(n), w - 50, y, 122, 'right', last ? '#f2c21b' : '#ffffff');
  }));
  score.position.y = 2 + high / 2;
  const scoreboard = put(group(score, post(-2.2, 2 + high), post(2.2, 2 + high)), cx(ICE) - 2.2, 0, cz(ICE + .13), .12);
  scene.add(scoreboard);

  // The end of the ice: the boards of a rink, and the skates left on a bench
  const bend = group();
  for (let i = -5; i <= 5; i++) if (i < 2) {
    const x = i * .72, b = group(box(.74, 1.1, .16, '#ffffff', 0, .55, 0), box(.74, .2, .2, '#f2c21b', 0, .12, 0), box(.74, .12, .22, '#1c4fa0', 0, 1.12, 0));
    bend.add(put(b, x, 0, 0));
  }
  scene.add(put(bend, cx(ICE), 0, cz(ICE + .015)));
  const skate = () => group(box(.34, .55, .36, '#14181f', 0, .3, -.1), box(.34, .26, .72, '#14181f', 0, .1, .06), box(.06, .13, .8, '#dfe8ee', 0, -.1, .06));
  scene.add(put(group(box(3, .16, .8, '#b98a56', 0, .75, 0), box(.16, .75, .7, '#6d7787', -1.1, .37, 0), box(.16, .75, .7, '#6d7787', 1.1, .37, 0), put(skate(), -.4, 1, 0, .3), put(skate(), .4, 1, 0, -.2)), cx(ICE) - 3.2, 0, cz(ICE + .09), .35));

  // ---------- Land. Every date has its season: a year of the valley runs from snow to blossom, meadow, autumn and snow.
  const YEAR = [[0, '#f3f8fb'], [.17, '#f3f8fb'], [.29, '#b4d489'], [.45, '#86bd5f'], [.66, '#7fb257'], [.77, '#d3a554'], [.85, '#c08d4c'], [.92, '#f3f8fb'], [1, '#f3f8fb']].map(([f, c]) => [f, new T.Color(c)]);
  const ground = (t, out) => { const f = t - Math.floor(t), i = YEAR.findIndex(k => k[0] >= f), [b, d] = YEAR[i], [a, c] = YEAR[Math.max(0, i - 1)]; return out.copy(c).lerp(d, b === a ? 0 : (f - a) / (b - a)); };
  // How much of each season there is at a date, 0 to 1.
  const near = (t, mid, half) => { const d = Math.abs(t - Math.floor(t) - mid); return clamp((half - Math.min(d, 1 - d)) / .06, 0, 1); };
  const winter = t => near(t, .03, .17), spring = t => near(t, .31, .1), autumn = t => near(t, .79, .1);
  const wave = (x, z) => Math.sin(x * .13 + z * .05) * .5 + Math.sin(z * .11 - x * .07 + 2) * .3 + Math.sin(x * .31 + z * .23) * .2;
  const dateOf = z => FROM - z / S;
  const height = (u, z) => {
    const a = Math.abs(u), iced = dateOf(z) < ICE + .01;
    if (a < 4) return iced ? -.4 : -.06;
    if (a < 5.8) return dateOf(z) < ICE - .12 ? .22 : -.05;
    if (a < FLAT) return -.05;
    const tall = 1 + .55 * Math.sin(z * .012 + 1);
    return Math.pow(Math.min(a - FLAT, 80), 1.12) * .4 * tall * (.75 + wave(u * .8, z) * .75);
  };
  // Small bumps on top of the large shapes: a soft bank of snow along the ice, and gullies on the slopes
  const fine = (u, z) => {
    const a = Math.abs(u), iced = dateOf(z) < ICE - .12, h = height(u, z);
    const bump = Math.sin(u * 1.1 + z * .7) * Math.sin(z * .9 - u * .4) * .5 + Math.sin(u * 2.3 - z * 1.7) * .25;
    if (a < 3.6) return h;
    if (a < 6.4) return iced ? .02 + .3 * Math.sin(Math.PI * clamp((a - 3.6) / 2.8, 0, 1)) * (1 + bump * .35) - (a > 6 ? .1 : 0) : -.05;
    if (a < FLAT) return -.05 + (a > 11 ? bump * .1 * clamp((a - 11) / 5, 0, 1) : 0);
    const k = clamp((a - FLAT) / 14, 0, 1), rid = 1 - Math.abs(Math.sin(z * .16 + Math.sin(u * .07) * 1.6 + u * .02));
    return h + bump * .22 * k + (rid - .5) * 3.2 * k * clamp((a - FLAT) / 40, 0, 1);
  };
  const valley = (u, z) => clamp((66 - Math.abs(u) + wave(u * 2, z) * 10) / 18, 0, 1); // the high slopes keep their snow
  {
    const half = [3.4, 3.7, 4, 4.4, 4.9, 5.4, 6, 6.6, 7.5, 8.6, 10, 11.6, 13.4, 15, 16.8, 18.6, 20, 21.5, 23, 24.6, 26.4, 28.4, 30.6, 33, 35.6, 38.4, 41.5, 45, 49, 53.5, 58.5, 64, 70, 76, 84, 100, 140, 210, 330, 520], U = [...half.map(x => -x).reverse(), ...half];
    const p = [], col = [], ix = [], z0 = 90, z1 = cz(TO) - 330, rows = Math.round((z0 - z1) / (LIGHT ? 2.2 : 1.5)), a = new T.Color(), b = new T.Color();
    for (let r = 0; r <= rows; r++) {
      const z = mix(z0, z1, r / rows);
      U.forEach((u, k) => {
        const j = 0;
        a.set('#f3f8fb').lerp(ground(dateOf(z) + wave(u, z) * .03, b), valley(u, z));
        p.push(cx(dateOf(z)) + u, fine(u, z), z);
        col.push(a.r, a.g, a.b);
        if (r < rows && k < U.length - 1) { const i = r * U.length + k, n = i + U.length; ix.push(i, i + 1, n, i + 1, n + 1, n); }
      });
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    const land = new T.Mesh(g, soil(cz(ICE)));
    land.receiveShadow = true;
    scene.add(land);
  }
  const dummy = new T.Object3D();
  {
    const c = new T.Color(), spots = [[], [], []];
    for (let k = 0; k < 1150; k++) {
      const z = 40 - rnd() * (-cz(TO) + 190), u = (rnd() < .5 ? 1 : -1) * (FLAT + 3 + Math.pow(rnd(), 1.5) * 46), t = dateOf(z), broad = k % 4 === 0 && Math.abs(u) < 46;
      spots[broad ? 2 : k % 2].push({ z, u, k, t, s: (broad ? .75 : .7) + rnd() * .85, broad });
    }
    // In pieces along the valley, so only the trees in view are drawn
    const leaves = foliage(), bark = std('#5b4433'), stem = new T.CylinderGeometry(.09, .2, 2.6, 8).translate(0, 1.2, 0);
    const pieces = [...(LIGHT ? [conifer(3, 7, 8), conifer(8, 6, 7)] : [conifer(3, 9, 11), conifer(8, 7, 9)]), leafy(5)].flatMap((g, i) => {
      const parts = {};
      for (const x of spots[i]) (parts[Math.floor(x.z / 45)] ??= []).push(x);
      return Object.values(parts).map(list => [g.clone(), list]);
    });
    pieces.forEach(([g, list]) => {
      const snow = new Float32Array(list.length);
      const o = new T.InstancedMesh(g, leaves, list.length), trunk = new T.InstancedMesh(stem, bark, list.length);
      list.forEach(({ z, u, k, t, s, broad }, n) => {
        dummy.position.set(cx(dateOf(z)) + u, fine(u, z) - .12, z);
        dummy.scale.set(s * (.9 + (k % 7) * .03), s, s * (.9 + (k % 5) * .04));
        dummy.rotation.set(Math.sin(k) * .035, k * 1.7, Math.cos(k * 1.3) * .035);
        dummy.updateMatrix();
        o.setMatrixAt(n, dummy.matrix);
        trunk.setMatrixAt(n, dummy.matrix);
        const larch = k % 5 < 2 && autumn(t) > .3;
        c.set(broad ? (spring(t) > .3 ? '#f0a3bb' : autumn(t) > .3 ? ['#d98a2b', '#c9602a', '#e0b23c'][k % 3] : winter(t) > .4 ? '#8d8f86' : '#6f9c48') : larch ? '#cf9238' : ['#2f5f47', '#36694c', '#28543f'][k % 3]).multiplyScalar(.88 + (k * 13 % 10) * .026);
        o.setColorAt(n, c);
        snow[n] = Math.max(winter(t), clamp((Math.abs(u) - 44) / 14, 0, .8));
      });
      g.setAttribute('aSnow', new T.InstancedBufferAttribute(snow, 1));
      for (const x of [o, trunk]) { x.castShadow = true; x.receiveShadow = true; x.computeBoundingSphere(); scene.add(x); }
    });
  }
  // ---------- Grass and flowers. One patch of blades moves along with you and takes the season of the ground it stands on.
  const meadow = grass({ count: LIGHT ? 14000 : 34000, from: FROM, perYear: S, colour: ground, bare: winter, rnd });
  scene.add(meadow.mesh);

  // A device that cannot keep up gets a coarser picture first, then less grass, then no shadows.
  const steps = [() => R.setPixelRatio(1), () => meadow.thin(), () => { sun.castShadow = false; }];
  let slow = 0, frames = 0;
  const tune = dt => {
    if (!dt || !steps.length) return;
    slow += dt;
    if (++frames < 8 || slow < .5) return;
    if (slow / frames > .03) steps.shift()();
    slow = frames = 0;
  };

  // ---------- Railway tracks. Rails lie only where an entry runs, so two tracks side by side mean two things at once.
  const END = TO + 5, rails = entries.filter(e => e.lane === 'work');
  const sleepers = [], steel = std('#aab4bf', { roughness: .25, metalness: .7 }), rust = std('#6b5548', { side: T.DoubleSide }), bed = gravel();
  const mainEnd = Math.max(...rails.filter(e => e.main).map(e => e.end ?? END));
  const lines = [[HAND - .05, mainEnd, mainU], ...rails.filter(e => !e.main).map(e => [e.start, e.end ?? END, trackU(e)])];
  for (const [a, b, u] of lines) {
    strip(a, b, -1.7, 1.7, .1, bed, u);
    for (const o of [-.62, .62]) { strip(a, b, o - .1, o + .1, .15, rust, u); strip(a, b, o - .045, o + .045, .24, steel, u); for (const q of [-.045, .045]) wall(a, b, o + q, .15, .24, rust, u); }
    for (let t = a; t < b; t += .95 / S) sleepers.push([t, u]);
    if (b < END) scene.add(put(group(box(2, .9, .3, '#d2232f', 0, .75, 0), box(.2, 1, .8, '#39465a', -.6, .5, -.4), box(.2, 1, .8, '#39465a', .6, .5, -.4)), cx(b) + u(b), 0, cz(b)));
  }
  {
    const tone = new T.Color(), m = new T.InstancedMesh(new RoundedBoxGeometry(1.9, .14, .36, 2, .04), std('#ffffff'), sleepers.length);
    sleepers.forEach(([t, u], i) => { dummy.position.copy(at(t, u(t), .08)); dummy.scale.setScalar(1); dummy.rotation.set(0, Math.sin(i * 5) * .03, 0); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, tone.set('#6a4f3d').multiplyScalar(.8 + (i * 7 % 10) * .04)); });
    m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
  }

  // ---------- Trains: engine first, wagons behind. The main train has an open car at the end for you.
  const paintOf = e => [e.colour ?? '#5aa3d6', readable('#0d1f3c', e.colour ?? '#5aa3d6')];
  // Two bogies: wheels with a rim, the frame between them, springs and buffers
  const wheels = () => [bake(group(...[-1.3, 1.3].flatMap(z => [
    ...[-.62, .62].flatMap(x => [[.31, .1, '#39424f', 0], [.34, .035, '#8b96a2', -.05], [.1, .16, '#c3ccd4', 0]].map(([r, w, c, o]) => { const m = mesh(new T.CylinderGeometry(r, r, w, 22), c, x + Math.sign(x) * o, .31, z); m.rotation.z = Math.PI / 2; return m; })),
    ...[-.8, .8].map(x => box(.08, .16, .9, '#2a3342', x, .42, z)), box(1.3, .1, .16, '#2a3342', 0, .32, z),
  ]), ...[-2.12, 2.12].flatMap(z => [-.6, .6].map(x => { const m = mesh(new T.CylinderGeometry(.11, .11, .16, 14), '#59636f', x, .6, z); m.rotation.x = Math.PI / 2; return m; }))))];
  const wagon = ([c, ink], entry) => {
    const g = group(box(1.9, 1.75, 4.1, c, 0, 1.42, 0), box(1.7, .2, 3.9, '#e9eef2', 0, 2.38, 0), box(1.6, .25, 3.7, '#39465a', 0, .48, 0), ...wheels());
    const map = signTexture(740, 230, (k, w, h) => {
      k.fillStyle = c;
      k.fillRect(0, 0, w, h);
      drawSign(k, w, h, entry, ink, .88);
    });
    for (const x of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(3.7, 1.15), std('#ffffff', { map })); m.position.set(x * .965, 1.5, 0); m.rotation.y = x * Math.PI / 2; g.add(m); }
    // The logo on the roof too, because you mostly see a train from behind
    const roof = new T.Mesh(new T.PlaneGeometry(1.7, .53), std('#ffffff', { map }));
    roof.position.set(0, 2.545, 1.35);
    roof.rotation.x = -Math.PI / 2;
    g.add(roof);
    // Posts along the walls, and a roof with ribs
    for (const x of [-.96, .96]) for (const z of [-1.98, 1.98]) g.add(box(.08, 1.7, .12, c, x, 1.42, z));
    for (let z = -1.7; z < 1.9; z += .42) g.add(box(1.74, .05, .07, '#cfd8df', 0, 2.5, z));
    for (const x of [-.4, .4]) g.add(rod(.025, 1.3, x, 1.45, 2.1));
    return bake(g);
  };
  const rod = (r, h, x, y, z) => mesh(new T.CylinderGeometry(r, r, h, 8), '#c3ccd4', x, y, z);
  const pane = std('#22364f', { roughness: .08, metalness: .3, envMapIntensity: 3 }), lamp = std('#fff6d8', { emissive: '#ffe9a8', emissiveIntensity: 1.2 });
  const engine = (c, white = '#ffffff') => {
    const g = group(box(1.9, 1.9, 3.4, c, 0, 1.5, .3), box(1.84, 1.1, .9, c, 0, 1.1, -1.8), box(1.6, .7, .1, pane, 0, 1.97, -1.41), box(1.95, .16, 4, white, 0, 1.12, .1), box(1.6, .2, 3, '#e9eef2', 0, 2.52, .3), box(1.6, .25, 4, '#39465a', 0, .48, 0), ...wheels());
    for (const z of [-.75, .05, .85]) for (const x of [-.95, .95]) g.add(box(.06, .62, .66, '#e9eef2', x, 1.92, z), box(.09, .5, .54, pane, x, 1.92, z));
    for (const x of [-.98, .98]) g.add(box(.04, 1.35, .6, c, x, 1.45, 1.6), rod(.025, 1.1, x, 1.4, 1.2));
    for (const x of [-.62, .62]) g.add(put(group(mesh(new T.SphereGeometry(.13, 14, 10), lamp)), x, 1.2, -2.24));
    for (let i = 0; i < 4; i++) g.add(box(.8, .04, .05, '#39465a', 0, .85 + i * .12, -2.26));
    for (const z of [-.5, 1.2]) g.add(box(.9, .16, .7, '#c3ccd4', 0, 2.68, z));
    // The current collector on the roof
    for (const x of [-.4, .4]) for (const [z, tilt] of [[.2, -.7], [.52, .7]]) { const p = rod(.025, .5, x, z === .2 ? 2.85 : 3.18, .38); p.rotation.x = tilt; g.add(p); }
    g.add(box(1.3, .05, .1, '#39465a', 0, 3.38, .55));
    return bake(g);
  };
  const LEN = 4.45 / S;
  const place = (o, t, u) => {
    const a = at(t + .04, u(t + .04)), b = at(t - .04, u(t - .04));
    o.position.copy(a).add(b).multiplyScalar(.5);
    o.position.y = .2;
    o.lookAt(b.x, .2, b.z);
  };
  const sideTrains = rails.filter(e => !e.main).map(e => {
    const cars = [wagon(paintOf(e), e), engine(paintOf(e)[0])];
    scene.add(...cars);
    return { e, cars, u: trackU(e) };
  });
  const mainWagons = rails.filter(e => e.main).map(e => ({ e, car: group(container(e), box(1.7, .22, 4.2, '#39465a', 0, .5, 0), ...wheels()) }));
  // Wagons of earlier side jobs are already on the main train when it leaves
  const earlier = rails.filter(e => !e.main && e.start < HAND).map(e => wagon(paintOf(e), e));
  const enginePaint = kit(mainWagons[0].e.colour ?? '#1e5a96', {}), mainEngine = engine(enginePaint);
  const deck = group(box(1.9, .18, 4, '#b98a56', 0, .68, 0), box(1.6, .25, 3.7, '#39465a', 0, .48, 0), ...[-1.9, -.95, 0, .95, 1.9].flatMap(z => [-.9, .9].map(x => box(.07, .85, .07, '#d2232f', x, 1.18, z))), box(.09, .09, 3.9, '#d2232f', -.9, 1.6, 0), box(.09, .09, 3.9, '#d2232f', .9, 1.6, 0), ...wheels());
  bake(deck);
  // Your crew rides behind you and grows with every project. It stays at Puzzle when that job ends.
  const crewCar = deck.clone(), wheel = helm(), first = mainWagons[0].e, stays = mainWagons.find(w => w.e.org !== first.org)?.e.start ?? Infinity;
  const work = entries.filter(e => e.main && e.lane === 'work' && e.org === first.org), stops = work.flatMap(e => e.details.filter(d => PUZZLE[d.kind]).map(d => d.t));
  const aboard = crew([first.start + .45, first.start + .5, ...[...work.slice(1).map(e => e.start), ...stops].sort((a, b) => a - b).flatMap(t => [t, t + .05])].slice(0, 8));
  crewCar.add(aboard.object);
  wheel.object.position.set(.42, .77, -1.15);
  deck.add(wheel.object);
  scene.add(crewCar);
  scene.add(mainEngine, deck, ...mainWagons.map(w => w.car), ...earlier);

  // ---------- School: a path of books. Each stack grows as you reach it, so the climb is the learning.
  const BOOK = .42, GAP = 2.3 / S, TOP = 7, COVERS = ['#7b3f8c', '#d2232f', '#1e5a96', '#f2b51b', '#17804a', '#e07b2c'];
  const { covers, pages, label } = bookGeometry(2.7, BOOK, 2.1), hue = new T.Color();
  const paper = std('#ffffff', { map: signTexture(64, 64, (c, w, h) => { c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, w, h); for (let y = 2; y < h; y += 5) { c.fillStyle = y % 2 ? '#d9cfb8' : '#e8dfcb'; c.fillRect(0, y, w, 1.6); } }) }), gilt = std('#f0dca4', { roughness: .45 });
  const paths = entries.filter(e => e.lane === 'school').map(e => {
    const n = Math.max(3, Math.floor((e.end - e.start) / GAP)), books = [];
    for (let i = 0; i < n; i++) for (let j = 0, h = 1 + Math.round((TOP - 1) * i / (n - 1)); j < h; j++) books.push({ i, j, h, t: e.start + (i + .5) * (e.end - e.start) / n, turn: (rnd() - .5) * .22, off: (rnd() - .5) * .22 });
    const meshes = [new T.InstancedMesh(covers, std('#ffffff', { roughness: .6 }), books.length), new T.InstancedMesh(pages, paper, books.length), new T.InstancedMesh(label, gilt, books.length)];
    books.forEach((b, k) => meshes[0].setColorAt(k, hue.set(COVERS[(b.i * 7 + b.j * 3) % COVERS.length])));
    meshes.forEach((m, i) => { m.castShadow = i < 2; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); });
    return { e, n, books, meshes, at: null };
  });
  const riseOf = (b, t) => clamp(b.j === 0 ? 1 : (t + .16 - b.t) / .16 * b.h - b.j, 0, 1);
  const topOf = (p, t) => { const i = clamp((t - p.e.start) / (p.e.end - p.e.start) * p.n - .5, 0, p.n - 1), h = k => 1 + Math.round((TOP - 1) * k / (p.n - 1)), a = Math.floor(i); return mix(h(a), h(Math.min(a + 1, p.n - 1)), smooth(i - a)) * BOOK; };
  function growBooks(p, t) {
    const state = clamp(t, p.e.start - 1, p.e.end + 1);
    if (p.at === state) return;
    p.at = state;
    p.books.forEach((b, k) => {
      const r = smooth(riseOf(b, state));
      dummy.position.copy(at(b.t, side.school() + b.off, b.j * BOOK + (1 - r) * .9));
      dummy.rotation.set(0, b.turn, 0);
      dummy.scale.setScalar(Math.max(.001, r));
      dummy.updateMatrix();
      p.meshes.forEach(m => m.setMatrixAt(k, dummy.matrix));
    });
    p.meshes.forEach(m => { m.instanceMatrix.needsUpdate = true; });
  }
  const HAIR = '#a07c48';
  const student = player('#7b3f8c', '#ffffff', { coat: true, hair: HAIR });
  const strap = box(.1, 1.35, .06, '#5b4030', 0, 1.42, -.36);
  strap.rotation.z = -.62;
  const bags = { backpack: group(box(.62, .78, .34, '#f2b51b', 0, 1.45, -.48), box(.44, .3, .12, '#d99a10', 0, 1.3, -.68)), 'shoulder bag': group(strap, box(.3, .56, .82, '#7a5638', .66, .82, -.04), box(.05, .3, .84, '#5b4030', .82, .96, -.04)) };
  student.userData.up.add(...Object.values(bags));
  scene.add(student);

  // ---------- Milestones
  const trophies = entries.filter(e => e.milestone).map(e => {
    const { t, trophy: kind } = e.milestone, { object, update } = trophy(kind), hockey = e.lane === 'hockey';
    const where = hockey ? t + .16 : e.end - .5 * GAP, base = hockey ? 0 : TOP * BOOK;
    object.position.copy(at(where, hockey ? 0 : side.school(), base));
    scene.add(object);
    return { e, t, object, update };
  });
  const swiss = trophies.filter(x => x.e.lane === 'hockey');

  // ---------- Details of the time
  const DETAILS = { ...DETAIL, ...PUZZLE };
  const details = entries.flatMap(e => e.details.filter(d => DETAILS[d.kind]).map(d => {
    const { object, update, road, roof } = DETAILS[d.kind]({ labels });
    object.position.add(at(d.t));
    // On one of the towers beside the start of the entry, see "towers" in models.js
    if (roof) { const b = new T.Group(); b.position.copy(at(e.start + .2, 18)); b.rotation.y = -.3; b.add(new T.Object3D()); b.children[0].position.set(-2.7, 6.55, 0); b.updateMatrixWorld(true); b.children[0].getWorldPosition(object.position); }
    scene.add(object);
    if (road) { road.updateWorldMatrix(true, false); meadow.clear(road.matrixWorld); }
    return { object, update, t: d.t, range: d.kind === 'planes' ? 60 : 190 };
  }));
  // Boards with nothing but a logo, on the left where school used to be
  for (const x of entries.flatMap(e => e.boards)) {
    if (!x.image) continue;
    const ratio = x.image.naturalWidth / x.image.naturalHeight, w = LIGHT ? 3.7 : 8, h = Math.min(w, w / ratio + .9), map = signTexture(1024, Math.round(1024 * h / w), (c, a, b) => {
      const k = Math.min(a * .84 / x.image.naturalWidth, b * .74 / x.image.naturalHeight), iw = x.image.naturalWidth * k, ih = x.image.naturalHeight * k;
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, a, b);
      c.drawImage(x.image, (a - iw) / 2, (b - ih) / 2, iw, ih);
    });
    const g = group(box(w + .24, h + .24, .16, '#0d1f3c', 0, 2.4 + h / 2, 0), mesh(new T.PlaneGeometry(w, h), kit('#ffffff', { map }), 0, 2.4 + h / 2, .1), ...[-.36, .36].map(k => box(.18, 2.6, .18, '#39465a', w * k, 1.2, 0)));
    g.position.copy(at(x.t, LIGHT ? -4.1 : -8.6));
    g.rotation.y = .2;
    scene.add(g);
  }
  const maskFrom = Math.min(Infinity, ...entries.flatMap(e => e.details.filter(d => d.kind === 'masks').map(d => d.t)));

  // ---------- The story of AI: one thread from the first "Story" line in the Markdown to the last
  const chapters = entries.flatMap(e => e.story).sort((a, b) => a.t - b.t);
  const story = chapters.length > 1 ? aiStory(chapters, { at, until: TO + 1.2, side: LIGHT ? 4.5 : 5.8 }) : null;
  if (story) scene.add(story.object);

  // ---------- Buildings beside each start
  const animated = entries.filter(e => e.scenery !== 'none').map(e => {
    const s = e.lane === 'school' ? -1 : 1, g = new T.Group(), update = buildScenery(g, e, s);
    g.position.copy(at(e.start + .2, s * (e.lane === 'school' ? 15.5 : 18)));
    scene.add(g);
    return { g, update };
  });

  // ---------- Sky and snow
  const sky = new T.Mesh(new T.SphereGeometry(700, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() } },
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 a,b;varying vec3 p;${NOISE}void main(){float k=smoothstep(-.02,.5,p.y);vec3 c=mix(b,a,k);vec2 q=p.xz/(p.y+.16);float f=fbm(vec3(q*1.15,2.))+.35*fbm(vec3(q*3.6,5.));float w=smoothstep(.56,.86,f)*smoothstep(.0,.12,p.y);c=mix(c,mix(vec3(1.),b,.25)*(.93+.12*smoothstep(.6,1.,f)),w*.8);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`,
  }));
  sky.renderOrder = -1;
  scene.add(sky);
  const flakes = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: '#ffffff', size: .16, map: signTexture(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, '#fff'); g.addColorStop(.5, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false }));
  flakes.geometry.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: 700 }, () => [rnd() * 60 - 30, rnd() * 26, rnd() * 60 - 40]).flat(), 3));
  flakes.frustumCulled = false;
  scene.add(flakes);
  const SKY = [[FROM, '#6fb1de', '#fde0c8'], [FROM + 4, '#3897dc', '#d3eefb'], [FROM + 8, '#5279a8', '#e2e8ee'], [FROM + 12, '#4a86bd', '#fbe3c4'], [ICE - .6, '#54719a', '#d5dce6'], [HAND, '#67a9d6', '#ffe9cf'], [HAND + 2, '#4ba3dd', '#e6f4e2'], [TO, '#2f86d6', '#dff1fb']].map(([t, a, b]) => [t, new T.Color(a), new T.Color(b)]);

  // ---------- The line your skates leave
  const trail = strip(FROM, ICE - .03, -.07, .07, .04, new T.MeshBasicMaterial({ color: '#d2232f' }));
  trail.frustumCulled = false;

  // ---------- You, and the team around you
  const me = player('#24509c', '#ffffff'), office = player('#0d1f3c', '#e9eef2', { coat: true, hair: HAIR });
  const mates = [[-2.2, .1], [2, .17], [-1.2, .3], [2.3, -.07]].map(([u, d]) => ({ u, d, p: player('#24509c', '#ffffff') }));
  const number = backNumber(name.split(' ').at(-1).toUpperCase());
  me.userData.up.add(number.mesh);
  const masked = mates.map(m => m.p).concat(office, me).map(p => { const m = mesh(new T.SphereGeometry(.24, 12, 8), '#8ecbf0', 0, 2.03, .17); m.scale.set(1.1, .75, .85); p.userData.up.add(m); return m; });
  // You are a boy when the ice begins and grown up when the professional years do.
  const grown = t => mix(.7, 1.04, smooth((t - FROM) / 5));
  scene.add(me, office, ...mates.map(m => m.p));
  let today = FROM;
  const jersey = (p, t) => { const c = clubs.findLast(e => e.start + .14 <= t) ?? clubs[0]; const [a, b] = swiss.some(x => today >= x.t - .02 && today < x.t + SHOWN + .02) ? ['#d2232f', '#ffffff'] : c.colours; p.userData.A.color.set(a); p.userData.B.color.set(b); };
  const skateTo = (p, t, u, phase) => {
    const d = p.userData, k = Math.sin(t * S * .55 + phase);
    p.position.copy(at(t, u, .02));
    p.rotation.y = Math.PI - Math.atan2(cx(t + .01) - cx(t - .01), .02 * S);
    d.L.rotation.x = k * .6;
    d.r.rotation.x = -k * .6;
    d.up.rotation.x = .32;
    d.up.rotation.z = k * .1;
    jersey(p, t);
    // On loan, only you wear the other club's jersey.
    const loan = p === me && clubs.flatMap(e => e.stops).find(x => t >= x.start + .1 && t < x.end && x.colours);
    if (p === me) {
      const club = clubs.findLast(e => e.start + .14 <= t) ?? clubs[0], abroad = swiss.find(x => today >= x.t - .02 && today < x.t + SHOWN + .02), shirt = abroad ? '#d2232f' : loan?.colours[0] ?? club.colours[0];
      number.set(abroad ? abroad.e.milestone.number : loan ? loan.number : club.number, readable('#ffffff', shirt) === '#ffffff' && light(shirt) < .4 ? '#ffffff' : '#0d1f3c', club.number !== null);
      p.scale.setScalar(grown(t));
    }
    if (loan) { d.A.color.set(loan.colours[0]); d.B.color.set(loan.colours[1]); }
  };

  let W = 1, H = 1, wide = false, time = 0;
  const resize = () => {
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    W = r.width;
    H = r.height;
    wide = innerWidth >= 820;
    R.setSize(W, H, false);
    cam.aspect = W / H;
    cam.fov = W / H < 1 ? 56 : 45;
    cam.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(host);
  resize();
  const from = new T.Vector3(), look = new T.Vector3(), v = new T.Vector3();

  return {
    render(t, intro, dt) {
      time += dt;
      today = t;
      const onIce = Math.min(t, ICE - .03), board = smooth((t - HAND + .1) / .22);

      // Skaters. The team stops at the end of the ice and you go on.
      skateTo(me, onIce, 0, 0);
      trail.geometry.setDrawRange(0, Math.floor(clamp((t - FROM) / (ICE - .03 - FROM), 0, 1) * trail.geometry.index.count / 6) * 6);
      scoreboard.position.y = -8 * smooth((t - ICE - .06) / .14);
      scoreboard.visible = scoreboard.position.y > -7.9;
      for (const { g, t: when } of gates) { g.position.y = -8 * smooth((t - when - .06) / .16); g.visible = g.position.y > -7.9; }
      const step = at(HAND + .02, mainU(HAND), 1);
      me.position.lerp(step, board);
      me.position.y += Math.sin(board * Math.PI) * 1.8;
      me.visible = board < .98;
      // The ice has ended: the team turns round to say goodbye, along the boards.
      const bye = smooth((t - ICE + .13) / .08);
      mates.forEach(({ u, d, p }, i) => skateTo(p, Math.min(t + d, ICE - .05 - i * .035), mix(u, Math.sign(u) * 3.2, bye) + (1 - bye) * Math.sin(t * 5 + i) * .3, i * 2));
      if (bye > 0) mates.forEach(({ p }, i) => { p.rotation.y += Math.PI * bye; p.userData.up.rotation.set(mix(.32, -.38, bye), 0, Math.sin(time * 2 + i) * .06 * bye); });
      const masks = t >= maskFrom && t < maskFrom + 1;
      masked.forEach(m => { m.visible = masks; });

      // The main train waits at the end of the ice, then carries you
      const ride = Math.max(t, HAND + .02);
      place(deck, ride, mainU);
      const left = smooth((t - stays) / .12), join = smooth((t - first.start - .3) / .12) * (1 - left);
      crewCar.visible = wheel.object.visible = join > .01;
      crewCar.scale.setScalar(Math.max(.01, join));
      wheel.object.scale.setScalar(Math.max(.01, join));
      wheel.turn(Math.sin(t * 9) * .7);
      place(crewCar, ride - LEN, mainU);
      aboard.update(t, time, left);
      let head = ride + LEN;
      for (const { e, car } of [...mainWagons].reverse()) {
        const k = e === mainWagons[0].e ? 1 : smooth((t - e.start + .05) / .12);
        car.visible = k > .01;
        car.scale.setScalar(Math.max(.01, k));
        place(car, head, mainU);
        head += LEN * k;
      }
      for (const car of [...earlier].reverse()) { place(car, head, mainU); head += LEN; }
      place(mainEngine, head, mainU);
      const job = mainWagons.findLast(w => w.e.start <= t) ?? mainWagons[0];
      enginePaint.color.set(job.e.colour ?? '#1e5a96');
      office.visible = board >= .98;
      office.position.copy(deck.position);
      office.position.y = 1;
      office.position.x -= .38 * join;
      office.rotation.y = Math.PI - .5 * (1 - join * .7);
      office.userData.up.rotation.y = Math.sin(time * .8) * .12;

      // Side trains run beside you and wait at the ends of their track
      const tags = [];
      for (const { e, cars, u } of sideTrains) {
        const near = t > e.start - 5 && t < (e.end ?? END) + 1.5;
        cars.forEach(c => { c.visible = near; });
        if (!near) continue;
        const p = clamp(t + .12, e.start + LEN * .6, (e.end ?? END) - LEN * 1.7);
        cars.forEach((c, i) => place(c, p + i * LEN, u));
        if (t >= e.start && (e.end === null || t < e.end)) tags.push({ entry: e, at: at(p, u(p), 3.6) });
      }

      // The student climbs the books
      student.visible = false;
      for (const p of paths) {
        const near = t > p.e.start - 6 && t < p.e.end + 1.2;
        p.meshes.forEach(m => { m.visible = near; });
        if (!near) continue;
        growBooks(p, t);
        if (t < p.e.start - .3 || t > p.e.end + 1) continue;
        const q = clamp(t, p.e.start + .5 * GAP, p.e.end - 1.6 * GAP), walk = clamp(p.e.end - 1.6 * GAP - t, 0, .1) * 10 * Math.sin(t * S * 1.37);
        student.visible = true;
        student.scale.setScalar(grown(t));
        for (const name in bags) bags[name].visible = name === (p.e.carries ?? 'backpack');
        student.position.copy(at(q, side.school(), topOf(p, q) + .12));
        student.rotation.y = Math.PI;
        student.userData.L.rotation.x = walk * .6;
        student.userData.r.rotation.x = -walk * .6;
        if (t >= p.e.start && t < Math.min(p.e.end, (p.e.milestone?.t ?? p.e.end) - .02)) tags.push({ entry: p.e, at: at(q, side.school(), topOf(p, q) + 3.1) });
      }
      for (const x of trophies) {
        x.object.visible = Math.abs(x.object.position.z - cz(t)) < 170;
        if (x.object.visible) x.update(time, smooth((t - x.t + .03) / .1));
      }
      for (const { object, update, range, t: when } of details) { object.visible = Math.abs(object.position.z - cz(t)) < range; if (object.visible) update?.(time, t - when); }
      story?.update(t, time);
      for (const { g, update } of animated) { g.visible = Math.abs(g.position.z - cz(t)) < 190; if (g.visible) update?.(time); }

      // Camera: starts high over the whole valley, then settles behind you
      const tall = W / H < 1, k = 1 - smooth(intro), back = tall ? 27 : 17, up = tall ? 15 : 9.5;
      from.set(cx(t - back / S), up, cz(t) + back).add(v.set(0, 26 * k, 26 * k));
      look.set(cx(t + .3), 1, cz(t) - 9 - 30 * k);
      cam.position.copy(from);
      cam.lookAt(look);
      // Clear of the opening title, and further over while school is on the left
      const lean = Math.max(0, ...paths.map(p => smooth((t - p.e.start + .6) / .6) * smooth((p.e.end + .5 - t) / .4)));
      const off = wide ? mix(50 * lean, 220, k) : W * .13 * lean;
      if (off > 1) cam.setViewOffset(W, H, -off, 0, W, H); else cam.clearViewOffset();

      const i = Math.max(0, SKY.findLastIndex(s => s[0] <= t)), a = SKY[i], b = SKY[Math.min(i + 1, SKY.length - 1)], q = b === a ? 0 : (t - a[0]) / (b[0] - a[0]), un = sky.material.uniforms;
      un.a.value.copy(a[1]).lerp(b[1], q);
      un.b.value.copy(a[2]).lerp(b[2], q);
      scene.fog.color.copy(un.b.value);
      scene.fog.near = 50 + 60 * k;
      scene.fog.far = 175 + 200 * k;
      sky.position.copy(cam.position);
      sun.target.position.copy(at(t, 0)).add(v.set(0, 0, -6));
      sun.position.copy(sun.target.position).add(v.set(-14, 28, 14));
      // Snow in winter, petals in spring, leaves in autumn
      const cold = Math.max(winter(t), spring(t) * .8, autumn(t)) * .8;
      flakes.material.color.set(winter(t) > 0 ? '#ffffff' : spring(t) > 0 ? '#f3a9bd' : '#cf7f2c');
      flakes.visible = cold > .01;
      flakes.material.opacity = cold;
      if (flakes.visible) {
        flakes.position.copy(at(t, 0));
        const g = flakes.geometry.attributes.position;
        for (let n = 1; n < g.array.length; n += 3) { g.array[n] -= dt * (1.4 + (n % 7) * .2); if (g.array[n] < 0) g.array[n] += 26; }
        g.needsUpdate = true;
      }
      meadow.follow(cz(t) + back);
      tune(dt);
      R.render(scene, cam);
      // On a narrow screen a tag would cover the scoreboard.
      return intro < .7 || (W / H < 1.2 && t > ICE - .45 && scoreboard.visible) ? [] : tags.map(({ entry, at: p }) => { p.project(cam); return { entry, x: (p.x + 1) / 2, y: (1 - p.y) / 2 }; });
    },
  };
}
