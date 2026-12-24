// Puts a game state on the canvas and turns its events into dust, seals, numbers and shakes.
import { RATINGS, MULT, dueOf, enough, isLate, lastMoment, radiusOf, ownerAt } from './rules.js';
import { DEF } from './content.js';
import { t, num } from './i18n.js';
import * as A from './art.js';
const TAU = Math.PI * 2, { INK, CREAM, RED, RUST, GOLD, DISPLAY, TEXT, COAT, circle } = A;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const floorName = (f) => t(f > 6 ? 'fx' : 'f' + f);
/** Figures are drawn larger than they collide: easy to read, forgiving to dodge. */
const BIG = { clerk: 1.28, safe: 1.16, glass: 1.24, mini: 1.3, moth: 1.3, egg: 1.2, cuckoo: 1.25, notary: 1.32, restorer: 1.35, seed: 1.25, wall: 1.08, tower: 1.05, director: 1.12, manager: 0.86 };
const HERO = 1.42;
/** Who comes to the party when the bank is broke. */
const PARTY = ['clerk', 'safe', 'notary', 'glass', 'clerk', 'restorer', 'mini', 'clerk'];

export function makeView(canvas) {
  const c = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const v = { game: null, scale: 1, x: 0, y: 0, portrait: true, w: 0, h: 0, touch: false, worldT: 0, freeze: 0, demo: false, press: null, finale: null, playing: () => false };
  let dpr = 1, bg = null, bgKey = '', desk = null, parts = [], rings = [], floats = [], ghosts = [], shake = 0, jump = [0, 0], ouch = [0, 0], shown = 0, rateFlash = 0, lifeFlash = 0, streak = 0, roomy = false, safe = { t: 0, r: 0, b: 0, l: 0 };
  const probe = document.getElementById('safe'), toolBox = document.getElementById('tools');

  v.resize = () => {
    v.w = innerWidth; v.h = innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(v.w * dpr); canvas.height = Math.round(v.h * dpr);
    const s = getComputedStyle(probe); safe = { t: parseFloat(s.paddingTop) || 0, r: parseFloat(s.paddingRight) || 0, b: parseFloat(s.paddingBottom) || 0, l: parseFloat(s.paddingLeft) || 0 };
    v.portrait = v.game ? v.game.h > v.game.w : v.h > v.w;
    if (!v.game) return;
    const g = v.game, duel = g.mode === 'duel', short = v.h < 460, W = v.w - safe.l - safe.r;
    const fit = (bar, low) => Math.min((W - (W > 600 ? 16 : 6)) / g.w, (v.h - safe.t - safe.b - bar - low) / g.h);
    let bar = short ? 34 : v.w > 700 && v.h > 640 ? 70 : v.h < 700 ? 54 : 62;
    // On a phone held sideways the buttons go beside the note, if there is room.
    roomy = short && (W - g.w * fit(bar, 8)) / 2 >= 56;
    if (short && !roomy) bar = 50;
    if (duel && v.portrait) bar = 54;
    const low = duel && v.portrait ? bar : 9;
    v.bar = bar; v.scale = fit(bar, low);
    v.x = safe.l + (W - g.w * v.scale) / 2;
    const spare = v.h - safe.t - safe.b - bar - low - g.h * v.scale;
    v.y = safe.t + bar + (v.portrait && !duel ? Math.min(spare * 0.25, 40) : spare / 2);
    bgKey = '';
    const right = v.x + g.w * v.scale, css = document.documentElement.style, b = v.button(0);
    const place = roomy ? [right + ((v.w - safe.r - right) - 44) / 2, v.y + 4] : duel && !v.portrait ? [v.w / 2 - 48, v.y - bar / 2 - 23] : duel ? [Math.max(safe.l + 10, v.x + 2) + 144, v.y + g.h * v.scale + bar / 2 - 19] : [Math.min(right, v.w - safe.r - 6) - 96, v.y - bar / 2 - 23];
    toolBox.classList.toggle('tall', roomy);
    css.setProperty('--tools-x', `${place[0]}px`); css.setProperty('--tools-y', `${place[1]}px`);
    css.setProperty('--hint-top', `${v.y + 14}px`);
    css.setProperty('--hint-r', b && !duel ? `${v.w - b.x + b.r + 4}px` : '0px');
    document.getElementById('hint').classList.toggle('left', !!b && !duel);
  };
  v.toWorld = (x, y) => ({ x: (x - v.x) / v.scale, y: (y - v.y) / v.scale });
  /** The clock button for the second finger. */
  v.button = (p) => {
    if (!v.touch || !v.game) return null;
    const r = Math.max(32, Math.min(44, v.w * 0.105)), g = v.game, bottom = v.h - safe.b, side = v.w - safe.r;
    if (g.mode === 'duel') return v.portrait ? { x: p ? safe.l + r + 12 : side - r - 12, y: p ? safe.t + r + 12 : bottom - r - 14, r } : { x: p ? side - r - 10 : safe.l + r + 10, y: bottom - r - 14, r };
    const under = bottom - (v.y + g.h * v.scale);
    return { x: side - r - 14, y: under > r * 2 + 14 ? bottom - Math.min(under / 2, r + 34) : bottom - r - 16, r };
  };
  v.reset = () => { parts = []; rings = []; floats = []; ghosts = []; shake = 0; v.freeze = 0; shown = 0; v.worldT = 0; v.finale = null; v.press = null; ouch = [0, 0]; };

  const spray = (x, y, n, col, sp = 90, size = 3.4, life = 0.7) => {
    if (parts.length > 320) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, r: size * (0.6 + Math.random()), col, t: life * (0.6 + Math.random() * 0.7), max: life, spin: Math.random() * 6 }); }
  };
  /** Paper clouds: a cream puff with an ink edge. */
  const puff = (x, y, n, r = 9, col = CREAM) => { if (parts.length < 320) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + Math.random(), s = 40 + Math.random() * 50; parts.push({ x: x + Math.cos(a) * 6, y: y + Math.sin(a) * 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 12, r: r * (0.7 + Math.random() * 0.6), col, puff: true, t: 0.5 + Math.random() * 0.25, max: 0.7, spin: 0 }); } };
  const float = (x, y, text, o = {}) => floats.push({ x, y, text, t: 0, life: 1.1, size: 17, col: INK, ...o });

  v.events = (g, list) => {
    const me = (e) => g.players[e.p] || g.players[0];
    for (const e of list) switch (e.type) {
      case 'blast': {
        rings.push({ x: e.x, y: e.y, r: e.r, t: 0, life: e.small ? 0.35 : 0.7, big: !e.small, hit: e.hit, col: g.mode === 'duel' ? COAT[e.p] : RED });
        for (const o of e.old) { ghosts.push({ ...o, t: 0, side: o.x < e.x ? -1 : 1 }); if (['tree', 'wall', 'cuckoo', 'sand', 'gold', 'seeds'].includes(o.into)) puff(o.x, o.y, 6); }
        if (e.hit) {
          const top = Math.max(60, e.y - (e.small ? 14 : Math.min(e.r, 110) * 0.75 + 20)); // above, so the ageing stays visible
          if (g.mode === 'solo') {
            if (!e.chain && !e.small) float(e.x, top, `+${num(e.years)} ${t('years')}`, { size: 20, col: RED });
            float(e.x, top + 23, (e.things > 1 && !e.small ? `×${e.things}  ` : '') + num(e.pts), { size: e.small ? 14 : 17 + Math.min(16, e.things * 2.8), col: INK, life: 1.3 });
            if (e.things >= 4 && !e.small) float(e.x, top - 26, t('wow'), { size: 24, col: INK, life: 1.4 });
          } else float(e.x, top, t('yearsN', { n: `+${num(e.years)}` }), { size: 18, col: COAT[e.p] });
          if (!e.small) { shake = Math.min(10, 2.5 + e.things * 1.3 + e.years / 45); v.freeze = Math.min(0.15, 0.045 + e.things * 0.018 + e.years / 2500); }
        }
        break;
      }
      case 'dust': spray(e.x, e.y, 3, GOLD, 60, 3, 0.45); break;
      case 'block': spray(e.x, e.y, 3, e.kind === 'tree' ? '#4f9a58' : RUST, 50, 3, 0.4); break;
      case 'clang': spray(e.x, e.y, 2, CREAM, 50, 3, 0.3); break;
      case 'fell': puff(e.x, e.y, 8, 11); spray(e.x, e.y, 16, e.kind === 'tree' ? '#4f9a58' : RUST, 90, 4); break;
      case 'late': float(e.x, e.y - 44, t('late'), { col: RED, size: 18, life: 1.2 }); break;
      case 'miss': float(clamp(e.x, 40, g.w - 40), clamp(e.y, 24, g.h - 20), t('miss'), { col: RED, size: 19 }); puff(e.x, e.y, 4, 7); break;
      case 'fee': float(e.x, e.y + 36, t('fee'), { size: 15, life: 0.8 }); break;
      case 'overdue': float(e.x, e.y - 46, t('overdue'), { col: RED, size: 22 }); shake = 5; break;
      case 'paid': float(e.x, e.y - 38, t('paid'), { size: 16 }); puff(e.x, e.y + 14, 4, 6); break;
      case 'insured': float(e.x, e.y - 38, t('insured'), { col: RED, size: 19 }); puff(e.x, e.y, 9, 9); break;
      case 'hurt': spray(e.x, e.y, 14, COAT[e.p], 150, 4); puff(e.x, e.y, 7); shake = 11; v.freeze = 0.14; lifeFlash = 1; ouch[e.p] = 0.8; break;
      case 'heal': float(e.x, e.y - 24, t('healed'), { col: RED, size: 19 }); lifeFlash = 1; break;
      case 'gold': float(e.x, e.y + 22, `${t('gold')} +${num(e.pts)}`, { size: 18 }); spray(e.x, e.y, 22, GOLD, 150, 4.4, 1); break;
      case 'merge': rings.push({ x: e.x, y: e.y, r: 60, t: 0, life: 0.5, big: true, hit: true, col: RED }); float(e.x, e.y - 24, g.mode === 'solo' ? t('tennis') : `${e.years}`, { col: RED, size: 20 }); v.freeze = 0.12; shake = 7; break;
      case 'caught': float(e.x, e.y - 12, '+4', { col: RED, size: 15, life: 0.6 }); break;
      case 'boss': for (let i = 0; i < 5; i++) { spray(e.x + (i - 2) * 14, e.y, 12, i % 2 ? RUST : GOLD, 220, 5, 1.3); puff(e.x + (i - 2) * 18, e.y, 5, 15); } shake = 16; v.freeze = 0.4; rings.push({ x: e.x, y: e.y, r: 260, t: 0, life: 1.2, big: true, hit: true, col: GOLD }); break;
      case 'throw': if (e.p !== 'boss') jump[e.p] = 1; break;
      case 'rating': rateFlash = e.up ? 1 : -1; break;
      case 'collect': rings.push({ x: me(e).x, y: me(e).y, r: 150, t: 0, life: 0.6, big: false, hit: false, col: INK }); break;
      case 'hatch': puff(e.x, e.y, 7, 8); shake = 3; break;
      case 'restore': puff(e.x, e.y, 6, 9, '#8fd0c0'); break;
    }
    if (v.demo) { shake = 0; v.freeze = 0; }
  };

  function text(s, x, y, size, col = INK, align = 'center', outline = CREAM, font = DISPLAY) {
    c.font = `900 ${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (outline) { c.strokeStyle = outline; c.lineWidth = Math.max(4, size * 0.28); c.strokeText(s, x, y); }
    c.fillStyle = col; c.fillText(s, x, y);
  }
  /** A small price tag with the years on it. */
  function tag(s, x, y, size, fill = RED, ink = CREAM) {
    c.font = `900 ${size}px ${DISPLAY}`; const w = c.measureText(s).width + size * 0.8, hh = size * 1.3;
    c.beginPath(); c.roundRect(x - w / 2, y - hh / 2, w, hh, size * 0.35); c.fillStyle = fill; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; c.fillText(s, x, y + size * 0.05);
  }
  /** Debt is always the same thing: a red seal with an ink edge and a turning cream pattern. */
  function debtSeal(r, n, rot, col, hole = 0) {
    A.seal(c, r, n, Math.min(3, r * 0.07), rot); if (hole) { c.moveTo(hole, 0); c.arc(0, 0, hole, 0, TAU, true); }
    c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
    if (r - hole > 7) { c.strokeStyle = CREAM; c.lineWidth = 1.7; c.globalAlpha *= 0.85; A.rosette(c, hole ? hole + 3 : r * 0.3, r - 4, n, 1, -rot * 1.6, n * 12); c.globalAlpha = 1; }
  }

  function drawDebt(g, p, now) {
    // The debt itself: a seal that swells around you, and a ring that runs out on payday.
    const r = 27 + Math.sqrt(p.years) * 1.9, late = isLate(g, p), due = p.gift ? 2.5 : dueOf(g, p), left = clamp(1 - p.t / due, 0, 1);
    const n = 9 + Math.min(12, Math.floor(p.years / 14)), wob = late && !calm.matches ? Math.sin(now * 60) * 1.6 : 0;
    c.save(); c.translate(p.x + wob, p.y);
    c.globalAlpha = 0.88; debtSeal(r, n, now * 0.7, g.mode === 'duel' ? COAT[p.i] : RED, 21); c.globalAlpha = 1;
    const R = r + 8;
    if (!p.gift) {
      c.lineCap = 'butt';
      c.lineWidth = 9; c.strokeStyle = INK; circle(c, 0, 0, R); c.stroke(); c.lineWidth = 5; c.strokeStyle = CREAM; c.stroke();
      const z = (lastMoment(g) / due) * TAU, s = -Math.PI / 2;
      c.strokeStyle = late ? GOLD : g.mode === 'duel' ? COAT[p.i] : RED; c.beginPath(); c.arc(0, 0, R, s, s + left * TAU); c.stroke();
      if (!late) { c.strokeStyle = INK; c.beginPath(); c.arc(0, 0, R, s, s + Math.min(z, left * TAU)); c.stroke(); }
      c.lineCap = 'round';
    }
    c.restore();
    tag(String(Math.round(p.years * (late ? 1.5 : 1))), p.x, p.y + (p.y < 84 ? R + 16 : -R - 14), late ? 23 : 16 + Math.min(6, p.years / 20), late ? GOLD : g.mode === 'duel' ? COAT[p.i] : RED, late ? INK : CREAM);
  }

  /** Everybody this throw would finish off knows it. */
  function victims(g) {
    const s = new Set();
    for (const p of g.players) { if (!p.hold || !p.lock) continue; const Y = p.years * (isLate(g, p) ? 1.5 : 1), R = p.gift ? 125 : radiusOf(Y); for (const e of g.ents) if (e.foe && enough(e, Y) && Math.hypot(e.x - p.lock.x, e.y - p.lock.y) < R + e.r * 0.6) s.add(e); }
    return s;
  }
  function drawAim(g, p, now) {
    if (!p.hold) return;
    const l = p.lock, late = isLate(g, p), Y = p.years * (late ? 1.5 : 1), R0 = 38 + Math.sqrt(p.years) * 1.9, col = g.mode === 'duel' ? COAT[p.i] : RED;
    const d = l ? Math.hypot(l.x - p.x, l.y - p.y) : 900;
    if (l) {
      const R = p.gift ? 40 + 85 * clamp(p.t / 1.1, 0, 1) : radiusOf(Y) * (g.mode === 'duel' ? 0.85 : 1);
      c.globalAlpha = 0.2; c.fillStyle = col; circle(c, l.x, l.y, R); c.fill(); c.globalAlpha = 1; c.lineWidth = 3; c.strokeStyle = col; c.setLineDash([9, 7]); c.lineDashOffset = -now * 30; circle(c, l.x, l.y, R); c.stroke(); c.setLineDash([]);
    }
    if (d > R0 + 12) { c.lineWidth = 6; c.strokeStyle = CREAM; c.setLineDash([1, 13]); c.lineDashOffset = -now * 60; const q = d - (l ? (l.r || 12) + 12 : 0); for (const [w, s] of [[8, INK], [4.4, CREAM]]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); c.moveTo(p.x + Math.cos(p.aim) * R0, p.y + Math.sin(p.aim) * R0); c.lineTo(p.x + Math.cos(p.aim) * q, p.y + Math.sin(p.aim) * q); c.stroke(); } c.setLineDash([]); }
  }
  /** How many years are still missing until the target gives in. */
  function drawNeed(g, p) {
    const l = p.lock; if (!p.hold || !l || !l.type || p.gift) return;
    const Y = p.years * (isLate(g, p) ? 1.5 : 1); if (DEF[l.type].boss || enough(l, Y)) return;
    tag(String(Math.ceil(DEF[l.type].need - (l.type === 'egg' ? 0 : l.age || 0))), l.x, l.y - (l.r || 12) * 1.4 - 14, 15, CREAM, INK);
  }

  function drawEnt(g, e, now, scared) {
    const k = v.scale * dpr, d = DEF[e.type], q = ownerAt(g, e.x, e.y), look = Math.atan2(q.y - e.y, q.x - e.x), big = BIG[e.type] || 1;
    const born = clamp((g.t - e.born) / 0.35, 0, 1), pop = d.prop || e.type === 'mini' || e.type === 'cuckoo' ? 1 - (1 - born) ** 2 * Math.cos(born * 9) : 1;
    c.save(); c.translate(e.x, e.y);
    c.globalAlpha = 0.22; c.fillStyle = INK; c.beginPath(); c.ellipse(3, e.r * (e.type === 'tree' ? 0.95 : 1.15), e.r * 1.05, e.r * 0.34, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    if (pop !== 1) c.scale(pop, pop);
    // A shot announces itself: a ring closes in on the shooter.
    if (e.wind > 0 && e.foe && e.type !== 'restorer' && !d.boss && !scared) { c.strokeStyle = CREAM; c.lineWidth = 5; circle(c, 0, 0, e.r * big + 5 + (1 - e.wind) * 14); c.stroke(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); }
    const dizzy = e.stun > 0 || e.flash > 0;
    if ((dizzy || scared) && !calm.matches) c.translate(Math.sin(now * 70 + e.id) * (dizzy ? 2.2 : 1.1), 0);
    const wob = e.type === 'clerk' || e.type === 'mini' ? Math.sin(v.worldT * 7 + e.id) * 0.1 + (e.wind || 0) * Math.sin(now * 50) * 0.08 : e.type === 'director' || e.type === 'manager' ? Math.sin(v.worldT * 3) * 0.05 : e.foe ? Math.sin(v.worldT * 4 + e.id) * 0.04 : 0;
    const crouch = (e.wind || 0) * 0.1 * (d.boss ? 0 : 1);
    if (big !== 1 || crouch) c.scale(big * (1 + crouch), big * (1 - crouch));
    if (e.type === 'moth') A.moth(c, v.worldT, e.id);
    else if (e.type === 'cuckoo') A.cuckoo(c, e.a, e.wind, v.worldT);
    else {
      c.rotate(wob);
      const type = e.type === 'manager' ? 'director' : e.type, s = e.type === 'tree' ? e.r / 30 : 1;
      const aged = d.boss ? (1 - e.hp / e.max) * 0.8 : d.prop ? 0 : clamp((e.age / d.need) * 0.8, 0, 1);
      if (e.type === 'tree') c.globalAlpha = g.players.some((p) => Math.hypot(p.x - e.x, p.y - e.y) < e.r + 12) ? 0.6 : 1;
      if (s !== 1) c.scale(s, s);
      A.body(c, type, k, 1, aged); A.detail(c, { ...e, type }, look, v.worldT, dizzy ? 'dizzy' : scared ? 'scared' : 'angry');
    }
    c.restore();
    if ((e.type === 'tree' || e.type === 'wall') && e.hits < 8) { const n = Math.ceil(e.hits / 2); c.fillStyle = INK; for (let i = 0; i < n; i++) { circle(c, e.x + (i - (n - 1) / 2) * 8, e.y + e.r + 7, 2.6); c.fill(); } }
    if (e.type === 'notary' && e.wind > 0) { const hot = e.fire < 0.38; line(e.x, e.y, e.a, 900, hot ? 7 : 4, INK, hot ? [] : [10, 8]); line(e.x, e.y, e.a, 900, hot ? 3.6 : 1.8, hot ? RED : CREAM, hot ? [] : [10, 8]); }
    if (e.type === 'cuckoo' && e.wind > 0 && !e.dash) { c.globalAlpha = 0.3; line(e.x, e.y, e.a, 290, 26, RED, []); c.globalAlpha = 1; line(e.x, e.y, e.a, 290, 2.6, INK, [8, 7]); }
    if (d.boss && e.mode !== 'enter') {
      const w = e.type === 'manager' ? 60 : 96, y = e.y + (e.type === 'tower' ? 62 : e.r * 1.2 + 14), f = clamp(e.hp / e.max, 0, 1); c.beginPath(); c.roundRect(e.x - w / 2, y, w, 10, 4); c.fillStyle = CREAM; c.fill(); if (f > 0.03) { c.beginPath(); c.roundRect(e.x - w / 2, y, w * f, 10, 4); c.fillStyle = RED; c.fill(); } c.beginPath(); c.roundRect(e.x - w / 2, y, w, 10, 4); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
      if (e.debt > 0) { c.save(); c.translate(e.x, e.y); c.globalAlpha = 0.8; debtSeal(40 + e.debt * 18, 14, now * 2, RED, 36); c.restore(); }
    }
  }
  function line(x, y, a, l, w, col, dash) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); c.setLineDash([]); }

  /** Ageing in fast motion: a white beard shoots out, then the old thing falls to pieces. Notaries walk off into retirement. */
  function drawGhost(o, dt) {
    o.t += dt; const plain = ['tree', 'cuckoo', 'wall', 'sand', 'gold', 'seeds'].includes(o.into), gone = o.into === 'retired';
    if (plain || o.type === 'moth' || o.type === 'cuckoo') { if (!o.done && !plain) { o.done = true; puff(o.x, o.y, 5, 7); } o.over = true; return; }
    const type = o.into === 'fossil' ? 'fossil' : o.type === 'manager' ? 'director' : o.type, big = (BIG[o.type] || 1), boss = type === 'director' || type === 'tower', hold = boss ? 1.1 : 0.42;
    c.save(); c.translate(o.x, o.y); c.lineCap = c.lineJoin = 'round';
    if (gone) {
      const f = o.t / 2.1; if (f > 1) { o.over = true; c.restore(); return; }
      c.globalAlpha = f > 0.8 ? (1 - f) * 5 : 1; c.translate(o.side * Math.max(0, o.t - 0.4) * 46, -Math.abs(Math.sin(o.t * 8)) * 4); c.scale(big, big); c.rotate(Math.sin(o.t * 8) * 0.08);
      A.body(c, type, v.scale * dpr, 1, 0.25); A.detail(c, { type, hp: 0, max: 1, wind: 0, a: 0 }, 0, 0, 'old');
      c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(o.side * 17, 18); c.lineTo(o.side * 17, 1); c.arc(o.side * 13, 1, 4, 0, Math.PI, true); c.stroke(); c.restore(); return;
    }
    if (o.t < hold) {
      const f = o.t / hold, pop = 1 + 0.32 * Math.sin(Math.min(1, f * 2.2) * Math.PI) + f * 0.06, sh = calm.matches ? 0 : Math.sin(o.t * 90) * 2.4 * f;
      c.translate(sh, 0); c.scale(big * pop, big * (pop - f * 0.12)); A.body(c, type, v.scale * dpr, 1, type === 'fossil' ? 0 : Math.min(1, f * 1.6)); if (type !== 'fossil') A.detail(c, { type, hp: 0, max: 1, wind: 0 }, 0, 0, 'old');
    } else {
      if (!o.done) {
        o.done = true; puff(0 + o.x, o.y, boss ? 14 : 6, boss ? 16 : 9);
        const col = { clerk: '#e2574c', safe: '#4f7fa3', glass: '#9a5fb0', mini: '#f08aa5', restorer: '#2f9c86', tower: '#b0683a', director: '#2f5f52', fossil: '#a9a596' }[type] || RUST;
        for (let i = 0; i < (boss ? 16 : 7); i++) { const a = Math.random() * TAU, s = 60 + Math.random() * (boss ? 190 : 100); parts.push({ x: o.x, y: o.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, r: (boss ? 9 : 5) * (0.7 + Math.random() * 0.7), col: i % 3 ? (i % 2 ? RUST : col) : GOLD, shard: true, t: 0.8, max: 0.8, spin: Math.random() * 6 }); }
      }
      o.over = true;
    }
    c.restore();
  }

  function tint(g, p, clipHalf) {
    const slow = p.gift && g.lesson && !p.hold ? 0 : clamp((1 - p.rate) / 0.75, 0, 1), fast = clamp(p.rate - 1, 0, 1);
    if (slow < 0.02 && fast < 0.02) return;
    c.save();
    if (clipHalf) clipHalf();
    if (slow > 0.02) {
      c.globalAlpha = slow * 0.3; c.fillStyle = '#6a4a9c'; c.fillRect(0, 0, g.w, g.h);
      c.globalAlpha = slow * 0.3; c.strokeStyle = CREAM; c.lineWidth = 2.4;
      for (let i = 1; i < 6; i++) { circle(c, p.x, p.y, 80 + i * 70 - ((v.worldT * 60) % 70)); c.stroke(); }
    }
    if (fast > 0.02) {
      c.globalAlpha = fast * 0.3; c.fillStyle = GOLD; c.fillRect(0, 0, g.w, g.h);
      c.globalAlpha = fast * 0.75; c.strokeStyle = CREAM; c.lineWidth = 3; c.beginPath();
      if (!calm.matches) for (let i = 0; i < 22; i++) { const y = ((i * 97) % g.h), x = (((i * 0.618) % 1) * (g.w + 160) + streak * (500 + (i % 5) * 90)) % (g.w + 160) - 80; c.moveTo(x, y); c.lineTo(x + 50 + (i % 4) * 14, y); }
      c.stroke();
    }
    c.restore();
  }

  function drawHero(g, p, now) {
    if (p.dead) return;
    if (p.pay > 0) {
      const f = p.pay / Math.max(p.payMax, 0.1), s = -Math.PI / 2; c.lineCap = 'butt'; c.strokeStyle = INK; c.lineWidth = 11; circle(c, p.x, p.y, 33); c.stroke(); c.strokeStyle = CREAM; c.lineWidth = 6; c.stroke();
      c.strokeStyle = GOLD; c.beginPath(); c.arc(p.x, p.y, 33, s, s + f * TAU); c.stroke(); c.lineCap = 'round';
      tag(t('payNow'), p.x, p.y + (p.y > g.h - 74 ? -52 : 52), 16, GOLD, INK);
    }
    if (p.hold || (p.gift && g.lesson && p.t > 0.02)) drawDebt(g, p, now);
    if (p.fee > 0 && !(p.pay > 0)) { c.strokeStyle = INK; c.lineWidth = 8; circle(c, p.x, p.y, 29); c.stroke(); c.strokeStyle = CREAM; c.lineWidth = 4; c.beginPath(); c.arc(p.x, p.y, 29, -Math.PI / 2, -Math.PI / 2 + (p.fee / 0.9) * TAU); c.stroke(); }
    c.save(); c.translate(p.x, p.y);
    c.globalAlpha = 0.24; c.fillStyle = INK; c.beginPath(); c.ellipse(2, 21, 15, 5, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    if (p.inv > 0 && !p.gift) c.globalAlpha = 0.72 + 0.24 * Math.sin(now * 14);
    const j = jump[p.i]; c.scale(HERO * (1 + j * 0.25), HERO * (1 - j * 0.18));
    A.hero(c, p.i, p, now, { blink: (now + p.i) % 3.4 < 0.12, hat: g.account, ouch: ouch[p.i] > 0 || p.pay > 0, strain: p.hold && !p.gift && isLate(g, p) });
    c.restore();
    if (g.terms.cover && p.insure <= 0) { c.save(); c.translate(p.x + 21, p.y - 26); c.scale(0.42, 0.42); c.translate(-24, -24); A.termIcon(c, 'cover', INK); c.restore(); }
  }
  /** Shows the gesture instead of explaining it: press, hold, let go. */
  function drawPress(g, now) {
    const p = g.players[0], up = v.press === 'up', bob = Math.sin(now * 7);
    if (v.touch) {
      const b = v.button(0), r = b.r + 10 + (up ? 14 + bob * 7 : 6 - bob * 6); c.strokeStyle = CREAM; c.lineWidth = 8; circle(c, b.x, b.y, r); c.stroke(); c.strokeStyle = up ? INK : RED; c.lineWidth = 4; c.stroke();
      const y = b.y - b.r - 34 + (up ? -10 : bob * 7), dir = up ? -1 : 1; c.save(); c.translate(b.x, y); c.scale(1, dir); c.beginPath(); c.moveTo(-8, -18); c.lineTo(8, -18); c.lineTo(8, -2); c.lineTo(17, -2); c.lineTo(0, 17); c.lineTo(-17, -2); c.lineTo(-8, -2); c.closePath(); c.fillStyle = up ? CREAM : RED; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.restore(); return;
    }
    const x = v.x + p.x * v.scale, y = Math.min(v.h - 40, v.y + p.y * v.scale + 64 * v.scale), down = up ? 0 : bob > 0 ? 4 : 0;
    // Space bar and mouse, side by side.
    c.save(); c.translate(x - 26, y + down); c.beginPath(); c.roundRect(-44, -13, 88, 28, 8); c.fillStyle = INK; c.fill(); c.beginPath(); c.roundRect(-44, -17 + down * 0.5, 88, 27, 8); c.fillStyle = up ? CREAM : RED; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.strokeStyle = up ? INK : CREAM; c.beginPath(); c.moveTo(-14, -5); c.lineTo(-14, 1); c.lineTo(14, 1); c.lineTo(14, -5); c.stroke(); c.restore();
    c.save(); c.translate(x + 46, y); c.beginPath(); c.roundRect(-13, -20, 26, 38, 13); c.fillStyle = CREAM; c.fill(); c.save(); c.clip(); if (!up) { c.fillStyle = RED; c.fillRect(-13, -20, 13, 16); } c.restore(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.beginPath(); c.moveTo(-13, -4); c.lineTo(13, -4); c.moveTo(0, -20); c.lineTo(0, -4); c.stroke(); c.restore();
  }
  /** The bank is broke: gold everywhere, and all the pensioners dance. */
  function drawFinale(g, dt, now) {
    const f = v.finale; f.t += dt; const u = clamp(f.t / 0.7, 0, 1), cx = g.w / 2, cy = g.h * 0.52, tall = g.h > g.w, m = calm.matches ? 0 : 1;
    c.globalAlpha = u; c.fillStyle = GOLD; c.fillRect(0, 0, g.w, g.h);
    c.save(); c.translate(cx, cy); c.rotate(now * 0.12 * m); c.fillStyle = '#fbdc85'; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 900, (i / 12) * TAU, ((i + 0.5) / 12) * TAU); c.closePath(); c.fill(); } c.restore();
    const cs = A.coin(c, v.scale * dpr);
    for (let i = 0; i < 46; i++) { const y = ((i * 71.7) % 100) / 100 * (g.h + 200) + f.t * (110 + (i % 5) * 34) * m, x = (i * 0.618 % 1) * g.w, w = 26 * (m ? Math.abs(Math.cos(f.t * 5 + i)) * 0.8 + 0.2 : 1); c.drawImage(cs, x - w / 2, (y % (g.h + 200)) - 100, w, 26); }
    const n = PARTY.length;
    const dance = (type, x, y, i, s) => { c.save(); c.translate(x, y - Math.abs(Math.sin(f.t * 6 + i * 0.8)) * 11 * m); c.scale(s, s); c.rotate(Math.sin(f.t * 6 + i) * 0.12 * m); A.body(c, type, v.scale * dpr, 1, 0.25); A.detail(c, { type, hp: 0, max: 1, wind: 0, a: 0 }, 0, f.t, 'old'); c.restore(); };
    for (let i = 0; i < n; i++) {
      // They come in from both sides and form an arch around you.
      const come = clamp((f.t - 0.3 - i * 0.12) / 0.7, 0, 1), e = 1 - (1 - come) ** 3, a = Math.PI * (0.02 + (i / (n - 1)) * 0.96), R = tall ? 150 : 122, x = cx + Math.cos(a) * R * (tall ? 1 : 2), y = cy + (tall ? 70 : 40) + Math.sin(a) * R * (tall ? 0.75 : 0.62);
      dance(PARTY[i], x + (1 - e) * (x > cx ? 260 : -260), y, i, 1.5);
    }
    const drop = clamp((f.t - 0.9) / 0.5, 0, 1); dance('director', cx, cy - (tall ? 108 : 62) - (1 - drop) ** 2 * 400, 3, tall ? 1.15 : 0.95);
    const p = g.players[0], k = 1 - (1 - u) ** 3; c.save(); c.translate(p.x + (cx - p.x) * k, p.y + (cy + 26 - p.y) * k - Math.abs(Math.sin(f.t * 7)) * 20 * m); c.scale(2.3, 2.3); A.hero(c, 0, { vx: 0, vy: 0, fx: 0, fy: 0.4 }, 0, { cheer: true, hat: g.account }); c.restore();
    c.globalAlpha = 1;
  }

  v.draw = (dt, now) => {
    const g = v.game;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = A.noteOf(g ? g.floor : 1);
    c.fillStyle = n.deep; c.fillRect(0, 0, v.w, v.h);
    if (!g) return;
    // The desk under the note.
    if (!desk) { const q = document.createElement('canvas'); q.width = q.height = 64; const d = q.getContext('2d'); d.strokeStyle = 'rgba(255,246,224,.13)'; d.lineWidth = 2; for (const [x, y] of [[32, 32], [0, 0], [64, 0], [0, 64], [64, 64]]) for (const r of [8, 18, 28]) { circle(d, x, y, r); d.stroke(); } desk = c.createPattern(q, 'repeat'); }
    c.fillStyle = desk; c.fillRect(0, 0, v.w, v.h);
    const label = g.mode === 'duel' ? t('title') : floorName(g.floor), key = `${g.floor}|${label}|${v.scale}|${g.arena}|${g.place}`;
    if (key !== bgKey) { bg = A.paper(g.w, g.h, v.scale * dpr, g.floor, label, g.place); bgKey = key; }
    const p0 = g.players[0]; v.worldT += dt * p0.rate; streak += dt;
    shake = Math.max(0, shake - dt * 26); jump = jump.map((j) => Math.max(0, j - dt * 5)); ouch = ouch.map((j) => Math.max(0, j - dt));
    const sh = calm.matches ? 0 : shake;
    c.save(); c.translate(v.x + (Math.random() - 0.5) * sh, v.y + (Math.random() - 0.5) * sh); c.scale(v.scale, v.scale);
    c.lineCap = c.lineJoin = 'round';
    const edge = 3 / v.scale; c.fillStyle = INK; c.beginPath(); c.roundRect(-edge, -edge, g.w + edge * 2, g.h + edge * 3.2, 8); c.fill();
    c.save(); c.beginPath(); c.roundRect(0, 0, g.w, g.h, 6); c.clip();
    c.drawImage(bg, 0, 0, g.w, g.h);
    if (v.finale) drawFinale(g, dt, now); else field(g, dt, now, n);
    c.restore(); // arena clip
    if (!v.finale) for (const f of floats) { f.t += dt; const u = f.t / f.life; if (u > 1) continue; c.globalAlpha = clamp((1 - u) * 4, 0, 1); const s = f.size * (u < 0.1 ? 0.5 + u * 7 : 1.2 - Math.min(0.2, (u - 0.1) * 2)); c.font = `900 ${s}px ${DISPLAY}`; const hw = c.measureText(f.text).width / 2 + 6; text(f.text, clamp(f.x, hw, Math.max(hw, g.w - hw)), Math.max(14, f.y - u * 30), s, f.col); }
    floats = floats.filter((f) => f.t < f.life); c.globalAlpha = 1;
    c.restore();
    if (!v.demo) { hud(g, dt, now); if (v.press && v.playing() && !v.finale) drawPress(g, now); }
  };

  function field(g, dt, now, n) {
    const p0 = g.players[0];
    // The floor clock runs at the speed of the world, so slow and fast can be seen anywhere.
    if (g.mode === 'solo') {
      const m = Math.min(g.w, g.h) * 0.44, a = v.worldT * 1.6 - Math.PI / 2; c.save(); c.translate(g.w / 2, g.h / 2); c.globalAlpha = 0.32; c.strokeStyle = c.fillStyle = n.deep;
      for (let i = 0; i < 12; i++) { const b = (i * TAU) / 12; c.lineWidth = i % 3 ? 4 : 7; c.beginPath(); c.moveTo(Math.cos(b) * m, Math.sin(b) * m); c.lineTo(Math.cos(b) * (m - 10), Math.sin(b) * (m - 10)); c.stroke(); }
      c.lineWidth = 5; c.beginPath(); c.moveTo(Math.cos(a) * -18, Math.sin(a) * -18); c.lineTo(Math.cos(a) * (m - 16), Math.sin(a) * (m - 16)); c.stroke(); circle(c, 0, 0, 8); c.fill(); c.restore();
    }
    if (g.market) { c.globalAlpha = 0.2; c.fillStyle = g.market > 0 ? '#e2574c' : '#4f7fa3'; c.fillRect(0, 0, g.w, g.h); c.globalAlpha = 1; }
    if (g.mode === 'duel') {
      const [a, b] = g.players, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x);
      const half = (s) => () => { c.translate(mx, my); c.rotate(ang); c.beginPath(); c.rect(s > 0 ? 0 : -1500, -1500, 1500, 3000); c.clip(); c.rotate(-ang); c.translate(-mx, -my); };
      for (const [i, s] of [[0, -1], [1, 1]]) { c.save(); half(s)(); c.globalAlpha = 0.15; c.fillStyle = COAT[i]; c.fillRect(0, 0, g.w, g.h); c.restore(); tint(g, g.players[i], half(s)); }
      c.save(); c.translate(mx, my); c.rotate(ang + Math.PI / 2); for (const [w, s] of [[7, INK], [3, CREAM]]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); for (let x = -900; x <= 900; x += 6) { const y = Math.sin(x / 14 + now * 2) * 5; if (x > -900) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); } c.restore();
    } else tint(g, p0);

    for (const z of g.zones) { c.globalAlpha = Math.min(1, z.t) * 0.85; c.fillStyle = '#f3d68a'; circle(c, z.x, z.y, z.r); c.fill(); c.strokeStyle = '#b98842'; c.lineWidth = 2.4; c.setLineDash([3, 8]); c.stroke(); c.setLineDash([]); c.fillStyle = '#b98842'; for (let i = 0; i < 20; i++) { const a = i * 2.4, r = Math.sqrt(i / 20) * z.r * 0.86; circle(c, z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, 1.8); c.fill(); } c.globalAlpha = 1; }
    for (const p of g.players) if (!p.dead) drawAim(g, p, now);
    const fear = victims(g);
    for (const e of g.ents) if (e.type === 'seed' || e.type === 'wall') drawEnt(g, e, now, false);
    for (const a of g.arrivals) {
      const y = clamp(a.y, 26, g.h - 26), x = clamp(a.x, 26, g.w - 26), f = clamp(a.t / 1.2, 0, 1);
      c.setLineDash([6, 7]); c.lineDashOffset = now * 20; circle(c, x, y, DEF[a.type].r * 0.9 + 10 + f * 16); c.strokeStyle = CREAM; c.lineWidth = 6; c.stroke(); c.strokeStyle = DEF[a.type].prop && a.type !== 'egg' ? '#2f7a4f' : INK; c.lineWidth = 2.6; c.stroke(); c.setLineDash([]);
      const s = 34 * (1.1 - f * 0.5); c.save(); c.globalAlpha = 0.9 - 0.4 * f; c.translate(x - s / 2, y - s / 2); A.portrait(c, a.type, s); c.restore();
    }
    for (const e of g.ents) if (e.type !== 'seed' && e.type !== 'wall' && e.type !== 'tree') drawEnt(g, e, now, fear.has(e));
    for (const o of ghosts) drawGhost(o, dt); ghosts = ghosts.filter((o) => !o.over);
    for (const e of g.ents) if (e.type === 'tree') drawEnt(g, e, now, false);
    for (const p of g.players) drawHero(g, p, now);
    for (const p of g.players) if (!p.dead) drawNeed(g, p);
    const cs = A.coin(c, v.scale * dpr);
    for (const b of g.bullets) {
      if (b.kind === 'coin') c.drawImage(cs, b.x - 12, b.y - 12, 24, 24);
      else if (b.kind === 'ours') { circle(c, b.x, b.y, 6); c.fillStyle = RED; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); } else { const a = Math.atan2(b.vy, b.vx) + Math.PI; line(b.x, b.y, a, 28, 11, INK, []); line(b.x, b.y, a, 28, 6, GOLD, []); circle(c, b.x, b.y, 6); c.fillStyle = CREAM; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke(); }
    }
    for (const b of g.balls) {
      const col = b.by === 'boss' ? '#2f5f52' : g.mode === 'duel' ? COAT[b.by] : RED;
      c.save(); c.translate(b.x, b.y); debtSeal(b.r + 6, 9 + Math.min(8, Math.floor(b.years / 20)), now * 9, col); c.restore();
      if (parts.length < 300) parts.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, r: 5, col, t: 0.4, max: 0.4, spin: 0 });
      if (b.by === 'boss') tag(String(b.years), b.x, b.y - b.r - 20, 16, col);
    }
    for (const r of rings) {
      r.t += dt; const f = clamp(r.t / r.life, 0, 1), out = 1 - (1 - f) ** 3, R = r.r * out;
      c.save(); c.translate(r.x, r.y);
      if (r.big) { c.globalAlpha = (1 - f) * 0.55; A.seal(c, R, 18, 5, f * 0.8); c.fillStyle = r.hit ? GOLD : r.col; c.fill(); c.globalAlpha = clamp((1 - f) * 1.8, 0, 1); c.strokeStyle = INK; c.lineWidth = 9 * (1 - f) + 2; c.stroke(); c.strokeStyle = r.col; c.lineWidth = 5 * (1 - f) + 0.5; c.stroke(); } else { c.globalAlpha = (1 - f) * 0.8; c.strokeStyle = r.col; c.lineWidth = 4 * (1 - f) + 1; circle(c, 0, 0, R); c.stroke(); }
      c.restore();
    }
    rings = rings.filter((r) => r.t < r.life);
    for (const p of parts) {
      p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; const drag = p.puff ? 3.4 : 2.4; p.vx *= 1 - drag * dt; p.vy = p.vy * (1 - drag * dt) + (p.puff ? -14 : p.shard ? 260 : 90) * dt;
      const f = clamp(p.t / p.max, 0, 1); c.fillStyle = p.col;
      if (p.puff) { circle(c, p.x, p.y, p.r * Math.sin(Math.min(1, f * 1.5) * Math.PI / 2)); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); } else if (p.shard) { c.save(); c.translate(p.x, p.y); c.rotate(p.spin + p.t * 9); const r = p.r * Math.min(1, f * 3); c.beginPath(); c.moveTo(-r, -r * 0.6); c.lineTo(r * 0.8, -r); c.lineTo(r, r * 0.7); c.lineTo(-r * 0.5, r); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.restore(); } else { c.globalAlpha = Math.min(1, f * 2); c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r); c.globalAlpha = 1; }
    }
    parts = parts.filter((p) => p.t > 0);
  }

  function hearts(p, x, y, dir, s) { for (let i = 0; i < p.maxLives; i++) { const hx = x + dir * i * s * 2.4; A.heart(c, hx, y, s * (1 + (i === p.lives || i === p.lives - 1 ? lifeFlash * 0.45 : 0))); c.fillStyle = i < p.lives ? RED : 'rgba(43,27,51,.35)'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); } }
  function mark(i, x, y) { c.beginPath(); if (i) { c.moveTo(x, y - 10); c.lineTo(x + 10, y); c.lineTo(x, y + 10); c.lineTo(x - 10, y); c.closePath(); } else c.arc(x, y, 8.5, 0, TAU); c.fillStyle = COAT[i]; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke(); }
  function hud(g, dt, now) {
    const mid = v.y - v.bar / 2 - 1, L = Math.max(safe.l + 10, v.x + 2), edge = Math.min(v.w - safe.r - 10, v.x + g.w * v.scale), R = edge - (g.mode === 'duel' || roomy ? 0 : 104), small = v.bar < 52;
    rateFlash *= 1 - Math.min(1, dt * 3); lifeFlash = Math.max(0, lifeFlash - dt * 2);
    if (g.mode === 'solo') {
      const k = v.bar > 66 ? 1.25 : 1, y1 = small ? mid : mid - 11 * k, y2 = mid + 13 * k;
      shown += (g.score - shown) * Math.min(1, dt * 10); if (g.score - shown < 1) shown = g.score;
      const size = (small ? 25 : 28) * k; text(num(Math.round(shown)), L, y1, size, CREAM, 'left', INK); const w = c.measureText(num(Math.round(shown))).width;
      hearts(g.players[0], L + w + 20 * k, y1, 1, 8 * k);
      const where = `${g.floor > 6 ? t('overWord', { n: g.floor - 6 }) : t('floorWord', { n: g.floor })}`, rx = R - 2, need = 1 + g.rating * 0.6, s = 1 + Math.abs(rateFlash) * 0.35;
      const rate = `${RATINGS[g.rating]} ×${num(MULT[g.rating], 1)}`, col = rateFlash < -0.05 ? '#ffb3b3' : rateFlash > 0.05 ? GOLD : CREAM, yr = small ? mid : y2;
      if (small) { if (v.w > 560) text(where, v.x + g.w * v.scale / 2, mid, 17, CREAM, 'center', INK, TEXT); } else text(where, L, y2, 15.5 * k, CREAM, 'left', INK, TEXT);
      // Credit rating: the multiplier, with its progress as a bar.
      const bw = 54 * k, bh = 9; text(rate, rx - bw - 9, yr, 17 * k * s, col, 'right', INK);
      c.beginPath(); c.roundRect(rx - bw, yr - bh / 2, bw, bh, 4); c.fillStyle = 'rgba(43,27,51,.4)'; c.fill(); const f = clamp(g.credit / need, 0, 1); if (f > 0.05) { c.beginPath(); c.roundRect(rx - bw, yr - bh / 2, bw * f, bh, 4); c.fillStyle = g.idle > 6 && g.credit > 0 ? RED : GOLD; c.fill(); } c.beginPath(); c.roundRect(rx - bw, yr - bh / 2, bw, bh, 4); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    } else {
      const row = (p, x, y, dir) => { mark(p.i, x + dir * 10, y); hearts(p, x + dir * 34, y, dir, 8); for (let i = 0; i < 2; i++) { circle(c, x + dir * (102 + i * 20), y, 7); c.fillStyle = i < p.wins ? GOLD : 'rgba(43,27,51,.35)'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); } if (v.w > 700) text(t('player' + (p.i + 1)), x + dir * 140, y, 18, CREAM, dir > 0 ? 'left' : 'right', INK); };
      if (v.portrait) { const y = v.y + g.h * v.scale + v.bar / 2; c.save(); c.translate(v.w, 2 * mid); c.rotate(Math.PI); row(g.players[1], v.w - edge, mid, 1); c.restore(); row(g.players[0], L, y, 1); } else { row(g.players[0], L, mid, 1); row(g.players[1], edge, mid, -1); }
    }
    if (v.finale) return;
    for (const p of g.players) {
      const b = v.button(p.i); if (!b) continue;
      const flip = g.mode === 'duel' && v.portrait && p.i === 1, col = g.mode === 'duel' ? COAT[p.i] : RED;
      c.save(); c.translate(b.x, b.y); if (flip) c.rotate(Math.PI);
      const hid = !(g.lesson) && g.players.some((q) => Math.hypot(v.x + q.x * v.scale - b.x, v.y + q.y * v.scale - b.y) < b.r + 18);
      c.globalAlpha = hid ? 0.3 : p.pay > 0 ? 0.45 : p.hold ? 1 : 0.92; const push = p.hold ? 4 : 0;
      circle(c, 0, 5, b.r); c.fillStyle = INK; c.fill(); circle(c, 0, push, b.r); c.fillStyle = CREAM; c.fill();
      const part = p.hold && !p.gift ? clamp(p.t / dueOf(g, p), 0, 1) : p.gift ? clamp(p.t / 1.4, 0, 1) : 0.25; c.beginPath(); c.moveTo(0, push); c.arc(0, push, b.r, -Math.PI / 2, -Math.PI / 2 + part * TAU); c.closePath(); c.fillStyle = col; c.fill(); circle(c, 0, push, b.r); c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke();
      c.lineWidth = 4; c.beginPath(); c.moveTo(0, push - b.r * 0.55); c.lineTo(0, push); c.lineTo(b.r * 0.38, push + b.r * 0.24); c.stroke(); c.restore();
    }
  }
  return v;
}
