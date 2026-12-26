// Turns content/*.md into data. Runs at build time and in the tests, never in the browser.
const LANES = ['Hockey', 'School', 'Work'];
const FIELDS = ['Organisation', 'Dates', 'Shown as', 'Main track', 'Sign', 'Logo', 'Milestone', 'Trophy', 'Stop', 'Stats', 'Colours', 'Colour', 'Scenery', 'Lane', 'To confirm'];
const SCENERY = ['none', 'school', 'campus', 'workshop', 'factory', 'containers', 'team', 'towers'];

const TROPHIES = ['flags', 'diplomas', 'cap'];
const COLOUR = /^#[0-9a-f]{6}$/i;

const field = line => {
  const m = line.match(/^- ([^:]+): (.+)$/);
  return m && [m[1].trim(), m[2].trim()];
};

function month(text, where, end) {
  if (end && text === 'today') return null;
  const m = text?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (!m) throw new Error(`${where}: "${text}" is not a date. Write it as 2020-05${end ? ', or "today"' : ''}.`);
  return +m[1] + (+m[2] - (end ? 0 : 1)) / 12;
}

export function parseCv(md) {
  const cv = { name: '', intro: '', entries: [] };
  let lane = null, entry = null;
  md.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim(), where = `cv.md line ${i + 1}`;
    if (!line) return;
    if (line.startsWith('### ')) {
      if (!lane) throw new Error(`${where}: an entry needs a track heading above it.`);
      entry = { lane, title: line.slice(4), text: '', where, f: {} };
      cv.entries.push(entry);
    } else if (line.startsWith('## ')) {
      const name = line.slice(3);
      if (!LANES.includes(name)) throw new Error(`${where}: unknown track "${name}". Use ${LANES.join(', ')}.`);
      lane = name.toLowerCase();
      entry = null;
    } else if (line.startsWith('# ')) cv.name = line.slice(2);
    else if (entry && line.startsWith('- ')) {
      const kv = field(line);
      if (!kv || !FIELDS.includes(kv[0])) throw new Error(`${where}: unknown field in "${line}". Use ${FIELDS.join(', ')}.`);
      entry.f[kv[0]] = kv[1];
    } else if (entry) entry.text += (entry.text && ' ') + line;
    else cv.intro += (cv.intro && ' ') + line;
  });
  cv.entries = cv.entries.map(({ lane, title, text, where, f }) => {
    const at = `${where} (${title})`;
    for (const need of ['Organisation', 'Dates', 'Sign']) if (!f[need]) throw new Error(`${at}: "${need}" is missing.`);
    const [a, b] = f.Dates.split(' to ');
    const start = month(a, at), end = month(b, at, true);
    if (end !== null && end <= start) throw new Error(`${at}: the end is before the start.`);
    const scenery = f.Scenery ?? 'none';
    if (!SCENERY.includes(scenery)) throw new Error(`${at}: unknown scenery "${scenery}". Use ${SCENERY.join(', ')}.`);
    const stats = f.Stats?.match(/^(\d+) games?, (\d+) goals?, (\d+) assists?$/);
    if (f.Stats && !stats) throw new Error(`${at}: write "Stats" as "90 games, 26 goals, 40 assists".`);
    const colours = f.Colours?.split(/\s+/) ?? null;
    if (lane === 'hockey' && !(colours?.length === 2 && colours.every(c => COLOUR.test(c)))) throw new Error(`${at}: "Colours" needs two values like #24509c #ffffff.`);
    if (f.Colour && !COLOUR.test(f.Colour)) throw new Error(`${at}: "Colour" needs a value like #1e5a96.`);
    const during = (t, name) => { if (t < start || (end !== null && t > end)) throw new Error(`${at}: "${name}" lies outside "Dates".`); return t; };
    let milestone = null, stop = null;
    if (f.Milestone) {
      const m = f.Milestone.match(/^(\S+), (.+)$/);
      if (!m) throw new Error(`${at}: write "Milestone" as "2023-07, What was reached".`);
      if (!TROPHIES.includes(f.Trophy)) throw new Error(`${at}: "Milestone" needs a "Trophy". Use ${TROPHIES.join(', ')}.`);
      milestone = { t: during(month(m[1], at), 'Milestone'), text: m[2], trophy: f.Trophy };
    }
    if (f.Stop) {
      const m = f.Stop.match(/^(\S+), ([^,]+), (.+)$/);
      if (!m) throw new Error(`${at}: write "Stop" as "2019-11, SIGN, What happened".`);
      stop = { t: during(month(m[1], at), 'Stop'), sign: m[2], text: m[3] };
    }
    return {
      milestone, stop, logo: f.Logo ?? null, colour: f.Colour ?? null,
      lane, title, text, start, end, scenery, colours,
      stats: stats ? { text: f.Stats, games: +stats[1], points: +stats[2] + +stats[3] } : null,
      org: f.Organisation, when: f['Shown as'] ?? null, sign: f.Sign,
      main: f['Main track'] === 'yes', row: +(f.Lane ?? 1), confirm: f['To confirm'] ?? null,
    };
  }).sort((a, b) => a.start - b.start);
  return cv;
}

