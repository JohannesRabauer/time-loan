// The look: a banknote cut from paper. Flat shapes, one dark ink outline, light from the top left.
const TAU = Math.PI * 2;
export const INK = '#2b1b33', CREAM = '#fff6e0', RED = '#c8324f', RUST = '#b5622a', GOLD = '#f5c13d', BLUE = '#1f6f96';
export const COAT = [RED, BLUE];
/** Same list as --gs-display. */
export const DISPLAY = 'Rockwell, "Rockwell Nova", "Roboto Slab", "Noto Serif", Cambria, Georgia, serif';
export const TEXT = '"Gill Sans", "Gill Sans MT", "Gill Sans Nova", "Trebuchet MS", "Noto Sans", system-ui, sans-serif';
export const LINE = 2.6;
export const NOTES = [
  { paper: '#a9cbb0', light: '#b7d6bc', deep: '#5f8f78' }, { paper: '#a3c6d2', light: '#b3d2dc', deep: '#4f7f97' }, { paper: '#e9ca84', light: '#f0d799', deep: '#b98842' },
  { paper: '#c3b0d6', light: '#cfbfdf', deep: '#7a629b' }, { paper: '#eab796', light: '#f1c6aa', deep: '#b06a4c' }, { paper: '#b9bdb4', light: '#c6cac1', deep: '#666b70' }, { paper: '#d9d07a', light: '#e3db92', deep: '#8f8a3a' },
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
/** A wavy seal: the outline of a debt. */
export function seal(c, r, n, depth, rot) {
  const N = n * 8; c.beginPath();
  for (let i = 0; i <= N; i++) { const a = rot + (i / N) * TAU, q = r + Math.cos((i / N) * TAU * n) * depth; if (i) c.lineTo(Math.cos(a) * q, Math.sin(a) * q); else c.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
  c.closePath();
}
function box(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
/** Fill, one flat shade on the lower right, then the ink outline. */
const fs = (c, fill, w = LINE, shade = 0) => {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (shade) { c.save(); c.clip(); c.globalAlpha *= 0.2; c.strokeStyle = INK; c.lineWidth = shade * 2; c.translate(shade * 0.35, shade * 0.35); c.stroke(); c.restore(); }
  c.strokeStyle = INK; c.lineWidth = w; c.stroke();
};
/** Shade on the right-hand side only. */
const side = (c, x, y, w, h) => { c.save(); c.clip(); c.globalAlpha *= 0.18; c.fillStyle = INK; c.fillRect(x, y, w, h); c.restore(); };

export function paper(w, h, k, floor, label, place = 'haupt') {
  const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const c = cv.getContext('2d'), n = noteOf(floor), m = Math.min(w, h), petals = 7 + floor * 3; c.scale(k, k);
  c.fillStyle = n.paper; c.fillRect(0, 0, w, h);
  // The print stays quiet: only lighter lines, nothing dark behind moving things.
  c.strokeStyle = n.light; c.lineWidth = 2;
  for (let j = 0; j < h / 20 + 1; j++) { c.beginPath(); for (let x = 0; x <= w; x += 8) { const y = j * 20 + Math.sin(x / (34 + floor * 5) + j * 0.35) * 6; if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }
  c.save(); c.translate(w / 2, h / 2);
  c.fillStyle = n.light; circle(c, 0, 0, m * 0.44); c.fill();
  c.strokeStyle = n.paper; c.lineWidth = 2; for (let i = 0; i < 3; i++) rosette(c, m * 0.2, m * 0.42, petals, 1, (i * TAU) / petals / 3);
  c.restore();
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) { c.save(); c.translate(x, y); c.fillStyle = n.light; circle(c, 0, 0, m * 0.2); c.fill(); c.strokeStyle = n.paper; for (let i = 0; i < 2; i++) rosette(c, m * 0.08, m * 0.18, 16, 1, i * 0.2); c.restore(); }
  c.globalAlpha = 0.3; c.fillStyle = n.deep; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 ${m * 0.09}px ${DISPLAY}`; c.fillText(label, w / 2, h * (h > w ? 0.9 : 0.86), w * 0.8);
  // Each branch has its own sign on the floor.
  c.save(); c.translate(w / 2, h / 2); c.strokeStyle = n.deep; c.lineWidth = 5; c.globalAlpha = 0.28;
  if (place === 'dreh') for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, m * 0.36, i * TAU / 4 + 0.2, i * TAU / 4 + 1.1); c.stroke(); const a = i * TAU / 4 + 1.1, x = Math.cos(a) * m * 0.36, y = Math.sin(a) * m * 0.36; c.beginPath(); c.moveTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); c.lineTo(x - Math.sin(a) * 15, y + Math.cos(a) * 15); c.lineTo(x - Math.cos(a) * 11, y - Math.sin(a) * 11); c.stroke(); }
  if (place === 'boerse') { c.beginPath(); for (const [i, q] of [0.1, -0.12, 0.02, -0.26, -0.08, -0.34].entries()) { const x = (i / 5 - 0.5) * m * 0.62, y = q * m + m * 0.1; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }
  c.restore(); c.globalAlpha = 1;
  if (place === 'tresor') { c.strokeStyle = '#6d8a9c'; c.lineWidth = 18; c.strokeRect(0, 0, w, h); c.fillStyle = INK; for (let x = 22; x < w; x += 36) for (const y of [4.8, h - 4.8]) { circle(c, x, y, 1.8); c.fill(); } for (let y = 22; y < h; y += 36) for (const x of [4.8, w - 4.8]) { circle(c, x, y, 1.8); c.fill(); } c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(9, 9, w - 18, h - 18); } else {
    c.strokeStyle = CREAM; c.lineWidth = 14; c.strokeRect(0, 0, w, h);
    c.strokeStyle = n.deep; c.lineWidth = 2; for (const s of [0, 1]) { c.beginPath(); for (let x = 6; x < w - 6; x += 3) for (const y of [3.6, h - 3.6]) { const f = (q) => y + Math.sin(q / 5 + s * Math.PI) * 1.6; c.moveTo(x, f(x)); c.lineTo(x + 3, f(x + 3)); } c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 1.6; c.strokeRect(7, 7, w - 14, h - 14);
  }
  return cv;
}

// ---------- things ----------
/** mood: angry, scared, old, dizzy or calm. */
function eyes(c, x, y, s, look, mood) {
  const big = mood === 'scared' ? 1.25 : 1;
  for (const k of [-1, 1]) {
    const ex = x + k * s * 1.08;
    if (mood === 'old') { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(ex, y - s * 0.2, s * 0.6, 0.2, Math.PI - 0.2); c.stroke(); continue; }
    if (mood === 'dizzy') { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(ex - s * 0.5, y - s * 0.5); c.lineTo(ex + s * 0.5, y + s * 0.5); c.moveTo(ex + s * 0.5, y - s * 0.5); c.lineTo(ex - s * 0.5, y + s * 0.5); c.stroke(); continue; }
    circle(c, ex, y, s * 0.92 * big); fs(c, '#ffffff', 1.6);
    c.fillStyle = INK; circle(c, ex + Math.cos(look) * s * 0.36, y + Math.sin(look) * s * 0.36, s * (mood === 'scared' ? 0.28 : 0.46)); c.fill();
    if (mood === 'angry') { c.beginPath(); c.moveTo(x + k * s * 2.1, y - s * 1.45); c.lineTo(x + k * s * 0.3, y - s * 0.75); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke(); }
  }
}
function beard(c, x, y, w, l) { c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 1.1, y + l * 0.7, x - w * 0.35, y + l * 0.8); c.lineTo(x, y + l); c.lineTo(x + w * 0.35, y + l * 0.8); c.quadraticCurveTo(x + w * 1.1, y + l * 0.7, x + w, y); c.quadraticCurveTo(x, y + w * 0.55, x - w, y); c.closePath(); fs(c, '#ffffff', 2); }
const BODY = {
  clerk(c) {
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 6, 11); c.lineTo(k * 10, 18); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); circle(c, k * 8.5, -12, 6); fs(c, GOLD); }
    c.beginPath(); c.moveTo(0, -14); c.lineTo(0, -20); c.lineWidth = 3; c.stroke();
    circle(c, 0, 0, 14.5); fs(c, '#e2574c', LINE, 5);
    circle(c, 0, 0, 10.6); fs(c, CREAM, 2);
  },
  safe(c) {
    for (const k of [-1, 1]) { circle(c, k * 11, 18, 4); fs(c, INK, 1); }
    box(c, -19, -19, 38, 37, 6); fs(c, '#4f7fa3', LINE + 0.4); box(c, -19, -19, 38, 37, 6); side(c, 13.5, -19, 8, 40);
    box(c, -13.5, -13.5, 27, 26, 4); fs(c, '#a9c6d6', 2);
  },
  glass(c) {
    c.beginPath(); c.moveTo(-11, -15); c.quadraticCurveTo(-11, -4, -2.5, 0); c.quadraticCurveTo(-11, 4, -11, 15); c.lineTo(11, 15); c.quadraticCurveTo(11, 4, 2.5, 0); c.quadraticCurveTo(11, -4, 11, -15); c.closePath(); fs(c, '#e6f4f4');
    c.beginPath(); c.moveTo(-8.5, 14); c.quadraticCurveTo(0, 1, 8.5, 14); c.closePath(); c.fillStyle = GOLD; c.fill();
    for (const y of [-20, 14]) { box(c, -15, y, 30, 6.5, 3); fs(c, '#9a5fb0'); }
  },
  mini(c) { circle(c, 0, 1, 10); fs(c, '#f08aa5', LINE, 4); box(c, -4, -14, 8, 6, 2); fs(c, '#9a5fb0', 2); },
  egg(c) { c.beginPath(); c.ellipse(0, 0, 12, 15, 0, 0, TAU); fs(c, '#bfe0f2', LINE, 5); for (const [x, y, r] of [[-5, -6, 2], [4, -2, 2.4], [-3, 5, 1.7], [5, 7, 1.7]]) { circle(c, x, y, r); c.fillStyle = '#4f7fa3'; c.fill(); } },
  notary(c) {
    c.beginPath(); c.moveTo(-13, 17); c.quadraticCurveTo(-15, -2, 0, -4); c.quadraticCurveTo(15, -2, 13, 17); c.closePath(); fs(c, '#6a4a9c'); side(c, 6, -5, 10, 24);
    circle(c, 0, -6, 9.5); fs(c, '#fbdcb8'); box(c, -8, -26, 16, 13, 2); fs(c, '#6a4a9c'); box(c, -12.5, -16, 25, 4.5, 2); fs(c, INK, 1);
  },
  restorer(c) {
    c.beginPath(); c.moveTo(-11, 15); c.lineTo(-7, -2); c.lineTo(7, -2); c.lineTo(11, 15); c.closePath(); fs(c, '#f5c13d'); side(c, 4, -2, 10, 18);
    circle(c, 0, -6, 8.5); fs(c, '#fbdcb8'); c.beginPath(); c.ellipse(-1, -14, 11, 5, -0.25, 0, TAU); fs(c, '#2f9c86');
  },
  tower(c) {
    box(c, -29, -44, 58, 92, 7); fs(c, '#b0683a', 3.4); side(c, 20, -44, 12, 94);
    c.beginPath(); c.moveTo(-37, -40); c.lineTo(0, -64); c.lineTo(37, -40); c.closePath(); fs(c, '#8a4a28', 3.4);
    box(c, -15, 15, 30, 28, 4); fs(c, '#f1dfb8', 2.4);
    circle(c, 0, -12, 25); fs(c, CREAM, 3.2); c.strokeStyle = INK;
    for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; c.beginPath(); c.moveTo(Math.cos(a) * 19.5, -12 + Math.sin(a) * 19.5); c.lineTo(Math.cos(a) * 22, -12 + Math.sin(a) * 22); c.lineWidth = i % 3 ? 1.6 : 3; c.stroke(); }
  },
  director(c) {
    c.beginPath(); c.moveTo(-26, 29); c.quadraticCurveTo(-30, -4, 0, -6); c.quadraticCurveTo(30, -4, 26, 29); c.closePath(); fs(c, '#2f5f52', 3.2); side(c, 12, -8, 18, 40);
    c.beginPath(); c.moveTo(-9, -4); c.lineTo(0, 15); c.lineTo(9, -4); c.closePath(); fs(c, CREAM, 2); c.beginPath(); c.moveTo(0, 0); c.lineTo(-4, 11); c.lineTo(0, 17); c.lineTo(4, 11); c.closePath(); fs(c, GOLD, 1.6);
    circle(c, 0, -15, 15); fs(c, '#f7c9a4', 3); box(c, -13, -52, 26, 25, 3); fs(c, '#2f5f52', 3); box(c, -13, -35, 26, 6, 0); fs(c, GOLD, 1.8); box(c, -21, -30, 42, 6, 3); fs(c, INK, 1);
    c.beginPath(); c.moveTo(0, -8); c.quadraticCurveTo(-7, -13, -14, -4); c.quadraticCurveTo(-6, -4, 0, -6); c.quadraticCurveTo(6, -4, 14, -4); c.quadraticCurveTo(7, -13, 0, -8); fs(c, INK, 1);
  },
  wall(c) {
    box(c, -21, -21, 42, 42, 6); fs(c, '#b5622a', LINE + 0.4); side(c, 14, -21, 10, 44);
    box(c, -14, -14, 28, 28, 4); fs(c, '#d98a4a', 2); circle(c, 0, 0, 6.5); fs(c, '#b5622a', 2);
    c.fillStyle = '#7b3f17'; for (const [x, y, r] of [[-12, 9, 3], [11, -11, 4], [8, 12, 2.5], [-9, -10, 2]]) { circle(c, x, y, r); c.fill(); }
  },
  tree(c) {
    // Drawn for radius 30; scaled by the caller.
    box(c, -5, 0, 10, 31, 3); fs(c, '#9a5a30');
    const puffs = [[-13, 3, 14], [13, 3, 14], [0, -12, 17], [0, 4, 15]];
    for (const [x, y, r] of puffs) { circle(c, x, y, r + 1.4); c.fillStyle = INK; c.fill(); }
    for (const [x, y, r] of puffs) { circle(c, x, y, r - 1.4); c.fillStyle = '#4f9a58'; c.fill(); }
    c.fillStyle = '#78bd6c'; for (const [x, y, r] of [[-5, -16, 8], [-16, 0, 6], [7, -1, 5]]) { circle(c, x, y, r); c.fill(); }
  },
  seed(c) { c.beginPath(); c.moveTo(0, -10); c.quadraticCurveTo(11, 0, 0, 11); c.quadraticCurveTo(-11, 0, 0, -10); fs(c, '#c98a3a'); c.beginPath(); c.moveTo(0, -9); c.quadraticCurveTo(2, -17, 11, -17); c.quadraticCurveTo(9, -8, 0, -9); fs(c, '#78bd6c', 2); },
  fossil(c) { c.beginPath(); c.ellipse(0, 0, 12, 15, 0, 0, TAU); fs(c, '#a9a596', LINE, 5); c.beginPath(); c.moveTo(-6, -8); c.lineTo(-1, -3); c.lineTo(-4, 3); c.lineTo(3, 7); c.lineWidth = 2; c.stroke(); },
};
const cache = new Map();
/** Draws a cached body. Ageing is painted over it as rust from the bottom up. */
export function body(c, type, k, scale = 1, aged = 0) {
  const step = Math.round(aged * 4), key = `${type}|${k.toFixed(2)}|${step}`;
  let s = cache.get(key);
  if (!s) {
    const R = type === 'tower' || type === 'director' ? 70 : 38;
    s = document.createElement('canvas'); s.width = s.height = Math.ceil(R * 2 * k); s.R = R;
    const q = s.getContext('2d'); q.scale(k, k); q.translate(R, R); q.lineJoin = q.lineCap = 'round';
    BODY[type](q);
    if (step) {
      q.globalCompositeOperation = 'source-atop'; q.globalAlpha = 0.62; q.fillStyle = '#b5622a'; q.beginPath(); const top = R * 0.62 - (step / 4) * R * 1.25;
      q.moveTo(-R, R); for (let x = -R; x <= R; x += 4) q.lineTo(x, top + Math.sin(x * 0.9) * 2.5); q.lineTo(R, R); q.fill();
    }
    if (cache.size > 160) cache.clear();
    cache.set(key, s);
  }
  c.drawImage(s, -s.R * scale, -s.R * scale, s.R * 2 * scale, s.R * 2 * scale);
}
const hand = (c, x, y, a, l, w, col = INK) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); };
const mouth = (c, x, y, s, mood) => {
  if (mood === 'scared') { c.beginPath(); c.ellipse(x, y, s * 0.6, s * 0.8, 0, 0, TAU); c.fillStyle = INK; c.fill(); } else if (mood === 'angry') { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(x, y + s * 0.8, s, -2.5, -0.64); c.stroke(); }
};
/** Face and moving parts of an opponent. look: direction of its victim. */
export function detail(c, e, look, t, mood = 'angry') {
  const w = e.wind || 0;
  switch (e.type) {
    case 'clerk': eyes(c, 0, -2.5, 4, look, mood); if (mood === 'old') beard(c, 0, 3, 6, 15); else if (w && mood === 'angry') hand(c, 0, 5, -Math.PI / 2 + w * TAU, 4.6, 2.4, RED); else mouth(c, 0, 5.5, 2.6, mood); break;
    case 'safe': eyes(c, 0, -6, 4.8, look, mood); if (mood === 'old') { beard(c, 0, 2, 8, 17); break; } c.save(); c.translate(0, 6); c.rotate(w * 4); circle(c, 0, 0, 5); fs(c, GOLD, 2); for (let i = 0; i < 4; i++) hand(c, 0, 0, (i * TAU) / 4, 6.6, 2); c.restore(); break;
    case 'glass': eyes(c, 0, -8, 3.5, look, mood); if (mood === 'old') beard(c, 0, -3, 5, 15); break;
    case 'mini': eyes(c, 0, 0, 3.4, look, mood); if (mood === 'old') beard(c, 0, 4, 5, 10); break;
    case 'notary': eyes(c, 0, -6, 3.4, e.a || 0, mood); if (mood === 'old') beard(c, 0, -1, 7, 18); else hand(c, 6, 7, e.a || 0, 17, 4, GOLD); break;
    case 'restorer': eyes(c, 0, -6, 3.1, look, mood === 'angry' ? 'calm' : mood); if (mood === 'old') { beard(c, 0, -1, 6, 16); break; } hand(c, 7, 4, -0.6 + Math.sin(t * 9) * 0.5 * (w ? 1 : 0.2), 12, 3); circle(c, 7 + 11 * Math.cos(-0.6), 4 - 7, 3.6); fs(c, '#2f9c86', 1.6); break;
    case 'tower': eyes(c, 0, -20, 6, look, mood); if (e.hp < e.max * 0.5) beard(c, 0, -6, 12, 24); hand(c, 0, -12, t * 1.4, 18, 3, RED); hand(c, 0, 17, Math.PI / 2 + Math.sin(t * 2.4) * 0.45, 17, 2.4); circle(c, Math.cos(Math.PI / 2 + Math.sin(t * 2.4) * 0.45) * 18, 17 + Math.sin(Math.PI / 2 + Math.sin(t * 2.4) * 0.45) * 18, 6); fs(c, GOLD, 2); break;
    case 'director': eyes(c, 0, -18, 4.8, look, mood); if (e.hp < e.max * 0.66) beard(c, 0, -6, 11, e.hp < e.max * 0.33 ? 34 : 18); break;
    case 'egg': { const n = Math.max(0, 1 - e.hatch / 15); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); if (n > 0.3) { c.moveTo(-7, -7); c.lineTo(-2, -3); c.lineTo(-5, 1); } if (n > 0.6) { c.moveTo(9, -5); c.lineTo(3, -2); c.lineTo(6, 3); c.lineTo(1, 6); } c.stroke(); break; }
  }
}
export function moth(c, t, id) {
  const f = 0.35 + 0.65 * Math.abs(Math.sin(t * 16 + id));
  for (const k of [-1, 1]) { c.beginPath(); c.ellipse(k * 6 * f, -2, 6.5 * f, 7, k * 0.5, 0, TAU); fs(c, '#fff6e0', 2); }
  c.beginPath(); c.ellipse(0, 1, 3, 7, 0, 0, TAU); fs(c, '#d98a2a', 2);
}
export function cuckoo(c, a, wind, t) {
  c.save(); if (Math.cos(a) < 0) c.scale(-1, 1);
  const r = Math.cos(a) < 0 ? Math.PI - a : a; c.rotate(r);
  const f = Math.sin(t * 20) * (wind ? 2 : 6);
  c.beginPath(); c.moveTo(12, -4); c.lineTo(24, 0); c.lineTo(12, 5); c.closePath(); fs(c, GOLD, 2.2);
  c.beginPath(); c.ellipse(-1, 0, 15, 11, 0, 0, TAU); fs(c, '#e2574c', LINE, 5);
  c.beginPath(); c.moveTo(-4, -2); c.quadraticCurveTo(-14, -17 - f, -21, -9 - f); c.quadraticCurveTo(-13, 1, 1, 3); c.closePath(); fs(c, '#a83c3c', 2.2);
  circle(c, 7, -3, 4.4); fs(c, '#ffffff', 1.8); circle(c, 8.4, -2.6, 2); c.fillStyle = INK; c.fill(); c.beginPath(); c.moveTo(2, -10); c.lineTo(12, -6); c.lineWidth = 2.6; c.stroke();
  c.restore();
}
const HATS = {
  giro(c, col) { c.beginPath(); c.arc(0, -11, 7.4, Math.PI, 0); c.closePath(); fs(c, col, 2.2); c.beginPath(); c.moveTo(-11.5, -11.5); c.lineTo(11.5, -11.5); c.lineWidth = 3.4; c.strokeStyle = INK; c.stroke(); },
  dispo(c, col) { c.beginPath(); c.arc(0, -11, 7.8, Math.PI, 0); c.closePath(); fs(c, col, 2.2); c.beginPath(); c.moveTo(0, -11); c.lineTo(14, -10); c.lineWidth = 3.8; c.strokeStyle = INK; c.stroke(); circle(c, 0, -19, 2); c.fillStyle = INK; c.fill(); },
  spar(c) { c.beginPath(); c.moveTo(-8, -11); c.quadraticCurveTo(-9, -20, 0, -21); c.quadraticCurveTo(9, -20, 8, -11); c.closePath(); fs(c, '#f08aa5', 2.2); for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 4, -19); c.lineTo(k * 9, -25); c.lineTo(k * 9, -16); c.closePath(); fs(c, '#f08aa5', 2); } c.beginPath(); c.moveTo(-2.5, -18); c.lineTo(2.5, -18); c.lineWidth = 2; c.stroke(); },
  zocker(c) { box(c, -7, -26, 14, 15, 2); fs(c, '#6a4a9c', 2.2); c.fillStyle = GOLD; c.fillRect(-6, -16, 12, 3); c.beginPath(); c.moveTo(-12, -11.5); c.lineTo(12, -11.5); c.lineWidth = 3.6; c.strokeStyle = INK; c.stroke(); },
  party(c, col) { c.beginPath(); c.moveTo(-7.5, -12); c.lineTo(0, -26); c.lineTo(7.5, -12); c.closePath(); fs(c, col, 2.2); circle(c, 0, -26, 3); fs(c, CREAM, 1.8); },
};
/** You: a small figure with a hat and a coat in your own colour. */
export function hero(c, i, p, t, o = {}) {
  const v = Math.hypot(p.vx, p.vy) / 235, step = Math.sin(t * 17) * v;
  const lean = Math.max(-1, Math.min(1, p.vx / 235)) * 0.22, look = Math.atan2(p.fy, p.fx);
  c.save(); c.rotate(lean);
  c.lineCap = 'round'; c.lineWidth = 4.4; c.strokeStyle = INK;
  c.beginPath(); c.moveTo(-3.5, 8); c.lineTo(-4 + step * 4, 14.5 - Math.max(0, step) * 4); c.moveTo(3.5, 8); c.lineTo(4 - step * 4, 14.5 + Math.min(0, step) * 4); c.stroke();
  if (o.cheer) { c.beginPath(); c.moveTo(-7, 1); c.lineTo(-14, -9); c.moveTo(7, 1); c.lineTo(14, -9); c.stroke(); }
  c.beginPath(); c.moveTo(-10, 10); c.quadraticCurveTo(-10, -4, 0, -5); c.quadraticCurveTo(10, -4, 10, 10); c.closePath(); fs(c, COAT[i], 2.4); side(c, 4.5, -5, 8, 18);
  c.fillStyle = CREAM; if (i) { c.beginPath(); c.moveTo(0, 0); c.lineTo(3.4, 3.6); c.lineTo(0, 7.2); c.lineTo(-3.4, 3.6); c.fill(); } else { circle(c, 0, 3.6, 2.9); c.fill(); }
  circle(c, 0, -8, 8.2); fs(c, '#fbdcb8', 2.4);
  const dx = Math.cos(look) * 2, dy = Math.sin(look) * 1.5;
  if (o.blink || o.cheer) { c.lineWidth = 1.9; c.strokeStyle = INK; c.beginPath(); for (const k of [-3, 3]) { c.moveTo(k - 1.6 + dx, -7 + dy); c.quadraticCurveTo(k + dx, (o.cheer ? -9.6 : -7) + dy, k + 1.6 + dx, -7 + dy); } c.stroke(); } else if (o.ouch) eyes(c, dx, -7.5, 2.6, 0, 'dizzy'); else { c.fillStyle = INK; for (const k of [-3, 3]) { circle(c, k + dx, -7.4 + dy, o.strain ? 2.1 : 1.7); c.fill(); } }
  if (o.strain) { c.lineWidth = 1.6; c.strokeStyle = INK; c.beginPath(); c.moveTo(-2 + dx, -3); c.lineTo(2 + dx, -3); c.stroke(); }
  HATS[i ? 'party' : o.hat || 'giro'](c, COAT[i]);
  c.restore();
}
export function coin(c, k) {
  const key = 'coin' + k.toFixed(2); let s = cache.get(key);
  if (!s) {
    s = document.createElement('canvas'); s.width = s.height = Math.ceil(24 * k); const q = s.getContext('2d'); q.scale(k, k); q.translate(12, 12);
    circle(q, 0, 0, 9.4); q.fillStyle = CREAM; q.fill(); circle(q, 0, 0, 6.8); q.fillStyle = GOLD; q.fill(); q.strokeStyle = INK; q.lineWidth = 2.8; q.stroke(); q.beginPath(); q.moveTo(0, -2.6); q.lineTo(0, 2.6); q.lineWidth = 2.2; q.lineCap = 'round'; q.stroke();
    cache.set(key, s);
  }
  return s;
}
/** Icons for the terms, drawn in a 48 x 48 field. */
export function termIcon(c, id, ink = INK) {
  c.save(); c.translate(24, 24); c.strokeStyle = ink; c.lineWidth = 2.8; c.lineCap = c.lineJoin = 'round';
  const ball = (x, y, r) => { c.save(); c.translate(x, y); seal(c, r, Math.max(7, Math.round(r)), r * 0.12, 0); fs(c, RED, 2.4); if (r > 6) { circle(c, 0, 0, r * 0.45); c.strokeStyle = CREAM; c.lineWidth = 1.8; c.stroke(); } c.restore(); };
  const arrow = (x, y, a, l) => { c.beginPath(); c.moveTo(x, y); const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; c.lineTo(X, Y); c.moveTo(X + Math.cos(a + 2.6) * 7, Y + Math.sin(a + 2.6) * 7); c.lineTo(X, Y); c.lineTo(X + Math.cos(a - 2.6) * 7, Y + Math.sin(a - 2.6) * 7); c.stroke(); };
  const clock = () => { circle(c, 0, 0, 16); fs(c, CREAM, 2.8); };
  const T = {
    grace() { clock(); hand(c, 0, 0, -1.57, 10, 2.8, ink); hand(c, 0, 0, 0.4, 7, 2.8, ink); c.strokeStyle = RED; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 21, -1.57, 0); c.stroke(); },
    compound() { ball(-14, 12, 5); ball(-3, 5, 8); ball(11, -7, 13); },
    parts() { ball(-15, 13, 7); arrow(-8, 5, -1.2, 20); arrow(-5, 8, -0.78, 24); arrow(-4, 12, -0.3, 22); },
    chain() { for (const x of [-13, 0, 13]) { c.beginPath(); c.ellipse(x, 0, 9, 6, 0, 0, TAU); c.stroke(); } ball(0, 0, 5); },
    bounce() { c.beginPath(); c.moveTo(-20, -16); c.lineTo(20, -16); c.stroke(); c.beginPath(); c.moveTo(-14, 16); c.lineTo(0, -14); c.stroke(); arrow(0, -14, 1.1, 24); ball(-14, 15, 6); },
    reserve() { heart(c, 0, 0, 15); fs(c, RED, 2.8); },
    punctual() { clock(); c.strokeStyle = RED; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 11, -2.6, -1.57); c.stroke(); hand(c, 0, 0, -1.8, 12, 2.8, ink); },
    switch() { arrow(-16, -6, 0, 30); arrow(16, 8, Math.PI, 30); circle(c, 0, -6, 4.5); fs(c, GOLD, 2); circle(c, 0, 8, 4.5); fs(c, RED, 2); },
    inkasso() { ball(0, 0, 11); for (let i = 0; i < 5; i++) { circle(c, Math.cos(i * 1.257) * 17, Math.sin(i * 1.257) * 17, 4); fs(c, GOLD, 2); } },
    garden() { c.translate(0, -2); c.scale(0.72, 0.72); BODY.tree(c); },
    sprint() { c.translate(6, 3); hero(c, 0, { vx: 200, vy: 0, fx: 1, fy: 0 }, 0.1); c.strokeStyle = ink; c.lineWidth = 2.8; for (const y of [-8, 0, 8]) { c.beginPath(); c.moveTo(-28, y); c.lineTo(-16, y); c.stroke(); } },
    second() { ball(0, 0, 9); c.strokeStyle = RED; c.lineWidth = 2.6; circle(c, 0, 0, 14); c.stroke(); circle(c, 0, 0, 20); c.stroke(); },
    cover() { c.beginPath(); c.arc(0, 0, 18, Math.PI, 0); c.closePath(); fs(c, RED, 2.8); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 13); c.arc(-4, 13, 4, 0, Math.PI); c.stroke(); },
  };
  T[id](); c.restore();
}
export function heart(c, x, y, r) { c.beginPath(); c.moveTo(x, y + r * 0.9); c.bezierCurveTo(x - r * 1.5, y - r * 0.2, x - r * 0.7, y - r * 1.2, x, y - r * 0.35); c.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.5, y - r * 0.2, x, y + r * 0.9); c.closePath(); }
/** The signs of the branches, 40 x 40. */
export function placeIcon(c, id) {
  c.save(); c.translate(20, 20); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 2.8;
  if (id === 'haupt') { c.beginPath(); c.moveTo(-15, -5); c.lineTo(0, -15); c.lineTo(15, -5); c.closePath(); fs(c, GOLD, 2.6); for (const x of [-10, 0, 10]) { box(c, x - 2.6, -5, 5.2, 16, 0); fs(c, CREAM, 2); } box(c, -15, 11, 30, 5, 1); fs(c, GOLD, 2.4); }
  if (id === 'dreh') { circle(c, 0, 0, 14); fs(c, '#a3c6d2', 2.8); hand(c, 0, 0, 0.6, 13, 2.8); hand(c, 0, 0, 0.6 + TAU / 3, 13, 2.8); hand(c, 0, 0, 0.6 + TAU / 1.5, 13, 2.8); circle(c, 0, 0, 3.4); fs(c, RED, 2); }
  if (id === 'tresor') { box(c, -14, -14, 28, 28, 5); fs(c, '#4f7fa3', 2.8); circle(c, 0, 0, 7.5); fs(c, GOLD, 2.4); hand(c, 0, 0, -0.8, 6, 2.4); }
  if (id === 'boerse') { box(c, -15, -13, 30, 26, 4); fs(c, CREAM, 2.8); c.strokeStyle = RED; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-10, 6); c.lineTo(-4, -2); c.lineTo(2, 3); c.lineTo(10, -7); c.stroke(); }
  c.restore();
}
/** Portrait of a thing for the help page and for introductions. */
export function portrait(c, type, size, mood) {
  const k = size / (type === 'tower' ? 132 : type === 'director' || type === 'manager' ? 100 : 54);
  c.save(); c.translate(size / 2, size / 2 + (type === 'tower' ? 6 * k : type === 'director' || type === 'manager' ? 11 * k : type === 'notary' ? 4 * k : 0)); c.scale(k, k); c.lineCap = c.lineJoin = 'round';
  if (type === 'moth') { for (const [x, y, i] of [[-11, -7, 1], [11, -9, 2], [1, 10, 3]]) { c.save(); c.translate(x, y); moth(c, 0.1, i); c.restore(); } } else if (type === 'cuckoo') cuckoo(c, 0, 0, 0); else { const b = type === 'manager' ? 'director' : type; BODY[b](c); detail(c, { type: b, wind: 0, hp: 1, max: 1, hatch: 6, a: 0.6 }, 0.8, 0.3, mood); }
  c.restore();
}
