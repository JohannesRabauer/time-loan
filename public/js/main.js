import { createGame, step, chooseTerm, overtime, dueOf, enough, TICK, LESSON_OK } from './rules.js';
import { ACCOUNT_IDS, TERM_IDS, PLACE_IDS, DEF, LAST_FLOOR } from './content.js';
import { t, setLang, getLang, num } from './i18n.js';
import { GOALS, UNLOCKS, reached, poolFor, accountOpen, placeOpen, recordKey, nextGoals, nearest, dailySetup } from './goals.js';
import * as series from './series.js';
import { load, save } from './store.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { makeView, floorName } from './render.js';
import { portrait, termIcon, hero, placeIcon, seal, circle, INK, CREAM, RED } from './art.js';

const $ = (s) => document.querySelector(s), storage = () => window.localStorage;
const data = load(storage), keep = () => save(storage, data);
setLang(series.getLang(data.lang)); data.mute = series.getMuted(data.mute);
const view = makeView($('#stage')), sound = makeAudio(), input = makeInput($('#stage'), view);
sound.setMute(data.mute);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let game = null, demo = null, kind = 'solo', screen = 'menu', acc = 0, last = 0, panelAt = 0, teach = null, hints = [], hint = null, runGoals = [], endAt = 0, daily = null, oldBest = 0;
view.playing = () => screen === 'play';
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const day = () => new Date().toLocaleDateString(getLang() === 'de' ? 'de-DE' : 'en-GB');
const dailyNow = () => dailySetup(today(), ACCOUNT_IDS, TERM_IDS, PLACE_IDS);
const arenaNow = () => (innerHeight > innerWidth ? 'portrait' : 'landscape');
const myAccount = () => (accountOpen(data.account, data.goals.length) ? data.account : 'giro');
const myPlace = () => (PLACE_IDS.includes(data.place) && placeOpen(data.place, data.goals.length) ? data.place : 'haupt');

// ---------- running a game ----------
function begin(k = kind) {
  kind = k;
  daily = null; demo = null;
  const opt = { arena: arenaNow(), seed: (Math.random() * 2 ** 31) | 0 };
  if (k === 'duel') opt.mode = 'duel';
  else if (k === 'daily') { daily = { date: today(), ...dailyNow() }; Object.assign(opt, { seed: daily.seed, account: daily.account, place: daily.place, terms: { [daily.term]: 1 }, pool: TERM_IDS }); } else Object.assign(opt, { account: myAccount(), place: myPlace(), pool: poolFor(data.goals.length), remix: !!data.wins.haupt });
  if (k !== 'duel') opt.lesson = !data.taught;
  game = view.game = createGame(opt);
  oldBest = k === 'daily' ? data.daily[today()] || 0 : data.best[recordKey(game.account, game.place)] || 0;
  acc = 0; runGoals = []; hints = []; setHint(null); endAt = 0;
  view.demo = false; view.reset(); view.touch = input.state.touch; view.resize(); input.clear(); input.state.mouse = null;
  teach = k === 'duel' ? null : { step: data.taught ? 9 : 0, t: 0 };
  show('play');
  if (k === 'duel') banner(t('duelRound', { n: 1 }), t('ready')); else if (game.lesson) say(t(view.touch ? 'lHoldTouch' : 'lHoldKey'), 99, 'now'); else {
    say(t(view.touch ? 'hGift' : 'hGiftKey'), 3, 'now');
    if (game.place !== 'haupt') say(`${t('p_' + game.place)}: ${t('pd_' + game.place)}`, 4);
  }
  sound.start(); $('#stage').focus({ preventScroll: true });
}

