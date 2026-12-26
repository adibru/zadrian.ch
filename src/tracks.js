// Which entries run at a given date. Dates are decimal years: 2020.5 is July 2020.
export const LANES = ['hockey', 'school', 'work'];

export const now = (d = new Date()) => d.getFullYear() + (d.getMonth() + d.getDate() / 31) / 12;

export const activeAt = (entries, t) => entries.filter(e => t >= e.start - 1e-6 && (e.end === null || t < e.end - 1e-6));

export function laneState(entries, lane, t) {
  const mine = entries.filter(e => e.lane === lane), active = activeAt(mine, t).sort((a, b) => b.main - a.main || b.start - a.start);
  if (active.length) return { active };
  if (mine.every(e => e.start > t)) return { active, state: 'Not started' };
  return { active, state: mine.some(e => e.start > t) ? 'Paused' : 'Finished' };
}

// The date on which the main track leaves the ice.
export const handover = entries => Math.min(...entries.filter(e => e.main && e.lane !== 'hockey').map(e => e.start));
export const iceEnd = entries => Math.max(...entries.filter(e => e.lane === 'hockey').map(e => e.end));
