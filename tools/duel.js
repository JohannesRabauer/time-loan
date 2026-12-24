// node tools/duel.js: how rounds between two bots go.
import { play, median } from './bots.js';
for (const [a, b] of [['casual', 'casual'], ['strong', 'casual'], ['strong', 'strong'], ['beginner', 'beginner']]) for (const arena of ['portrait', 'landscape']) {
  const len = [], wins = [0, 0], c = { throw: 0, hit: 0, merge: 0, hurt: 0, miss: 0, overdue: 0, round: 0 };
  for (let s = 1; s <= 8; s++) {
    let from = 0;
    const g = play([a, b], s * 7, { mode: 'duel', arena, max: 400, watch: (q) => { for (const e of q.events) { if (e.type === 'pay') { c[e.why]++; } else if (e.type in c) c[e.type]++; if (e.type === 'round') { len.push(q.t - from); from = q.t; } } } });
    if (g.phase === 'over') wins[g.winner]++;
  }
  console.log(a, b, arena, 'wins', wins.join(':'), 'round', median(len).toFixed(0) + 's', Math.min(...len).toFixed(0), Math.max(...len).toFixed(0), JSON.stringify(c));
}