const HINT_MIN = 2.2;
/** mode 'now' replaces the current hint. look: 'dark' for goals, 'go' for "do it now". */
function say(text, secs = 4, mode, icon, look) {
  if (mode === 'now') { hints = hints.filter((x) => x.look === 'dark'); setHint({ text, secs, icon, look }); } else if (hints.length < 4 && !(hint && hint.text === text)) hints.push({ text, secs, icon, look });
}
function setHint(h) {
  hint = h ? { ...h, t: 0 } : null;
  const el = $('#hint');
  el.classList.toggle('on', !!h);
  if (!h) return;
  el.classList.toggle('dark', h.look === 'dark'); el.classList.toggle('go', h.look === 'go');
  el.querySelector('span').textContent = h.text;
  const cv = el.querySelector('canvas'); cv.hidden = !h.icon;
  if (h.icon) paint(cv, 44, (c) => portrait(c, h.icon, 44));
  // Never over the action: if you stand down there, the hint moves up.
  el.classList.remove('up');
  if (game && game.mode === 'solo') { const p = game.players[0], r = el.getBoundingClientRect(), x = view.x + p.x * view.scale, y = view.y + p.y * view.scale; if (y > r.top - 40 && x > r.left - 30 && x < r.right + 30) el.classList.add('up'); }
}
function runHints(dt) {
  if (hint) { hint.t += dt; if (hint.t > hint.secs || (hints.length && hint.t > HINT_MIN && hint.secs < 50)) setHint(null); }
  if (!hint && hints.length) setHint(hints.shift());
  view.press = null;
  if (!teach || !game || game.phase !== 'play') return;
  const p = game.players[0], T = view.touch; teach.t += dt;
  const go = (n) => { teach.step = n; teach.t = 0; };
  // The first half minute: borrow, throw, walk, and then all of it again on your own.
  if (teach.step === 0) {
    if (!game.lesson) { go(1); return; }
    view.press = p.hold && p.t > LESSON_OK + 0.1 ? 'up' : 'down';
    if (view.press === 'up' && !teach.ready) { teach.ready = true; say(t('lThrow'), 99, 'now', null, 'go'); }
  } else if (teach.step === 1 && teach.t > 2.6) { say(t(T ? 'hMoveTouch' : 'hMoveKey'), 4, 'now'); go(2); } else if (teach.step === 2 && teach.t > 3.4 && !p.hold && p.pay <= 0 && game.ents.some((e) => e.foe)) { say(t(T ? 'lAgainTouch' : 'lAgainKey'), 99, 'now'); go(3); } else if (teach.step === 3) {
    if (!p.hold && p.pay <= 0) view.press = 'down';
    else if (p.hold && p.lock && enough(p.lock, p.years) && p.t > 0.6) { say(t('lThrow'), 3, 'now', null, 'go'); view.press = 'up'; go(4); }
  } else if (teach.step === 4 && p.hold) view.press = 'up';
  else if (teach.step === 4 && teach.t > 1.2) { if (hint && hint.look === 'go') setHint(null); if (!game.stats.own) go(3); }
  if (teach.step < 6 || data.runs > 2) return;
  // In the first runs: whoever forgets to borrow is shown again.
  if (p.hold || p.pay > 0 || !game.ents.some((e) => e.foe)) teach.t = 0;
  if (teach.t > 5) { view.press = 'down'; if (!teach.nudged) { teach.nudged = true; say(t(T ? 'lHoldTouch' : 'lHoldKey'), 4); } }
  if (p.hold && teach.nudged && p.lock && enough(p.lock, p.years) && p.t > 0.8) view.press = 'up';
}

