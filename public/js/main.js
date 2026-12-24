import { createGame, step, chooseTerm, overtime, isLate, dueOf, enough, TICK } from './rules.js';
import { ACCOUNT_IDS, TERM_IDS, DEF, LAST_FLOOR } from './content.js';
import { t, setLang, getLang, pickLang, num } from './i18n.js';
import { GOALS, UNLOCKS, reached, poolFor, accountOpen, nextGoals, nearest, dailySetup } from './goals.js';
import { load, save } from './store.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { makeView, floorName } from './render.js';
import { portrait, termIcon, hero, rosette, noteOf } from './art.js';

const $ = (s) => document.querySelector(s), storage = () => window.localStorage;
const data = load(storage), keep = () => save(storage, data);
setLang(data.lang || pickLang(navigator.language));
const view = makeView($('#stage')), sound = makeAudio(), input = makeInput($('#stage'), view);
sound.setMute(data.mute);
let game = null, kind = 'solo', screen = 'menu', acc = 0, last = 0, panelAt = 0, teach = null, hints = [], hint = null, runGoals = [], endAt = 0, daily = null, oldBest = 0, pauseFrom = 'play';
view.playing = () => screen === 'play';
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const day = () => new Date().toLocaleDateString(getLang() === 'de' ? 'de-DE' : 'en-GB');

// ---------- running a game ----------
function begin(k = kind) {
  kind = k;
  const arena = innerHeight > innerWidth ? 'portrait' : 'landscape', n = data.goals.length;
  daily = null;
  const opt = { arena, seed: (Math.random() * 2 ** 31) | 0 };
  if (k === 'duel') opt.mode = 'duel';
  else if (k === 'daily') { daily = { date: today(), ...dailySetup(today(), ACCOUNT_IDS, TERM_IDS) }; Object.assign(opt, { seed: daily.seed, account: daily.account, terms: { [daily.term]: 1 }, pool: TERM_IDS }); } else Object.assign(opt, { account: accountOpen(data.account, n) ? data.account : 'giro', pool: poolFor(n) });
  game = view.game = createGame(opt);
  oldBest = k === 'daily' ? data.daily[today()] || 0 : data.best[opt.account] || 0;
  acc = 0; runGoals = []; hints = []; setHint(null); endAt = 0;
  view.reset(); view.touch = input.state.touch; view.resize(); input.clear(); input.state.mouse = null;
  teach = k === 'duel' ? null : { step: data.taught ? 9 : 0, t: 0 };
  if (k === 'duel') banner(t('duelRound', { n: 1 }), t('ready')); else say(t(view.touch ? 'hGift' : 'hGiftKey'), 3, 'now');
  show('play'); sound.start(); $('#stage').focus({ preventScroll: true });
}

const HINT_MIN = 2.2;
function say(text, secs = 4, mode, icon, dark) {
  if (mode === 'now') { hints = hints.filter((x) => x.dark); setHint({ text, secs, icon }); } else if (hints.length < 4 && !(hint && hint.text === text)) hints.push({ text, secs, icon, dark });
}
function setHint(h) {
  hint = h ? { ...h, t: 0 } : null;
  const el = $('#hint');
  el.classList.toggle('on', !!h);
  if (!h) return;
  el.classList.toggle('dark', !!h.dark);
  el.querySelector('span').textContent = h.text;
  const cv = el.querySelector('canvas'); cv.hidden = !h.icon;
  if (h.icon) paint(cv, 40, (c) => portrait(c, h.icon, 40));
}
function runHints(dt) {
  if (hint) { hint.t += dt; if (hint.t > hint.secs || (hints.length && hint.t > HINT_MIN)) setHint(null); }
  if (!hint && hints.length) setHint(hints.shift());
  if (!teach || !game || game.phase !== 'play') return;
  // First run: dodge, borrow, throw, one after another.
  const p = game.players[0], T = view.touch; teach.t += dt;
  if (teach.step === 0 && !p.gift && teach.t > 4) { say(t(T ? 'hMoveTouch' : 'hMoveKey'), 4); teach.step = 1; teach.t = 0; }
  if (teach.step === 1 && teach.t > 4 && game.ents.some((e) => e.foe)) { say(t(T ? 'hHoldTouch' : 'hHoldKey'), 12, 'now'); teach.step = 2; }
  if ((teach.step === 1 || teach.step === 2) && p.hold && !p.gift) { say(t('hGrow'), 5, 'now'); teach.step = 3; }
  if (teach.step === 3 && p.hold && p.lock && enough(p.lock, p.years) && p.t > 0.5) { say(t('hThrow'), 3, 'now'); teach.step = 4; }
}

