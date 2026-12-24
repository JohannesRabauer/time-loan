// The rules of Time Loan. No DOM, no clock, no Math.random: same seed and same input give the same run.
import { DEF, ACCOUNTS, TERMS, FLOORS, LAST_FLOOR, MUTATORS, BASE_TERMS, PLACES } from './content.js';

export const TICK = 1 / 120;
export const ARENAS = { portrait: { w: 400, h: 640 }, landscape: { w: 720, h: 356 } };
/** Loans below this are not worth the bank's while: a fee is due and your rating does not rise. */
export const SMALL = 15, FEE = 0.9;
export const RATINGS = ['D', 'C', 'B', 'A', 'AA', 'AAA'];
export const MULT = [1, 1.5, 2, 3, 4, 5];
/** Lesson: held at least this long, the first throw counts. */
export const LESSON_OK = 0.9;
export const PLAYER_R = 7, SPEED = 235, FAST = 2.1, BALL_SPEED = 520;
const TAU = Math.PI * 2;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

// ---------- the loan ----------
const stack = (g, id) => g.terms[id] || 0;
export function dueOf(g, p) {
  return (p.acc.due + 0.6 * stack(g, 'grace')) * (g.mutator === 'short' ? 0.75 : 1) * Math.max(0.5, 1 - 0.04 * Math.max(0, g.floor - LAST_FLOOR));
}
/** Years of debt after holding for t seconds. Compound interest: slow at first, then frightening. */
export function yearsAt(g, p, t) {
  const k = p.acc.k * (1 + 0.17 * stack(g, 'compound')) * (p.boom || 1);
  const y = p.acc.base + 8 * (Math.exp(k * t) - 1);
  return y < 250 ? y : 250 + 60 * Math.log(1 + (y - 250) / 60); // even this bank has a ceiling
}
export const radiusOf = (years) => clamp(30 + 8.5 * Math.sqrt(years), 40, 165);
export const paySeconds = (years) => clamp(0.8 + years / 45, 1, 3.6);
export const lastMoment = (g) => 0.32 + 0.3 * stack(g, 'punctual');
export const isLate = (g, p) => p.hold && !p.gift && dueOf(g, p) - p.t <= lastMoment(g);
/** Is this much debt enough to finish the thing off? */
export function enough(e, years) {
  const d = DEF[e.type];
  if (!d) return true;
  if (d.boss) return years >= e.hp;
  if (e.type === 'egg') return years >= d.need;
  return years + (e.age || 0) >= d.need;
}

// ---------- setup ----------
function makePlayer(g, i, acc) {
  const portrait = g.h > g.w, duel = g.mode === 'duel';
  const x = !duel || portrait ? g.w / 2 : g.w * (i ? 0.85 : 0.15);
  const y = !duel ? g.h * (portrait ? 0.74 : 0.72) : portrait ? g.h * (i ? 0.15 : 0.85) : g.h / 2;
  const fx = duel && !portrait ? (i ? -1 : 1) : 0, fy = duel && !portrait ? 0 : i ? 1 : -1;
  return {
    i, acc, x, y, vx: 0, vy: 0, fx, fy, lives: acc.lives + stack(g, 'reserve'), maxLives: acc.lives + stack(g, 'reserve'),
    hold: false, t: 0, years: 0, gift: 0, wait: false, lock: null, caught: 0,
    pay: 0, payMax: 0, payClean: true, rate: 1, inv: 0, insure: 0, fee: 0, was: false, wins: 0, dead: false,
  };
}

export function createGame({ mode = 'solo', seed = 1, arena = 'portrait', account = 'giro', terms = {}, pool = BASE_TERMS, floor = 1, place = 'haupt', remix = false, lesson = false, demo = false } = {}) {
  const { w, h } = ARENAS[arena];
  const g = {
    mode, seed, arena, w, h, account, place, remix: remix || place !== 'haupt', lesson, demo, market: 0, marketT: 0, pool: [...pool], terms: { ...terms }, rand: rng(seed ^ 0x51ed), tick: 0, t: 0,
    phase: 'play', players: [], ents: [], bullets: [], balls: [], zones: [], arrivals: [], pending: [], events: [],
    id: 1, score: 0, rating: 0, credit: 0, idle: 0, floor, waves: [], wave: 0, waveT: 0, clearT: 0, seen: {}, mutator: null, offers: [],
    round: 1, roundT: 0, winner: null, cause: null, won: false, hurtOnFloor: false,
    stats: { years: 0, throws: 0, hits: 0, late: 0, misses: 0, best: 0, most: 0, dust: 0, mostDust: 0, trees: 0, eggs: 0, walls: 0, payClean: 0, bosses: 0, tennis: 0, cleanFloors: 0, rating: 0, longest: 0, retired: 0 },
  };
  if (mode === 'duel') { g.players = [makePlayer(g, 0, ACCOUNTS.duel), makePlayer(g, 1, ACCOUNTS.duel)]; startRound(g); } else {
    g.players = [makePlayer(g, 0, ACCOUNTS[account])];
    planFloor(g);
    welcome(g);
  }
  return g;
}

/** Every run starts with a loan that is ready to throw at a crowd. */
function welcome(g) {
  const p = g.players[0], cx = g.w / 2, cy = g.h * (g.h > g.w ? 0.32 : 0.27);
  for (const [dx, dy] of [[-38, -14], [36, -20], [0, 22]]) add(g, 'clerk', cx + dx, cy + dy, { fire: 9, gift: true });
  add(g, 'seed', cx + 58, cy + 34);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.14 + 0.09 * i), r = 62;
    shoot(g, cx + Math.cos(a) * r, cy + 8 + Math.sin(a) * r, Math.PI / 2 + (i - 4) * 0.05, 62);
  }
  if (g.lesson) {
    // First run ever: the world waits until you have borrowed and thrown once with your own hands.
    p.gift = 10; p.fy = -1; p.fx = 0; p.rate = 0.02;
    return;
  }
  p.hold = true; p.gift = 3; p.t = 0.9; p.fy = -1; p.fx = 0; p.years = yearsAt(g, p, 0.9);
}

function add(g, type, x, y, extra) {
  const d = DEF[type];
  const e = {
    id: g.id++, type, x, y, vx: 0, vy: 0, r: d.r, age: 0, born: g.t, tx: x, ty: y, move: 0, a: 0, n: 0, wind: 0,
    fire: d.fire ? d.fire * (0.55 + 0.3 * g.rand()) : 0, hits: 0, foe: !d.prop, ...extra,
  };
  if (d.boss) { e.hp = e.max = Math.round((type === 'manager' && g.floor === 3 ? 320 : d.hp) * (1 + 0.35 * Math.floor((g.floor - 1) / 6))); e.mode = 'enter'; e.mt = 1.6; }
  if (type === 'egg') e.hatch = 15;
  if (type === 'tree') { e.hits = 8 + 6 * stack(g, 'garden'); }
  if (type === 'wall') e.hits = 14;
  g.ents.push(e);
  return e;
}
function shoot(g, x, y, a, v, kind = 'coin') {
  const s = v * (g.mutator === 'rush' ? 1.25 : 1);
  const b = { id: g.id++, x, y, vx: 0, vy: 0, r: kind === 'bolt' ? 6 : 5.5, kind };
  if (g.place === 'dreh' && kind === 'coin') {
    // Coins swing round to you: they start a little to one side.
    const p = g.players[0], time = p ? Math.hypot(p.x - x, p.y - y) / s : 1;
    b.spin = g.floor % 2 ? 1 : -1; b.turn = SWING; a -= (b.spin * Math.min(SWING, time * SPIN)) / 2;
  }
  if (g.place === 'tresor' && kind === 'coin') b.hop = 1;
  b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s;
  g.bullets.push(b);
}
/** Revolving door: how fast and how far coins curve. Exchange: seconds of each phase. */
const SPIN = 0.75, SWING = 1.5, PHASE = 7;
const ev = (g, type, o) => { g.events.push({ type, ...o }); };

