import test from 'node:test';
import assert from 'node:assert/strict';
import { play, median } from '../tools/bots.js';
const runs = (bot, n, o) => Array.from({ length: n }, (_, i) => play(bot, 13 * (i + 1), o));
const mid = (r, f) => median(r.map(f));
test('a beginner lasts about 30 to 90 seconds and scores early', () => {
  let first = []; const r = runs('beginner', 15, { watch: (g) => { for (const e of g.events) if (e.type === 'blast' && e.hit && g.t > 4) first[g.seed] ??= g.t; } });
  const t = mid(r, (g) => g.t); assert.ok(t > 30 && t < 95, `${t}`); first = Object.values(first); assert.ok(median(first) < 12, `${median(first)}`);
});
test('never borrowing leads nowhere', () => { const r = runs('dodger', 6); assert.ok(r.every((g) => g.phase === 'over' && g.floor <= 2 && g.score < 2000)); });
test('tapping tiny loans is no way around the game', () => { const a = runs('tapper', 6), b = runs('casual', 6); assert.ok(a.every((g) => g.phase === 'over')); assert.ok(mid(a, (g) => g.score) * 5 < mid(b, (g) => g.score)); });
