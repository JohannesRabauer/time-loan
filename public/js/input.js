// Turns fingers, mouse and keys into { x, y, hold, ax, ay } per player.
import { SPEED } from './rules.js';
const GAIN = 1.3, LEASH = 46;

export function makeInput(el, view) {
  const keys = new Set(), fingers = new Map();
  const st = { touch: matchMedia('(pointer: coarse)').matches, mouse: null, mouseDown: false, mouseAt: 0, keyAt: -9e9, drag: [null, null], lift: [0, 0], pressed: false, used: false };
  const now = () => performance.now();
  const duel = () => view.game && view.game.mode === 'duel';
  const zone = (x, y) => (!duel() ? 0 : view.portrait ? (y < innerHeight / 2 ? 1 : 0) : (x > innerWidth / 2 ? 1 : 0));

  el.addEventListener('pointerdown', (e) => {
    if (!view.playing()) return;
    e.preventDefault(); st.used = true;
    if (e.pointerType === 'mouse') { st.mouseDown = true; st.mouse = { x: e.clientX, y: e.clientY }; st.mouseAt = now(); st.touch = false; return; }
    st.touch = true;
    const p = zone(e.clientX, e.clientY), b = view.button(p);
    const onButton = b && Math.hypot(e.clientX - b.x, e.clientY - b.y) < b.r + 10;
    const f = { p, x: e.clientX, y: e.clientY, role: 'hold' };
    if (!onButton && ![...fingers.values()].some((o) => o.p === p && o.role !== 'hold')) {
      // One thumb: a quick second press moves and borrows at once.
      f.role = now() - st.lift[p] < 320 ? 'both' : 'move';
      const me = view.game.players[p];
      st.drag[p] = { x: me.x, y: me.y };
    }
    fingers.set(e.pointerId, f);
    try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { st.mouse = { x: e.clientX, y: e.clientY }; st.mouseAt = now(); if (e.movementX || e.movementY) st.touch = false; return; }
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const d = st.drag[f.p];
    if (f.role !== 'hold' && d) {
      d.x += ((e.clientX - f.x) * GAIN) / view.scale; d.y += ((e.clientY - f.y) * GAIN) / view.scale;
      const g = view.game; d.x = Math.min(g.w, Math.max(0, d.x)); d.y = Math.min(g.h, Math.max(0, d.y));
    }
    f.x = e.clientX; f.y = e.clientY;
  });
  const up = (e) => {
    if (e.pointerType === 'mouse') { st.mouseDown = false; return; }
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    if (f.role !== 'hold') { st.drag[f.p] = null; st.lift[f.p] = now(); }
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (!view.playing()) return;
    if (/^(Arrow|Space|Key[WASD]$|Enter|Shift)/.test(e.code)) { e.preventDefault(); keys.add(e.code); st.used = true; st.touch = false; if (/^(Arrow|Key)/.test(e.code)) st.keyAt = now(); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  const clear = () => { keys.clear(); fingers.clear(); st.drag = [null, null]; st.mouseDown = false; };
  addEventListener('blur', clear);

  const axis = (l, r) => (r.some((k) => keys.has(k)) ? 1 : 0) - (l.some((k) => keys.has(k)) ? 1 : 0);
  function seek(p, d, leash) {
    let dx = d.x - p.x, dy = d.y - p.y;
    const l = Math.hypot(dx, dy);
    if (leash && l > leash) { d.x = p.x + (dx / l) * leash; d.y = p.y + (dy / l) * leash; dx = d.x - p.x; dy = d.y - p.y; }
    if (l < 1.2) return { x: 0, y: 0 };
    const k = SPEED * 0.04;
    return { x: dx / k, y: dy / k };
  }
  function read() {
    const g = view.game;
    return g.players.map((p, i) => {
      const o = { x: 0, y: 0, hold: false };
      for (const f of fingers.values()) if (f.p === i && f.role !== 'move') o.hold = true;
      if (st.drag[i]) Object.assign(o, seek(p, st.drag[i], LEASH));
      const wasd = [['KeyA'], ['KeyD'], ['KeyW'], ['KeyS']], arr = [['ArrowLeft'], ['ArrowRight'], ['ArrowUp'], ['ArrowDown']];
      const k = duel() ? (i ? arr : wasd) : wasd.map((a, n) => [...a, ...arr[n]]);
      const x = axis(k[0], k[1]), y = axis(k[2], k[3]);
      if (x || y) { o.x = x; o.y = y; }
      if (duel() ? keys.has(i ? 'Enter' : 'Space') || keys.has(i ? 'ShiftRight' : 'ShiftLeft') : ['Space', 'Enter', 'ShiftLeft', 'ShiftRight'].some((c) => keys.has(c))) o.hold = true;
      if (!duel() && !st.touch) {
        if (st.mouseDown) o.hold = true;
        if (st.mouse) {
          const m = view.toWorld(st.mouse.x, st.mouse.y);
          if (now() - st.keyAt < 4000 || x || y) { if (now() - st.mouseAt < 5000) { o.ax = m.x - p.x; o.ay = m.y - p.y; } } else if (st.mouseAt > st.keyAt) {
            m.x = Math.min(g.w - 12, Math.max(12, m.x)); m.y = Math.min(g.h - 12, Math.max(12, m.y));
            Object.assign(o, seek(p, m, 0));
          }
        }
      }
      return o;
    });
  }
  return { read, clear, state: st };
}