// ---------- floors ----------
export function planFloor(g) {
  const r = rng(g.seed * 31 + g.floor * 7919);
  g.wave = 0; g.waveT = -0.6; g.clearT = 0; g.hurtOnFloor = false; g.healed = false; g.plan = r;
  g.mutator = null;
  if (g.floor <= LAST_FLOOR) {
    g.waves = FLOORS[g.floor - 1].map((w) => [...w]);
    const own = PLACES[g.place];
    if (g.remix) {
      // Same strength, new company: some of the usual staff swap places.
      const kinds = ['clerk', 'clerk', ...own.fav, ...(g.floor > 1 ? ['safe', 'glass', 'moths'] : []), ...(g.floor > 2 ? ['egg'] : []), ...(g.floor > 3 ? ['notary'] : []), ...(g.floor > 4 ? ['restorer'] : [])];
      for (const w of g.waves) for (let i = 0; i < w.length; i++) if (w[i] !== 'seed' && !(DEF[w[i]] || {}).boss && r() < 0.5) { const t = kinds[Math.floor(r() * kinds.length)]; if (!(['notary', 'egg', 'restorer'].includes(t) && w.includes(t))) w[i] = t; }
      if (g.floor === 3 && own.boss) g.waves[g.waves.length - 1] = [own.boss, 'clerk'];
    }
  }
  else {
    const o = g.floor - LAST_FLOOR;
    g.mutator = MUTATORS[(o - 1 + Math.floor(rng(g.seed)() * 4)) % 4];
    const kinds = ['clerk', 'clerk', 'safe', 'glass', 'moths', 'egg', 'notary', 'restorer'];
    g.waves = [];
    for (let i = 0; i < 4; i++) {
      const w = [];
      for (let k = 0; k < Math.min(12, 4 + Math.ceil(o * 0.8) + (i >> 1)); k++) { const t = kinds[Math.floor(r() * kinds.length)]; w.push(['notary', 'restorer', 'egg'].includes(t) && w.filter((q) => q === t).length > 1 ? 'clerk' : t); }
      if (g.mutator === 'swarm') w.push('moths');
      g.waves.push(w);
    }
    if (o % 3 === 0) g.waves.push([o % 6 === 0 ? 'director' : 'tower']);
    else if (o > 2 && o % 3 === 2) g.waves[3].push('manager');
  }
  if (g.floor > 1) g.waves[0].push('seed');
}
const pace = (g) => (g.mode === 'duel' ? 1.1 : 1.08 + 0.095 * (Math.min(g.floor, 24) - 1));
const speedUp = (g) => (g.mode === 'duel' ? 1 + Math.min(1.1, Math.max(0, g.roundT - 15) / 50) : 1 + 0.075 * (g.floor - 1) + 0.09 * Math.max(0, g.floor - 6));

function arrive(g, type, r, by) {
  const n = type === 'moths' ? 6 : 1, kind = type === 'moths' ? 'moth' : type;
  const d = DEF[kind], p = g.players[0];
  let best = null;
  for (let k = 0; k < 4; k++) {
    let c;
    if (d.prop) c = { x: g.w * (0.18 + 0.64 * r()), y: g.h * (0.18 + 0.64 * r()) };
    else if (d.boss) c = { x: g.w / 2, y: 0 };
    else {
      const s = r() * (2 * g.w + g.h * 1.2), side = s < 2 * g.w ? 'top' : 'side';
      c = side === 'top' ? { x: g.w * (0.1 + 0.8 * r()), y: 0 } : { x: r() < 0.5 ? 0 : g.w, y: g.h * (0.08 + 0.45 * r()) };
    }
    // Far from the player, and not on top of others who are just arriving.
    c.far = Math.min(260, Math.hypot(c.x - p.x, c.y - p.y)) - g.arrivals.reduce((n, a) => n + Math.max(0, 90 - Math.hypot(a.x - c.x, a.y - c.y)) * 1.5, 0);
    if (!best || c.far > best.far + 10) best = c;
  }
  if (by) {
    // Side by side along the edge the group comes from.
    const s = (by.k === 1 ? 1 : -1) * (46 + 12 * r()), top = by.y <= 0;
    best = top ? { x: clamp(by.x + s, 24, g.w - 24), y: 0 } : { x: by.x, y: clamp(by.y + s, 20, g.h * 0.62) };
  }
  const first = !g.seen[kind];
  g.seen[kind] = true;
  if (first && d.intro) ev(g, 'meet', { kind });
  for (let i = 0; i < n; i++) g.arrivals.push({ type: kind, x: best.x + (n > 1 ? (r() - 0.5) * 50 : 0), y: best.y, t: (first ? 1.9 : 1.2) + i * 0.13 });
  return best;
}

function flow(g, dt) {
  if (g.players[0].gift) return;
  g.waveT += dt;
  const foes = g.ents.reduce((n, e) => n + (e.foe || e.type === 'egg' ? 1 : 0), 0) + g.arrivals.filter((a) => !DEF[a.type].prop || a.type === 'egg').length;
  const maxGap = Math.max(5.5, 13 - g.floor);
  if (g.wave < g.waves.length) {
    if (g.waveT > 1 && (g.wave === 0 || foes === 0 || (foes <= 1 + (g.floor >> 1) && g.waveT > 4) || g.waveT > maxGap)) {
      // Opponents come in small groups: a chance for a big throw before they scatter.
      let lead = null, n = 0;
      for (const t of g.waves[g.wave]) {
        const loose = t === 'moths' || DEF[t].prop || DEF[t].boss || t === 'notary';
        const at = arrive(g, t, g.plan, loose || n % 3 === 0 ? null : { x: lead.x, y: lead.y, k: n % 3 });
        if (!loose) { if (n % 3 === 0) lead = at; n++; }
      }
      g.wave++; g.waveT = 0;
    }
  } else if (foes === 0) {
    g.clearT += dt;
    if (g.clearT > 0.9) clearFloor(g);
  } else {
    g.clearT = 0;
    // Hiding from the last one does not pay: the bank sends more.
    if (g.waveT > 16 && !g.ents.some((e) => DEF[e.type].boss)) { arrive(g, 'clerk', g.plan); arrive(g, g.floor > 2 ? 'glass' : 'clerk', g.plan); g.waveT = 6; }
  }
}
function clearFloor(g) {
  let dust = 0;
  for (const b of g.bullets) { dust++; ev(g, 'dust', { x: b.x, y: b.y }); }
  g.bullets = [];
  const bonus = 200 * g.floor + (g.hurtOnFloor ? 0 : 200 * g.floor);
  g.score += bonus + dust * 2;
  if (!g.hurtOnFloor) g.stats.cleanFloors++;
  const p = g.players[0];
  release(g, p, true);
  ev(g, 'floor', { floor: g.floor, bonus, clean: !g.hurtOnFloor });
  if (g.floor === LAST_FLOOR && !g.won) { g.won = true; g.score += 5000 + 1000 * p.lives; g.phase = 'won'; ev(g, 'won', {}); return; }
  offer(g);
}
function offer(g) {
  const r = rng(g.seed * 17 + g.floor * 101);
  const left = g.pool.filter((id) => stack(g, id) < TERMS[id].max);
  g.offers = [];
  while (g.offers.length < 3 && left.length) g.offers.push(left.splice(Math.floor(r() * left.length), 1)[0]);
  if (!g.offers.length) return nextFloor(g);
  g.phase = 'draft';
  ev(g, 'draft', {});
}
/** After the last floor the player may stay for overtime. */
export function overtime(g) { if (g.phase === 'won') offer(g); }
export function chooseTerm(g, i) {
  if (g.phase !== 'draft' || !g.offers[i]) return false;
  const id = g.offers[i], p = g.players[0];
  g.terms[id] = stack(g, id) + 1;
  if (id === 'reserve') { p.maxLives++; p.lives++; }
  nextFloor(g);
  return true;
}
function nextFloor(g) {
  g.floor++; g.offers = []; g.phase = 'play';
  const p = g.players[0];
  p.wait = true; p.inv = Math.max(p.inv, 1); p.pay = 0;
  planFloor(g);
  ev(g, 'start', { floor: g.floor, mutator: g.mutator });
}

