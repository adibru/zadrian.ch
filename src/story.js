// The story of AI beside the work track. It starts as one question in a chat, branches into a network that keeps growing,
// and reaches a shield: what belongs there passes in good order, what attacks it bounces off.
import * as T from 'three';
import { box, group, kit, mesh, put, signTexture } from './models.js';

const STEP = .05, AHEAD = .75;
const smooth = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

// Text on a board, as large as fits on two lines
function caption(text, w, h, ground, ink) {
  return signTexture(w, h, c => {
    const words = text.split(' '), lines = [];
    let f = h * .5;
    const wrap = () => { lines.length = 0; let line = ''; for (const word of words) { const next = line ? `${line} ${word}` : word; if (c.measureText(next).width > w * .86 && line) { lines.push(line); line = word; } else line = next; } lines.push(line); };
    do { f -= 4; c.font = `800 ${f}px "Saira Condensed","Arial Narrow",sans-serif`; wrap(); } while (lines.length > 2 || lines.length * f * 1.05 > h * .84 || lines.some(l => c.measureText(l).width > w * .86));
    c.fillStyle = ground;
    c.fillRect(0, 0, w, h);
    c.fillStyle = ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    lines.forEach((l, i) => c.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * f * 1.05 + f * .04));
  });
}

const roundRect = (w, h, r, tail) => {
  const s = new T.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y);
  if (tail) { s.lineTo(-x + 1, -y); s.lineTo(-x + .7, -y - .8); s.lineTo(-x + 1.8, -y); }
  s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
};
const slab = (shape, depth) => new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 3, curveSegments: 16 });