export function parseLabels(md) {
  return Object.fromEntries(md.split(/\r?\n/).map(l => field(l.trim())).filter(Boolean));
}

// Entries without "Shown as" get their date text from "Dates".
export function fillDates(cv, labels) {
  const months = labels.Months.split(' ');
  const name = t => { const m = Math.round(t * 12); return `${months[m % 12]} ${Math.floor(m / 12)}`; };
  for (const e of cv.entries) e.when ??= (e.end === null ? labels['Date open'] : labels['Date range'])
    .replace('{start}', name(e.start)).replace('{end}', e.end === null ? '' : name(e.end - 1 / 12));
  return cv;
}

// Totals are added up here, so the handover text cannot disagree with the clubs.
function fillTotals(cv, labels) {
  const pro = cv.entries.filter(e => e.stats), sum = k => pro.reduce((n, e) => n + e.stats[k], 0);
  for (const e of pro) e.stats.text += `, ${e.stats.points} ${labels.Points}`;
  const clubs = cv.entries.filter(e => e.lane === 'hockey');
  const seasons = pro.length ? Math.floor(clubs.at(-1).end) - Math.floor(pro[0].start) : 0;
  labels['Handover text'] = labels['Handover text'].replace('{seasons}', seasons).replace('{games}', sum('games')).replace('{points}', sum('points'));
}

export function parseContent(cvMd, siteMd) {
  const labels = parseLabels(siteMd);
  const cv = fillDates(parseCv(cvMd), labels);
  fillTotals(cv, labels);
  return { cv, labels };
}

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// The plain CV and page labels, written into the HTML so they work without JavaScript.
export function renderPage(html, cv, labels) {
  const list = LANES.map(l => {
    const items = cv.entries.filter(e => e.lane === l.toLowerCase()).reverse();
    return `<section class="${l.toLowerCase()}"><h3>${esc(labels[l])}</h3><ol>${items.map(e =>
      `<li><p class="when">${esc(e.when)}</p><h4>${esc(e.title)}</h4><p class="org">${esc(e.org)}${e.confirm ? ` <span class="tag">${esc(labels['Confirm tag'])}</span>` : ''}</p>${e.stats ? `<p class="stats">${esc(e.stats.text)}</p>` : ''}${e.text ? `<p>${esc(e.text)}</p>` : ''}${e.milestone ? `<p class="milestone">${esc(labels.Milestone)}: ${esc(e.milestone.text)}</p>` : ''}</li>`).join('')}</ol></section>`;
  }).join('');
  const draft = cv.entries.some(e => e.confirm) ? `<p class="draft">${esc(labels['Draft note'])}</p>` : '';
  return html.replace(/\{\{(.+?)\}\}/g, (_, key) => {
    if (key === 'cv') return list;
    if (key === 'draft') return draft;
    const v = { name: cv.name, intro: cv.intro }[key] ?? labels[key];
    if (v === undefined) throw new Error(`site.md: the label "${key}" is missing.`);
    return esc(v);
  });
}
