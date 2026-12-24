import test from 'node:test';
import assert from 'node:assert/strict';
import { play, median } from '../tools/bots.js';
const score = (r) => median(r.map((g) => g.score));
test('skill pays, the bank can be beaten, and nobody lasts forever', () => {
  const [a, b, c] = [['beginner', 7], ['casual', 7], ['strong', 5]].map(([n, k]) => Array.from({ length: k }, (_, i) => play(n, 13 * (i + 1), { max: 2400 })));
  assert.ok(score(a) * 4 < score(b), `${score(a)} ${score(b)}`); assert.ok(score(b) * 2 < score(c), `${score(b)} ${score(c)}`);
  assert.ok(c.some((g) => g.won)); assert.ok([...a, ...b, ...c].every((g) => g.phase === 'over'));
});