// ---------- duel ----------
function startRound(g) {
  const old = g.players;
  g.players = old.map((p, i) => ({ ...makePlayer(g, i, p.acc), wins: p.wins, wait: true, inv: 1.2 }));
  g.ents = []; g.bullets = []; g.balls = []; g.zones = []; g.arrivals = []; g.pending = [];
  g.roundT = 0; g.waveT = 5.5; g.wave = 0; g.phase = 'play';
}
const DUEL_WAVES = [['clerk', 'seed'], ['clerk', 'clerk'], ['safe', 'seed'], ['clerk', 'moth', 'moth'], ['glass', 'seed'], ['safe', 'clerk'], ['glass', 'clerk'], ['moth', 'moth', 'moth', 'seed']];
function duelFlow(g, dt) {
  g.roundT += dt; g.waveT += dt;
  const portrait = g.h > g.w;
  if (g.waveT > Math.max(3, 6.5 - g.roundT / 16) && g.ents.filter((e) => e.foe).length < 9 + g.roundT / 15) {
    g.waveT = 0;
    // Mirrored through the centre, so nobody gets the worse half.
    let row = 0;
    for (const type of DUEL_WAVES[g.wave++ % DUEL_WAVES.length]) {
      const u = 0.12 + 0.3 * g.rand(), prop = DEF[type].prop;
      const off = prop ? 0.14 + 0.2 * g.rand() : 0.03 + 0.09 * row++ + 0.04 * g.rand();
      for (const s of [1, -1]) {
        const a = prop ? 0.5 + s * u * 0.8 : s > 0 ? 0.02 : 0.98, b = 0.5 + s * off;
        g.arrivals.push({ type, x: portrait ? a * g.w : b * g.w, y: portrait ? b * g.h : a * g.h, t: 1.2, side: s > 0 ? 0 : 1 });
      }
    }
  }
  const dead = g.players.filter((p) => p.dead);
  if (dead.length) {
    g.phase = 'round'; g.pauseT = 2.4;
    const alive = g.players.find((p) => !p.dead);
    if (alive) alive.wins++;
    const over = alive && alive.wins >= 2;
    g.winner = alive ? alive.i : null;
    ev(g, 'round', { winner: g.winner, over });
    if (over) { g.phase = 'over'; ev(g, 'over', { winner: g.winner }); }
  }
}

// ---------- local time ----------
export function ownerAt(g, x, y) {
  if (g.players.length === 1) return g.players[0];
  const [a, b] = g.players;
  return (x - a.x) ** 2 + (y - a.y) ** 2 <= (x - b.x) ** 2 + (y - b.y) ** 2 ? a : b;
}
/** Time belongs to whoever is nearest. Alone, that is the whole arena. */
export const rateAt = (g, x, y) => ownerAt(g, x, y).rate;

// ---------- the player ----------
function aimAt(g, p, inp) {
  const explicit = inp.ax || inp.ay;
  const ax = explicit ? inp.ax : p.fx, ay = explicit ? inp.ay : p.fy;
  const base = Math.atan2(ay, ax), cone = explicit ? 0.4 : 1.35;
  let best = null, cost = Infinity;
  const look = (o, extra) => {
    const d = dist(o, p), off = Math.abs(angDiff(Math.atan2(o.y - p.y, o.x - p.x), base));
    const wide = cone + Math.atan2(o.r || 10, Math.max(d, 1));
    const kept = p.hold && p.lock && p.lock.id === o.id;
    // Once chosen, a target stays chosen while you run away from it, until another one is in front of you.
    // Behind you only counts when nothing is in front. With the mouse you aim for yourself.
    if (off > wide && (explicit || !(kept || o.type && !DEF[o.type].prop || o.rival))) return;
    const c = (off > wide ? (kept ? 1.1 : 2 + off / 4) : off / wide) + d / 800 + extra - (kept ? 0.18 : 0);
    if (c < cost) { cost = c; best = o; }
  };
  for (const e of g.ents) {
    if (e.foe) look(e, e.type === 'moth' ? 0.12 : 0);
    else if (e.type === 'egg') look(e, p.years >= DEF.egg.need ? 0.15 : 0.6);
    else if (e.type === 'seed') look(e, 0.6);
    else if (e.type === 'wall') look(e, 1.1);
  }
  for (const b of g.balls) if (b.by !== p.i) look(b, -0.25);
  if (g.mode === 'duel') { const q = g.players[1 - p.i]; if (!q.dead) look({ id: 'p' + q.i, x: q.x, y: q.y, r: 10, rival: true, vx: q.vx, vy: q.vy }, -0.25); }
  p.lock = best;
  p.aim = best ? Math.atan2(best.y - p.y, best.x - p.x) : base;
}

function startPay(g, p, years, why) {
  const s = paySeconds(years);
  if (p.pay <= 0) { p.payMax = 0; p.payClean = true; }
  p.pay = Math.min(4, p.pay + s); p.payMax = Math.max(p.pay, p.payMax);
  p.hold = false; p.wait = true;
  ev(g, 'pay', { p: p.i, why, seconds: s, x: p.x, y: p.y });
  if (g.mode === 'solo') { drop(g, 1); if (why !== 'hit') g.stats.misses++; }
}
function drop(g, n) { const old = g.rating; g.rating = Math.max(0, g.rating - n); g.credit = 0.3; if (g.rating < old) ev(g, 'rating', { up: false }); }

