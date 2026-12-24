import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from '../tools/bots.js';
const duels = (a, b, n, arena) => Array.from({ length: n }, (_, i) => play([a, b], 7 * (i + 1), { mode: 'duel', arena, max: 700 }));
test('the better player wins from either side', () => {
  for (const arena of ['portrait', 'landscape']) { assert.ok(duels('strong', 'beginner', 4, arena).every((g) => g.winner === 0)); assert.ok(duels('beginner', 'strong', 4, arena).every((g) => g.winner === 1)); }
});
test('equal players share the wins, and every duel ends', () => { const g = duels('casual', 'casual', 24, 'landscape'), w = g.filter((x) => x.winner === 0).length; assert.ok(g.every((x) => x.phase === 'over')); assert.ok(w >= 5 && w <= 19, `${w}`); });