function handle(list) {
  const f = sound.fx, solo = game.mode === 'solo';
  for (const e of list) switch (e.type) {
    case 'borrow': f.borrow(); if (game.lesson) { teach.ready = false; say(t('lGrow'), 99, 'now'); } else if (hint && hint.secs > 50) setHint(null); break;
    case 'early': f.blocked(); say(t('lEarly'), 99, 'now'); break;
    case 'learned': setHint(null); break;
    case 'throw': f.throw(e.years); if (e.p === 'boss') f.warn(); break;
    case 'blast': if (e.small && !e.hit) break; if (e.small) f.small(); else f.blast(e.things, e.years); if (e.old.some((o) => o.into === 'tree')) f.grow();
      if (e.hit && teach && teach.step === 1) say(t('lHit'), 2.6, 'now');
      if (e.hit && teach && teach.step >= 2 && teach.step < 6 && game.stats.own) { teach.step = 6; data.taught = true; keep(); say(t('hMore'), 4, 'now'); say(t('hLate'), 5); } break;
    case 'late': f.late(); break;
    case 'miss': f.miss(); break;
    case 'pay': f.pay(); if (data.runs < 4 && solo && e.why !== 'hit') say(t(e.why === 'miss' ? 'hPay' : 'hOver'), 4, 'now'); break;
    case 'paid': f.paid(); break;
    case 'fee': f.blocked(); if (data.runs < 6 && solo) say(t('hFee'), 4); break;
    case 'hurt': case 'insured': f.hurt(); if (navigator.vibrate) navigator.vibrate(60); break;
    case 'shot': f.shot(e.kind); break; case 'chime': f.chime(); break; case 'block': case 'clang': f.block(); break; case 'hatch': f.hatch(); break; case 'heal': f.heal(); break; case 'gold': f.up(); break;
    case 'rating': if (e.up) f.up(); else f.down(); break;
    case 'merge': f.merge(); break; case 'charge': f.warn(); break; case 'boss': f.boss(); break; case 'blocked': f.blocked(); break;
    case 'market': if (e.up) f.up(); else f.down(); banner(t(e.up ? 'boom' : 'slump'), t(e.up ? 'boomSub' : 'slumpSub')); break;
    case 'meet': f.warn(); say(`${t('n_' + e.kind)}: ${t('d_' + e.kind)}`, 6, null, e.kind); break;
    case 'floor': f.floor(); live(t('cleared')); break;
    case 'draft': endAt = 0.9; break;
    case 'won': finale(); break;
    case 'start': if (solo) banner(game.floor > LAST_FLOOR ? t('overWord', { n: game.floor - LAST_FLOOR }) : t('floorWord', { n: game.floor }), e.mutator ? t('m_' + e.mutator) : floorName(game.floor)); else banner(t('duelRound', { n: e.round }), t('ready')); break;
    case 'round': if (!e.over) banner(e.winner === null ? t('duelDraw') : t('duelWins', { who: who(e.winner) }), `${game.players[0].wins} : ${game.players[1].wins}`); break;
    case 'over': f.over(); endAt = 0.75; break;
  }
}
const who = (i) => t('player' + (i + 1)).replace(' ', '\u00a0');
/** The ending: everybody you sent into retirement comes back to celebrate. */
function finale() {
  view.finale = { t: 0 }; setHint(null); hints = [];
  sound.fx.win(); banner(t('wonTitle'), t('wonYears', { n: num(game.stats.years) }), true); endAt = 6.2;
}
const skipFinale = () => { if (screen === 'play' && view.finale && view.finale.t > 1.5 && endAt > 0.05) { endAt = 0.01; $('#banner').classList.remove('on'); } };
let bannerT = 0;
function banner(a, b, long) { const el = $('#banner'); el.innerHTML = ''; for (const [tag, s] of [['b', a], ['i', b]]) { const x = document.createElement(tag); x.textContent = s; el.append(x); } el.classList.remove('on'); el.classList.toggle('long', !!long); void el.offsetWidth; el.classList.add('on'); bannerT = long ? 5.4 : 1.9; live(`${a}. ${b}`); }
const live = (s) => { $('#live').textContent = s; };

let goalT = 0;
const giftName = (u) => t((u.term ? 't_' : u.account ? 'a_' : 'p_') + (u.term || u.account || u.place));
function checkGoals(dt) {
  goalT -= dt; if (goalT > 0 || kind === 'duel') return; goalT = 0.4;
  for (const id of reached(game, data.goals)) {
    data.goals.push(id); runGoals.push(id); keep();
    const u = UNLOCKS.find((x) => x.at === data.goals.length);
    if (u && u.term && kind === 'solo') game.pool.push(u.term);
    const a = `${t('goalDone')}: ${t('g_' + id)}`, b = u ? t(u.term ? 'unlockedTerm' : u.account ? 'unlockedAcc' : 'unlockedPlace', { what: giftName(u) }) : '';
    say(b ? `${a}. ${b}` : a, 3.4, null, null, 'dark'); if (screen !== 'play') live(`${a}. ${b}`);
    sound.fx.heal();
  }
}