function release(g, p, cancel) {
  if (!p.hold) return;
  const late = isLate(g, p), gift = p.gift !== 0;
  p.hold = false; p.gift = 0;
  if (cancel) { p.wait = true; return; }
  if (gift) { p.lock = g.ents.find((e) => e.gift && e.y > g.h * 0.28) || g.ents.find((e) => e.gift) || p.lock; if (p.lock) p.aim = Math.atan2(p.lock.y - p.y, p.lock.x - p.x); }
  const years = Math.round(p.years * (late ? 1.5 : 1));
  if (late) { g.stats.late++; ev(g, 'late', { p: p.i, x: p.x, y: p.y }); }
  g.stats.throws++;
  if (years < SMALL && !gift) { p.fee = FEE; ev(g, 'fee', { p: p.i, x: p.x, y: p.y }); }
  const parts = stack(g, 'parts') && !gift ? 3 : 1, group = { n: parts, hit: false, years };
  const used = [];
  for (let k = 0; k < parts; k++) {
    let a = p.aim, lock = p.lock;
    if (k > 0) {
      lock = null; let c = 1.4;
      for (const e of g.ents) if (e.foe && !used.includes(e.id)) { const o = Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.aim)); if (o < c) { c = o; lock = e; } }
      a = lock ? Math.atan2(lock.y - p.y, lock.x - p.x) : p.aim + (k === 1 ? 0.35 : -0.35);
    }
    if (lock) {
      used.push(lock.id);
      const time = dist(lock, p) / BALL_SPEED;
      a = Math.atan2(lock.y + (lock.vx ? lock.vy * time : 0) - p.y, lock.x + (lock.vx || 0) * time - p.x);
    }
    const y = parts > 1 ? Math.round(years * 0.5) : years;
    g.balls.push({
      id: g.id++, by: p.i, x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14, a, v: BALL_SPEED * (g.mode === 'duel' ? 0.8 : 1), years: y, r: 8 + Math.min(12, Math.sqrt(y) * 0.7),
      lock: lock && !lock.rival ? lock.id : null, rival: !!(lock && lock.rival), bounce: stack(g, 'bounce') * 2, group, late, gift, dust: 0,
    });
  }
  ev(g, 'throw', { p: p.i, years, a: p.aim, x: p.x, y: p.y, gift });
}

function hurt(g, p, cause) {
  if (p.inv > 0 || p.dead || p.gift || g.demo) return;
  if (p.hold && stack(g, 'cover') && p.insure <= 0) {
    p.insure = 14; p.hold = false; p.wait = true; p.inv = 1.2;
    clearAround(g, p, 90);
    ev(g, 'insured', { p: p.i, x: p.x, y: p.y });
    return;
  }
  p.lives--; p.inv = 1.7; p.payClean = false; p.hold = false; p.wait = true; p.pay = Math.min(p.pay, 0.4);
  g.hurtOnFloor = true;
  clearAround(g, p, 95);
  if (g.mode === 'solo') drop(g, 1);
  ev(g, 'hurt', { p: p.i, x: p.x, y: p.y, cause });
  if (p.lives <= 0) {
    p.dead = true; g.cause = cause;
    if (g.mode === 'solo') { g.phase = 'over'; ev(g, 'over', { cause }); }
  }
}
function clearAround(g, p, r) {
  g.bullets = g.bullets.filter((b) => { if (b.kind === 'ours' || dist(b, p) > r) return true; ev(g, 'dust', { x: b.x, y: b.y }); return false; });
}

/** The very first loan: hold to borrow, let go to throw. Too early does no harm, waiting long shows how it is done. */
function lessonStep(g, p, inp, dt) {
  if (!inp.hold && !p.hold) p.gift = Math.max(0.01, p.gift - dt);
  const show = p.gift <= 0.01, hold = inp.hold || (show && p.t < 1.35);
  if (hold) {
    if (!p.hold) { p.hold = true; ev(g, 'borrow', { p: p.i }); }
    p.t = Math.min(1.4, p.t + dt * 0.8);
  } else if (p.hold) {
    if (p.t > LESSON_OK) { release(g, p); g.lesson = false; g.waveT = 0.4; ev(g, 'learned', { show }); } else { p.hold = false; ev(g, 'early', {}); }
  } else p.t = Math.max(0, p.t - dt * 2);
  p.years = yearsAt(g, p, p.t);
}

function movePlayer(g, p, inp, dt) {
  if (p.dead) return;
  const l = Math.hypot(inp.x || 0, inp.y || 0), k = l > 1 ? 1 / l : 1;
  const s = SPEED * (p.pay > 0 && stack(g, 'sprint') ? 1.45 : 1) * (p.hold ? 0.88 : 1);
  p.vx = (inp.x || 0) * k * s; p.vy = (inp.y || 0) * k * s;
  p.x = clamp(p.x + p.vx * dt, 12, g.w - 12); p.y = clamp(p.y + p.vy * dt, 12, g.h - 12);
  if (l > 0.25) {
    // Facing follows the thumb quickly but not nervously.
    const f = 1 - Math.exp(-dt * 16);
    p.fx += ((inp.x / l) - p.fx) * f; p.fy += ((inp.y / l) - p.fy) * f;
  }
  p.inv = Math.max(0, p.inv - dt); p.insure = Math.max(0, p.insure - dt); p.fee = Math.max(0, p.fee - dt);
  aimAt(g, p, inp);

  const press = !!inp.hold && !p.was, let_go = !inp.hold && p.was;
  if (!inp.hold) p.wait = false;
  if (p.gift && g.lesson) lessonStep(g, p, inp, dt);
  else if (p.gift) {
    p.gift -= dt; p.t = Math.min(1.75, p.t + dt * 0.5); p.years = yearsAt(g, p, p.t);
    if (p.t > 1.15 && (press || let_go) || p.gift <= 0) { release(g, p); p.wait = !!inp.hold; }
  } else if (p.pay > 0) {
    if (press) ev(g, 'blocked', { p: p.i });
    p.pay -= dt;
    if (stack(g, 'sprint')) runOver(g, p);
    if (p.pay <= 0) {
      p.pay = 0;
      if (p.payClean && p.payMax >= 1.9) g.stats.payClean++;
      ev(g, 'paid', { p: p.i, x: p.x, y: p.y });
    }
  } else if (p.hold) {
    if (!inp.hold) release(g, p);
    else {
      p.t += dt; p.years = yearsAt(g, p, p.t) + p.caught * 4;
      if (p.t >= dueOf(g, p)) { ev(g, 'overdue', { p: p.i, x: p.x, y: p.y }); p.lock = null; startPay(g, p, p.years, 'overdue'); }
    }
  } else if (inp.hold && !p.wait && !p.fee && !g.balls.some((b) => b.by === p.i && g.mode === 'duel')) {
    p.hold = true; p.t = 0; p.caught = 0; p.boom = g.market > 0 ? 1.35 : g.market < 0 ? 0.85 : 1; p.years = yearsAt(g, p, 0);
    ev(g, 'borrow', { p: p.i });
  }
  p.was = !!inp.hold;
  const want = p.gift ? (g.lesson ? 0.02 : 0.12) : p.hold ? p.acc.slow : p.pay > 0 ? FAST : 1;
  p.rate += (want - p.rate) * (1 - Math.exp(-dt * 18));
}
function runOver(g, p) {
  for (const e of [...g.ents]) if (e.foe && !(e.bumped > g.t) && dist(e, p) < e.r + 16) { e.bumped = g.t + 0.4; blast(g, e.x, e.y, 30, p.i, { r: 40 }); }
}

