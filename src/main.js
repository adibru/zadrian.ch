import { cv, labels } from 'virtual:content';
import { LANES, handover, iceEnd, laneState, now } from './tracks.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const { entries } = cv;
const FROM = entries[0].start, TO = now(), HAND = handover(entries), ICE = iceEnd(entries);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const MONTHS = labels.Months.split(' ').map(m => m.slice(0, 3));

// ---------- Scroll position and date. Time is linear, except that it slows down at milestones and at the handover.
const INTRO = .7, YEAR = .55, SHOWN = .28;
const milestones = entries.filter(e => e.milestone).map(e => ({ ...e.milestone, entry: e })).sort((a, b) => a.t - b.t);
const slow = [...milestones.map(m => [m.t - .02, m.t + SHOWN, 3]), [HAND - .2, HAND + .3, 5]].sort((a, b) => a[0] - b[0]);
const legs = []; // [date from, date to, speed factor, scroll units at the start]
for (let t = FROM, u = 0, i = 0; i <= slow.length; i++) {
  const [a, b, k] = slow[i] ?? [TO, TO, 1];
  legs.push([t, a, 1, u]);
  u += a - t;
  legs.push([a, b, k, u]);
  u += (b - a) * k;
  t = b;
}
const units = t => { const [a, , k, u] = legs.findLast(l => l[0] <= t) ?? legs[0]; return u + (t - a) * k; };
const date = v => { const [a, , k, u] = legs.findLast(l => l[3] <= v) ?? legs[0]; return a + (v - u) / k; };
let vh = 1;
const scrollOf = t => (INTRO + units(t) * YEAR) * vh;
const dateAt = y => clamp(date((y / vh - INTRO) / YEAR), FROM, TO);
function measure() {
  vh = $('stage').clientHeight;
  $('ride').style.height = `${scrollOf(TO) + vh * 1.15}px`;
}

// ---------- Panel: the three tracks at this date, main track first
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
let panelKey = '';
function drawPanel(t) {
  const m = Math.floor(t * 12 + 1e-6), hand = t > HAND - .1 && t < HAND + .12;
  const reached = milestones.find(x => t >= x.t - .01 && t < x.t + SHOWN);
  const key = `${m} ${hand} ${reached?.t}`;
  if (key === panelKey) return;
  panelKey = key;
  const mid = (m + .5) / 12, main = mid < HAND ? 'hockey' : 'work';
  const states = LANES.map(lane => ({ lane, ...laneState(entries, lane, mid) })).sort((a, b) => (b.lane === main) - (a.lane === main) || !!b.active.length - !!a.active.length);
  const running = states.filter(s => s.active.length).length;
  const top = el('div', 'date');
  top.append(el('strong', '', `${MONTHS[m % 12]} ${Math.floor(m / 12)}`), el('span', '', labels[['One track', 'One track', 'Two tracks', 'Three tracks'][running]]));
  const rows = states.map(({ lane, active, state }) => {
    const name = labels[lane[0].toUpperCase() + lane.slice(1)], row = el('section', `track ${lane}`);
    if (!active.length) { row.classList.add('off'); row.append(el('p', '', `${name}: ${labels[state].toLowerCase()}`)); return row; }
    row.classList.toggle('main', lane === main);
    row.append(el('p', 'lane', lane === main ? `${name}, ${labels['Main track'].toLowerCase()}` : name));
    if (hand && lane === main) { row.append(el('h2', '', labels['Handover title']), el('p', '', labels['Handover text'])); return row; }
    for (const e of active) {
      const org = el('p', '', e.org);
      if (e.confirm) org.append(' ', el('span', 'tag', labels['Confirm tag']));
      const extra = lane === main && !e.main;
      if (extra) org.className = 'beside';
      row.append(el('h2', extra ? 'beside' : '', e.title), org);
      for (const x of e.stats) row.append(el('p', 'stats', x));
      for (const x of e.stops) if (mid >= x.start && mid < x.end) row.append(el('p', 'stats', x.text));
      if (e.text && e.main) row.append(el('p', 'text', e.text));
    }
    return row;
  });
  // Where a milestone or a loan needs the room, a phone leaves out the longer text.
  $('panel').classList.toggle('tight', !!reached || states[0].active.some(e => e.stops.some(x => mid >= x.start && mid < x.end)));
  $('panel').replaceChildren(top, ...(reached ? [el('p', 'reached', `${labels.Milestone}: ${reached.text}`)] : []), ...rows);
}