/** Behind the menus somebody is always at work. */
function runDemo(dt) {
  if (!demo || demo.phase !== 'play' || demo.t > 60 || demo.arena !== arenaNow()) {
    demo = view.game = createGame({ arena: arenaNow(), seed: (Math.random() * 1e9) | 0, floor: 2, remix: true, demo: true }); view.demo = true; view.finale = null; view.reset(); view.resize();
    if (calm.matches) for (let i = 0; i < 420; i++) step(demo, [{ x: 0, y: 0, hold: i > 330 }]);
  }
  if (calm.matches) return;
  acc += dt;
  while (acc >= TICK) {
    acc -= TICK;
    const p = demo.players[0], foes = demo.ents.some((e) => e.foe);
    step(demo, [{ x: Math.cos(demo.t * 0.9) * 0.45, y: Math.sin(demo.t * 1.3) * 0.3, hold: p.gift ? demo.t > 0.7 && demo.t < 1.2 : foes && (p.hold ? p.t < 1.25 : demo.t % 3 < 1.4) }]);
    view.events(demo, demo.events);
    if (demo.phase !== 'play') break;
  }
}
function frame(ms) {
  requestAnimationFrame(frame);
  const now = ms / 1000, dt = Math.min(0.05, now - last || 0); last = now;
  if (bannerT > 0 && (bannerT -= dt) <= 0) $('#banner').classList.remove('on');
  if (screen === 'menu' || screen === 'info') { runDemo(dt); view.draw(calm.matches ? 0 : dt, now); return; }
  if (!game) return;
  if (screen === 'play') {
    if (view.touch !== input.state.touch) { view.touch = input.state.touch; if (game.lesson && !game.players[0].hold) say(t(view.touch ? 'lHoldTouch' : 'lHoldKey'), 99, 'now'); }
    if (view.freeze > 0) view.freeze -= dt;
    else {
      acc += dt;
      const inp = input.read();
      while (acc >= TICK) {
        acc -= TICK; step(game, inp);
        if (game.events.length) { view.events(game, game.events); handle(game.events); }
        if (view.freeze > 0) { acc = 0; break; }
      }
      checkGoals(dt); runHints(dt);
    }
    const p = game.players[0], q = game.players[1], h = p.hold ? p : q && q.hold ? q : null;
    sound.frame(dt, (p.rate + (q ? q.rate : p.rate)) / 2, h && !h.gift ? h.t / dueOf(game, h) : -1, game.ents.some((e) => DEF[e.type].boss) ? 2 : game.wave > 1 ? 1 : 0);
    if (endAt > 0 && (endAt -= dt) <= 0) { if (game.phase === 'draft') draft(); else if (game.phase === 'won') won(); else if (game.phase === 'over') over(); }
  }
  view.draw(screen === 'play' ? dt : screen === 'pause' ? 0 : dt * 0.5, now);
}

// ---------- screens ----------
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (k === 'on') e.addEventListener('click', (x) => { sound.start(); sound.fx.ui(); v(x); }); else if (k === 'html') e.innerHTML = v; else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return e;
};
function paint(cv, size, draw, hgt = size) { const k = Math.min(2, devicePixelRatio || 1); cv.width = size * k; cv.height = hgt * k; cv.style.width = size + 'px'; cv.style.height = hgt + 'px'; const c = cv.getContext('2d'); c.scale(k, k); c.lineCap = c.lineJoin = 'round'; draw(c); return cv; }
const pic = (size, draw, hgt) => { const cv = paint(document.createElement('canvas'), size, draw, hgt); cv.setAttribute('aria-hidden', 'true'); return cv; };
function show(name, ...kids) {
  screen = name; panelAt = performance.now();
  document.body.dataset.screen = name; document.body.classList.toggle('playing', name === 'play');
  const p = $('#panel'); p.replaceChildren(...kids); p.hidden = !kids.length;
  $('#tools').hidden = name !== 'play';
  if (kids.length) { setHint(null); $('#banner').classList.remove('on'); input.clear(); const f = p.querySelector('[data-first]'); if (f) f.focus({ preventScroll: true }); }
}
const btn = (label, on, act, cls = '', extra = {}) => h('button', { type: 'button', class: 'gs-btn ' + cls, 'data-act': act, on, ...extra }, label);
const card = (cls, ...kids) => h('div', { class: 'gs-card ' + cls }, ...kids);
function mute() { data.mute = !data.mute; sound.setMute(data.mute); series.setMuted(data.mute); keep(); tools(); }
const soundIcon = () => series.ICONS[data.mute ? 'soundOff' : 'soundOn'], soundName = () => t(data.mute ? 'soundOff' : 'soundOn');
function tools() { const m = $('#mute'), p = $('#pause'); m.innerHTML = soundIcon(); m.setAttribute('aria-label', soundName()); p.innerHTML = series.ICONS.pause; p.setAttribute('aria-label', t('pause')); }
const logo = () => pic(46, (c) => { c.scale(46 / 48, 46 / 48); c.strokeStyle = INK; c.lineWidth = 3; for (const [a, b, x, y] of [[14, 13, 9, 7], [34, 13, 39, 7], [15, 37, 11, 42], [33, 37, 37, 42]]) { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); } circle(c, 24, 25, 15); c.fillStyle = CREAM; c.fill(); c.stroke(); c.beginPath(); c.moveTo(24, 25); c.arc(24, 25, 15, -Math.PI / 2, 0); c.closePath(); c.fillStyle = RED; c.fill(); c.stroke(); c.beginPath(); c.moveTo(24, 16); c.lineTo(24, 25); c.lineTo(30, 30); c.stroke(); });