// ---------- the bill ----------
function flyBalls(g, dt) {
  for (const b of g.balls) {
    if (b.gone) continue;
    const s = b.v * (g.mode === 'duel' ? Math.min(1.3, rateAt(g, b.x, b.y)) : 1) * dt;
    if (b.lock) {
      const e = g.ents.find((o) => o.id === b.lock) || g.balls.find((o) => o.id === b.lock && !o.gone);
      if (e) b.a += clamp(angDiff(Math.atan2(e.y - b.y, e.x - b.x), b.a), -5 * dt, 5 * dt); else b.lock = null;
    }
    if (b.rival) { const q = g.players[1 - b.by]; if (!q.dead) b.a += clamp(angDiff(Math.atan2(q.y - b.y, q.x - b.x), b.a), -1.5 * dt, 1.5 * dt); }
    b.x += Math.cos(b.a) * s; b.y += Math.sin(b.a) * s;
    if (b.by === 'boss') {
      const p = g.players[0];
      if (dist(b, p) < b.r + PLAYER_R) { b.gone = true; if (p.inv <= 0) startPay(g, p, b.years, 'hit'); ev(g, 'burst', { x: b.x, y: b.y }); }
      if (b.x < -20 || b.x > g.w + 20 || b.y < -20 || b.y > g.h + 20) b.gone = true;
      continue;
    }
    for (const q of g.bullets) if (!q.gone && q.kind !== 'ours' && dist(q, b) < q.r + b.r + 3) { q.gone = true; b.dust++; g.stats.dust++; ev(g, 'dust', { x: q.x, y: q.y }); }
    // Debts that meet are added up and go to whoever owed less.
    for (const o of g.balls) {
      if (o === b || o.gone || o.by === b.by || dist(o, b) > o.r + b.r + 8) continue;
      const boss = o.by === 'boss', win = boss || b.years >= o.years ? b : o, lose = win === b ? o : b;
      lose.gone = true;
      win.years = Math.round(win.years + lose.years * (boss ? 1.6 : 1)); win.r = 8 + Math.min(14, Math.sqrt(win.years) * 0.7);
      const at = boss ? g.ents.find((e) => e.type === 'director' || e.type === 'manager') : g.players[lose.by];
      if (at) { win.a = Math.atan2(at.y - win.y, at.x - win.x); if (boss) win.lock = at.id; }
      if (boss) { g.stats.tennis++; win.tennis = true; }
      ev(g, 'merge', { x: win.x, y: win.y, years: win.years });
    }
    if (b.gone) continue;
    let hit = null;
    for (const e of g.ents) {
      if (e.type === 'tree' || (e.type === 'wall' && b.lock !== e.id) || (e.type === 'seed' && b.lock !== e.id) || (e.type === 'egg' && b.lock !== e.id && b.years < DEF.egg.need)) continue;
      if (dist(e, b) < e.r + b.r) { hit = e; break; }
    }
    let rival = null;
    if (g.mode === 'duel') { const q = g.players[1 - b.by]; if (!q.dead) { const d = dist(q, b), fuse = 13 + b.r + radiusOf(b.years) * 0.35; if (d < 13 + b.r || (d < fuse && b.near !== undefined && d > b.near)) rival = q; b.near = d; } }
    if (hit || rival) { b.gone = true; b.group.hit = true; b.gift ? blast(g, g.w / 2, g.h * (g.h > g.w ? 0.34 : 0.31), b.years, b.by, { ball: b, wide: 125 }) : blast(g, b.x, b.y, b.years, b.by, { ball: b }); continue; }
    if (b.x < 4 || b.x > g.w - 4 || b.y < 4 || b.y > g.h - 4) {
      if (b.bounce > 0) {
        b.bounce--; b.lock = null;
        if (b.x < 4 || b.x > g.w - 4) b.a = Math.PI - b.a; else b.a = -b.a;
        b.x = clamp(b.x, 5, g.w - 5); b.y = clamp(b.y, 5, g.h - 5);
        ev(g, 'bounce', { x: b.x, y: b.y });
        continue;
      }
      b.gone = true;
      const R = radiusOf(b.years) * 0.85;
      if (g.ents.some((e) => (e.foe || e.type === 'egg') && dist(e, b) < R + e.r) || (g.mode === 'duel' && !g.players[1 - b.by].dead && dist(g.players[1 - b.by], b) < R)) { b.group.hit = true; blast(g, b.x, b.y, b.years, b.by, { ball: b }); continue; }
      ev(g, 'miss', { x: b.x, y: b.y, p: b.by });
      if (--b.group.n === 0 && !b.group.hit) startPay(g, g.players[b.by], b.group.years, 'miss');
    }
  }
  if (g.balls.some((b) => b.gone)) g.balls = g.balls.filter((b) => !b.gone);
}

/** Everything within reach repays the debt at once. */
function blast(g, x, y, years, by, o = {}) {
  const R = (o.wide || o.r || radiusOf(years)) * (g.mode === 'duel' ? 0.85 : 1);
  let things = 0;
  const list = g.ents.filter((e) => !e.gone && dist(e, { x, y }) < R + e.r * 0.6);
  const old = [];
  for (const e of list) {
    if (e.type === 'moth') things += 0.5;
    else if (DEF[e.type].boss) things += 3;
    else things++;
    ageThing(g, e, years, by, o, old);
  }
  let dust = o.ball ? o.ball.dust : 0;
  for (const b of g.bullets) {
    if (b.gone || b.kind === 'ours' || Math.hypot(b.x - x, b.y - y) > R) continue;
    dust++;
    if (stack(g, 'switch')) { const a = Math.atan2(b.y - y, b.x - x); b.kind = 'ours'; b.vx = Math.cos(a) * 230; b.vy = Math.sin(a) * 230; b.life = 2.2; ev(g, 'dust', { x: b.x, y: b.y }); continue; }
    b.gone = true; g.stats.dust++;
    ev(g, 'dust', { x: b.x, y: b.y });
  }
  g.bullets = g.bullets.filter((b) => !b.gone);
  if (g.mode === 'duel') {
    const q = g.players[1 - by];
    if (!q.dead && q.inv <= 0 && dist(q, { x, y }) < R) {
      const total = years + (q.hold ? q.years : 0);
      startPay(g, q, total, 'hit');
      // The collectors come along: a ring of coins with a gap to slip through.
      const n = 4 + Math.min(5, Math.floor(total / 28)), gap = g.rand() * TAU;
      for (let i = 0; i < n; i++) { const a = gap + (i + 1) * (TAU - 0.5) / (n + 1); g.pending.push({ t: 0.45, ring: true, a, p: q.i }); }
      ev(g, 'collect', { p: q.i, x: q.x, y: q.y });
    }
  }
  const n = Math.max(1, Math.round(things)), mult = MULT[g.rating];
  const pts = Math.round((years * n + dust * 3) * mult * g.players[0].acc.bonus * (g.mutator === 'rush' ? 1.5 : 1) * (g.market > 0 ? 1.5 : 1));
  if (g.mode === 'solo') {
    g.score += pts; g.idle = 0;
    const st = g.stats, gift = o.ball && o.ball.gift;
    if (!gift) st.own = true;
    st.years += years * n; st.best = Math.max(st.best, years); if (!gift) { st.most = Math.max(st.most, n); st.mostDust = Math.max(st.mostDust, dust); }
    if (o.ball && things) {
      st.hits++;
      if (o.ball.group.years >= SMALL) g.credit += 0.3 + 0.2 * (n - 1) + (o.ball.late ? 0.4 : 0);
      while (g.credit >= 1 + g.rating * 0.6 && g.rating < 5) { g.credit -= 1 + g.rating * 0.6; g.rating++; ev(g, 'rating', { up: true }); }
      if (g.rating === 5) g.credit = Math.min(g.credit, 1);
      st.rating = Math.max(st.rating, g.rating);
    }
  }
  ev(g, 'blast', { x, y, r: R, years, things: n, hit: things > 0, dust, pts, mult, p: by, old, small: !!o.r, chain: !!o.chain, late: !!(o.ball && o.ball.late), tennis: !!(o.ball && o.ball.tennis) });
  if (stack(g, 'second') && o.ball) g.pending.push({ t: 0.6, x, y, years: Math.round(years * 0.5), by });
  if (stack(g, 'chain') && !o.chain) for (const e of list) if (e.gone && e.foe) g.pending.push({ t: 0.14, x: e.x, y: e.y, years: Math.max(8, Math.round(years * 0.5)), by, r: 70, chain: true });
}

