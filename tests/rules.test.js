import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, chooseTerm, overtime, yearsAt, dueOf, isLate, enough, ownerAt, planFloor, TICK, SMALL } from '../public/js/rules.js';
import { DEF, TERM_IDS, FLOORS } from '../public/js/content.js';

const idle = { x: 0, y: 0, hold: false }, hold = { x: 0, y: 0, hold: true };
/** An empty arena with only the things a test puts there. */
function lab(things = [], opts = {}) {
  const g = createGame({ seed: 3, ...opts });
  g.waves = [['clerk']]; g.wave = 0; g.waveT = -1e9;
  g.ents = []; g.bullets = []; g.arrivals = [];
  for (const p of g.players) { p.gift = 0; p.hold = false; p.t = 0; p.years = 0; p.inv = 0; p.wait = false; }
  for (const [type, x, y, o] of things) g.ents.push({ id: 900 + g.ents.length, type, x, y, vx: 0, vy: 0, r: DEF[type].r, age: 0, born: -9, tx: x, ty: y, move: 99, a: 0, n: 0, wind: 0, fire: 99, mt: 99, hits: 9, foe: !DEF[type].prop, hatch: 99, hp: DEF[type].hp, max: DEF[type].hp, mode: DEF[type].boss ? 'rest' : undefined, ...o });
  return g;
}
const run = (g, secs, inp = idle, seen = []) => { for (let i = 0; i < Math.round(secs / TICK); i++) { step(g, [].concat(inp)); seen.push(...g.events); } return seen; };
const loan = (g, secs) => { const a = run(g, secs, hold); return run(g, 1.2, idle, a); };
const types = (g) => g.ents.map((e) => e.type).sort().join();

