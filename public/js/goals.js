// Goals teach better play one by one. Reaching them unlocks terms and accounts, which change how you play.
import { BASE_TERMS } from './content.js';
const s = (k) => (g) => g.stats[k];
const at = (place) => (g) => (g.place === place ? g.floor : 0);
export const GOALS = [
  { id: 'tree', to: 2, of: s('trees') }, // the opening throw grows the first one
  { id: 'three', to: 3, of: s('most'), after: 1 },
  { id: 'late', to: 1, of: s('late') },
  { id: 'floor2', to: 2, of: (g) => g.floor },
  { id: 'wall', to: 1, of: s('walls') },
  { id: 'dust', to: 10, of: s('mostDust') },
  { id: 'hundred', to: 100, of: s('best') },
  { id: 'fossil', to: 1, of: s('eggs') },
  { id: 'five', to: 5, of: s('most') },
  { id: 'pay', to: 1, of: s('payClean') },
  { id: 'tower', to: 1, of: s('bosses') },
  { id: 'ratingA', to: 4, of: s('rating') },
  { id: 'clean', to: 2, of: s('cleanFloors') },
  { id: 'retire', to: 2, of: s('retired') },
  { id: 'late5', to: 5, of: s('late') },
  { id: 'dreh', to: 4, of: at('dreh') },
  { id: 'tresor', to: 4, of: at('tresor') },
  { id: 'boerse', to: 4, of: at('boerse') },
  { id: 'tennis', to: 1, of: s('tennis') },
  { id: 'win', to: 1, of: (g) => (g.won ? 1 : 0) },
  { id: 'over', to: 10, of: (g) => g.floor },
];
export const UNLOCKS = [
  { at: 1, term: 'parts' }, { at: 2, term: 'second' }, { at: 3, account: 'dispo' }, { at: 4, term: 'inkasso' }, { at: 5, term: 'garden' },
  { at: 6, account: 'spar' }, { at: 7, place: 'dreh' }, { at: 8, term: 'sprint' }, { at: 9, place: 'tresor' }, { at: 10, term: 'switch' }, { at: 11, place: 'boerse' }, { at: 12, account: 'zocker' },
];
/** Ids of goals newly reached in this run. The opening gift does not count. */
export function reached(g, done) {
  if (g.mode !== 'solo' || !g.stats.own) return [];
  return GOALS.filter((x) => !done.includes(x.id) && x.of(g) >= x.to).map((x) => x.id);
}
export const poolFor = (n) => [...BASE_TERMS, ...UNLOCKS.filter((u) => u.term && u.at <= n).map((u) => u.term)];
export const accountOpen = (id, n) => id === 'giro' || UNLOCKS.some((u) => u.account === id && u.at <= n);
export const placeOpen = (id, n) => id === 'haupt' || UNLOCKS.some((u) => u.place === id && u.at <= n);
/** Which of your records a run counts for. The main branch keeps the old names. */
export const recordKey = (account, place) => (place === 'haupt' ? account : `${account}@${place}`);
export const nextGoals = (done, n = 3) => GOALS.filter((x) => !done.includes(x.id)).slice(0, n);
/** The unreached goal this run came closest to, if it was really close. */
export function nearest(g, done) {
  let best = null, f = 0.59;
  for (const x of GOALS) {
    if (done.includes(x.id) || x.to < 3) continue;
    const v = x.of(g) / x.to;
    if (v < 1 && v > f) { f = v; best = { id: x.id, a: Math.floor(x.of(g)), b: x.to }; }
  }
  return best;
}
export function dailySetup(date, accounts, terms, places = ['haupt']) {
  const seed = Number(date.replace(/-/g, ''));
  const day = Math.floor(Date.parse(date + 'T00:00:00Z') / 864e5);
  return { seed, account: accounts[day % accounts.length], term: terms[(day * 5) % terms.length], place: places[(day + Math.floor(day / 4)) % places.length] };
}