function ageThing(g, e, years, by, o, old) {
  const d = DEF[e.type], st = g.stats;
  e.flash = 0.35;
  const end = (into) => { e.gone = true; old.push({ type: e.type, into, x: e.x, y: e.y, r: e.r }); };
  if (d.boss) {
    e.hp -= years; e.stun = 0.5;
    if (e.hp <= 0) {
      end('scrap'); st.bosses++;
      g.score += Math.round(1500 * MULT[g.rating]);
      if (g.mode === 'solo') heal(g);
      ev(g, 'boss', { x: e.x, y: e.y, kind: e.type });
      for (const m of g.ents) if (m.foe && !m.gone && m !== e) { m.gone = true; ev(g, 'dust', { x: m.x, y: m.y }); }
      for (const b of g.bullets) { b.gone = true; ev(g, 'dust', { x: b.x, y: b.y }); }
    }
    return;
  }
  if (e.type === 'egg') {
    if (years >= d.need) { end('fossil'); st.eggs++; g.score += Math.round(years * 3 * MULT[g.rating]); } else { end('cuckoo'); add(g, 'cuckoo', e.x, e.y, { mt: 1.1, angry: true }); ev(g, 'hatch', { x: e.x, y: e.y }); }
    return;
  }
  e.age += years;
  if (e.age < d.need) { ev(g, 'part', { x: e.x, y: e.y, r: e.r }); return; }
  if (e.type === 'seed') { end('tree'); st.trees++; add(g, 'tree', e.x, e.y, { r: clamp(26 + years * 0.16, 28, 44) }); } else if (e.type === 'tree') {
    end('seeds');
    // A garden, not a jungle: beyond a handful, old trees simply fall.
    const green = g.ents.filter((o) => !o.gone && (o.type === 'seed' || o.type === 'tree')).length;
    for (let k = 0; k < Math.min(2, 5 - green); k++) { const a = g.rand() * TAU; add(g, 'seed', clamp(e.x + Math.cos(a) * 46, 24, g.w - 24), clamp(e.y + Math.sin(a) * 46, 24, g.h - 24)); }
  } else if (e.type === 'safe') { end('wall'); add(g, 'wall', e.x, e.y); } else if (e.type === 'wall') { end('gold'); st.walls++; g.score += Math.round(150 * MULT[g.rating]); ev(g, 'gold', { x: e.x, y: e.y, pts: Math.round(150 * MULT[g.rating]) }); } else if (e.type === 'glass') {
    end('sand'); g.zones.push({ x: e.x, y: e.y, r: 62, t: 9, max: 9 });
    if (years < d.full) for (const s of [-1, 1]) add(g, 'mini', e.x + s * 14, e.y, { vx: s * 120, move: 0.5, tx: clamp(e.x + s * 90, 20, g.w - 20), ty: e.y, fire: 1.6 });
  } else if (e.type === 'notary') {
    end('retired'); st.retired++;
    if (g.mode === 'solo' && !g.healed) { g.healed = true; heal(g, e); }
  } else end('scrap');
  if (e.foe && stack(g, 'garden') && g.rand() < 0.35 && g.ents.filter((o) => !o.gone && o.type === 'seed').length < 5) add(g, 'seed', e.x, e.y);
}
function heal(g, at) {
  const p = g.players[0];
  if (p.lives < p.maxLives) { p.lives++; ev(g, 'heal', { x: at ? at.x : p.x, y: at ? at.y : p.y }); } else { g.score += 300; if (at) ev(g, 'gold', { x: at.x, y: at.y, pts: 300 }); }
}

