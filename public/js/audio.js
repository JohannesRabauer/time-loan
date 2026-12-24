// All sound is made here. The clockwork tune runs at the speed of the world: slow when you borrow, frantic when you pay.
export function makeAudio() {
  let ctx = null, master, wet, mute = false, beat = 0, next = 0, noiseBuf;
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch { return; }
    master = ctx.createGain(); master.gain.value = mute ? 0 : 0.5;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    wet = ctx.createDelay(1); wet.delayTime.value = 0.21;
    const fb = ctx.createGain(); fb.gain.value = 0.3; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    wet.connect(lp); lp.connect(fb); fb.connect(wet); lp.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function tone(f, len, vol, { type = 'sine', to, at = 0, echo = 0 } = {}) {
    if (!ctx || mute) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(master); if (echo) { const e = ctx.createGain(); e.gain.value = echo; g.connect(e); e.connect(wet); }
    o.start(t); o.stop(t + len + 0.02);
  }
  function noise(len, vol, f, to, at = 0, q = 1) {
    if (!ctx || mute) return;
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBiquadFilter();
    s.buffer = noiseBuf; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b); b.connect(g); g.connect(master); s.start(t); s.stop(t + len);
  }
  const bell = (n, vol, at = 0) => { tone(hz(n), 1.1, vol, { at, echo: 0.4 }); tone(hz(n) * 2.76, 0.5, vol * 0.4, { at }); };
  const TUNE = [57, 0, 64, 0, 60, 0, 64, 67, 55, 0, 62, 0, 59, 0, 62, 65, 53, 0, 60, 0, 57, 0, 60, 64, 52, 0, 59, 0, 56, 0, 62, 59];
  let last = 0, tickAt = 0;
  const minor = [0, 3, 5, 7, 10, 12, 15, 17, 19];
  const fx = {
    borrow() { tone(520, 0.4, 0.16, { to: 130 }); noise(0.35, 0.06, 1800, 300); },
    throw(y = 20) { noise(0.25, 0.2, 500, 3200); tone(160, 0.22, 0.2, { to: 620, type: 'triangle' }); if (y > 80) tone(70, 0.3, 0.3); },
    blast(things, years) {
      noise(0.5, 0.35, 900, 90); tone(120, 0.5, 0.45, { to: 38 }); noise(0.4, 0.1, 5000, 1500, 0.05, 4);
      const n = Math.min(8, Math.max(1, Math.round(things) + (years > 90 ? 1 : 0)));
      for (let i = 0; i < n; i++) bell(69 + minor[i], 0.13, 0.05 + i * 0.055);
    },
    late() { bell(88, 0.12); bell(93, 0.1, 0.07); },
    small() { noise(0.12, 0.08, 2600, 900); },
    miss() { tone(220, 0.35, 0.18, { type: 'triangle', to: 110 }); tone(208, 0.4, 0.14, { type: 'triangle', to: 98, at: 0.1 }); },
    pay() { tone(110, 0.7, 0.2, { type: 'sawtooth', to: 340 }); },
    paid() { bell(76, 0.08); },
    hurt() { noise(0.35, 0.4, 700, 120); tone(330, 0.5, 0.3, { type: 'square', to: 60 }); },
    shot(k) { tone(k === 'notary' ? 900 : 300 + Math.random() * 40, 0.05, 0.035, { type: 'square', to: 160 }); },
    chime() { bell(45, 0.3); },
    block() { tone(190, 0.06, 0.06, { type: 'triangle' }); },
    grow() { [57, 64, 69, 73].forEach((n, i) => tone(hz(n), 0.25, 0.08, { type: 'triangle', at: i * 0.05 })); },
    hatch() { tone(784, 0.16, 0.16, { type: 'square' }); tone(622, 0.22, 0.16, { type: 'square', at: 0.17 }); },
    heal() { [72, 76, 79, 84].forEach((n, i) => bell(n, 0.09, i * 0.07)); },
    up() { bell(81, 0.09); bell(86, 0.09, 0.08); },
    down() { tone(300, 0.25, 0.1, { to: 200, type: 'triangle' }); },
    merge() { bell(52, 0.25); bell(76, 0.15, 0.04); noise(0.3, 0.2, 3000, 500); },
    warn() { tone(660, 0.12, 0.09, { type: 'triangle' }); tone(660, 0.12, 0.09, { type: 'triangle', at: 0.18 }); },
    boss() { [45, 52, 57, 60, 64, 69, 72, 76, 81].forEach((n, i) => bell(n, 0.16, i * 0.07)); noise(0.6, 0.4, 600, 60); },
    win() { [60, 64, 67, 72, 67, 72, 76, 79, 76, 79, 84].forEach((n, i) => { bell(n, 0.14, i * 0.16); if (i % 4 === 0) tone(hz(n - 24), 0.6, 0.16, { type: 'triangle', at: i * 0.16 }); }); for (const n of [60, 67, 76, 84]) bell(n, 0.12, 1.95); },
    floor() { [60, 64, 67, 72].forEach((n, i) => bell(n, 0.12, i * 0.09)); },
    over() { [64, 60, 57, 52].forEach((n, i) => tone(hz(n), 0.5, 0.14, { type: 'triangle', at: i * 0.16, echo: 0.4 })); },
    ui() { tone(700, 0.05, 0.06, { type: 'triangle' }); },
    blocked() { tone(140, 0.1, 0.1, { type: 'square' }); },
  };
  return {
    fx: new Proxy(fx, { get: (o, k) => (...a) => { try { o[k](...a); } catch { /* sound must never stop the game */ } } }), start,
    setMute(m) { mute = m; if (master) master.gain.value = m ? 0 : 0.5; },
    suspend() { if (ctx) ctx.suspend(); },
    /** Called every frame. rate: world speed. debt: 0..1 of the way to payday, or -1. */
    frame(dt, rate, debt, heat) {
      if (!ctx || mute) return;
      next -= dt * Math.max(0.3, rate);
      if (next <= 0) {
        next += 0.21; if (next < 0) next = 0.21;
        const n = TUNE[beat % TUNE.length];
        const low = 12 * Math.log2(Math.max(0.5, Math.min(1.35, 0.75 + rate * 0.25)));
        if (n) tone(hz(n + low + (heat > 1 && beat % 8 > 3 ? 12 : 0)), 0.3, 0.045, { type: 'triangle', echo: 0.3 });
        noise(0.03, beat % 4 ? 0.02 : 0.05, beat % 2 ? 5200 : 3800, 3000, 0, 6);
        if (heat > 0 && beat % 8 === 0) tone(hz(33), 0.25, 0.13, { type: 'triangle' });
        beat++;
      }
      last += dt;
      if (debt >= 0) {
        tickAt -= dt;
        if (tickAt <= 0) { tickAt = 0.3 - 0.23 * debt; tone(700 + 900 * debt, 0.035, 0.07 + 0.06 * debt, { type: 'square' }); }
      } else tickAt = 0;
    },
  };
}