function chooser(name, ids, now, icon, text, set) {
  const move = (s) => () => { set(ids[(ids.indexOf(now) + s + ids.length) % ids.length]); keep(); menu(); $(`[data-act="${name}${s}"]`).focus({ preventScroll: true }); };
  return h('div', { class: 'pick' }, btn('‹', move(-1), name + '-1', 'icon', { 'aria-label': `${t(name)}: ${t('prev')}` }), h('div', {}, icon, text), btn('›', move(1), name + '1', 'icon', { 'aria-label': `${t(name)}: ${t('next')}` }));
}
function menu() {
  game = null; demo = demo && view.demo ? demo : null; words();
  const n = data.goals.length, a = myAccount(), b = myPlace(), accs = ACCOUNT_IDS.filter((x) => accountOpen(x, n)), places = PLACE_IDS.filter((x) => placeOpen(x, n)), best = data.best[recordKey(a, b)];
  const lang = (l) => h('button', { type: 'button', 'data-act': l, 'aria-pressed': String(getLang() === l), lang: l, on: () => { data.lang = l; setLang(l); series.setLang(l); keep(); menu(); $(`[data-act=${l}]`).focus({ preventScroll: true }); } }, l.toUpperCase());
  show('menu', card('menu',
    h('div', { class: 'side' }, h('div', { class: 'head' }, logo(), h('h1', { class: 'gs-title' }, t('title'))), h('p', { class: 'gs-tag' }, t('tagline')), h('gs-legal', { game: 'time-loan' }),
      accs.length > 1 && chooser('account', accs, a, pic(44, (c) => { c.translate(22, 29); c.scale(1.25, 1.25); hero(c, 0, { vx: 0, vy: 0, fx: 0, fy: 0.4 }, 0, { hat: a }); }), h('span', {}, h('b', {}, t('a_' + a)), h('small', {}, t('ad_' + a))), (x) => { data.account = x; }),
      places.length > 1 && chooser('place', places, b, pic(44, (c) => { c.translate(2, 2); placeIcon(c, b); }), h('span', {}, h('b', {}, t('p_' + b), data.wins[b] ? h('span', { class: 'star' }, ` ★ ${t('beaten')}`) : null), h('small', {}, t('pd_' + b))), (x) => { data.place = x; }),
      best ? h('p', { class: 'gs-note' }, `${t('best')}: ${num(best)}`) : null),
    h('div', { class: 'side' }, btn(t('play'), () => begin('solo'), 'play', 'main', { 'data-first': true }),
      h('div', { class: 'gs-row' }, btn(t('two'), duelMenu, 'two'), btn(t('daily'), () => begin('daily'), 'daily')),
      h('div', { class: 'gs-row' }, btn(t('goals'), goalsPage, 'goals'), btn(t('help'), helpPage, 'help')),
      h('div', { class: 'gs-foot' }, h('div', { class: 'gs-lang', role: 'group', 'aria-label': t('language') }, lang('de'), lang('en')), h('button', { type: 'button', class: 'gs-btn icon', 'data-act': 'mute', 'aria-label': soundName(), html: soundIcon(), on: () => { mute(); menu(); $('[data-act=mute]').focus({ preventScroll: true }); } }), btn(t('more'), () => series.openMoreGames('time-loan', getLang()), 'more')))));
}
const title = (s) => h('h2', { class: 'gs-title' }, s);
const back = () => h('div', { class: 'foot' }, btn(t('menu'), menu, 'menu', '', { 'data-first': true }));
function duelMenu() {
  const one = (i) => h('div', {}, h('span', { html: series.ICONS['player' + i] }), h('b', {}, t('player' + i)), view.touch || input.state.touch ? null : h('span', {}, t('duelKeys' + i)));
  show('info', card('', title(t('two')), h('p', {}, t('duelHow')), h('div', { class: 'players' }, one(1), one(2)), input.state.touch ? h('p', { class: 'gs-note' }, t('duelTouch')) : null, btn(t('play'), () => begin('duel'), 'play', 'main', { 'data-first': true }), btn(t('menu'), menu, 'menu')));
}
const goalLine = (g, cls) => h('li', { class: cls }, h('span', {}, t('g_' + g)));
function goalsPage() {
  const n = data.goals.length, act = nextGoals(data.goals).map((g) => g.id);
  show('info', card('', title(t('goals')), h('p', { class: 'gs-tag' }, t('goalsDone', { n, m: GOALS.length })),
    h('ul', { class: 'gs-goals' }, GOALS.map((g) => goalLine(g.id, data.goals.includes(g.id) ? 'done' : act.includes(g.id) ? 'act' : ''))),
    h('h3', {}, t('openTitle')), h('ul', { class: 'gifts' }, UNLOCKS.map((u) => h('li', { class: u.at <= n ? 'done' : '' }, h('span', {}, t(u.term ? 'unlockedTerm' : u.account ? 'unlockedAcc' : 'unlockedPlace', { what: giftName(u) })), h('span', {}, u.at <= n ? '✓' : `${u.at}`)))), back()));
}
function helpPage() {
  const foe = (k) => h('li', {}, pic(56, (c) => portrait(c, k, 56)), h('div', {}, h('b', {}, t('n_' + k)), h('span', {}, t('d_' + k))));
  const me = (o, p = {}) => (c) => { c.translate(28, 32); c.scale(1.3, 1.3); hero(c, 0, { vx: 0, vy: 0, fx: 0.6, fy: -0.4, ...p }, 0.1, o); };
  const debt = (c, x, y, r) => { c.save(); c.translate(x, y); seal(c, r, 12, r * 0.08, 0); c.fillStyle = RED; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); c.restore(); };
  const pics = [(c) => { debt(c, 28, 29, 25); circle(c, 28, 29, 17); c.fillStyle = CREAM; c.fill(); c.translate(6, 6); c.scale(0.78, 0.78); me({ strain: true })(c); }, (c) => { debt(c, 11, 44, 9); c.translate(12, -4); portrait(c, 'clerk', 48, 'old'); }, me({ ouch: true }, { vx: 235 })];
  show('info', card('', title(t('help')), h('ol', { class: 'steps' }, ['how1', 'how2', 'how3'].map((k, i) => h('li', {}, pic(56, pics[i]), h('span', {}, t(k))))),
    h('h3', {}, t('controlsTitle')), ['ctlTouch', 'ctlMouse', 'ctlKeys', 'ctlDuel', 'ctlOther'].map((k) => h('p', { class: 'controls' }, t(k))),
    h('h3', {}, t('foesTitle')), h('ul', { class: 'foes' }, ['clerk', 'seed', 'safe', 'glass', 'moth', 'egg', 'cuckoo', 'notary', 'restorer', 'tower', 'manager', 'director'].map(foe)), back()));
}
function draft() {
  const g = game, bonus = 200 * g.floor * (g.hurtOnFloor ? 1 : 2);
  const cards = g.offers.map((id, i) => h('button', { type: 'button', class: 'term', 'data-first': i === 0, on: () => pick(i) }, pic(60, (c) => { c.scale(1.25, 1.25); termIcon(c, id); }), h('span', {}, h('b', {}, t('t_' + id)), h('small', {}, t('td_' + id)), g.terms[id] ? h('em', {}, t('owned', { n: g.terms[id] })) : null)));
  show('draft', card('draft', title(t('draftTitle')), h('p', { class: 'gs-tag' }, t('draftSub')), h('div', { class: 'terms' }, cards), h('p', { class: 'gs-note' }, `${t('floorBonus', { n: num(bonus) })}${g.hurtOnFloor ? '' : ` (${t('clean')})`}`)));
}
function pick(i) {
  if (performance.now() - panelAt < 350) return;
  if (!chooseTerm(game, i)) return;
  const ev = game.events; show('play'); view.finale = null; sound.fx.up(); handle(ev.filter((e) => e.type === 'start')); game.events = [];
}
const record = () => Math.round(game.score) > oldBest;
const recordLine = () => (record() ? h('p', { class: 'gs-new' }, t('newBest')) : h('p', { class: 'gs-note' }, `${t('best')}: ${num(oldBest)}`));
function won() {
  if (kind === 'solo') data.wins[game.place] = (data.wins[game.place] || 0) + 1;
  store(); checkGoalsNow();
  show('won', card('', title(t('wonTitle')), h('p', { class: 'gs-tag' }, `${t('wonSub')} ${t('wonYears', { n: num(game.stats.years) })}`), h('p', { class: 'gs-result' }, num(game.score)), recordLine(),
    btn(t('goOn'), () => { if (performance.now() - panelAt < 500) return; overtime(game); if (game.phase === 'draft') draft(); else show('play'); }, 'on', 'main', { 'data-first': true }), btn(t('cashOut'), () => { game.phase = 'over'; over(true); }, 'cash')));
}
function store() {
  const s = Math.max(oldBest, Math.round(game.score));
  if (kind === 'daily') data.daily = { [daily.date]: s }; else if (kind === 'solo') data.best[recordKey(game.account, game.place)] = s;
  keep();
}
const causeText = (c) => (c === 'coin' || c === 'bolt' ? t('k_' + c) : c ? t('k_touch', { who: t('n_' + c) }) : '');
function over(cashed) {
  const g = game;
  if (g.mode === 'duel') {
    const w = g.winner;
    show('over', card('', h('div', { class: 'happened' }, pic(96, (c) => { c.translate(48, 60); c.scale(2.5, 2.5); hero(c, w, { vx: 0, vy: 0, fx: 0, fy: 0.3 }, 0, { cheer: true }); }), h('h2', { class: 'gs-title' }, t('duelOver', { who: who(w) }))), h('p', { class: 'gs-result' }, t('duelSub', { a: g.players[0].wins, b: g.players[1].wins })), btn(t('again'), again, 'again', 'main', { 'data-first': true }), btn(t('menu'), menu, 'menu')));
    return;
  }
  data.runs++; store(); checkGoalsNow();
  const n = data.goals.length, boss = g.ents.find((e) => DEF[e.type].boss && !e.gone && e.hp < e.max * 0.35), near = nearest(g, data.goals), next = nextGoals(data.goals, 1)[0], gift = UNLOCKS.find((u) => u.at > n);
  const diff = oldBest - g.score;
  const line = cashed ? null : boss ? t('nearBoss', { n: Math.max(1, Math.round((100 * boss.hp) / boss.max)) }) : diff > 0 && diff < oldBest * 0.25 ? t('nearBest', { n: num(diff) }) : g.wave >= g.waves.length && !g.waves.at(-1).some((x) => DEF[x] && DEF[x].boss) ? t('nearFloor', { n: g.floor }) : near ? t('nearGoal', { goal: t('g_' + near.id), a: near.a, b: near.b }) : next ? t('nearNext', { goal: t('g_' + next.id) }) : null;
  const s = Math.floor(g.t), c = cashed ? null : g.cause === 'bolt' ? 'notary' : g.cause !== 'coin' ? g.cause : null;
  const copy = btn(t('copy'), async () => {
    const txt = `${kind === 'daily' ? t('dailyShare', { date: day() }) : t('share')}\n${t('shareLine', { score: num(g.score), floor: g.floor, years: num(g.stats.years) })}\nhttps://johannesrabauer.github.io/time-loan/`;
    try { await navigator.clipboard.writeText(txt); copy.textContent = t('copied'); } catch { copy.textContent = t('copyFail'); }
  }, 'copy');
  show('over', card('over',
    h('div', { class: 'side' }, h('h2', { class: 'happened', style: 'margin:0' }, c ? pic(44, (x) => portrait(x, c, 44)) : null, h('span', {}, cashed ? t('k_won') : causeText(g.cause))),
      h('p', { class: 'gs-result' }, num(g.score)), recordLine(),
      h('p', { class: 'gs-note' }, [g.place === 'haupt' ? null : t('p_' + g.place), g.floor > LAST_FLOOR ? t('overWord', { n: g.floor - LAST_FLOOR }) : t('floorWord', { n: g.floor }), t('yearsN', { n: num(g.stats.years) }), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`].filter(Boolean).join(' · '))),
    h('div', { class: 'side' }, line ? h('p', { class: 'near' }, line) : null,
      runGoals.length ? h('ul', { class: 'gs-goals' }, runGoals.slice(-3).map((id) => goalLine(id, 'done'))) : null,
      h('p', { class: 'gs-note' }, `${t('goalsDone', { n, m: GOALS.length })}. ${gift ? t('nextUnlock', { n: gift.at, what: giftName(gift) }) : t('allUnlocked')}`),
      btn(t('again'), again, 'again', 'main', { 'data-first': true }), h('div', { class: 'gs-row' }, btn(t('menu'), menu, 'menu'), copy))));
}
function checkGoalsNow() { goalT = 0; checkGoals(1); }
function again() { if (performance.now() - panelAt < 300) return; begin(kind); }
function pause() {
  if (screen !== 'play') return;
  show('pause', card('', title(t('pause')), btn(t('resume'), resume, 'resume', 'main', { 'data-first': true }), btn(t('restart'), () => begin(kind), 'restart'), btn(t('menu'), menu, 'menu')));
}
function resume() { show('play'); input.clear(); last = performance.now() / 1000; if (game.lesson) say(t(view.touch ? 'lHoldTouch' : 'lHoldKey'), 99, 'now'); }

function words() {
  document.documentElement.lang = getLang(); document.title = t('pageTitle'); tools();
  $('#stage').setAttribute('aria-label', t('stage'));
  document.querySelector('meta[name=description]').content = t('tagline');
}
$('#pause').addEventListener('click', pause);
$('#mute').addEventListener('click', () => { mute(); $('#stage').focus({ preventScroll: true }); });
$('#stage').addEventListener('pointerdown', skipFinale);
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.gs-dialog')) return;
  const k = e.key.toLowerCase();
  if (screen === 'play' && view.finale) { skipFinale(); return; }
  if (k === 'm') { mute(); if (screen === 'menu') menu(); return; }
  if (k === 'p' || k === 'escape') { if (screen === 'play') pause(); else if (screen === 'pause') resume(); else if (screen === 'info' && k === 'escape') menu(); return; }
  if (k === 'r' && ['play', 'pause', 'over'].includes(screen)) { begin(kind); return; }
  if (screen === 'draft') { const i = '123'.indexOf(k); if (i >= 0) { pick(i); return; } const list = [...document.querySelectorAll('.term')], at = list.indexOf(document.activeElement), s = { arrowdown: 1, arrowright: 1, s: 1, d: 1, arrowup: -1, arrowleft: -1, w: -1, a: -1 }[k]; if (s && list.length) list[(at + s + list.length) % list.length].focus(); }
});
// Someone still holding Space from the game must not press a button by accident.
addEventListener('keydown', (e) => { if (screen !== 'play' && (e.code === 'Space' || e.code === 'Enter') && (e.repeat || performance.now() - panelAt < 350)) e.preventDefault(); }, true);
addEventListener('keyup', (e) => { if (screen !== 'play' && e.code === 'Space' && performance.now() - panelAt < 350) e.preventDefault(); }, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.suspend(); } });
addEventListener('blur', () => { if (screen === 'play') pause(); });
addEventListener('resize', () => view.resize());
for (const n of ['touchmove', 'gesturestart']) document.addEventListener(n, (e) => { if (screen === 'play') e.preventDefault(); }, { passive: false });
view.resize(); menu(); requestAnimationFrame(frame);
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.loan = { get game() { return game; }, set game(g) { game = view.game = g; view.resize(); }, get screen() { return screen; }, view, data, begin, input, createGame };