// ---------- opponents ----------
function wander(g, e, dt, speed, keep) {
  const p = ownerAt(g, e.x, e.y);
  e.move -= dt;
  if (e.move <= 0) {
    e.move = 1.6 + g.rand() * 2;
    for (let k = 0; k < 5; k++) {
      e.tx = clamp(e.x + (g.rand() - 0.5) * 240, 26, g.w - 26); e.ty = clamp(e.y + (g.rand() - 0.42) * 220, 26, g.h - 26);
      if (g.players.every((q) => Math.hypot(e.tx - q.x, e.ty - q.y) > keep)) break;
    }
  }
  let dx = e.tx - e.x, dy = e.ty - e.y;
  const l = Math.hypot(dx, dy), d = dist(e, p);
  if (l > 1) { dx /= l; dy /= l; }
  const k = l < 8 ? l / 8 : 1;
  let vx = dx * speed * k, vy = dy * speed * k;
  if (d < keep * 0.8) { vx = ((e.x - p.x) / d) * speed; vy = ((e.y - p.y) / d) * speed; }
  steer(e, vx, vy, dt);
}
function steer(e, vx, vy, dt, f = 5) {
  const k = 1 - Math.exp(-dt * f);
  e.vx += (vx - e.vx) * k; e.vy += (vy - e.vy) * k;
  e.x += e.vx * dt; e.y += e.vy * dt;
}
const toward = (e, p) => Math.atan2(p.y - e.y, p.x - e.x);
/** Counts down to a shot; the last half second is the visible wind-up. */
function ready(g, e, dt, every) {
  e.fire -= dt * pace(g);
  e.wind = clamp(1 - e.fire / 0.55, 0, 1);
  if (e.fire > 0) return false;
  e.fire = every; e.wind = 0; e.n++;
  ev(g, 'shot', { x: e.x, y: e.y, kind: e.type });
  return true;
}
function victim(g, e) {
  if (g.mode !== 'duel') return g.players[0];
  return g.players[(e.n + e.id) % 2].dead ? g.players[1 - ((e.n + e.id) % 2)] : g.players[(e.n + e.id) % 2];
}
const AI = {
  clerk(g, e, dt) {
    if (e.gift && g.players[0].gift) return;
    wander(g, e, dt, 34, 120);
    const q = victim(g, e);
    if (!ready(g, e, dt, 2.7)) return;
    const a = toward(e, q), n = g.mutator === 'double' ? 7 : g.floor >= 5 && e.n % 2 ? 3 : 1;
    for (let i = 0; i < n; i++) shoot(g, e.x, e.y, a + (i - (n - 1) / 2) * (n > 3 ? 0.45 : 0.24) + (g.rand() - 0.5) * 0.08, 92 * speedUp(g));
  },
  safe(g, e, dt) {
    const p = ownerAt(g, e.x, e.y), a = toward(e, p), d = dist(e, p), s = d > 135 ? 21 : 0;
    steer(e, Math.cos(a) * s, Math.sin(a) * s, dt);
    const q = victim(g, e);
    if (!ready(g, e, dt, 3.5)) return;
    const n = g.floor >= 5 ? 7 : 5, b = toward(e, q);
    for (let i = 0; i < n; i++) shoot(g, e.x, e.y, b + (i - (n - 1) / 2) * 0.27, 78 * speedUp(g));
  },
  glass(g, e, dt) {
    wander(g, e, dt, 26, 130);
    e.mt = (e.mt ?? 1.6) - dt * pace(g);
    e.wind = e.on ? 1 : clamp(1 - e.mt / 0.6, 0, 1);
    if (e.mt <= 0) { e.on = !e.on; e.mt = e.on ? 2.1 : 1.9; e.fire = 0; if (e.on) e.a = g.rand() * TAU; }
    if (e.on && (e.fire -= dt) <= 0) {
      e.fire = 0.27; e.a += 0.55;
      ev(g, 'shot', { x: e.x, y: e.y, kind: 'glass' });
      shoot(g, e.x, e.y, e.a, 74 * speedUp(g)); shoot(g, e.x, e.y, e.a + Math.PI, 74 * speedUp(g));
    }
  },
  mini(g, e, dt) {
    wander(g, e, dt, 74, 100);
    if (ready(g, e, dt, 2.3)) shoot(g, e.x, e.y, toward(e, victim(g, e)), 100 * speedUp(g));
  },
  moth(g, e, dt) {
    const p = ownerAt(g, e.x, e.y), a = toward(e, p) + Math.sin(g.t * 3 + e.id * 1.7) * 0.9, s = 58 * speedUp(g);
    steer(e, Math.cos(a) * s, Math.sin(a) * s, dt, 2.5);
  },
  cuckoo(g, e, dt) {
    e.mt -= dt * pace(g);
    if (e.dash) {
      e.x += Math.cos(e.a) * 390 * dt; e.y += Math.sin(e.a) * 390 * dt;
      if (e.mt <= 0 || e.x < 16 || e.x > g.w - 16 || e.y < 16 || e.y > g.h - 16) { e.dash = false; e.mt = 1.9; e.x = clamp(e.x, 16, g.w - 16); e.y = clamp(e.y, 16, g.h - 16); }
    } else {
      e.wind = clamp(1 - e.mt / 0.95, 0, 1);
      if (e.mt > 0.3) e.a = toward(e, ownerAt(g, e.x, e.y));
      if (e.mt <= 0) { e.dash = true; e.mt = 0.75; e.wind = 0; ev(g, 'shot', { x: e.x, y: e.y, kind: 'cuckoo' }); }
    }
  },
  notary(g, e, dt) {
    if (!(e.wind > 0.05)) wander(g, e, dt, 40, 170);
    const p = ownerAt(g, e.x, e.y);
    e.fire -= dt * pace(g);
    e.wind = clamp(1 - e.fire / 1.25, 0, 1);
    if (e.fire > 0.38) e.a = toward(e, p);
    if (e.fire <= 0) { e.fire = 3.6; e.wind = 0; ev(g, 'shot', { x: e.x, y: e.y, kind: 'notary' }); shoot(g, e.x, e.y, e.a, 430, 'bolt'); }
  },
  restorer(g, e, dt) {
    let to = null, d = 1e9;
    for (const o of g.ents) if ((o.type === 'tree' || o.type === 'wall') && !o.gone) { const k = dist(o, e); if (k < d) { d = k; to = o; } }
    if (!to) { wander(g, e, dt, 55, 150); e.wind = 0; return; }
    if (d > to.r + e.r - 4) { const a = toward(e, to); steer(e, Math.cos(a) * 52, Math.sin(a) * 52, dt); e.wind = 0; return; }
    e.wind += dt / 1.5;
    if (e.wind >= 1) {
      e.wind = 0; to.gone = true;
      add(g, to.type === 'tree' ? 'seed' : 'safe', to.x, to.y);
      ev(g, 'restore', { x: to.x, y: to.y });
    }
  },
  tower(g, e, dt) {
    const ty = g.h > g.w ? 120 : 74;
    steer(e, Math.sin(g.t * 0.5) * 16, (ty - e.y) * 1.6, dt);
    boss(g, e, dt, ['spiral', 'chime', 'call', 'spiral', 'chime']);
  },
  director(g, e, dt) {
    if (e.mode === 'enter') steer(e, 0, (g.h * 0.24 - e.y) * 1.6, dt); else if (e.mode !== 'debt') wander(g, e, dt, 62, 150);
    boss(g, e, dt, e.hp < e.max * 0.5 ? ['debt', 'fan', 'spiral', 'debt', 'swarm', 'chime'] : ['fan', 'debt', 'chime', 'debt', 'swarm']);
  },
  manager(g, e, dt) {
    if (e.mode === 'enter') steer(e, 0, (g.h * 0.24 - e.y) * 1.6, dt); else if (e.mode !== 'debt') wander(g, e, dt, 50, 150);
    boss(g, e, dt, ['debt', 'fan']);
  },
};
function boss(g, e, dt, list) {
  const q = g.players[0], k = 1 + 0.4 * (1 - e.hp / e.max);
  if (e.stun > 0) { e.stun -= dt; return; }
  e.mt -= dt * (e.mode === 'rest' ? k : 1);
  if (e.mode === 'enter' || e.mode === 'rest') {
    e.wind = clamp(1 - e.mt / 0.7, 0, 1);
    if (e.mt <= 0) {
      e.mode = list[e.n++ % list.length]; e.fire = 0; e.c = 0; e.a = toward(e, q);
      e.mt = { spiral: 4.2, chime: 3.4, call: 0.6, fan: 2.6, debt: 1.7, swarm: 0.6 }[e.mode];
      if (e.mode === 'debt') ev(g, 'charge', { x: e.x, y: e.y });
      if (e.mode === 'call') { arrive(g, 'clerk', g.rand); arrive(g, e.n % 2 ? 'clerk' : 'egg', g.rand); }
      if (e.mode === 'swarm') arrive(g, 'moths', g.rand);
    }
    return;
  }
  e.wind = 0; e.fire -= dt;
  const su = speedUp(g);
  if (e.mode === 'spiral' && e.fire <= 0) {
    e.fire = 0.2 / k; e.a += 0.24; ev(g, 'shot', { x: e.x, y: e.y, kind: 'glass' });
    for (let i = 0; i < 3; i++) shoot(g, e.x, e.y, e.a + (i * TAU) / 3, 70 * su);
  }
  if (e.mode === 'chime' && e.fire <= 0) {
    e.fire = 1.05; e.c++; ev(g, 'chime', { x: e.x, y: e.y });
    const n = 20, hole = toward(e, q) + (e.c % 2 ? 0.45 : -0.45);
    for (let i = 0; i < n; i++) { const a = (i * TAU) / n; if (Math.abs(angDiff(a, hole)) > 0.36) shoot(g, e.x, e.y, a, 82 * su); }
  }
  if (e.mode === 'fan' && e.fire <= 0) {
    e.fire = 0.62 / k; ev(g, 'shot', { x: e.x, y: e.y, kind: 'safe' });
    e.c++; const a = toward(e, q);
    for (let i = -2; i <= 2; i++) shoot(g, e.x, e.y, a + i * 0.3 + (e.c % 2) * 0.15, 96 * su);
  }
  if (e.mode === 'debt') e.debt = clamp(1 - e.mt / 1.7, 0, 1);
  if (e.mt <= 0) {
    if (e.mode === 'debt') {
      e.debt = 0;
      const a = toward(e, q), years = 80;
      g.balls.push({ id: g.id++, by: 'boss', x: e.x + Math.cos(a) * 30, y: e.y + Math.sin(a) * 30, a, v: 165, years, r: 14, dust: 0, vx: Math.cos(a) * 165, vy: Math.sin(a) * 165 });
      ev(g, 'throw', { p: 'boss', years, a, x: e.x, y: e.y });
    }
    e.mode = 'rest'; e.mt = 1.5;
  }
}