function handle(list) {
  for (const e of list) {
    const f = sound.fx;
    switch (e.type) {
      case 'borrow': f.borrow(); break;
      case 'throw': f.throw(e.years); if (e.p === 'boss') f.warn(); break;
      case 'blast': if (e.small && !e.hit) break; if (e.small) f.small(); else f.blast(e.things, e.years); if (e.old.some((o) => o.into === 'tree')) f.grow();
        if (e.hit && teach && teach.step >= 3 && teach.step < 6 && game.stats.own) { teach.step = 6; data.taught = true; keep(); say(t('hHit'), 5); say(t('hLate'), 5); } break;
      case 'late': f.late(); break;
      case 'miss': f.miss(); break;
      case 'pay': f.pay(); if (data.runs < 4 && game.mode === 'solo' && e.why !== 'hit') say(t(e.why === 'miss' ? 'hPay' : 'hOver'), 4, 'now'); break;
      case 'paid': f.paid(); break;
      case 'fee': f.blocked(); if (data.runs < 6 && game.mode === 'solo') say(t('hFee'), 4); break;
      case 'hurt': case 'insured': f.hurt(); if (navigator.vibrate) navigator.vibrate(60); break;
      case 'shot': f.shot(e.kind); break; case 'chime': f.chime(); break; case 'block': f.block(); break; case 'hatch': f.hatch(); break; case 'heal': f.heal(); break; case 'gold': f.up(); break;
      case 'rating': if (e.up) f.up(); else f.down(); break;
      case 'merge': f.merge(); break; case 'charge': f.warn(); break; case 'boss': f.boss(); break; case 'blocked': f.blocked(); break;
      case 'meet': f.warn(); say(`${t('n_' + e.kind)}: ${t('d_' + e.kind)}`, 6, null, e.kind); break;
      case 'floor': f.floor(); live(t('cleared')); break;
      case 'draft': endAt = 0.9; break;
      case 'won': endAt = 1.4; break;
      case 'start': if (game.mode === 'solo') { banner(game.floor > LAST_FLOOR ? t('overWord', { n: game.floor - LAST_FLOOR }) : t('floorWord', { n: game.floor }), e.mutator ? t('m_' + e.mutator) : floorName(game.floor)); } else banner(t('duelRound', { n: e.round }), t('ready')); break;
      case 'round': if (!e.over) banner(e.winner === null ? t('duelDraw') : t('duelWins', { who: t('p' + (e.winner + 1)) }), `${game.players[0].wins} : ${game.players[1].wins}`); break;
      case 'over': f.over(); endAt = 0.75; break;
    }
  }
}
let bannerT = 0;
function banner(a, b) { const el = $('#banner'); el.innerHTML = ''; for (const [tag, s] of [['b', a], ['i', b]]) { const x = document.createElement(tag); x.textContent = s; el.append(x); } el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); bannerT = 1.9; live(`${a}. ${b}`); }
const live = (s) => { $('#live').textContent = s; };