test('the opening throw always hits, even when nobody touches anything', () => {
  for (const arena of ['portrait', 'landscape']) for (let seed = 1; seed < 20; seed++) {
    const g = createGame({ seed, arena }), seen = run(g, 4);
    const b = seen.find((e) => e.type === 'blast');
    assert.ok(b && b.things >= 4 && b.dust >= 5, `${arena} ${seed}`);
    assert.ok(g.ents.some((e) => e.type === 'tree'));
  }
});
test('the opening throw hits however the player fidgets', () => {
  for (let k = 0; k < 8; k++) {
    const g = createGame({ seed: k }), a = k * Math.PI / 4, seen = [];
    for (let i = 0; i < 480; i++) { step(g, [{ x: Math.cos(a), y: Math.sin(a), hold: i % 60 > 30 }]); seen.push(...g.events); }
    assert.ok(seen.find((e) => e.type === 'blast').things >= 3);
  }
});
test('borrowing slows the world, and debt grows faster and faster', () => {
  const g = lab(); g.bullets.push({ id: 1, x: 20, y: 20, vx: 100, vy: 0, r: 5, kind: 'coin' });
  run(g, 0.5, hold); const x = g.bullets[0].x; run(g, 0.5, hold);
  assert.ok(g.bullets[0].x - x < 14);
  const p = g.players[0], y = [0.5, 1, 1.5, 2].map((t) => yearsAt(g, p, t));
  assert.ok(y[1] - y[0] < y[2] - y[1] && y[2] - y[1] < y[3] - y[2]);
});
test('holding past payday means paying in fast-forward, without borrowing meanwhile', () => {
  const g = lab([['clerk', 200, 200]]), seen = run(g, dueOf(g, g.players[0]) + 0.3, hold);
  assert.ok(seen.some((e) => e.type === 'overdue') && g.players[0].pay > 2);
  assert.ok(g.players[0].rate > 1.8 && !g.players[0].hold);
  run(g, 4); assert.equal(g.players[0].pay, 0); assert.ok(Math.abs(g.players[0].rate - 1) < 0.05);
});
test('a throw that hits nothing has to be paid by yourself', () => {
  const seen = loan(lab(), 1); assert.ok(seen.some((e) => e.type === 'miss')); assert.ok(seen.some((e) => e.type === 'pay' && e.why === 'miss'));
});
test('the last moment gives half as much again', () => {
  const g = lab([['clerk', 200, 200]]), p = g.players[0];
  run(g, dueOf(g, p) - 0.15, hold); assert.ok(isLate(g, p)); const y = p.years;
  step(g, [idle]); assert.ok(g.events.some((e) => e.type === 'late')); assert.ok(Math.abs(g.events.find((e) => e.type === 'throw').years - y * 1.5) < 3);
});
test('tiny loans cost a waiting fee, proper ones do not', () => {
  const g = lab([['safe', 200, 200]]); run(g, 0.2, hold); step(g, [idle]); assert.ok(g.players[0].fee > 0.5);
  run(g, 0.3, hold); assert.ok(!g.players[0].hold);
  const h = lab([['safe', 200, 200]]); run(h, 1, hold); assert.ok(h.players[0].years > SMALL); step(h, [idle]); assert.equal(h.players[0].fee, 0);
});
test('everyone ages in their own way', () => {
  const after = (type, secs) => { const g = lab([[type, 200, 200]]); loan(g, secs); return types(g); };
  assert.equal(after('clerk', 0.9), ''); assert.equal(after('seed', 0.9), 'tree'); assert.equal(after('safe', 1.4), 'wall');
  assert.equal(after('glass', 1), 'mini,mini'); assert.equal(after('glass', 2.1), '');
  assert.equal(after('egg', 0.8), 'cuckoo'); assert.equal(after('egg', 1.8), '');
  const g = lab([['tree', 200, 200], ['clerk', 210, 210]]); loan(g, 1.2); assert.equal(types(g), 'seed,seed');
  const w = lab([['wall', 200, 200]]); loan(w, 1.4); assert.equal(w.stats.walls, 1);
});
test('the preview tells the truth about how much is enough', () => {
  assert.ok(!enough({ type: 'egg', age: 0 }, 39) && enough({ type: 'egg', age: 0 }, 40)); assert.ok(enough({ type: 'safe', age: 10 }, 15));
});
test('trees and rusted safes stop coins, sand slows them', () => {
  const g = lab([['tree', 200, 300, { r: 30 }]]); g.bullets.push({ id: 1, x: 200, y: 240, vx: 0, vy: 120, r: 5, kind: 'coin' }); run(g, 1); assert.equal(g.bullets.length, 0); assert.equal(g.ents[0].hits, 8);
  const h = lab(); h.zones.push({ x: 60, y: 60, r: 50, t: 9 }); h.bullets.push({ id: 1, x: 40, y: 60, vx: 50, vy: 0, r: 5, kind: 'coin' }); run(h, 1); assert.ok(h.bullets[0].x < 62);
});
test('the director’s debt can be sent back, and hits hard if it reaches you', () => {
  const ball = (g) => g.balls.push({ id: 77, by: 'boss', x: 200, y: 330, a: Math.PI / 2, v: 165, years: 80, r: 14, dust: 0 });
  const g = lab([['director', 200, 150]]); run(g, 0.5, hold); ball(g); const hp = g.ents[0].hp; run(g, 0.05, hold); run(g, 1.5);
  assert.equal(g.stats.tennis, 1); assert.ok(hp - g.ents[0].hp > 120);
  const h = lab([['director', 200, 150]]); ball(h); run(h, 1.2); assert.ok(h.players[0].pay > 0); assert.equal(h.players[0].lives, 3);
});
test('restorers make trees and walls young again', () => { const g = lab([['wall', 200, 200], ['restorer', 200, 250]]); run(g, 4); assert.ok(types(g).includes('safe')); });
test('duel: time belongs to the nearest player, both can borrow at once', () => {
  const g = lab([], { mode: 'duel' }), [a, b] = g.players;
  assert.equal(ownerAt(g, a.x, a.y), a); assert.equal(ownerAt(g, b.x, b.y), b);
  run(g, 0.5, [hold, idle]); assert.ok(a.rate < 0.4 && b.rate > 0.95);
  run(g, 0.4, [hold, hold]); assert.ok(a.rate < 0.4 && b.rate < 0.4);
});
test('duel: a hit makes only the rival pay', () => {
  const g = lab([], { mode: 'duel' }); run(g, 1.2, [hold, idle]); const seen = run(g, 1.6, [idle, idle]);
  assert.ok(seen.some((e) => e.type === 'pay' && e.p === 1 && e.why === 'hit')); assert.ok(!seen.some((e) => e.type === 'pay' && e.p === 0));
});
test('duel: debts that meet add up and fly at whoever owed less', () => {
  const g = lab([], { mode: 'duel' }); run(g, 0.4, [hold, idle]); run(g, 1, [hold, hold]);
  const seen = run(g, 2, [idle, idle]); const m = seen.find((e) => e.type === 'merge');
  assert.ok(m); assert.ok(seen.some((e) => e.type === 'pay' && e.p === 1 && e.why === 'hit'));
});
test('duel ends after two won rounds', () => {
  const g = createGame({ mode: 'duel', seed: 2 }); let n = 0;
  for (let i = 0; i < 6000 && g.phase !== 'over'; i++) { step(g, []); if (g.phase === 'play' && i % 100 === 99) { g.players[1].dead = true; n++; } }
  assert.equal(g.winner, 0); assert.equal(g.players[0].wins, 2);
});
test('every floor clears into a choice of three different terms, the last one into victory and overtime', () => {
  for (let f = 1; f <= FLOORS.length; f++) {
    const g = createGame({ seed: 9, floor: f, pool: TERM_IDS }); run(g, 3.2); g.wave = g.waves.length; g.ents = []; g.arrivals = []; g.bullets = []; run(g, 1.2);
    if (f === FLOORS.length) { assert.equal(g.phase, 'won'); overtime(g); }
    assert.equal(g.phase, 'draft'); assert.equal(new Set(g.offers).size, 3); const id = g.offers[1];
    assert.ok(chooseTerm(g, 1)); assert.equal(g.floor, f + 1); assert.equal(g.terms[id], 1); assert.ok(f < 6 || g.mutator);
  }
});
test('every opponent is introduced and announced before it arrives', () => {
  for (let f = 1; f <= 9; f++) {
    const g = createGame({ seed: 4, floor: f }); let before = new Set();
    for (let i = 0; i < 60 / TICK && g.phase === 'play'; i++) {
      g.players[0].inv = 9; step(g, [idle]);
      for (const e of g.ents) if (e.foe && g.t - e.born < TICK * 0.5 && !e.gift && !['mini', 'cuckoo'].includes(e.type)) assert.ok(before.has(e.type), `${e.type} on floor ${f}`);
      before = new Set(g.arrivals.map((a) => a.type));
    }
  }
});
test('same seed and same input give the same run, waves do not depend on play', () => {
  const go = () => { const g = createGame({ seed: 11 }); for (let i = 0; i < 6000; i++) step(g, [{ x: Math.sin(i / 50), y: Math.cos(i / 70), hold: i % 300 > 140 }]); return JSON.stringify([g.t, g.score, g.players[0].x, g.bullets, g.ents.length]); };
  assert.equal(go(), go());
  const a = createGame({ seed: 5 }), b = createGame({ seed: 5 }); run(b, 5); a.floor = b.floor = 8; planFloor(a); planFloor(b); assert.deepEqual(a.waves, b.waves);
});
test('all terms work together without breaking the run', () => {
  const g = createGame({ seed: 8, floor: 5, terms: Object.fromEntries(TERM_IDS.map((t) => [t, 1])) });
  for (let i = 0; i < 40 / TICK && g.phase === 'play'; i++) { g.players[0].inv = 1; step(g, [{ x: Math.sin(i / 60), y: Math.cos(i / 45), hold: i % 260 > 90 }]); }
  assert.ok(Number.isFinite(g.score) && g.score > 0); assert.ok(g.ents.every((e) => Number.isFinite(e.x)));
});