function stepEnts(g, dt) {
  for (const e of [...g.ents]) {
    if (e.gone) continue;
    const r = rateAt(g, e.x, e.y) * dt;
    e.flash = Math.max(0, (e.flash || 0) - dt);
    if (e.foe && e.age > 0) e.age = Math.max(0, e.age - 2.5 * r); // half-rusted clockwork oils itself again
    if (AI[e.type]) {
      AI[e.type](g, e, r);
      const m = e.type === 'moth' ? 4 : e.r * 0.7;
      if (e.type !== 'cuckoo' && g.t - e.born > 1) { e.x = clamp(e.x, m, g.w - m); e.y = clamp(e.y, m, g.h - m); }
    } else if (e.type === 'egg') {
      e.hatch -= r;
      if (e.hatch <= 0) { e.gone = true; add(g, 'cuckoo', e.x, e.y, { mt: 1.1 }); ev(g, 'hatch', { x: e.x, y: e.y }); }
    }
    if (!e.foe || e.type === 'restorer') continue;
    for (const p of g.players) {
      if (p.dead || dist(e, p) > e.r * 0.8 + PLAYER_R) continue;
      if (p.pay > 0 && stack(g, 'sprint')) continue;
      if (e.type === 'moth' && p.inv <= 0) { e.gone = true; ev(g, 'dust', { x: e.x, y: e.y }); }
      hurt(g, p, e.type);
    }
  }
  // Two clockworks never stand on the same spot.
  const f = g.ents.filter((e) => e.foe && !DEF[e.type].boss);
  for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) {
    const a = f[i], b = f[j], d = dist(a, b), m = (a.r + b.r) * 0.95;
    if (d < m && d > 0.01) { const k = ((m - d) / d) * 0.08; a.x -= (b.x - a.x) * k; a.y -= (b.y - a.y) * k; b.x += (b.x - a.x) * k; b.y += (b.y - a.y) * k; }
  }
  g.ents = g.ents.filter((e) => !e.gone);
}

function stepBullets(g, dt) {
  const cover = g.ents.filter((e) => e.type === 'tree' || e.type === 'wall');
  const foes = g.ents.filter((e) => e.foe);
  for (const b of g.bullets) {
    let r = rateAt(g, b.x, b.y);
    if (b.kind !== 'ours') for (const z of g.zones) if ((b.x - z.x) ** 2 + (b.y - z.y) ** 2 < z.r * z.r) { r *= 0.35; break; }
    if (g.market && b.kind === 'coin') r *= g.market > 0 ? 1.2 : 0.75;
    if (b.turn > 0) { const d = Math.min(b.turn, SPIN * r * dt), c = Math.cos(d), q = Math.sin(d) * b.spin, vx = b.vx; b.turn -= d; b.vx = vx * c - b.vy * q; b.vy = b.vy * c + vx * q; }
    b.x += b.vx * r * dt; b.y += b.vy * r * dt;
    if (b.hop && b.kind === 'coin' && (b.x < 9 || b.x > g.w - 9 || b.y < 9 || b.y > g.h - 9)) {
      // Vault: steel walls send every coin back once, a little slower.
      if ((b.x < 9 && b.vx < 0) || (b.x > g.w - 9 && b.vx > 0)) { b.vx = -b.vx * 0.8; b.vy *= 0.8; b.hop = 0; } else if ((b.y < 9 && b.vy < 0) || (b.y > g.h - 9 && b.vy > 0)) { b.vy = -b.vy * 0.8; b.vx *= 0.8; b.hop = 0; }
      if (!b.hop) ev(g, 'clang', { x: b.x, y: b.y });
    }
    if (b.x < -12 || b.x > g.w + 12 || b.y < -12 || b.y > g.h + 12) { b.gone = true; continue; }
    if (b.kind === 'ours') {
      if ((b.life -= dt) <= 0) b.gone = true;
      for (const e of foes) if (!e.gone && dist(e, b) < e.r + b.r) { b.gone = true; blast(g, b.x, b.y, 10, 0, { r: 16 }); break; }
      continue;
    }
    for (const e of cover) if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 < e.r * e.r) {
      b.gone = true; e.hits--; ev(g, 'block', { x: b.x, y: b.y, kind: e.type });
      if (e.hits <= 0 && !e.gone) { e.gone = true; ev(g, 'fell', { x: e.x, y: e.y, kind: e.type, r: e.r }); }
      break;
    }
    if (b.gone) continue;
    for (const p of g.players) {
      if (p.dead) continue;
      const d = dist(b, p);
      if (p.hold && !p.gift && stack(g, 'inkasso') && p.caught < 5 && d < 26 && b.kind === 'coin') { b.gone = true; p.caught++; ev(g, 'caught', { x: b.x, y: b.y }); break; }
      if (d < b.r + PLAYER_R && p.inv <= 0 && !p.gift) { b.gone = true; hurt(g, p, b.kind); break; }
    }
  }
  g.bullets = g.bullets.filter((b) => !b.gone);
  g.ents = g.ents.filter((e) => !e.gone);
}

function stepPending(g, dt) {
  const due = [];
  g.pending = g.pending.filter((q) => { q.t -= dt; if (q.t > 0) return true; due.push(q); return false; });
  for (const q of due) {
    if (q.ring) {
      const p = g.players[q.p], x = clamp(p.x + Math.cos(q.a) * 150, 2, g.w - 2), y = clamp(p.y + Math.sin(q.a) * 150, 2, g.h - 2);
      if (!p.dead && Math.hypot(x - p.x, y - p.y) > 70) shoot(g, x, y, Math.atan2(p.y - y, p.x - x), 74);
    } else blast(g, q.x, q.y, q.years, q.by, { r: q.r, chain: q.chain });
  }
}

const NONE = { x: 0, y: 0, hold: false };
/** One fixed step. Inputs: { x, y, hold, ax?, ay? } per player. g.events holds what happened in it. */
export function step(g, inputs = []) {
  g.events = [];
  const dt = TICK;
  if (g.phase === 'round') {
    g.pauseT -= dt;
    if (g.pauseT <= 0) { g.round++; startRound(g); ev(g, 'start', { round: g.round }); }
    return g;
  }
  if (g.phase !== 'play') return g;
  g.tick++; g.t += dt;
  for (const p of g.players) movePlayer(g, p, inputs[p.i] || NONE, dt);
  if (g.arrivals.length) {
    g.arrivals = g.arrivals.filter((a) => {
      a.t -= dt * Math.min(1, rateAt(g, a.x, a.y));
      if (a.t > 0) return true;
      const e = add(g, a.type, a.x, a.y);
      e.tx = clamp(a.x, 60, g.w - 60); e.ty = clamp(a.y, 60, g.h - 60); e.move = 2;
      if (a.side !== undefined) e.n = a.side + e.id; // mirrored pair starts on opposite victims
      return false;
    });
  }
  flyBalls(g, dt);
  stepPending(g, dt);
  g.ents = g.ents.filter((e) => !e.gone);
  if (g.phase === 'play') stepEnts(g, dt);
  if (g.phase === 'play') stepBullets(g, dt);
  g.zones = g.zones.filter((z) => (z.t -= dt) > 0);
  if (g.phase !== 'play') return g;
  if (g.place === 'boerse' && !g.players[0].gift) {
    g.marketT -= dt * Math.min(1, g.players[0].rate);
    if (g.marketT <= 0) { g.market = g.market > 0 ? -1 : 1; g.marketT = PHASE; ev(g, 'market', { up: g.market > 0 }); }
  }
  if (g.mode === 'solo') {
    g.idle += dt;
    if (g.idle > 6 && (g.rating || g.credit)) {
      g.credit -= dt * 0.12;
      if (g.credit <= 0) { if (g.rating) { g.rating--; g.credit = 0.7; ev(g, 'rating', { up: false }); } else g.credit = 0; }
    }
    flow(g, dt);
  } else duelFlow(g, dt);
  return g;
}