let goalT = 0;
function checkGoals(dt) {
  goalT -= dt; if (goalT > 0 || kind === 'duel') return; goalT = 0.4;
  for (const id of reached(game, data.goals)) {
    data.goals.push(id); runGoals.push(id); keep();
    const n = data.goals.length, u = UNLOCKS.find((x) => x.at === n);
    if (u && u.term && kind === 'solo') game.pool.push(u.term);
    toast(`${t('goalDone')}: ${t('g_' + id)}`, u ? (u.term ? t('unlockedTerm', { what: t('t_' + u.term) }) : t('unlockedAcc', { what: t('a_' + u.account) })) : '');
    sound.fx.heal();
  }
}
/** Goals use the same quiet place as the hints, in a dark coat. */
function toast(a, b) { say(b ? `✓ ${a}. ${b}` : `✓ ${a}`, 3.4, null, null, true); if (screen !== 'play') live(`${a}. ${b}`); }

function frame(ms) {
  requestAnimationFrame(frame);
  const now = ms / 1000, dt = Math.min(0.05, now - last || 0); last = now;
  if (bannerT > 0 && (bannerT -= dt) <= 0) $('#banner').classList.remove('on');
  if (!game) return;
  if (screen === 'play') {
    if (view.touch !== input.state.touch) { view.touch = input.state.touch; }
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
  if (screen !== 'menu') view.draw(screen === 'play' ? dt : screen === 'pause' ? 0 : dt * 0.5, now);
}

// ---------- screens ----------
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (k === 'on') e.addEventListener('click', (x) => { sound.start(); sound.fx.ui(); v(x); }); else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return e;
};
function paint(cv, size, draw, hgt = size) { const k = Math.min(2, devicePixelRatio || 1); cv.width = size * k; cv.height = hgt * k; cv.style.width = size + 'px'; cv.style.height = hgt + 'px'; const c = cv.getContext('2d'); c.scale(k, k); draw(c); return cv; }
const pic = (size, draw, hgt) => { const cv = paint(document.createElement('canvas'), size, draw, hgt); cv.setAttribute('aria-hidden', 'true'); return cv; };
function show(name, ...kids) {
  screen = name; panelAt = performance.now();
  document.body.dataset.screen = name; document.body.classList.toggle('playing', name === 'play');
  const p = $('#panel'); p.replaceChildren(...kids); p.hidden = !kids.length; p.scrollTop = 0;
  $('#pause').hidden = name !== 'play';
  if (kids.length) { setHint(null); input.clear(); const f = p.querySelector('[data-first]'); if (f) f.focus({ preventScroll: true }); }
}
const btn = (label, on, cls = '', extra = {}) => h('button', { type: 'button', class: 'btn ' + cls, on, ...extra }, label);
const topBar = () => h('div', { class: 'top' },
  btn(getLang() === 'de' ? 'EN' : 'DE', () => { data.lang = getLang() === 'de' ? 'en' : 'de'; setLang(data.lang); keep(); words(); menu(); }, 'mini', { 'aria-label': t('lang'), lang: getLang() === 'de' ? 'en' : 'de' }),
  btn(data.mute ? '♪̸' : '♪', () => { mute(); menu(); }, 'mini', { 'aria-label': t(data.mute ? 'unmute' : 'mute'), 'aria-pressed': String(data.mute) }));
function mute() { data.mute = !data.mute; sound.setMute(data.mute); keep(); }
const banknote = () => pic(300, (c) => {
  const n = noteOf(1); c.strokeStyle = n.ink; c.lineCap = c.lineJoin = 'round'; c.save(); c.translate(150, 74); c.globalAlpha = 0.5; c.lineWidth = 0.7;
  for (let i = 0; i < 6; i++) rosette(c, 44, 70, 24, 1, i * 0.045); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { c.save(); c.translate(s * 105, 0); rosette(c, 10, 40, 11, 1, i * 0.12); c.restore(); }
  c.globalAlpha = 1; c.strokeStyle = '#b01a2e'; c.lineWidth = 1.2; for (let i = 0; i < 4; i++) rosette(c, 26, 46, 16, 1, i * 0.1); c.restore();
  c.save(); c.translate(150, 80); c.scale(2.1, 2.1); hero(c, 0, { vx: 0, vy: 0, fx: 0.4, fy: 0.3 }, 0); c.restore();
  for (const [x, ty] of [[45, 'clerk'], [255, 'glass']]) { c.save(); c.translate(x - 25, 49); portrait(c, ty, 50); c.restore(); }
}, 148);