export function aiStory(chapters, { at, until, side }) {
  const first = chapters[0], last = chapters.at(-1), span = last.t - first.t;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const object = new T.Group(), centre = (t, lift = 3 + 1.7 * smooth((t - last.t + .7) / .55)) => at(t, side, lift);

  // The network: more points in every step, further apart, each tied to one or two in the step before
  const nodes = [], edges = [], START = new T.Color('#7a4fe0'), END = new T.Color('#0b7fab');
  let before = [];
  for (let t = first.t + .1; t < last.t - .06; t += STEP) {
    const k = (t - first.t) / span, n = 1 + Math.floor(Math.pow(k, 1.3) * 5.5), now = [];
    // Just before the shield the threads gather again
    const wide = (.25 + 1.75 * Math.pow(k, .8)) * Math.min(1, (last.t - t) / .3 + .45);
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, r = wide * (.45 + rnd() * .55), p = centre(t + (rnd() - .5) * STEP * .8).add(new T.Vector3(Math.cos(a) * r, Math.sin(a) * r * .8, 0));
      const node = { t, p, r: .1 + rnd() * .1, c: START.clone().lerp(END, k).multiplyScalar(.85 + rnd() * .4) };
      nodes.push(node);
      now.push(node);
      const close = [...before].sort((x, y) => x.p.distanceTo(p) - y.p.distanceTo(p));
      close.slice(0, i % 2 ? 2 : 1).forEach(b => edges.push({ a: b, b: node }));
    }
    for (const b of before) if (!edges.some(e => e.a === b)) edges.push({ a: b, b: now[Math.floor(rnd() * n)] });
    before = now;
  }
  // Behind the shield: five calm lines side by side
  const lanes = [-1.2, -.6, 0, .6, 1.2].map((x, i) => Array.from({ length: Math.max(2, Math.ceil((until - last.t) / .08)) }, (_, k) => {
    const t = last.t + k * .08, node = { t, p: centre(t).add(new T.Vector3(x, (i % 2) * .5 - .25, 0)), r: k % 3 ? .05 : .13, c: new T.Color('#17a06c') };
    nodes.push(node);
    return node;
  }));
  lanes.forEach(lane => { lane.slice(1).forEach((b, k) => edges.push({ a: lane[k], b })); edges.push({ a: [...before].sort((x, y) => x.p.distanceTo(lane[0].p) - y.p.distanceTo(lane[0].p))[0], b: lane[0] }); });

  const lit = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .35, envMapIntensity: 1.5 });
  const balls = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), lit, nodes.length), lines = new T.InstancedMesh(new T.CylinderGeometry(.028, .028, 1, 6), lit, edges.length);
  nodes.forEach((n, i) => balls.setColorAt(i, n.c));
  edges.forEach((e, i) => lines.setColorAt(i, e.b.c));
  // Impulses that run along the lines, and attacks that head for the shield
  const PULSES = 46, ATTACKS = 12;
  const pulses = new T.InstancedMesh(new T.SphereGeometry(.13, 10, 8), new T.MeshBasicMaterial({ color: '#ffd23f' }), PULSES);
  const attacks = new T.InstancedMesh(new T.OctahedronGeometry(.26), new T.MeshStandardMaterial({ color: '#e0202c', emissive: '#e0202c', emissiveIntensity: .5, roughness: .4 }), ATTACKS);
  for (const m of [balls, lines, pulses, attacks]) { m.castShadow = m !== pulses; m.frustumCulled = false; object.add(m); }

  // The first question, in a chat bubble with three dots that are still typing
  const bubble = group(mesh(slab(roundRect(4.6, 2, .45, true), .22), '#ffffff', 0, 0, -.11));
  const words = new T.Mesh(new T.PlaneGeometry(4, 1.15), new T.MeshBasicMaterial({ map: caption(first.text, 960, 276, '#ffffff', '#3b2a78') }));
  words.position.set(0, .26, .18);
  const dots = [-.4, 0, .4].map(x => mesh(new T.SphereGeometry(.12, 14, 10), '#7a4fe0', x, -.62, .2));
  bubble.add(words, ...dots);
  put(bubble, 0, 0, 0, -.22);
  bubble.position.copy(centre(first.t, 3.4));
  object.add(bubble);

  // The shield
  const outline = (s, h) => { s.moveTo(0, h); s.bezierCurveTo(.9 * h * .6, h * .82, h * .72, h * .78, h * .8, h * .74); s.bezierCurveTo(h * .84, -.1 * h, h * .55, -h * .75, 0, -h); s.bezierCurveTo(-h * .55, -h * .75, -h * .84, -.1 * h, -h * .8, h * .74); s.bezierCurveTo(-h * .72, h * .78, -.9 * h * .6, h * .82, 0, h); return s; };
  const rim = outline(new T.Shape(), 3.1);
  rim.holes.push(outline(new T.Path(), 2.72));
  const face = new T.Mesh(new T.ShapeGeometry(outline(new T.Shape(), 2.75), 20), new T.MeshStandardMaterial({ color: '#35b4e6', transparent: true, opacity: .3, roughness: .08, metalness: .1, envMapIntensity: 3, side: T.DoubleSide, depthWrite: false }));
  const glow = face.material, sign = mesh(new T.BoxGeometry(4.6, 1, .14), kit('#ffffff', { map: caption(last.text, 1104, 240, '#0b7fab', '#ffffff') }), 0, -3.45, .35);
  const shield = group(mesh(slab(rim, .3), kit('#0b7fab', { roughness: .3, metalness: .4 }), 0, 0, -.15), face, sign, box(.2, 1.2, .2, '#39465a', -1.6, -4.2, 0), box(.2, 1.2, .2, '#39465a', 1.6, -4.2, 0));
  shield.position.copy(centre(last.t, 4.7));
  object.add(shield);

  const o = new T.Object3D(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), q = new T.Vector3();
  const grown = (n, t) => smooth((t + AHEAD - n.t) / .16);
  let seen = null;
  return { object, update(t, time) {
    object.visible = t > first.t - 5.5;
    if (!object.visible) return;
    // Everything appears shortly before you get there, so the story unfolds in front of you
    if (seen === null || Math.abs(seen - t) > .0004) {
      seen = t;
      nodes.forEach((n, i) => { o.position.copy(n.p); o.quaternion.identity(); o.scale.setScalar(Math.max(.001, n.r * grown(n, t))); o.updateMatrix(); balls.setMatrixAt(i, o.matrix); });
      edges.forEach(({ a, b }, i) => { const k = Math.max(.001, grown(b, t)); v.copy(b.p).sub(a.p); const long = v.length(); o.position.copy(a.p).addScaledVector(v, k / 2); o.quaternion.setFromUnitVectors(up, v.normalize()); o.scale.set(k, long * k, k); o.updateMatrix(); lines.setMatrixAt(i, o.matrix); });
      balls.instanceMatrix.needsUpdate = lines.instanceMatrix.needsUpdate = true;
      bubble.scale.setScalar(Math.max(.001, smooth((t + 1.6 - first.t) / .3)));
      shield.scale.setScalar(Math.max(.001, smooth((t + 1.5 - last.t) / .3)));
    }
    dots.forEach((d, i) => { d.position.y = -.62 + Math.max(0, Math.sin(time * 5 - i * .9)) * .14; });
    const near = edges.filter(e => e.b.t > t - .6 && e.b.t < t + AHEAD - .1);
    for (let i = 0; i < PULSES; i++) {
      const e = near.length ? near[(i * 17 + Math.floor(time * .9 + i * .37)) % near.length] : null, k = (time * .9 + i * .37) % 1;
      o.quaternion.identity();
      o.scale.setScalar(e ? Math.sin(k * Math.PI) + .001 : .001);
      if (e) o.position.copy(e.a.p).lerp(e.b.p, k);
      o.updateMatrix();
      pulses.setMatrixAt(i, o.matrix);
    }
    pulses.instanceMatrix.needsUpdate = true;
    const ready = smooth((t + 1.1 - last.t) / .2);
    let hit = 0;
    for (let i = 0; i < ATTACKS; i++) {
      const k = (time * .28 + i / ATTACKS) % 1, a = i * 2.4, x = Math.cos(a) * 1.9, y = .5 + Math.sin(a) * 1.4;
      const back = k > .6 ? (k - .6) / .4 : 0, away = back ? back * 6 : (.6 - k) / .6 * 14;
      q.copy(shield.position).add(v.set(x * (1 + (back ? back * 1.6 : (.6 - k))), y * (1 + back * .7) + back * 1.4 - back * back * 3.4, .5 + away));
      if (back && back < .18) hit = Math.max(hit, 1 - back / .18);
      o.position.copy(q);
      o.rotation.set(time * 3 + i, time * 2, 0);
      o.scale.setScalar(Math.max(.001, ready * (back ? 1 - back : Math.min(1, k * 6))));
      o.updateMatrix();
      attacks.setMatrixAt(i, o.matrix);
    }
    attacks.instanceMatrix.needsUpdate = true;
    glow.opacity = .26 + hit * .22;
  } };
}
