// The look: a banknote. Tinted paper, fine engraved lines, guilloche rosettes. Everything is drawn here in code.
const TAU = Math.PI * 2;
export const INK = '#14251f', CREAM = '#fcf8ea', RED = '#b01a2e', RUST = '#8a4a1c', GOLD = '#e0ac2e';
export const COAT = ['#1f56a0', '#d2691a'];
export const NOTES = [
  { paper: '#dfe9d4', ink: '#1d4a3c', deep: '#c3d6bb' }, { paper: '#d5e4e8', ink: '#1b4660', deep: '#b7cfd8' }, { paper: '#efe5c4', ink: '#5f4a14', deep: '#dfd09c' },
  { paper: '#e4dcea', ink: '#4a3366', deep: '#cfc2da' }, { paper: '#f1ddce', ink: '#6b3423', deep: '#e2c2ac' }, { paper: '#dedfd6', ink: '#33373a', deep: '#c5c8bd' }, { paper: '#ece2b0', ink: '#3f4a1a', deep: '#d6c981' },
];
export const noteOf = (floor) => NOTES[Math.min(floor, NOTES.length) - 1];

export function rosette(c, r0, r1, n, loops, rot = 0, steps = 0) {
  // A ribbon that swings between two radii n times over `loops` turns: the classic guilloche.
  const N = steps || Math.max(80, n * 14);
  c.beginPath();
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = rot + u * TAU * loops, r = (r0 + r1) / 2 + ((r1 - r0) / 2) * Math.cos(u * TAU * n);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i) c.lineTo(x, y); else c.moveTo(x, y);
  }
  c.stroke();
}
export const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); };
function box(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
/** Engraver's shading: parallel lines clipped to the current shape. */
function hatch(c, x, y, w, h, gap, a = 0.35, color = INK) {
  c.save(); c.clip(); c.strokeStyle = color; c.globalAlpha *= a; c.lineWidth = 0.7; c.beginPath();
  for (let i = -h; i < w; i += gap) { c.moveTo(x + i, y + h); c.lineTo(x + i + h, y); }
  c.stroke(); c.restore();
}
const fs = (c, fill, w = 1.8, line = INK) => { if (fill) { c.fillStyle = fill; c.fill(); } c.strokeStyle = line; c.lineWidth = w; c.stroke(); };

export function paper(w, h, k, floor, label) {
  const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const c = cv.getContext('2d'), n = noteOf(floor); c.scale(k, k);
  c.fillStyle = n.paper; c.fillRect(0, 0, w, h);
  c.strokeStyle = n.ink; c.lineWidth = 0.6;
  // Wavy security lines.
  c.globalAlpha = 0.13;
  for (let j = 0; j < h / 9; j++) { c.beginPath(); for (let x = 0; x <= w; x += 6) { const y = j * 9 + Math.sin(x / (34 + floor * 5) + j * 0.35) * 7 + Math.sin(x / 13 + j) * 1.5; if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }
  const m = Math.min(w, h), petals = 7 + floor * 3;
  c.save(); c.translate(w / 2, h / 2);
  c.globalAlpha = 0.75; c.fillStyle = n.paper; circle(c, 0, 0, m * 0.44); c.fill();
  c.globalAlpha = 0.2; for (let i = 0; i < 6; i++) rosette(c, m * 0.2, m * 0.43, petals, 1, (i * TAU) / petals / 6);
  c.globalAlpha = 0.16; for (let i = 0; i < 4; i++) rosette(c, m * 0.05, m * 0.2, petals * 2 + 1, 3, i * 0.2);
  c.restore();
  // Corner medallions.
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) { c.save(); c.translate(x, y); c.globalAlpha = 0.2; for (let i = 0; i < 4; i++) rosette(c, m * 0.1, m * 0.24, 16, 1, i * 0.1); c.restore(); }
  c.globalAlpha = 0.13; c.fillStyle = n.ink; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `700 ${m * 0.1}px ${SERIF}`; c.fillText(label.toUpperCase(), w / 2, h * (h > w ? 0.12 : 0.15), w * 0.9);
  // Engraved frame.
  c.globalAlpha = 1; c.strokeStyle = n.ink; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2);
  c.lineWidth = 0.7; c.strokeRect(4.5, 4.5, w - 9, h - 9); c.globalAlpha = 0.45;
  for (const s of [0, 1]) { c.beginPath(); for (let x = 5; x < w - 5; x += 2) { const y = Math.sin(x / 3 + s * Math.PI) * 1.7; c.moveTo(x, 7.5 + y); c.lineTo(x + 2, 7.5 + Math.sin((x + 2) / 3 + s * Math.PI) * 1.7); c.moveTo(x, h - 7.5 + y); c.lineTo(x + 2, h - 7.5 + Math.sin((x + 2) / 3 + s * Math.PI) * 1.7); } c.stroke(); }
  return cv;
}
export const SERIF = '"Bodoni 72","Bodoni MT","Didot","Playfair Display",Georgia,"Times New Roman",serif';