// ---------- Chart: every entry on its track, and the slider
const chart = $('chart'), NS = 'http://www.w3.org/2000/svg';
const COLOUR = { hockey: 'var(--hockey)', school: 'var(--school)', work: 'var(--work)' };
let width = 0;
const X = t => 6 + (width - 12) * (t - FROM) / (TO - FROM);
function drawChart() {
  width = chart.clientWidth;
  if (!width) return;
  const h = chart.clientHeight, k = h / 92, s = (tag, attrs, text) => { const n = document.createElementNS(NS, tag); for (const a in attrs) n.setAttribute(a, attrs[a]); if (text) n.textContent = text; return n; };
  chart.setAttribute('viewBox', `0 0 ${width} ${h}`);
  const Y = { school: 14, hockey: 34, work: 56 }, out = [];
  const mid = e => Y[e.lane] * k;
  out.push(s('path', { d: `M${X(FROM)} ${Y.hockey * k}H${X(ICE)}L${X(HAND + .5)} ${Y.work * k}H${X(TO)}`, fill: 'none', stroke: '#0d1f3c', 'stroke-width': 18 * k, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  for (const e of entries) {
    const a = X(e.start), b = X(Math.min(e.end ?? TO, TO)), t = e.main ? 12 * k : 6 * k;
    const r = s('rect', { x: a + .75, y: mid(e) - t / 2, width: Math.max(1, b - a - 1.5), height: t, rx: 2, fill: e.main || e.lane === 'school' ? COLOUR[e.lane] : '#5aa3d6' });
    r.append(s('title', {}, `${e.title}, ${e.when}`));
    out.push(r);
  }
  const diamond = (t, y, r, fill) => s('path', { d: `M${X(t)} ${y - r}l${r} ${r}l${-r} ${r}l${-r} ${-r}z`, fill, stroke: '#0d1f3c', 'stroke-width': 2 });
  for (const x of milestones) { const n = diamond(x.t, mid(x.entry), 6.5 * k, '#fff'); n.append(s('title', {}, x.text)); out.push(n); }
  for (const e of entries) for (const x of e.stops) { const n = s('rect', { x: X(x.start), y: mid(e) - 2 * k, width: X(x.end) - X(x.start), height: 4 * k, rx: 2 * k, fill: '#fff' }); n.append(s('title', {}, x.text)); out.push(n); }
  const step = width < 500 ? 5 : width < 900 ? 2 : 1;
  for (let y = Math.ceil(FROM); y <= TO; y++) if (y % step === 0 && X(y) < width - 16) out.push(s('text', { x: X(y), y: h - 3, 'text-anchor': 'middle' }, width < 1500 && step === 1 ? `’${String(y).slice(2)}` : y));
  out.push(s('path', { id: 'here', d: `M0 0V${h - 18}`, stroke: '#0d1f3c', 'stroke-width': 3 }), s('circle', { id: 'knob', cy: 5, r: 5, fill: '#0d1f3c' }));
  chart.replaceChildren(...out);
  chart.setAttribute('aria-valuemin', Math.floor(FROM));
  chart.setAttribute('aria-valuemax', Math.floor(TO));
}
function moveChart(t) {
  if (!width) return;
  $('here').setAttribute('transform', `translate(${X(t)} 0)`);
  $('knob').setAttribute('cx', X(t));
  chart.setAttribute('aria-valuenow', Math.floor(t));
  chart.setAttribute('aria-valuetext', $('panel').querySelector('strong').textContent);
}
const dragTo = e => scrollTo({ top: scrollOf(clamp(FROM + (e.clientX - chart.getBoundingClientRect().left - 6) / (width - 12) * (TO - FROM), FROM, TO)), behavior: 'instant' });
chart.addEventListener('pointerdown', e => { chart.setPointerCapture(e.pointerId); dragTo(e); });
chart.addEventListener('mousedown', e => e.preventDefault()); // no focus ring for the mouse
chart.addEventListener('pointermove', e => { if (chart.hasPointerCapture(e.pointerId)) dragTo(e); });

// ---------- Stops: every date on which something starts, a milestone is reached or a loan begins
const STOPS = [...new Set(entries.flatMap(e => [e.start, e.milestone?.t, ...e.stops.map(x => x.start)].filter(Boolean)))].sort((a, b) => a - b).map((t, i) => (i ? Math.min(t + .06, TO) : t));
let goal = null, goalTimer = 0;
function step(dir) {
  const t = goal ?? dateAt(scrollY);
  const next = dir > 0 ? STOPS.find(s => s > t + .02) ?? TO : STOPS.findLast(s => s < t - .02) ?? FROM;
  goal = next;
  clearTimeout(goalTimer);
  goalTimer = setTimeout(() => { goal = null; }, 900);
  scrollTo({ top: scrollOf(next), behavior: still.matches ? 'instant' : 'smooth' });
}
$('prev').addEventListener('click', () => step(-1));
$('next').addEventListener('click', () => step(1));
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
  if (scrollY > scrollOf(TO) + vh * .5) return;
  e.preventDefault();
  step(e.key === 'ArrowRight' ? 1 : -1);
});

// ---------- Tags above the trains
const tagNodes = new Map();
function drawTags(tags) {
  const box = $('tags'), W = box.clientWidth, H = box.clientHeight, left = innerWidth >= 820 ? 402 : 6, seen = new Set(), rows = [];
  for (const { entry, x, y } of tags) {
    let n = tagNodes.get(entry);
    if (!n) { n = el('span', entry.lane, entry.title); box.append(n); n.w = n.offsetWidth; n.h = n.offsetHeight; tagNodes.set(entry, n); }
    const px = clamp(x * W - n.w / 2, left, W - n.w - 6);
    let py = clamp(y * H - n.h, 6, H - n.h);
    for (const r of rows) if (py < r.y + r.h + 4 && r.y < py + n.h + 4 && px < r.x + r.w + 6 && r.x < px + n.w + 6) py = r.y - n.h - 4;
    rows.push({ x: px, y: py, w: n.w, h: n.h });
    n.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`;
    n.hidden = false;
    seen.add(entry);
  }
  for (const [e, n] of tagNodes) if (!seen.has(e)) n.hidden = true;
}

// ---------- Frames
let scene = null, t = FROM, last = 0, seenState = '';
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (ms - last) / 1000);
  last = ms;
  if (scrollY > $('ride').offsetHeight) return;
  const target = dateAt(scrollY), gap = target - t;
  t = still.matches || Math.abs(gap) < .0005 ? target : t + gap * (1 - Math.exp(-dt * 9));
  const intro = clamp(scrollY / (vh * INTRO), 0, 1);
  const state = `${t} ${intro} ${innerWidth} ${innerHeight}`;
  if (state !== seenState) {
    seenState = state;
    $('hero').style.opacity = clamp(1 - intro * 1.8, 0, 1);
    // On a phone the panel has its own place below the scene, so it is there from the start.
    const show = innerWidth < 820 ? 1 : clamp(intro * 2.4 - 1.2, 0, 1);
    $('panel').style.opacity = show;
    $('panel').style.visibility = show ? 'visible' : 'hidden';
    drawPanel(t);
    moveChart(t);
    $('prev').disabled = scrollY < 2;
    $('next').disabled = target >= TO;
  } else if (still.matches) return;
  if (scene) drawTags(scene.render(t, intro, still.matches ? 0 : dt));
}

measure();
drawPanel(t);
drawChart();
new ResizeObserver(() => { const at = dateAt(scrollY), inside = scrollY > vh * INTRO && scrollY < scrollOf(TO); measure(); drawChart(); seenState = ''; if (inside) scrollTo({ top: scrollOf(at), behavior: 'instant' }); }).observe($('stage'));
requestAnimationFrame(frame);

const logos = import.meta.glob('../content/logos/*', { eager: true, query: '?url', import: 'default' });
import('./scene.js')
  .then(m => m.createScene($('scene'), { entries, leagues: cv.leagues, total: cv.total, labels, FROM, TO, HAND, ICE, SHOWN, logoUrl: name => logos[`../content/logos/${name}.svg`] ?? logos[`../content/logos/${name}.png`] }))
  .then(s => { scene = s; seenState = ''; $('load').classList.add('off'); })
  .catch(e => { console.error(e); $('load').textContent = labels['No 3D']; });
