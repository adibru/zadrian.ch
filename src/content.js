// Turns content/*.md into data. Runs at build time and in the tests, never in the browser.
const LANES = ['Hockey', 'School', 'Work'];
const FIELDS = ['Organisation', 'Dates', 'Shown as', 'Main track', 'Sign', 'Logo', 'Milestone', 'Trophy', 'Milestone number', 'Number', 'Detail', 'Story', 'Board', 'Stop', 'Stop logo', 'Stop colours', 'Stop number', 'Games', 'Playoffs', 'Relegation', 'Figures', 'Colours', 'Colour', 'Scenery', 'Carries', 'To confirm'];
const SCENERY = ['none', 'school', 'campus', 'factory', 'containers', 'team', 'towers'];

const BAGS = ['backpack', 'shoulder bag'];
const DETAILS = ['planes', 'mountains', 'gotthard tunnel', 'customer project', 'platform', 'AI workloads', 'bee', 'full terrace', 'empty stands', 'masks', 'tower PC', 'laptop', 'home office'];
const ROUNDS = ['Games', 'Playoffs', 'Relegation'];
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
      entry = { lane, title: line.slice(4), text: '', where, f: { stops: [], details: [], story: [], board: [], rounds: [] } };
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
      // A club can have several stops. The logo and colours belong to the stop above them.
      if (ROUNDS.includes(kv[0])) entry.f.rounds.push(kv);
      else if (kv[0] === 'Board') entry.f.board.push(kv[1]);
      else if (kv[0] === 'Story') entry.f.story.push(kv[1]);
      else if (kv[0] === 'Detail') entry.f.details.push(kv[1]);
      else if (kv[0] === 'Stop') entry.f.stops.push({ Stop: kv[1] });
      else if (kv[0].startsWith('Stop ')) {
        if (!entry.f.stops.length) throw new Error(`${where}: "${kv[0]}" needs a "Stop" above it.`);
        entry.f.stops.at(-1)[kv[0]] = kv[1];
      } else entry.f[kv[0]] = kv[1];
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
    if (f.Figures && f.Figures !== 'hidden') throw new Error(`${at}: "Figures" can only be "hidden".`);
    const rounds = f.rounds.map(([round, x]) => {
      const m = x.match(/^(.+?), ((\d+) games?, (\d+) goals?, (\d+) assists?)$/);
      if (!m) throw new Error(`${at}: write "${round}" as "Swiss League, 90 games, 26 goals, 40 assists".`);
      return { round, league: m[1], games: +m[3], goals: +m[4], assists: +m[5], points: +m[4] + +m[5] };
    });
    const colours = f.Colours?.split(/\s+/) ?? null;
    if (lane === 'hockey' && !(colours?.length === 2 && colours.every(c => COLOUR.test(c)))) throw new Error(`${at}: "Colours" needs two values like #24509c #ffffff.`);
    if (f.Colour && !COLOUR.test(f.Colour)) throw new Error(`${at}: "Colour" needs a value like #1e5a96.`);
    if (f.Carries && !BAGS.includes(f.Carries)) throw new Error(`${at}: unknown bag "${f.Carries}". Use ${BAGS.join(' or ')}.`);
    const during = (t, name) => { if (t < start || (end !== null && t > end)) throw new Error(`${at}: "${name}" lies outside "Dates".`); return t; };
    if ([f.Number, f['Milestone number'], ...f.stops.map(x => x['Stop number'])].some(n => n && !/^\d{1,2}$/.test(n))) throw new Error(`${at}: "Number" is a jersey number from 0 to 99.`);
    const details = f.details.map(x => {
      const m = x.match(/^(\S+), (.+)$/);
      if (!m || !DETAILS.includes(m[2])) throw new Error(`${at}: write "Detail" as "2018-11, planes". Use ${DETAILS.join(', ')}.`);
      return { t: during(month(m[1], at), 'Detail'), kind: m[2] };
    });
    const story = f.story.map(x => {
      const m = x.match(/^(\S+), (.+)$/);
      if (!m) throw new Error(`${at}: write "Story" as "2022-11, What happened".`);
      return { t: during(month(m[1], at), 'Story'), text: m[2] };
    });
    const boards = f.board.map(x => {
      const m = x.match(/^(\S+), ([\w-]+)$/);
      if (!m) throw new Error(`${at}: write "Board" as "2026-12, name-of-a-logo".`);
      return { t: during(month(m[1], at), 'Board'), logo: m[2] };
    });
    if (f['Milestone number'] && !f.Milestone) throw new Error(`${at}: "Milestone number" needs a "Milestone".`);
    let milestone = null;
    if (f.Milestone) {
      const m = f.Milestone.match(/^(\S+), (.+)$/);
      if (!m) throw new Error(`${at}: write "Milestone" as "2023-07, What was reached".`);
      if (!TROPHIES.includes(f.Trophy)) throw new Error(`${at}: "Milestone" needs a "Trophy". Use ${TROPHIES.join(', ')}.`);
      milestone = { t: during(month(m[1], at), 'Milestone'), text: m[2], trophy: f.Trophy, number: f['Milestone number'] ?? null };
    }
    const stops = f.stops.map(x => {
      const m = x.Stop.match(/^(\S+) to (\S+), ([^,]+), (.+)$/);
      if (!m) throw new Error(`${at}: write "Stop" as "2019-11 to 2020-04, SIGN, What happened".`);
      const pair = x['Stop colours']?.split(/\s+/) ?? null;
      if (pair && !(pair.length === 2 && pair.every(c => COLOUR.test(c)))) throw new Error(`${at}: "Stop colours" needs two values like #24509c #ffffff.`);
      return { start: during(month(m[1], at), 'Stop'), end: during(month(m[2], at, true), 'Stop'), sign: m[3], text: m[4], logo: x['Stop logo'] ?? null, colours: pair, number: x['Stop number'] ?? null };
    });
    return {
      milestone, stops, details, story, boards, number: f.Number ?? null, carries: f.Carries ?? null, logo: f.Logo ?? null, colour: f.Colour ?? null,
      lane, title, text, start, end, scenery, colours,
      rounds, hidden: f.Figures === 'hidden',
      org: f.Organisation, when: f['Shown as'] ?? null, sign: f.Sign,
      main: f['Main track'] === 'yes', confirm: f['To confirm'] ?? null,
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

// Totals are added up here, so the ice and the handover text cannot disagree with the clubs.
function fillTotals(cv, labels) {
  const leagues = new Map(), total = { games: 0, points: 0 };
  for (const e of cv.entries) {
    for (const r of e.rounds) {
      const l = leagues.get(r.league) ?? { league: r.league, games: 0, points: 0 };
      // A league is finished when the last club there is.
      leagues.set(r.league, l);
      l.end = e.end;
      for (const x of [l, total]) { x.games += r.games; x.points += r.points; }
    }
    // A club shows one line for the league named first, playoffs included. The other leagues only count towards the totals.
    const own = e.hidden ? [] : e.rounds.filter(r => r.league === e.rounds[0].league);
    e.stats = own.length ? ['Game', 'Goal', 'Assist', 'Point'].map(k => {
      const n = own.reduce((sum, r) => sum + r[`${k.toLowerCase()}s`], 0);
      return `${n} ${labels[n === 1 ? k : `${k}s`]}`;
    }).join(', ') : null;
  }
  cv.leagues = [...leagues.values()];
  cv.total = total;
  labels['Handover text'] = labels['Handover text'].replace('{games}', total.games).replace('{points}', total.points);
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
  const line = (name, x) => `<li>${esc(name)}: ${x.games} ${esc(labels.Games)}, ${x.points} ${esc(labels.Points)}</li>`;
  const tally = cv.leagues.length ? `<h4>${esc(labels['Games by league'])}</h4><ul class="tally">${cv.leagues.map(l => line(l.league, l)).join('')}${line(labels.Total, cv.total)}</ul>` : '';
  const list = LANES.map(l => {
    const items = cv.entries.filter(e => e.lane === l.toLowerCase()).reverse();
    return `<section class="${l.toLowerCase()}"><h3>${esc(labels[l])}</h3>${l === 'Hockey' ? tally : ''}<ol>${items.map(e =>
      `<li><p class="when">${esc(e.when)}</p><h4>${esc(e.title)}</h4><p class="org">${esc(e.org)}${e.confirm ? ` <span class="tag">${esc(labels['Confirm tag'])}</span>` : ''}</p>${e.stats ? `<p class="stats">${esc(e.stats)}</p>` : ''}${e.text ? `<p>${esc(e.text)}</p>` : ''}${e.stops.map(x => `<p>${esc(x.text)}</p>`).join('')}${e.milestone ? `<p class="milestone">${esc(labels.Milestone)}: ${esc(e.milestone.text)}</p>` : ''}</li>`).join('')}</ol></section>`;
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