// ---------- things ----------
const eyes = (c, x, y, s, look, angry) => {
  for (const k of [-1, 1]) {
    c.fillStyle = CREAM; circle(c, x + k * s, y, s * 0.72); fs(c, CREAM, 1);
    c.fillStyle = INK; circle(c, x + k * s + Math.cos(look) * s * 0.28, y + Math.sin(look) * s * 0.28, s * 0.34); c.fill();
    if (angry) { c.beginPath(); c.moveTo(x + k * s * 1.8, y - s * 1.1); c.lineTo(x + k * s * 0.3, y - s * 0.55); c.lineWidth = 1.8; c.stroke(); }
  }
};
const BODY = {
  clerk(c) {
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 6, 11); c.lineTo(k * 10, 17); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); circle(c, k * 8, -12, 5.5); fs(c, GOLD, 1.6); }
    c.beginPath(); c.moveTo(0, -14); c.lineTo(0, -19); c.lineWidth = 2; c.stroke();
    circle(c, 0, 0, 14); fs(c, '#7fa89a', 2); hatch(c, -14, -14, 28, 28, 3, 0.5);
    circle(c, 0, 0, 10.5); fs(c, CREAM, 1.4);
    for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; c.beginPath(); c.moveTo(Math.cos(a) * 8.4, Math.sin(a) * 8.4); c.lineTo(Math.cos(a) * 9.8, Math.sin(a) * 9.8); c.lineWidth = i % 3 ? 0.7 : 1.4; c.stroke(); }
  },
  safe(c) {
    for (const k of [-1, 1]) { circle(c, k * 11, 18, 4); fs(c, INK, 1); }
    box(c, -18, -18, 36, 35, 4); fs(c, '#6d8a9c', 2.4); hatch(c, -18, -18, 36, 36, 3, 0.45);
    box(c, -13.5, -13.5, 27, 26, 2); fs(c, '#c9d6db', 1.4);
  },
  glass(c) {
    c.beginPath(); c.moveTo(-10, -15); c.quadraticCurveTo(-10, -4, -2, 0); c.quadraticCurveTo(-10, 4, -10, 15); c.lineTo(10, 15); c.quadraticCurveTo(10, 4, 2, 0); c.quadraticCurveTo(10, -4, 10, -15); c.closePath(); fs(c, '#eef6f4', 1.8);
    c.beginPath(); c.moveTo(-8, 14); c.quadraticCurveTo(0, 4, 8, 14); c.closePath(); c.fillStyle = GOLD; c.fill();
    c.beginPath(); c.moveTo(-7, -7); c.lineTo(7, -7); c.lineTo(0, 0); c.closePath(); c.fill();
    for (const y of [-18, 14]) { box(c, -13, y, 26, 4.5, 2); fs(c, '#8c5a86', 1.6); }
  },
  mini(c) { circle(c, 0, 0, 9.5); fs(c, '#e8c9d9', 1.8); hatch(c, -10, 0, 20, 10, 2.4, 0.4); box(c, -3, -13, 6, 4, 1); fs(c, '#8c5a86', 1.2); },
  egg(c) { c.beginPath(); c.ellipse(0, 0, 11, 14, 0, 0, TAU); fs(c, '#cfe0ea', 2); hatch(c, -12, 0, 24, 15, 3, 0.35); for (const [x, y] of [[-4, -5], [4, -1], [-2, 5], [5, 7]]) { circle(c, x, y, 1.5); c.fillStyle = '#5b7f98'; c.fill(); } },
  notary(c) {
    c.beginPath(); c.moveTo(-12, 16); c.quadraticCurveTo(-13, -2, 0, -4); c.quadraticCurveTo(13, -2, 12, 16); c.closePath(); fs(c, '#4b3a66', 2); hatch(c, -13, -4, 26, 20, 3, 0.7, '#cdbde0');
    circle(c, 0, -6, 8.5); fs(c, CREAM, 1.8); box(c, -7, -23, 14, 11, 1.5); fs(c, '#4b3a66', 1.6); box(c, -11, -14, 22, 3, 1.5); fs(c, '#4b3a66', 1.4);
  },
  restorer(c) {
    c.beginPath(); c.moveTo(-10, 14); c.lineTo(-7, -2); c.lineTo(7, -2); c.lineTo(10, 14); c.closePath(); fs(c, '#e9b7a6', 1.8); hatch(c, -10, 0, 20, 14, 3, 0.35);
    circle(c, 0, -6, 7.5); fs(c, CREAM, 1.6); c.beginPath(); c.ellipse(-1, -13, 9, 4, -0.25, 0, TAU); fs(c, '#3f8f80', 1.5);
  },
  tower(c) {
    box(c, -28, -44, 56, 92, 5); fs(c, '#9a6f45', 2.6); hatch(c, -28, -44, 56, 92, 4, 0.5);
    c.beginPath(); c.moveTo(-34, -42); c.lineTo(0, -62); c.lineTo(34, -42); c.closePath(); fs(c, '#7d5632', 2.4); hatch(c, -34, -62, 68, 20, 3, 0.5);
    box(c, -14, 14, 28, 28, 2); fs(c, '#eadfc4', 1.6);
    circle(c, 0, -12, 24); fs(c, CREAM, 2.4); c.strokeStyle = INK;
    for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; c.beginPath(); c.moveTo(Math.cos(a) * 19, -12 + Math.sin(a) * 19); c.lineTo(Math.cos(a) * 22.5, -12 + Math.sin(a) * 22.5); c.lineWidth = i % 3 ? 1 : 2.2; c.stroke(); }
  },
  director(c) {
    c.beginPath(); c.moveTo(-23, 28); c.quadraticCurveTo(-26, -4, 0, -6); c.quadraticCurveTo(26, -4, 23, 28); c.closePath(); fs(c, '#23332f', 2.4); hatch(c, -26, -6, 52, 34, 3, 0.6, '#9fc2b4');
    c.beginPath(); c.moveTo(-7, -4); c.lineTo(0, 12); c.lineTo(7, -4); c.closePath(); fs(c, CREAM, 1.2); c.beginPath(); c.moveTo(0, 0); c.lineTo(-3, 9); c.lineTo(0, 14); c.lineTo(3, 9); c.closePath(); fs(c, RED, 1);
    circle(c, 0, -14, 13); fs(c, CREAM, 2.2); box(c, -11, -46, 22, 21, 2); fs(c, '#23332f', 2); box(c, -11, -31, 22, 4, 0); fs(c, GOLD, 1); box(c, -18, -27, 36, 4.5, 2); fs(c, '#23332f', 1.8);
    c.beginPath(); c.moveTo(0, -7); c.quadraticCurveTo(-6, -11, -11, -4); c.quadraticCurveTo(-5, -5, 0, -6); c.quadraticCurveTo(5, -5, 11, -4); c.quadraticCurveTo(6, -11, 0, -7); fs(c, '#e8e8e8', 1.2);
  },
  wall(c) {
    box(c, -20, -20, 40, 40, 4); fs(c, '#b8703a', 2.4, '#4a2510'); hatch(c, -20, -20, 40, 40, 3, 0.55, '#4a2510');
    box(c, -14, -14, 28, 28, 2); fs(c, '#cf8d55', 1.4, '#4a2510'); circle(c, 0, 0, 6); fs(c, '#b8703a', 1.6, '#4a2510');
    c.fillStyle = '#7b3f17'; for (const [x, y, r] of [[-12, 9, 3], [11, -11, 4], [8, 12, 2.5], [-9, -10, 2]]) { circle(c, x, y, r); c.fill(); }
  },
  tree(c) {
    // Drawn for radius 30; scaled by the caller.
    box(c, -4, 0, 8, 30, 2); fs(c, '#8a5a32', 1.6);
    for (const [x, y, r] of [[-13, 3, 14], [13, 3, 14], [0, -12, 17], [0, 4, 15]]) { circle(c, x, y, r); fs(c, '#6f9c57', 1.8, '#21401f'); }
    for (const [x, y, r] of [[-13, 2, 12], [13, 2, 12], [0, -11, 15.5], [0, 3, 12]]) { circle(c, x, y, r); c.fillStyle = '#7dab62'; c.fill(); hatch(c, x - r, y - r, r * 2, r * 2, 3.4, 0.45, '#21401f'); }
  },
  seed(c) { c.beginPath(); c.moveTo(0, -9); c.quadraticCurveTo(9, 0, 0, 9); c.quadraticCurveTo(-9, 0, 0, -9); fs(c, '#a9742f', 1.6); c.beginPath(); c.moveTo(0, -8); c.quadraticCurveTo(2, -14, 8, -14); c.quadraticCurveTo(7, -8, 0, -8); fs(c, '#7dab62', 1.3); },
  fossil(c) { c.beginPath(); c.ellipse(0, 0, 11, 14, 0, 0, TAU); fs(c, '#a9a596', 2); hatch(c, -12, -14, 24, 28, 3, 0.4); },
};
const cache = new Map();
/** Draws a cached body. Ageing is painted over it as rust from the bottom up. */
export function body(c, type, k, scale = 1, aged = 0) {
  const step = Math.round(aged * 4), key = `${type}|${k.toFixed(2)}|${step}`;
  let s = cache.get(key);
  if (!s) {
    const R = type === 'tower' || type === 'director' ? 68 : 36;
    s = document.createElement('canvas'); s.width = s.height = Math.ceil(R * 2 * k); s.R = R;
    const q = s.getContext('2d'); q.scale(k, k); q.translate(R, R); q.lineJoin = q.lineCap = 'round';
    BODY[type](q);
    if (step) { q.globalCompositeOperation = 'source-atop'; q.globalAlpha = 0.72; q.fillStyle = '#a65a22'; q.beginPath(); const top = R * 0.75 - (step / 4) * R * 1.4; q.moveTo(-R, R); for (let x = -R; x <= R; x += 4) q.lineTo(x, top + Math.sin(x * 0.9) * 2.5); q.lineTo(R, R); q.fill(); }
    if (cache.size > 160) cache.clear();
    cache.set(key, s);
  }
  c.drawImage(s, -s.R * scale, -s.R * scale, s.R * 2 * scale, s.R * 2 * scale);
}
const hand = (c, x, y, a, l, w, col = INK) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); };
/** The moving parts of an opponent. look: direction of its victim. */
export function detail(c, e, look, t) {
  const w = e.wind || 0;
  switch (e.type) {
    case 'clerk': eyes(c, 0, -2, 3.4, look, true); hand(c, 0, 4, -Math.PI / 2 + w * TAU, 5, 1.6, RED); break;
    case 'safe': eyes(c, 0, -6, 4.2, look, true); c.save(); c.translate(0, 5); c.rotate(w * 4); circle(c, 0, 0, 5); fs(c, GOLD, 1.4); for (let i = 0; i < 4; i++) hand(c, 0, 0, (i * TAU) / 4, 7, 1.4); c.restore(); break;
    case 'glass': eyes(c, 0, -10, 2.8, look, true); break;
    case 'mini': eyes(c, 0, -1, 2.8, look, true); break;
    case 'notary': eyes(c, 0, -6, 2.9, e.a, true); hand(c, 6, 6, e.a, 15, 2.4, GOLD); break;
    case 'restorer': eyes(c, 0, -6, 2.5, look, false); hand(c, 7, 4, -0.6 + Math.sin(t * 9) * 0.5 * (w ? 1 : 0.2), 11, 2.2); circle(c, 7 + 11 * Math.cos(-0.6), 4 - 7, 2.6); fs(c, '#3f8f80', 1); break;
    case 'tower': eyes(c, 0, -20, 4.4, look, true); hand(c, 0, -12, -Math.PI / 2 + (1 - e.hp / e.max) * TAU, 15, 3.4); hand(c, 0, -12, t * 1.4, 19, 1.8, RED); hand(c, 0, 16, Math.PI / 2 + Math.sin(t * 2.4) * 0.45, 17, 1.6); circle(c, Math.cos(Math.PI / 2 + Math.sin(t * 2.4) * 0.45) * 18, 16 + Math.sin(Math.PI / 2 + Math.sin(t * 2.4) * 0.45) * 18, 5); fs(c, GOLD, 1.4); break;
    case 'director': eyes(c, 0, -16, 4.2, look, true); break;
    case 'egg': { const n = Math.max(0, 1 - e.hatch / 15); c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); if (n > 0.3) { c.moveTo(-6, -7); c.lineTo(-2, -3); c.lineTo(-5, 1); } if (n > 0.6) { c.moveTo(8, -5); c.lineTo(3, -2); c.lineTo(6, 3); c.lineTo(1, 6); } c.stroke(); break; }
  }
}
export function moth(c, t, id) {
  const f = 0.35 + 0.65 * Math.abs(Math.sin(t * 16 + id));
  for (const k of [-1, 1]) { c.beginPath(); c.ellipse(k * 5 * f, -2, 5.5 * f, 6, k * 0.5, 0, TAU); fs(c, '#efe6c9', 1.3); }
  c.beginPath(); c.ellipse(0, 1, 2.2, 6.5, 0, 0, TAU); fs(c, '#6b5a36', 1);
}
export function cuckoo(c, a, wind, t) {
  c.save(); if (Math.cos(a) < 0) c.scale(-1, 1);
  const r = Math.cos(a) < 0 ? Math.PI - a : a; c.rotate(r);
  const f = Math.sin(t * 20) * (wind ? 2 : 6);
  c.beginPath(); c.ellipse(-1, 0, 14, 9.5, 0, 0, TAU); fs(c, '#c9503f', 2); hatch(c, -15, 0, 28, 10, 3, 0.45);
  c.beginPath(); c.moveTo(-6, -2); c.quadraticCurveTo(-14, -14 - f, -18, -8 - f); c.quadraticCurveTo(-12, 0, 0, 2); c.closePath(); fs(c, '#93342a', 1.6);
  c.beginPath(); c.moveTo(12, -3); c.lineTo(21, 0); c.lineTo(12, 4); c.closePath(); fs(c, GOLD, 1.4);
  circle(c, 7, -3, 3.4); fs(c, CREAM, 1.2); circle(c, 8, -3, 1.4); c.fillStyle = INK; c.fill(); c.beginPath(); c.moveTo(3, -8); c.lineTo(11, -5); c.lineWidth = 2; c.stroke();
  c.restore();
}
/** You: a small figure with a hat and a coat in your own colour. */
export function hero(c, i, p, t, o = {}) {
  const v = Math.hypot(p.vx, p.vy) / 235, step = Math.sin(t * 17) * v;
  const lean = Math.max(-1, Math.min(1, p.vx / 235)) * 0.22, look = Math.atan2(p.fy, p.fx);
  c.save(); c.rotate(lean);
  c.lineCap = 'round'; c.lineWidth = 3.4; c.strokeStyle = INK;
  c.beginPath(); c.moveTo(-3.5, 8); c.lineTo(-4 + step * 3, 14 - Math.max(0, step) * 3); c.moveTo(3.5, 8); c.lineTo(4 - step * 3, 14 + Math.min(0, step) * 3); c.stroke();
  c.beginPath(); c.moveTo(-9, 9); c.quadraticCurveTo(-9, -4, 0, -5); c.quadraticCurveTo(9, -4, 9, 9); c.closePath(); fs(c, COAT[i], 2);
  c.strokeStyle = CREAM; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -1); c.lineTo(0, 8); c.stroke();
  circle(c, 0, -8, 7.6); fs(c, '#fbe3c6', 1.8);
  const dx = Math.cos(look) * 2, dy = Math.sin(look) * 1.5;
  if (o.blink) { c.lineWidth = 1.4; c.strokeStyle = INK; c.beginPath(); c.moveTo(-4 + dx, -8 + dy); c.lineTo(-1.5 + dx, -8 + dy); c.moveTo(1.5 + dx, -8 + dy); c.lineTo(4 + dx, -8 + dy); c.stroke(); } else { c.fillStyle = INK; circle(c, -2.8 + dx, -8 + dy, 1.35); c.fill(); circle(c, 2.8 + dx, -8 + dy, 1.35); c.fill(); }
  if (i === 0) { c.beginPath(); c.arc(0, -11, 7, Math.PI, 0); c.closePath(); fs(c, COAT[0], 1.8); c.beginPath(); c.moveTo(-10.5, -11.5); c.lineTo(10.5, -11.5); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke(); } else { c.beginPath(); c.moveTo(-7, -12); c.lineTo(0, -24); c.lineTo(7, -12); c.closePath(); fs(c, COAT[1], 1.8); circle(c, 0, -24, 2.6); fs(c, CREAM, 1.3); }
  c.restore();
}
export function coin(c, k) {
  const key = 'coin' + k.toFixed(2); let s = cache.get(key);
  if (!s) {
    s = document.createElement('canvas'); s.width = s.height = Math.ceil(20 * k); const q = s.getContext('2d'); q.scale(k, k); q.translate(10, 10);
    circle(q, 0, 0, 7.6); q.fillStyle = CREAM; q.fill(); circle(q, 0, 0, 5.9); q.fillStyle = INK; q.fill(); circle(q, 0, 0, 3.7); q.strokeStyle = GOLD; q.lineWidth = 1.4; q.stroke();
    cache.set(key, s);
  }
  return s;
}
/** Icons for the terms, drawn in a 48 x 48 field. */
export function termIcon(c, id, ink) {
  c.save(); c.translate(24, 24); c.strokeStyle = ink; c.lineWidth = 2; c.lineCap = c.lineJoin = 'round';
  const ball = (x, y, r) => { c.save(); c.translate(x, y); c.strokeStyle = RED; c.lineWidth = 1.2; rosette(c, r * 0.35, r, 9, 1); rosette(c, r * 0.35, r, 9, 1, 0.35); c.restore(); };
  const arrow = (x, y, a, l) => { c.beginPath(); c.moveTo(x, y); const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; c.lineTo(X, Y); c.moveTo(X + Math.cos(a + 2.6) * 6, Y + Math.sin(a + 2.6) * 6); c.lineTo(X, Y); c.lineTo(X + Math.cos(a - 2.6) * 6, Y + Math.sin(a - 2.6) * 6); c.stroke(); };
  const T = {
    grace() { circle(c, 0, 0, 16); c.stroke(); hand(c, 0, 0, -1.57, 10, 2, ink); hand(c, 0, 0, 0.4, 7, 2, ink); c.strokeStyle = RED; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 20, -1.57, 0); c.stroke(); },
    compound() { ball(-14, 12, 5); ball(-3, 5, 8); ball(11, -7, 13); },
    parts() { ball(-15, 13, 7); arrow(-8, 5, -1.2, 20); arrow(-5, 8, -0.78, 24); arrow(-4, 12, -0.3, 22); },
    chain() { for (const x of [-13, 0, 13]) { c.beginPath(); c.ellipse(x, 0, 9, 6, 0, 0, TAU); c.stroke(); } ball(0, 0, 4); },
    bounce() { c.beginPath(); c.moveTo(-20, -16); c.lineTo(20, -16); c.stroke(); c.beginPath(); c.moveTo(-14, 16); c.lineTo(0, -14); c.stroke(); arrow(0, -14, 1.1, 24); ball(-14, 15, 6); },
    reserve() { heart(c, 0, 0, 15); c.fillStyle = RED; c.fill(); c.stroke(); },
    punctual() { circle(c, 0, 0, 16); c.stroke(); c.strokeStyle = RED; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 16, -2.6, -1.57); c.stroke(); hand(c, 0, 0, -1.8, 12, 2.4, ink); },
    switch() { arrow(-16, -6, 0, 30); arrow(16, 8, Math.PI, 30); circle(c, 0, -6, 4); c.fillStyle = ink; c.fill(); circle(c, 0, 8, 4); c.fillStyle = COAT[0]; c.fill(); },
    inkasso() { ball(0, 0, 13); for (let i = 0; i < 5; i++) { circle(c, Math.cos(i * 1.257) * 17, Math.sin(i * 1.257) * 17, 3.4); c.fillStyle = ink; c.fill(); } },
    garden() { c.translate(0, -2); c.scale(0.72, 0.72); BODY.tree(c); },
    sprint() { c.translate(6, 3); hero(c, 0, { vx: 200, vy: 0, fx: 1, fy: 0 }, 0.1); c.strokeStyle = ink; for (const y of [-8, 0, 8]) { c.beginPath(); c.moveTo(-28, y); c.lineTo(-15, y); c.stroke(); } },
    second() { c.strokeStyle = RED; c.lineWidth = 1.2; rosette(c, 5, 11, 9, 1); rosette(c, 14, 20, 15, 1); rosette(c, 14, 20, 15, 1, 0.2); },
    cover() { c.beginPath(); c.arc(0, 0, 18, Math.PI, 0); c.closePath(); c.fillStyle = RED; c.fill(); c.stroke(); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 13); c.arc(-4, 13, 4, 0, Math.PI); c.stroke(); },
  };
  T[id](); c.restore();
}
export function heart(c, x, y, r) { c.beginPath(); c.moveTo(x, y + r * 0.9); c.bezierCurveTo(x - r * 1.5, y - r * 0.2, x - r * 0.7, y - r * 1.2, x, y - r * 0.35); c.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.5, y - r * 0.2, x, y + r * 0.9); c.closePath(); }
/** Portrait of a thing for the book and for introductions. */
export function portrait(c, type, size) {
  const k = size / (type === 'tower' ? 130 : type === 'director' || type === 'manager' ? 96 : 46);
  c.save(); c.translate(size / 2, size / 2 + (type === 'tower' ? 5 * k : type === 'director' || type === 'manager' ? 8 * k : type === 'notary' ? 3 * k : 0)); c.scale(k, k); c.lineCap = c.lineJoin = 'round';
  if (type === 'moth') { for (const [x, y, i] of [[-10, -6, 1], [9, -8, 2], [1, 9, 3]]) { c.save(); c.translate(x, y); moth(c, 0.1, i); c.restore(); } } else if (type === 'cuckoo') cuckoo(c, 0, 0, 0); else { const b = type === 'manager' ? 'director' : type; BODY[b](c); detail(c, { type: b, wind: 0, hp: 1, max: 1, hatch: 6, a: 0.6 }, 0.8, 0.3); }
  c.restore();
}
