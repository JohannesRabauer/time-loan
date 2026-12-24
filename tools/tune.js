// node tools/tune.js [runs] [arena] [account]: what the bots make of the current numbers.
import { play, median, SKILL } from './bots.js';
const n = Number(process.argv[2]) || 12, arena = process.argv[3] || 'portrait', account = process.argv[4] || 'giro', only = process.argv[5];
for (const name of only ? [only] : Object.keys(SKILL)) {
  const t0 = Date.now(), causes = {}, runs = [], first = [], floors = {};
  for (let s = 1; s <= n; s++) {
    let hit = null;
    const at = {};
    const g = play(name, s * 13, { arena, account, max: Number(process.argv[6]) || 600, watch: (q) => { for (const e of q.events) { if (e.type === 'blast' && e.hit && q.t > 4 && hit === null) hit = q.t; if (e.type === 'floor') at[e.floor] = q.t; } } });
    runs.push(g); if (hit) first.push(hit); causes[g.cause] = (causes[g.cause] || 0) + 1;
    for (const f in at) (floors[f] ||= []).push(at[f]);
  }
  const m = (f) => Math.round(median(runs.map(f)));
  console.log(`${name.padEnd(9)} ${m((g) => g.t)}s (${Math.round(Math.min(...runs.map((g) => g.t)))}-${Math.round(Math.max(...runs.map((g) => g.t)))}) floor ${m((g) => g.floor)} max ${Math.max(...runs.map((g) => g.floor))} won ${runs.filter((g) => g.won).length} score ${m((g) => g.score)} throws ${m((g) => g.stats.throws)} miss ${m((g) => g.stats.misses)} late ${m((g) => g.stats.late)} rating ${m((g) => g.stats.rating)} first ${first.length ? median(first).toFixed(1) : '-'}s`, JSON.stringify(causes), Object.entries(floors).map(([f, a]) => `${f}:${Math.round(median(a))}`).join(' '), `${Date.now() - t0}ms`);
}