function menu() {
  game = view.game = null; words();
  const n = data.goals.length, a = accountOpen(data.account, n) ? data.account : 'giro', d = dailySetup(today(), ACCOUNT_IDS, TERM_IDS);
  const move = (s) => { let i = ACCOUNT_IDS.indexOf(a); i = (i + s + ACCOUNT_IDS.length) % ACCOUNT_IDS.length; while (!accountOpen(ACCOUNT_IDS[i], n)) i = (i + s + ACCOUNT_IDS.length) % ACCOUNT_IDS.length; data.account = ACCOUNT_IDS[i]; keep(); menu(); };
  const best = data.best[a], next = UNLOCKS.find((u) => u.at > n), many = ACCOUNT_IDS.filter((x) => accountOpen(x, n)).length > 1;
  show('menu', h('div', { class: 'note menu' }, topBar(), banknote(), h('h1', {}, t('title')), h('p', { class: 'tag' }, t('tagline')),
    btn(t('play'), () => begin('solo'), 'main', { 'data-first': true }),
    h('div', { class: 'acc' }, many && btn('‹', () => move(-1), 'mini', { 'aria-label': `${t('account')} ‹` }), h('div', {}, h('b', {}, t('a_' + a)), h('small', {}, t('ad_' + a)), h('small', { class: 'best' }, best ? `${t('best')}: ${num(best)}` : t('bestNone'))), many && btn('›', () => move(1), 'mini', { 'aria-label': `${t('account')} ›` })),
    h('div', { class: 'row' }, btn(t('duel'), duelMenu), btn(h('span', {}, t('daily'), h('small', {}, data.daily[today()] ? num(data.daily[today()]) : t('a_' + d.account))), () => begin('daily'))),
    btn(h('span', {}, t('log'), h('small', {}, t('goalsDone', { n, m: GOALS.length }))), book, 'wide'),
    h('p', { class: 'next' }, next ? t('nextUnlock', { n: next.at, what: next.term ? t('t_' + next.term) : t('a_' + next.account) }) : t('allUnlocked'))));
}
function duelMenu() {
  show('info', h('div', { class: 'note' }, h('h2', {}, t('duel')), h('p', {}, t('duelHow')), h('p', { class: 'fine' }, t('duelTouch')), h('p', { class: 'fine' }, t('duelKeys')), btn(t('play'), () => begin('duel'), 'main', { 'data-first': true }), btn(t('menu'), menu)));
}
function book() {
  const n = data.goals.length, act = nextGoals(data.goals).map((g) => g.id);
  const foe = (k) => h('li', {}, pic(46, (c) => portrait(c, k, 46)), h('div', {}, h('b', {}, t('n_' + k)), h('span', {}, t('d_' + k))));
  show('info', h('div', { class: 'note book' }, h('h2', {}, t('log')),
    h('h3', {}, t('howTitle')), h('ol', {}, ...['how1', 'how2', 'how3'].map((k) => h('li', {}, t(k)))),
    h('h3', {}, t('goalsTitle')), h('p', { class: 'fine' }, t('goalsDone', { n, m: GOALS.length })),
    h('ul', { class: 'goals' }, ...GOALS.map((g) => h('li', { class: data.goals.includes(g.id) ? 'done' : act.includes(g.id) ? 'act' : '' }, h('i', { 'aria-hidden': 'true' }, data.goals.includes(g.id) ? '✓' : '○'), t('g_' + g.id)))),
    h('h3', {}, t('foesTitle')), h('ul', { class: 'foes' }, ...['clerk', 'seed', 'safe', 'glass', 'moth', 'egg', 'cuckoo', 'notary', 'restorer', 'tower', 'director'].map(foe)),
    h('h3', {}, t('account')), h('ul', { class: 'goals' }, ...ACCOUNT_IDS.map((id) => h('li', { class: accountOpen(id, n) ? 'done' : '' }, h('i', { 'aria-hidden': 'true' }, accountOpen(id, n) ? '✓' : '○'), h('span', {}, h('b', {}, t('a_' + id)), ' ', accountOpen(id, n) ? t('ad_' + id) : t('locked', { n: UNLOCKS.find((u) => u.account === id).at }))))),
    h('h3', {}, t('controlsTitle')), ...['ctlTouch', 'ctlMouse', 'ctlKeys', 'ctlDuel', 'ctlOther'].map((k) => h('p', { class: 'fine' }, t(k))),
    h('div', { class: 'stick' }, btn(t('menu'), menu, 'main', { 'data-first': true }))));
}
function draft() {
  const g = game, bonus = 200 * g.floor * (g.hurtOnFloor ? 1 : 2);
  const cards = g.offers.map((id, i) => h('button', { type: 'button', class: 'term', 'data-first': i === 0, on: () => pick(i) }, pic(60, (c) => { c.scale(1.25, 1.25); termIcon(c, id, noteOf(g.floor).ink); }), h('span', {}, h('b', {}, t('t_' + id)), h('small', {}, t('td_' + id)), g.terms[id] ? h('em', {}, t('owned', { n: g.terms[id] })) : null)));
  show('draft', h('div', { class: 'note draft' }, h('h2', {}, t('draftTitle')), h('p', { class: 'fine' }, `${t('floorBonus', { n: num(bonus) })}${g.hurtOnFloor ? '' : ` (${t('clean')})`}`), h('p', {}, t('draftSub')), h('div', { class: 'terms' }, cards)));
}
function pick(i) {
  if (performance.now() - panelAt < 350) return;
  if (!chooseTerm(game, i)) return;
  const ev = game.events; show('play'); sound.fx.up(); handle(ev.filter((e) => e.type === 'start')); game.events = [];
}
function won() {
  book2(); sound.fx.boss();
  show('won', h('div', { class: 'note' }, h('h2', {}, t('wonTitle')), h('p', {}, t('wonSub')), h('p', { class: 'big' }, num(game.score)), record() ? h('p', { class: 'new' }, t('newBest')) : null, btn(t('goOn'), () => { if (performance.now() - panelAt < 500) return; overtime(game); game.phase === 'draft' ? draft() : show('play'); }, 'main', { 'data-first': true }), btn(t('cashOut'), () => { game.phase = 'over'; over(true); })));
}
const record = () => game.score > oldBest;
function book2() {
  if (kind === 'daily') { data.daily = { [daily.date]: Math.max(oldBest, Math.round(game.score)) }; } else if (kind === 'solo') data.best[game.account] = Math.max(oldBest, Math.round(game.score));
  keep();
}
function causeText(c) { return c === 'coin' || c === 'bolt' ? t('k_' + c) : c ? t('k_touch', { who: t('n_' + c) }) : ''; }
function over(cashed) {
  const g = game;
  if (g.mode === 'duel') {
    const w = g.winner;
    show('over', h('div', { class: 'note' }, pic(110, (c) => { c.translate(55, 62); c.scale(3, 3); c.lineCap = c.lineJoin = 'round'; hero(c, w, { vx: 0, vy: 0, fx: 0, fy: 0.3 }, 0); }), h('h2', { class: 'w' + w }, t('duelOver', { who: t('p' + (w + 1)) })), h('p', { class: 'big' }, t('duelSub', { a: g.players[0].wins, b: g.players[1].wins })), btn(t('again'), again, 'main', { 'data-first': true }), btn(t('menu'), menu)));
    return;
  }
  data.runs++; checkGoalsNow(); book2();
  const boss = g.ents.find((e) => DEF[e.type].boss && !e.gone && e.hp < e.max * 0.35), near = nearest(g, data.goals), next = nextGoals(data.goals, 1)[0];
  const diff = oldBest - g.score;
  const line = cashed ? null : boss ? t('nearBoss', { n: Math.max(1, Math.round((100 * boss.hp) / boss.max)) }) : diff > 0 && diff < oldBest * 0.25 ? t('nearBest', { n: num(diff) }) : g.wave >= g.waves.length && !g.waves.at(-1).some((x) => DEF[x] && DEF[x].boss) ? t('nearFloor', { n: g.floor }) : near ? t('nearGoal', { goal: t('g_' + near.id), a: near.a, b: near.b }) : next ? t('nearNext', { goal: t('g_' + next.id) }) : null;
  const s = Math.floor(g.t), stat = (a, b) => h('div', {}, h('small', {}, a), h('b', {}, b));
  const c = !cashed && g.cause && g.cause !== 'coin' && g.cause !== 'bolt' ? g.cause : g.cause === 'bolt' ? 'notary' : null;
  const copy = btn(t('copy'), async () => {
    const txt = `${kind === 'daily' ? t('dailyShare', { date: day() }) : t('share')}\n${t('shareLine', { score: num(g.score), floor: g.floor, years: num(g.stats.years) })}\nhttps://johannesrabauer.github.io/time-loan/`;
    try { await navigator.clipboard.writeText(txt); copy.textContent = t('copied'); } catch { copy.textContent = t('copyFail'); }
  });
  show('over', h('div', { class: 'note over' }, h('h2', {}, cashed ? t('wonTitle') : t('overTitle')),
    cashed ? null : h('p', { class: 'cause' }, c ? pic(34, (x) => portrait(x, c, 34)) : null, causeText(g.cause)),
    kind === 'daily' ? h('p', { class: 'fine' }, `${t('dailyTitle', { date: day() })}: ${t('dailyWith', { acc: t('a_' + g.account), term: t('t_' + daily.term) })}`) : null,
    h('p', { class: 'big' }, num(g.score)), record() && g.score > 0 ? h('p', { class: 'new' }, t('newBest')) : h('p', { class: 'fine' }, `${t('best')}: ${num(oldBest)}`),
    line ? h('p', { class: 'near' }, line) : null,
    btn(t('again'), again, 'main', { 'data-first': true }),
    h('div', { class: 'stats' }, stat(g.floor > LAST_FLOOR ? t('overWord', { n: g.floor - LAST_FLOOR }) : t('floorWord', { n: g.floor }), floorName(g.floor)), stat(t('statYears'), num(g.stats.years)), stat(t('statThrow'), `${num(g.stats.best)} ${t('years')}`), stat(t('statTime'), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)),
    runGoals.length ? h('ul', { class: 'goals' }, runGoals.slice(-4).map((id) => h('li', { class: 'done' }, h('i', { 'aria-hidden': 'true' }, '✓'), t('g_' + id)))) : null,
    h('div', { class: 'row' }, btn(t('menu'), menu), copy)));
}
function checkGoalsNow() { goalT = 0; checkGoals(1); }
function again() { if (performance.now() - panelAt < 300) return; begin(kind); }
function pause() {
  if (screen !== 'play') return;
  pauseFrom = 'play';
  show('pause', h('div', { class: 'note' }, h('h2', {}, t('paused')), btn(t('resume'), resume, 'main', { 'data-first': true }), btn(t('restart'), () => begin(kind)), btn(t(data.mute ? 'unmute' : 'mute'), (e) => { mute(); e.target.textContent = t(data.mute ? 'unmute' : 'mute'); }), btn(t('menu'), menu)));
}
function resume() { show('play'); input.clear(); last = performance.now() / 1000; }

function words() {
  document.documentElement.lang = getLang(); document.title = t('pageTitle');
  $('#stage').setAttribute('aria-label', t('stage')); $('#pause').setAttribute('aria-label', t('pause'));
  document.querySelector('meta[name=description]').content = t('tagline');
}
$('#pause').addEventListener('click', pause);
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'm') { mute(); return; }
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
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.loan = { get game() { return game; }, set game(g) { game = view.game = g; view.resize(); }, get screen() { return screen; }, view, data, begin, input };
