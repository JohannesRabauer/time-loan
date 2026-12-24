// Puts a game state on the canvas and turns its events into dust, rings, numbers and shakes.
import { RATINGS, MULT, dueOf, enough, isLate, lastMoment, radiusOf, ownerAt } from './rules.js';
import { DEF } from './content.js';
import { t, num } from './i18n.js';
import * as A from './art.js';
const TAU = Math.PI * 2, { INK, CREAM, RED, RUST, GOLD, SERIF, COAT, circle } = A;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const floorName = (f) => t(f > 6 ? 'fx' : 'f' + f);

export function makeView(canvas) {
  const c = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const v = { game: null, scale: 1, x: 0, y: 0, portrait: true, w: 0, h: 0, touch: false, worldT: 0, freeze: 0, playing: () => false };
  let dpr = 1, bg = null, bgKey = '', parts = [], rings = [], floats = [], ghosts = [], shake = 0, jump = [0, 0], shown = 0, rateFlash = 0, lifeFlash = 0, streak = 0, safe = { t: 0, r: 0, b: 0, l: 0 };
  const probe = document.getElementById('safe');

  v.resize = () => {
    v.w = innerWidth; v.h = innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(v.w * dpr); canvas.height = Math.round(v.h * dpr);
    const s = getComputedStyle(probe); safe = { t: parseFloat(s.paddingTop) || 0, r: parseFloat(s.paddingRight) || 0, b: parseFloat(s.paddingBottom) || 0, l: parseFloat(s.paddingLeft) || 0 };
    v.portrait = v.game ? v.game.h > v.game.w : v.h > v.w;
    if (!v.game) return;
    const g = v.game, duel = g.mode === 'duel', big = v.w > 900 && v.h > 600, bar = duel ? (v.portrait ? 40 : big ? 46 : 34) : v.h < 460 ? 34 : big ? 72 : 54;
    const low = duel && v.portrait ? bar : v.h < 460 ? 2 : 6;
    const W = v.w - safe.l - safe.r, H = v.h - safe.t - safe.b - bar - low;
    v.scale = Math.min((W - (W > 600 ? 12 : 0)) / g.w, H / g.h);
    v.bar = bar;
    v.x = safe.l + (W - g.w * v.scale) / 2;
    const spare = H - g.h * v.scale;
    v.y = safe.t + bar + (v.portrait && !duel ? Math.min(spare * 0.25, 40) : spare / 2);
    bgKey = '';
    const css = document.documentElement.style, b = v.button(0), duelTall = duel && v.portrait;
    css.setProperty('--bar', `${duelTall ? v.y + g.h * v.scale + bar / 2 - 22 : v.y - bar / 2 - 22}px`);
    css.setProperty('--hint-r', b && !duel ? `${v.w - b.x + b.r + 10}px` : '12px');
  };
  v.toWorld = (x, y) => ({ x: (x - v.x) / v.scale, y: (y - v.y) / v.scale });
  /** The clock button for the second finger. */
  v.button = (p) => {
    if (!v.touch || !v.game) return null;
    const r = Math.max(30, Math.min(42, v.w * 0.1)), g = v.game, bottom = v.h - safe.b, side = v.w - safe.r;
    if (g.mode === 'duel') return v.portrait ? { x: p ? safe.l + r + 12 : side - r - 12, y: p ? safe.t + r + 48 : bottom - r - 48, r } : { x: p ? side - r - 10 : safe.l + r + 10, y: bottom - r - 12, r };
    const under = bottom - (v.y + g.h * v.scale);
    return { x: side - r - 14, y: under > r * 2 + 12 ? bottom - Math.min(under / 2, r + 34) : bottom - r - 14, r };
  };
  v.reset = () => { parts = []; rings = []; floats = []; ghosts = []; shake = 0; v.freeze = 0; shown = 0; v.worldT = 0; };

  const spray = (x, y, n, col, sp = 90, size = 2.4, life = 0.7) => {
    if (parts.length > 420) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, r: size * (0.5 + Math.random()), col, t: life * (0.6 + Math.random() * 0.7), max: life, spin: Math.random() * 6 }); }
  };
  const float = (x, y, text, o = {}) => floats.push({ x, y, text, t: 0, life: 1.1, size: 15, col: INK, ...o });

  v.events = (g, list) => {
    const me = (e) => g.players[e.p] || g.players[0];
    for (const e of list) switch (e.type) {
      case 'blast': {
        rings.push({ x: e.x, y: e.y, r: e.r, t: 0, life: e.small ? 0.35 : 0.85, big: !e.small, hit: e.hit });
        for (const o of e.old) { ghosts.push({ ...o, t: 0 }); spray(o.x, o.y, e.small ? 6 : 14, RUST, 110, 3); if (o.into === 'scrap') spray(o.x, o.y, 5, GOLD, 130, 2.6); }
        if (e.hit) {
          const top = e.y - 14;
          if (g.mode === 'solo') {
            if (!e.chain && !e.small) float(e.x, top, `+${num(e.years)} ${t('years')}`, { size: 17, col: RUST });
            float(e.x, top + 19, (e.things > 1 && !e.small ? `×${e.things}  ` : '') + num(e.pts), { size: e.small ? 12 : 14 + Math.min(14, e.things * 2.4), col: INK, life: 1.3 });
          } else float(e.x, top, `+${num(e.years)}`, { size: 16, col: RUST });
          if (!e.small) { shake = Math.min(9, 2 + e.things * 1.2 + e.years / 45); v.freeze = Math.min(0.13, 0.035 + e.things * 0.016 + e.years / 2500); }
        }
        break;
      }
      case 'dust': spray(e.x, e.y, 4, '#8b7a55', 45, 1.8, 0.5); break;
      case 'block': spray(e.x, e.y, 3, e.kind === 'tree' ? '#5e8c49' : RUST, 50, 2, 0.4); break;
      case 'fell': spray(e.x, e.y, 24, e.kind === 'tree' ? '#5e8c49' : RUST, 90, 3); break;
      case 'late': float(e.x, e.y - 34, t('late'), { col: RED, size: 15, life: 1.2 }); break;
      case 'miss': float(clamp(e.x, 40, g.w - 40), clamp(e.y, 24, g.h - 20), t('miss'), { col: RED }); break;
      case 'fee': float(e.x, e.y + 30, t('fee'), { size: 12, life: 0.8 }); break;
      case 'overdue': float(e.x, e.y - 40, t('overdue'), { col: RED, size: 18 }); shake = 4; break;
      case 'paid': float(e.x, e.y - 32, t('paid'), { size: 13 }); break;
      case 'insured': float(e.x, e.y - 32, t('insured'), { col: RED, size: 16 }); spray(e.x, e.y, 20, RED); break;
      case 'hurt': spray(e.x, e.y, 26, COAT[e.p], 150, 3); shake = 10; v.freeze = 0.12; lifeFlash = 1; break;
      case 'heal': float(e.x, e.y - 20, t('healed'), { col: RED, size: 16 }); lifeFlash = 1; break;
      case 'gold': float(e.x, e.y + 18, `${t('gold')} +${num(e.pts)}`, { col: '#7a5706', size: 14 }); spray(e.x, e.y, 26, GOLD, 150, 3.4, 1); break;
      case 'merge': rings.push({ x: e.x, y: e.y, r: 60, t: 0, life: 0.5, big: true, hit: true }); float(e.x, e.y - 24, g.mode === 'solo' ? t('tennis') : `${e.years}`, { col: RED, size: 17 }); v.freeze = 0.1; shake = 6; break;
      case 'caught': float(e.x, e.y - 12, t('caught'), { col: RED, size: 12, life: 0.6 }); break;
      case 'boss': for (let i = 0; i < 5; i++) spray(e.x + (i - 2) * 14, e.y, 22, i % 2 ? RUST : GOLD, 200, 4, 1.3); shake = 14; v.freeze = 0.3; rings.push({ x: e.x, y: e.y, r: 260, t: 0, life: 1.3, big: true, hit: true }); break;
      case 'throw': if (e.p !== 'boss') jump[e.p] = 1; break;
      case 'rating': rateFlash = e.up ? 1 : -1; break;
      case 'collect': rings.push({ x: me(e).x, y: me(e).y, r: 150, t: 0, life: 0.6, big: false, hit: false }); break;
      case 'hatch': spray(e.x, e.y, 16, '#cfe0ea', 110, 3); shake = 3; break;
      case 'restore': rings.push({ x: e.x, y: e.y, r: 34, t: 0, life: 0.5 }); break;
    }
  };

  function text(s, x, y, size, col = INK, align = 'center', weight = 700, outline = CREAM) {
    c.font = `${weight} ${size}px ${SERIF}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (outline) { c.strokeStyle = outline; c.lineWidth = size * 0.26; c.strokeText(s, x, y); }
    c.fillStyle = col; c.fillText(s, x, y);
  }

  function drawDebt(g, p, now) {
    // The debt itself: more and more loops around you, and a ring that runs out on payday.
    const r = 17 + Math.sqrt(p.years) * 1.75, late = isLate(g, p), due = p.gift ? 2.5 : dueOf(g, p), left = clamp(1 - p.t / due, 0, 1);
    const n = Math.min(30, 5 + Math.floor(p.years / 7)), wob = late && !calm.matches ? Math.sin(now * 60) * 1.2 : 0;
    c.save(); c.translate(p.x + wob, p.y);
    c.globalAlpha = 0.16; c.fillStyle = RED; circle(c, 0, 0, r); c.fill();
    c.globalAlpha = 1; c.strokeStyle = RED; c.lineWidth = 1.1;
    const layers = 1 + Math.min(4, Math.floor(p.years / 22));
    for (let i = 0; i < layers; i++) A.rosette(c, 13, r, n, 1, now * (0.7 + i * 0.15) * (i % 2 ? -1 : 1) + i, n * 12);
    // Clock ring: white track, red remainder, striped last moment.
    const R = r + 6;
    c.lineWidth = 6.5; c.strokeStyle = CREAM; circle(c, 0, 0, R); c.stroke();
    c.lineWidth = 1; c.strokeStyle = INK; circle(c, 0, 0, R + 3.4); c.stroke();
    if (!p.gift) {
      const z = (lastMoment(g) / due) * TAU; c.strokeStyle = INK; c.lineWidth = 5; c.setLineDash([2, 2.4]); c.beginPath(); c.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + z); c.stroke(); c.setLineDash([]);
      c.strokeStyle = late ? INK : RED; c.lineWidth = late ? 6.5 : 4.4; c.globalAlpha = late ? 1 : 0.92; c.beginPath(); c.arc(0, 0, R, -Math.PI / 2 + (late ? 0 : z), -Math.PI / 2 + left * TAU); c.stroke(); c.globalAlpha = 1;
      const a = -Math.PI / 2 + left * TAU; c.fillStyle = INK; circle(c, Math.cos(a) * R, Math.sin(a) * R, 4); c.fill();
    }
    c.restore();
    text(String(Math.round(p.years * (late ? 1.5 : 1))), p.x, p.y - R - (p.y < 70 ? -2 * R - 24 : 12), late ? 21 : 13 + Math.min(6, p.years / 20), RED);
  }

  function drawAim(g, p, now) {
    if (!p.hold) return;
    const l = p.lock, late = isLate(g, p), Y = p.years * (late ? 1.5 : 1), R0 = 26 + Math.sqrt(p.years) * 1.75;
    c.strokeStyle = l ? RED : INK; c.lineWidth = 2; c.setLineDash([5, 6]); c.lineDashOffset = -now * 40;
    const d = l ? Math.hypot(l.x - p.x, l.y - p.y) : 900;
    if (d > R0) { c.beginPath(); c.moveTo(p.x + Math.cos(p.aim) * R0, p.y + Math.sin(p.aim) * R0); c.lineTo(p.x + Math.cos(p.aim) * d, p.y + Math.sin(p.aim) * d); c.stroke(); }
    c.setLineDash([]);
    if (!l) return;
    const R = radiusOf(Y) * (g.mode === 'duel' ? 0.85 : 1), ok = l.rival || enough(l, Y) || !l.type;
    c.globalAlpha = 0.1; c.fillStyle = RED; circle(c, l.x, l.y, R); c.fill(); c.globalAlpha = 0.75; c.lineWidth = 1.3; c.strokeStyle = RED; circle(c, l.x, l.y, R); c.stroke(); c.globalAlpha = 1;
    // Brackets close once the debt is big enough for this target.
    const q = (l.r || 12) + (ok ? 5 : 11); c.lineWidth = ok ? 3 : 1.8; c.strokeStyle = ok ? RED : INK;
    for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + Math.PI / 4, w = ok ? 0.62 : 0.3; c.beginPath(); c.arc(l.x, l.y, q, a - w, a + w); c.stroke(); }
    if (l.type && !DEF[l.type].boss && !ok) text(`${Math.ceil(DEF[l.type].need - (l.type === 'egg' ? 0 : l.age || 0))}`, l.x, l.y - q - 9, 12, INK);
  }

  function drawEnt(g, e, now) {
    const k = v.scale * dpr, d = DEF[e.type], q = ownerAt(g, e.x, e.y), look = Math.atan2(q.y - e.y, q.x - e.x);
    const born = clamp((g.t - e.born) / 0.35, 0, 1), pop = d.prop || e.type === 'mini' || e.type === 'cuckoo' ? 1 - (1 - born) ** 2 * Math.cos(born * 9) : 1;
    c.save(); c.translate(e.x, e.y);
    if (e.type !== 'tree') { c.globalAlpha = 0.18; c.fillStyle = INK; c.beginPath(); c.ellipse(0, e.r * 0.95, e.r * 0.95, e.r * 0.32, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }
    if (pop !== 1) c.scale(pop, pop);
    // A shot announces itself: a dashed ring closes in on the shooter.
    if (e.wind > 0 && e.foe && e.type !== 'restorer' && !d.boss) { c.strokeStyle = INK; c.lineWidth = 1.8; c.setLineDash([3, 3]); circle(c, 0, 0, e.r + 4 + (1 - e.wind) * 14); c.stroke(); c.setLineDash([]); }
    if (e.stun > 0 || e.flash > 0.2) c.translate(Math.sin(now * 90) * 1.6, 0);
    const wob = e.type === 'clerk' || e.type === 'mini' ? Math.sin(v.worldT * 7 + e.id) * 0.09 + (e.wind || 0) * Math.sin(now * 50) * 0.08 : e.type === 'director' || e.type === 'manager' ? Math.sin(v.worldT * 3) * 0.05 : 0;
    if (e.type === 'moth') A.moth(c, v.worldT, e.id);
    else if (e.type === 'cuckoo') A.cuckoo(c, e.a, e.wind, v.worldT);
    else {
      c.rotate(wob);
      const type = e.type === 'manager' ? 'director' : e.type, s = e.type === 'tree' ? e.r / 30 : e.type === 'manager' ? 0.72 : 1;
      const aged = d.boss ? (1 - e.hp / e.max) * 0.9 : d.prop ? 0 : clamp((e.age / d.need) * 0.8, 0, 1);
      if (e.type === 'tree') c.globalAlpha = g.players.some((p) => Math.hypot(p.x - e.x, p.y - e.y) < e.r + 8) ? 0.55 : 0.94;
      if (s !== 1) c.scale(s, s);
      A.body(c, type, k, 1, aged); A.detail(c, { ...e, type }, look, v.worldT);
    }
    c.restore();
    if ((e.type === 'tree' || e.type === 'wall') && e.hits < 8) { const n = Math.ceil(e.hits / 2); c.fillStyle = INK; for (let i = 0; i < n; i++) { circle(c, e.x + (i - (n - 1) / 2) * 6, e.y + e.r + 5, 1.8); c.fill(); } }
    if (e.type === 'notary' && e.wind > 0) line(e.x, e.y, e.a, 900, e.fire < 0.38 ? 3 : 1.4, e.fire < 0.38 ? RED : INK, e.fire < 0.38 ? [] : [8, 6]);
    if (e.type === 'cuckoo' && e.wind > 0 && !e.dash) { c.globalAlpha = 0.18; line(e.x, e.y, e.a, 290, 24, RED, []); c.globalAlpha = 1; line(e.x, e.y, e.a, 290, 1.6, RED, [6, 5]); }
    if (d.boss && e.mode !== 'enter') {
      const w = e.type === 'manager' ? 50 : 84, y = e.y + (e.type === 'tower' ? 58 : e.r + 14); c.fillStyle = CREAM; c.fillRect(e.x - w / 2, y, w, 7); c.fillStyle = RUST; c.fillRect(e.x - w / 2, y, w * clamp(e.hp / e.max, 0, 1), 7); c.strokeStyle = INK; c.lineWidth = 1.4; c.strokeRect(e.x - w / 2, y, w, 7);
      if (e.debt > 0) { c.save(); c.translate(e.x, e.y); c.strokeStyle = RED; c.lineWidth = 1.3; for (let i = 0; i < 4; i++) A.rosette(c, 30, 34 + e.debt * 22, 8 + Math.floor(e.debt * 14), 1, now * (i % 2 ? 1 : -1) + i, 200); c.restore(); }
    }
  }
  function line(x, y, a, l, w, col, dash) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); c.setLineDash([]); }

  function tint(g, p, clipHalf) {
    const slow = clamp((1 - p.rate) / 0.75, 0, 1), fast = clamp((p.rate - 1) / 1, 0, 1);
    if (slow < 0.02 && fast < 0.02) return;
    c.save();
    if (clipHalf) clipHalf();
    if (slow > 0.02) {
      c.globalAlpha = slow * 0.16; c.fillStyle = RED; c.fillRect(0, 0, g.w, g.h);
      c.globalAlpha = slow * 0.4; c.strokeStyle = RED; c.lineWidth = 0.8;
      for (let i = 1; i < 6; i++) { circle(c, p.x, p.y, 70 + i * 62 - ((v.worldT * 60) % 62)); c.stroke(); }
    }
    if (fast > 0.02) {
      c.globalAlpha = fast * 0.14; c.fillStyle = GOLD; c.fillRect(0, 0, g.w, g.h);
      c.globalAlpha = fast * 0.35; c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath();
      for (let i = 0; i < 26; i++) { const y = ((i * 97) % g.h), x = (((i * 0.618) % 1) * (g.w + 160) + streak * (500 + (i % 5) * 90)) % (g.w + 160) - 80; c.moveTo(x, y); c.lineTo(x + 50 + (i % 4) * 14, y); }
      c.stroke();
    }
    c.restore();
  }

  function drawHero(g, p, now) {
    if (p.dead) return;
    if (p.pay > 0) {
      const f = p.pay / Math.max(p.payMax, 0.1); c.strokeStyle = CREAM; c.lineWidth = 7; circle(c, p.x, p.y, 25); c.stroke();
      c.strokeStyle = '#8a6206'; c.lineWidth = 5; c.beginPath(); c.arc(p.x, p.y, 25, -Math.PI / 2, -Math.PI / 2 + f * TAU); c.stroke(); c.lineWidth = 1; c.strokeStyle = INK; circle(c, p.x, p.y, 28.5); c.stroke();
      text(`» ${t('payNow')} »`, p.x, p.y + (p.y > g.h - 60 ? -40 : 40), 13, '#6a4a00');
    }
    if (p.hold) drawDebt(g, p, now);
    if (p.fee > 0 && !(p.pay > 0)) { c.strokeStyle = CREAM; c.lineWidth = 5; circle(c, p.x, p.y, 21); c.stroke(); c.strokeStyle = '#6d7a72'; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, 21, -Math.PI / 2, -Math.PI / 2 + (p.fee / 0.9) * TAU); c.stroke(); }
    c.save(); c.translate(p.x, p.y);
    c.globalAlpha = 0.2; c.fillStyle = INK; c.beginPath(); c.ellipse(0, 14, 11, 4, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    if (p.inv > 0 && !p.gift) c.globalAlpha = 0.55 + 0.25 * Math.sin(now * 14);
    const j = jump[p.i]; if (j > 0) c.scale(1 + j * 0.25, 1 - j * 0.18);
    A.hero(c, p.i, p, now, { blink: (now + p.i) % 3.4 < 0.12 });
    c.restore();
    if (g.terms.cover && p.insure <= 0) { c.save(); c.translate(p.x + 15, p.y - 19); c.scale(0.34, 0.34); c.translate(-24, -24); A.termIcon(c, 'cover', INK); c.restore(); }
  }

  v.draw = (dt, now) => {
    const g = v.game;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = A.noteOf(g ? g.floor : 1);
    c.fillStyle = n.deep; c.fillRect(0, 0, v.w, v.h);
    if (!g) return;
    const label = g.mode === 'duel' ? t('title') : floorName(g.floor), key = `${g.floor}|${label}|${v.scale}|${g.arena}`;
    if (key !== bgKey) { bg = A.paper(g.w, g.h, v.scale * dpr, g.floor, label); bgKey = key; }
    const p0 = g.players[0]; v.worldT += dt * p0.rate; streak += dt;
    shake = Math.max(0, shake - dt * 26); jump = jump.map((j) => Math.max(0, j - dt * 5));
    const sh = calm.matches ? 0 : shake;
    c.save(); c.translate(v.x + (Math.random() - 0.5) * sh, v.y + (Math.random() - 0.5) * sh); c.scale(v.scale, v.scale);
    c.lineCap = c.lineJoin = 'round';
    c.save(); c.beginPath(); c.rect(0, 0, g.w, g.h); c.clip();
    c.drawImage(bg, 0, 0, g.w, g.h);
    // The floor clock runs at the speed of the world, so slow and fast can be seen anywhere.
    const m = Math.min(g.w, g.h) * 0.44; c.globalAlpha = 0.3; c.strokeStyle = n.ink;
    c.save(); c.translate(g.w / 2, g.h / 2);
    if (g.mode === 'solo') { for (let i = 0; i < 60; i++) { const a = (i * TAU) / 60; c.lineWidth = i % 5 ? 1 : 2.4; c.beginPath(); c.moveTo(Math.cos(a) * m, Math.sin(a) * m); c.lineTo(Math.cos(a) * (m + (i % 5 ? 5 : 10)), Math.sin(a) * (m + (i % 5 ? 5 : 10))); c.stroke(); } c.lineWidth = 2.4; const a = v.worldT * 1.6 - Math.PI / 2; c.beginPath(); c.moveTo(Math.cos(a) * -18, Math.sin(a) * -18); c.lineTo(Math.cos(a) * m, Math.sin(a) * m); c.stroke(); circle(c, 0, 0, 5); c.fillStyle = n.ink; c.fill(); }
    c.restore(); c.globalAlpha = 1;
    if (g.mode === 'duel') {
      const [a, b] = g.players, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x);
      const half = (s) => () => { c.translate(mx, my); c.rotate(ang); c.beginPath(); c.rect(s > 0 ? 0 : -1500, -1500, 1500, 3000); c.clip(); c.rotate(-ang); c.translate(-mx, -my); };
      for (const [i, s] of [[0, -1], [1, 1]]) { c.save(); half(s)(); c.globalAlpha = 0.1; c.fillStyle = COAT[i]; c.fillRect(0, 0, g.w, g.h); c.restore(); tint(g, g.players[i], half(s)); }
      c.save(); c.translate(mx, my); c.rotate(ang + Math.PI / 2); c.strokeStyle = INK; c.lineWidth = 1.2; c.globalAlpha = 0.7;
      for (const s of [0, 1]) { c.beginPath(); for (let x = -900; x <= 900; x += 5) { const y = Math.sin(x / 12 + s * Math.PI + now) * 4; if (x > -900) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }
      c.restore();
    } else tint(g, p0);

    for (const z of g.zones) { c.globalAlpha = Math.min(1, z.t) * 0.5; c.fillStyle = '#e4c36a'; circle(c, z.x, z.y, z.r); c.fill(); c.globalAlpha = Math.min(1, z.t) * 0.8; c.fillStyle = '#9b7420'; for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt(i / 46) * z.r * 0.95; c.fillRect(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, 2, 2); } c.globalAlpha = 1; }
    for (const p of g.players) if (!p.dead) drawAim(g, p, now);
    for (const e of g.ents) if (e.type === 'seed' || e.type === 'wall') drawEnt(g, e, now);
    for (const a of g.arrivals) {
      const y = clamp(a.y, 20, g.h - 20), x = clamp(a.x, 20, g.w - 20), f = clamp(a.t / 1.2, 0, 1);
      c.strokeStyle = DEF[a.type].prop && a.type !== 'egg' ? '#3d6b2a' : INK; c.lineWidth = 2; c.setLineDash([4, 4]); c.lineDashOffset = now * 20; circle(c, x, y, DEF[a.type].r * 0.8 + 6 + f * 16); c.stroke(); c.setLineDash([]);
      c.globalAlpha = 0.3 + 0.5 * (1 - f); c.save(); c.translate(x - 13, y - 13); A.portrait(c, a.type, 26); c.restore(); c.globalAlpha = 1;
    }
    for (const e of g.ents) if (e.type !== 'seed' && e.type !== 'wall' && e.type !== 'tree') drawEnt(g, e, now);
    for (const o of ghosts) {
      o.t += dt; const f = o.t / 0.7; if (f >= 1) continue;
      if (o.into === 'tree' || o.into === 'cuckoo' || o.type === 'moth' || o.type === 'cuckoo' || o.type === 'manager') continue;
      c.save(); c.globalAlpha = 1 - f; c.translate(o.x, o.y + f * f * 14); c.scale(1 + f * 0.15, 1 - f * 0.6);
      A.body(c, o.into === 'fossil' ? 'fossil' : o.type, v.scale * dpr, 1, o.into === 'fossil' ? 0 : 1); c.restore();
    }
    ghosts = ghosts.filter((o) => o.t < 0.7);
    for (const e of g.ents) if (e.type === 'tree') drawEnt(g, e, now);
    for (const p of g.players) drawHero(g, p, now);
    const cs = A.coin(c, v.scale * dpr);
    for (const b of g.bullets) {
      if (b.kind === 'coin') c.drawImage(cs, b.x - 10, b.y - 10, 20, 20);
      else if (b.kind === 'ours') { circle(c, b.x, b.y, 5); c.fillStyle = COAT[0]; c.fill(); c.strokeStyle = CREAM; c.lineWidth = 1.6; c.stroke(); } else { const a = Math.atan2(b.vy, b.vx); line(b.x, b.y, a + Math.PI, 26, 8, CREAM, []); line(b.x, b.y, a + Math.PI, 26, 4.5, RED, []); circle(c, b.x, b.y, 5); c.fillStyle = INK; c.fill(); }
    }
    for (const b of g.balls) {
      c.save(); c.translate(b.x, b.y); c.globalAlpha = 0.85; c.fillStyle = CREAM; circle(c, 0, 0, b.r + 2); c.fill(); c.globalAlpha = 1; c.strokeStyle = RED; c.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) A.rosette(c, b.r * 0.3, b.r + 1, 8 + Math.floor(b.years / 12), 1, now * 9 * (i % 2 ? 1 : -1) + i, 120);
      c.lineWidth = 2; c.strokeStyle = b.by === 'boss' ? INK : g.mode === 'duel' ? COAT[b.by] : RED; circle(c, 0, 0, b.r + 3); c.stroke(); c.restore();
      if (parts.length < 380) parts.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, r: 2.6, col: RED, t: 0.4, max: 0.4, spin: 0 });
      if (b.by === 'boss') text(String(b.years), b.x, b.y - b.r - 12, 14, RED);
    }
    for (const r of rings) {
      r.t += dt; const f = clamp(r.t / r.life, 0, 1), out = 1 - (1 - f) ** 3;
      c.save(); c.translate(r.x, r.y); c.globalAlpha = (1 - f) * (r.big ? 0.95 : 0.6); c.strokeStyle = r.hit ? RUST : RED; c.lineWidth = r.big ? 1.6 : 1.2;
      if (r.big) { c.globalAlpha *= 0.35; c.fillStyle = '#d99a5b'; circle(c, 0, 0, r.r * out); c.fill(); c.globalAlpha = 1 - f; for (let i = 0; i < 4; i++) A.rosette(c, r.r * out * 0.55, r.r * out, 22, 1, i * 0.07 + f * 0.8, 260); }
      circle(c, 0, 0, r.r * out); c.lineWidth = 3 * (1 - f) + 0.5; c.stroke(); c.restore();
    }
    rings = rings.filter((r) => r.t < r.life);
    for (const p of parts) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 2.4 * dt; p.vy = p.vy * (1 - 2.4 * dt) + 90 * dt; c.globalAlpha = clamp(p.t / p.max, 0, 1); c.fillStyle = p.col; c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r); }
    parts = parts.filter((p) => p.t > 0); c.globalAlpha = 1;
    c.restore(); // arena clip
    for (const f of floats) { f.t += dt; const u = f.t / f.life; if (u > 1) continue; c.globalAlpha = clamp((1 - u) * 3, 0, 1); const s = f.size * (u < 0.12 ? 0.6 + u * 4.2 : 1.1 - Math.min(0.1, (u - 0.12))); c.font = `700 ${s}px ${SERIF}`; const hw = c.measureText(f.text).width / 2 + 4; text(f.text, clamp(f.x, hw, Math.max(hw, g.w - hw)), Math.max(12, f.y - u * 26), s, f.col); }
    floats = floats.filter((f) => f.t < f.life); c.globalAlpha = 1;
    c.restore();
    hud(g, dt, now, n);
  };

  function hud(g, dt, now, n) {
    const top = v.y - v.bar, mid = top + v.bar / 2, L = Math.max(safe.l + 10, v.x), R = Math.min(v.w - safe.r - 10, v.x + g.w * v.scale) - (g.mode === 'duel' ? 0 : 50), small = v.bar < 40;
    rateFlash *= 1 - Math.min(1, dt * 3); lifeFlash = Math.max(0, lifeFlash - dt * 2);
    const hearts = (p, x, y, dir, s) => { for (let i = 0; i < p.maxLives; i++) { const hx = x + dir * i * s * 2.3; A.heart(c, hx, y, s * (1 + (i === p.lives || i === p.lives - 1 ? lifeFlash * 0.35 : 0))); if (i < p.lives) { c.fillStyle = RED; c.fill(); } else { c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); } c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); } };
    if (g.mode === 'solo') {
      const k = v.bar > 60 ? 1.4 : 1;
      shown += (g.score - shown) * Math.min(1, dt * 10); if (g.score - shown < 1) shown = g.score;
      hearts(g.players[0], L + 9 * k, small ? mid : mid - 10 * k, 1, small ? 7 : 8 * k);
      const cx = (L + R + 50) / 2;
      text(num(shown), cx, small ? mid : mid - 8 * k, small ? 20 : 26 * k, n.ink, 'center', 700, null);
      if (!small) text(`${g.floor > 6 ? t('overWord', { n: g.floor - 6 }) : t('floorWord', { n: g.floor })} · ${floorName(g.floor)}`, L, mid + 13 * k, 12.5 * k, n.ink, 'left', 600, null);
      // Credit rating: the multiplier, with its progress as a bar.
      const rx = R - 4, need = 1 + g.rating * 0.6, s = 1 + Math.abs(rateFlash) * 0.3;
      text(`${RATINGS[g.rating]} ×${num(MULT[g.rating], 1)}`, rx, small ? mid - 4 : mid - 8 * k, (small ? 15 : 18 * k) * s, rateFlash < -0.05 ? RED : n.ink, 'right', 700, null);
      const bw = 58 * k, bh = 5 * k, by = small ? mid + 7 : mid + 10 * k; c.strokeStyle = n.ink; c.lineWidth = 1; c.strokeRect(rx - bw, by, bw, bh); c.fillStyle = g.idle > 6 && g.credit > 0 ? RED : n.ink; c.fillRect(rx - bw, by, bw * clamp(g.credit / need, 0, 1), bh);
    } else {
      const row = (p, y, flip) => { c.save(); if (flip) { c.translate(v.w, 2 * y); c.rotate(Math.PI); } const x = flip ? v.w - R : L; hearts(p, x + 10, y, 1, 8); for (let i = 0; i < 2; i++) { c.strokeStyle = INK; c.lineWidth = 1.6; circle(c, x + 88 + i * 18, y, 6); c.fillStyle = i < p.wins ? COAT[p.i] : 'rgba(255,255,255,.4)'; c.fill(); c.stroke(); } text(t('p' + (p.i + 1)), x + 122, y, 15, COAT[p.i], 'left', 700, CREAM); c.restore(); };
      if (v.portrait) { row(g.players[1], mid, true); row(g.players[0], v.y + g.h * v.scale + v.bar / 2, false); } else {
        row(g.players[0], mid, false);
        const x = R - 62; hearts(g.players[1], x - 10, mid, -1, 8); for (let i = 0; i < 2; i++) { circle(c, x - 88 - i * 18, mid, 6); c.fillStyle = i < g.players[1].wins ? COAT[1] : 'rgba(255,255,255,.4)'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); } text(t('p2'), x - 122, mid, 15, COAT[1], 'right', 700, CREAM);
      }
    }
    for (const p of g.players) {
      const b = v.button(p.i); if (!b) continue;
      const flip = g.mode === 'duel' && v.portrait && p.i === 1;
      c.save(); c.translate(b.x, b.y); if (flip) c.rotate(Math.PI);
      const hid = g.players.some((q) => Math.hypot(v.x + q.x * v.scale - b.x, v.y + q.y * v.scale - b.y) < b.r + 14);
      c.globalAlpha = hid ? 0.22 : p.pay > 0 ? 0.35 : p.hold ? 1 : 0.72; circle(c, 0, 0, b.r); c.fillStyle = p.hold ? '#f3c9c4' : CREAM; c.fill(); c.lineWidth = 2.4; c.strokeStyle = g.mode === 'duel' ? COAT[p.i] : INK; c.stroke();
      c.strokeStyle = RED; c.lineWidth = 1; A.rosette(c, b.r * 0.62, b.r * 0.9, 18, 1, now * (p.hold ? 3 : 0.2)); A.rosette(c, b.r * 0.62, b.r * 0.9, 18, 1, 0.17 - now * (p.hold ? 3 : 0.2));
      c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, -b.r * 0.42); c.lineTo(0, 0); c.lineTo(b.r * 0.3, b.r * 0.16); c.stroke(); c.restore();
    }
  }
  return v;
}