test('first lesson: the world waits, too short a hold does no harm, a longer one hits', () => {
  const g = createGame({ seed: 5, lesson: true }), hold = (h, n) => { for (let i = 0; i < n; i++) step(g, [{ x: 0, y: 0, hold: h }]); };
  hold(false, 240); assert.ok(g.lesson && g.ents.filter((e) => e.gift).length === 3 && g.players[0].lives === 3);
  hold(true, 40); hold(false, 60); assert.ok(g.lesson, 'let go too early: try again'); assert.equal(g.balls.length, 0); assert.equal(g.stats.misses, 0);
  hold(true, 400); assert.ok(g.players[0].hold, 'holding on is never overdue here'); hold(false, 90);
  assert.ok(!g.lesson); assert.equal(g.ents.filter((e) => e.gift).length, 0); assert.equal(g.stats.hits, 1);
});
test('first lesson: whoever does nothing is shown how it goes', () => { const g = createGame({ seed: 5, lesson: true }); for (let i = 0; i < 14 / TICK; i++) step(g); assert.ok(!g.lesson && g.stats.hits === 1); });
test('branches: curves, rebounds, boom and slump', () => {
  const run = (place, see) => { const g = createGame({ seed: 9, place, demo: true, floor: 2 }); for (let i = 0; i < 30 / TICK && g.phase === 'play'; i++) { step(g); see(g); } return g; };
  let turned = false; const seen = new Map(); run('dreh', (g) => { for (const b of g.bullets) { const a = Math.atan2(b.vy, b.vx); if (seen.has(b.id) && Math.abs(a - seen.get(b.id)) > 1e-4) turned = true; seen.set(b.id, a); } }); assert.ok(turned);
  let clang = 0; run('tresor', (g) => { clang += g.events.filter((e) => e.type === 'clang').length; }); assert.ok(clang > 3);
  const m = []; run('boerse', (g) => { for (const e of g.events) if (e.type === 'market') m.push(e.up); }); assert.ok(m.length >= 3 && m[0] !== m[1]);
});
