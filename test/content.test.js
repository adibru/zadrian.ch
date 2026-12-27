import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseContent, parseCv, renderPage } from '../src/content.js';
import { activeAt, handover, iceEnd, laneState } from '../src/tracks.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const { cv, labels } = parseContent(read('../content/cv.md'), read('../content/site.md'));
const entry = (extra = '') => `# N\n\n## Work\n\n### Job\n\n- Organisation: O\n- Dates: 2020-05 to 2020-06\n- Shown as: 2020\n- Sign: S\n${extra}`;

test('there is exactly one main track at every date', () => {
  for (let m = 0; m < 12 * 23; m++) {
    const t = 2003 + (7 + m + .5) / 12;
    assert.equal(activeAt(cv.entries, t).filter(e => e.main).length, 1, `at ${t}`);
  }
});

test('the ice ends before the main track moves to work', () => {
  assert.ok(iceEnd(cv.entries) <= handover(cv.entries) + 1e-6);
  assert.equal(laneState(cv.entries, 'hockey', 2021).state, 'Finished');
});

test('entries on the same track never overlap', () => {
  for (const a of cv.entries) for (const b of cv.entries)
    if (a !== b && a.lane === b.lane && a.start <= b.start)
      assert.ok(a.end !== null && a.end <= b.start + 1e-6, `${a.title} and ${b.title}`);
});

test('mistakes in the Markdown are named with their place', () => {
  assert.equal(parseCv(entry()).entries.length, 1);
  assert.throws(() => parseCv(entry('- Color: red\n')), /line 11.*unknown field/);
  assert.throws(() => parseCv(entry().replace('2020-06', 'June')), /Job.*not a date/);
  assert.throws(() => parseCv(entry().replace('2020-06', '2019-06')), /before the start/);
});

test('the page has every label and entry, escaped', () => {
  const html = renderPage(read('../index.html'), cv, labels);
  assert.doesNotMatch(html, /\{\{/);
  assert.match(html, /Marketing &amp; Business School/);
});

test('date text comes from Dates unless Shown as is set', () => {
  const when = title => cv.entries.find(e => e.title === title).when;
  assert.equal(when('Marketing Manager'), 'January 2017 to August 2019');
  assert.equal(when('Chief of Staff to the CTO of Security'), 'Since February 2026');
  assert.equal(when('HC Ajoie'), '2007 to 2009');
});

test('milestones and stops are read and checked', () => {
  assert.equal(cv.entries.filter(e => e.milestone).length, 3);
  assert.equal(cv.entries.flatMap(e => e.stops.map(x => x.sign)).join(), 'BÜLACH,WINTERTHUR,WINTERTHUR');
  assert.throws(() => parseCv(entry('- Milestone: 2020-05, Done\n')), /Trophy/);
  assert.throws(() => parseCv(entry('- Milestone: 2021-05, Done\n- Trophy: cap\n')), /outside/);
});

test('every logo named in the Markdown has a file', () => {
  const files = readdirSync(new URL('../content/logos/', import.meta.url)).map(f => f.replace(/\.\w+$/, ''));
  for (const e of cv.entries) for (const name of [e.logo, ...e.stops.map(x => x.logo)]) if (name) assert.ok(files.includes(name), name);
  for (const [, name] of `${labels.Layers},${labels['AI layers']}`.matchAll(/logo ([\w-]+)/g)) assert.ok(files.includes(name), name);
});

test('games are added up by league, playoffs included and juniors left out', () => {
  assert.equal(cv.entries.find(e => e.title === 'HC Thurgau').stats, '131 games, 30 goals, 65 assists, 95 points');
  assert.equal(cv.entries.find(e => e.title === 'Junior hockey').stats, null);
  // Career totals on Elite Prospects, regular season plus playoffs, relegation and qualification rounds
  const expected = { '1. Liga': [36, 40], 'National League': [181, 53], 'Swiss League': [379, 231], 'Cup and national team': [9, 2] };
  assert.deepEqual(Object.fromEntries(cv.leagues.map(l => [l.league, [l.games, l.points]])), expected);
  assert.deepEqual(cv.total, { games: 605, points: 326 });
  assert.match(labels['Handover text'], /605 games and 326 points/);
  assert.throws(() => parseCv(entry('- Playoffs: lots\n')), /write "Playoffs"/);
});

test('jersey numbers and details of the time are read and checked', () => {
  const club = extra => parseCv(entry(extra)).entries[0];
  assert.deepEqual(club('- Detail: 2020-05, masks\n- Detail: 2020-06, laptop\n').details.map(d => d.kind), ['masks', 'laptop']);
  assert.throws(() => club('- Detail: 2020-05, dragons\n'), /planes/);
  assert.throws(() => club('- Detail: 2021-05, masks\n'), /outside "Dates"/);
  assert.deepEqual(club('- Story: 2020-05, Something new, and big\n').story.map(s => s.text), ['Something new, and big']);
  assert.deepEqual(club('- Story: 2020-05\n').story.map(s => s.text), ['']);
  assert.throws(() => club('- Story: Something new\n'), /write "Story"/);
  assert.deepEqual(club('- Detail: 2020-05, customer project\n- Detail: 2020-06, platform\n- Detail: 2020-05, AI workloads\n- Detail: 2020-06, bee\n').details.map(d => d.kind), ['customer project', 'platform', 'AI workloads', 'bee']);
  assert.throws(() => club('- Number: 197\n'), /jersey number/);
  assert.throws(() => club('- Milestone number: 85\n'), /needs a "Milestone"/);
  assert.equal(cv.entries.find(e => e.title === 'EHC Kloten').number, '79');
  assert.equal(cv.entries.find(e => e.title === 'Junior hockey').number, null);
  assert.equal(cv.entries.find(e => e.title === 'HC Ambrì-Piotta').milestone.number, '85');
});
