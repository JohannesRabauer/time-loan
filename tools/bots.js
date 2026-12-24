// Bots of different skill. They only see what a player sees, with a reaction delay and sloppy hands.
import { createGame, step, rng, chooseTerm, overtime, enough, dueOf, lastMoment, radiusOf, TICK } from '../public/js/rules.js';
import { DEF } from '../public/js/content.js';

const DIRS = [[0, 0]];
for (let i = 0; i < 12; i++) DIRS.push([Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)]);

// delay: seconds between decisions. look: seconds of foresight. noise: how often a decision is random.
export const SKILL = {
  beginner: { delay: 0.42, look: 0.35, noise: 0.3, hold: 'random' },
  dodger: { delay: 0.1, look: 0.8, noise: 0.02, hold: 'never' },
  tapper: { delay: 0.1, look: 0.8, noise: 0.02, hold: 'tap' },
  casual: { delay: 0.24, look: 0.55, noise: 0.12, hold: 'enough' },
  strong: { delay: 0.09, look: 0.85, noise: 0.01, hold: 'late' },
};

/** Knows nothing, moves like a beginner and does only what the pulsing picture shows, half a second late. */
function newcomer(seed) {
  const walk = makeBot('beginner', seed); let want = false, since = 0, hold = false, was = null;
  return (g, press) => {
    const now = Date.now() / 1000; if (press !== was) { was = press; since = now; }
    if (press === 'down') want = true; else if (press === 'up') want = false;
    if (now - since > 0.5) hold = want; if (!press && !g.players[0].hold) hold = false;
    const b = walk(g); return g.lesson ? { x: 0, y: 0, hold } : { x: b.x * 0.6, y: b.y * 0.6, hold };
  };
}
export function makeBot(name, seed = 1, i = 0) {
  if (name === 'newcomer') return newcomer(seed);
  const s = SKILL[name], r = rng(seed * 97 + i);
  let next = 0, out = { x: 0, y: 0, hold: false }, holdUntil = 0, rest = 1.5;
  return (g) => {
    const p = g.players[i];
    if (g.t < next) return out;
    next = g.t + s.delay * (0.7 + 0.6 * r());
    let dir = DIRS[Math.floor(r() * DIRS.length)];
    if (r() > s.noise) {
      let best = -Infinity;
      for (const d of DIRS) {
        const v = value(g, p, d, s);
        if (v > best) { best = v; dir = d; }
      }
    }
    let hold = out.hold;
    if (s.hold === 'random') {
      if (g.t > holdUntil) { hold = !hold; holdUntil = g.t + (hold ? 0.5 + 1.7 * r() : 1.2 + 2.8 * r()); }
    } else if (s.hold === 'never') hold = false;
    else if (p.gift || p.pay > 0) hold = false;
    else if (!p.hold) {
      const foes = g.ents.filter((e) => (e.foe && !(e.age > 1e6)) || e.type === 'egg').length;
      hold = g.t > rest && (foes > 0 || (g.mode === 'duel' && r() < 0.5));
    } else {
      const lock = p.lock && !p.lock.rival && p.lock.type ? p.lock : null;
      const left = dueOf(g, p) - p.t;
      if (s.hold === 'tap') hold = p.t < 0.25;
      else if (s.hold === 'enough') { if (lock && enough(lock, p.years) && p.t > 0.7 || left < 0.45) hold = false; } else {
        const R = radiusOf(p.years);
        const near = lock ? g.ents.filter((e) => e.foe && Math.hypot(e.x - lock.x, e.y - lock.y) < R).length : 0;
        if (left < lastMoment(g) - 0.04 && (p.lock || left < 0.12)) hold = false;
        else if (lock && enough(lock, p.years) && near >= 4) hold = false;
      }
      if (!hold) rest = g.t + (s.hold === 'late' ? 0.4 : 0.8);
    }
    out = { x: dir[0], y: dir[1], hold };
    return out;
  };
}

function value(g, p, d, s) {
  const sp = 220, slow = p.hold ? 0.35 : p.pay > 0 ? 2 : 1;
  let v = 0;
  for (const t of [0.12, 0.3, s.look * 0.6, s.look]) {
    const x = Math.min(g.w - 12, Math.max(12, p.x + d[0] * sp * Math.min(t, 0.35))), y = Math.min(g.h - 12, Math.max(12, p.y + d[1] * sp * Math.min(t, 0.35)));
    for (const b of g.bullets) {
      if (b.kind === 'ours') continue;
      const q = Math.hypot(b.x + b.vx * t * slow - x, b.y + b.vy * t * slow - y);
      if (q < 34) v -= (34 - q) * (q < 15 ? 4 : 0.6);
    }
    for (const e of g.ents) {
      if (e.type === 'tree' && s.look > 0.6 && Math.hypot(e.x - x, e.y - y) < e.r) v += 1.5;
      if (!e.foe) continue;
      const q = Math.hypot(e.x + (e.vx || 0) * t * slow - x, e.y + (e.vy || 0) * t * slow - y) - e.r;
      if (q < 45) v -= (45 - q) * (q < 12 ? 4 : 0.6);
      if ((e.type === 'notary' || e.type === 'cuckoo') && e.wind > 0.2) {
        const rx = x - e.x, ry = y - e.y, side = Math.abs(rx * Math.sin(e.a) - ry * Math.cos(e.a)), ahead = rx * Math.cos(e.a) + ry * Math.sin(e.a);
        if (ahead > 0 && side < 24) v -= (24 - side) * 2;
      }
    }
    for (const b of g.balls) if (b.by !== p.i && b.by !== undefined) { const q = Math.hypot(b.x + Math.cos(b.a) * b.v * t - x, b.y + Math.sin(b.a) * b.v * t - y); if (q < 50) v -= (50 - q) * 2; }
  }
  const hy = g.mode === 'duel' ? p.y : g.h * 0.66;
  v -= Math.abs(p.x + d[0] * 30 - g.w / 2) / g.w * 9 + Math.abs(p.y + d[1] * 30 - hy) / g.h * 9;
  return v;
}

/** Plays one run. Returns the game. */
export function play(name, seed, { max = 900, ...opts } = {}) {
  const g = createGame({ seed, ...opts });
  const names = [].concat(name), bots = names.map((n, i) => makeBot(n, seed, i)), r = rng(seed + 5);
  g.log = [];
  while (g.phase !== 'over' && g.t < max) {
    if (g.phase === 'draft') chooseTerm(g, Math.floor(r() * g.offers.length));
    else if (g.phase === 'won') overtime(g);
    step(g, bots.map((b) => b(g)));
    if (opts.watch) opts.watch(g);
  }
  return g;
}
export const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
export { TICK, DEF };
