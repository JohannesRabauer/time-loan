// Plays the real page in headless Chrome with real touch, mouse or key input, steered by a bot, and takes pictures.
// npm start, then: node tools/browser.js size=390x844 lang=de mode=solo bot=casual input=touch max=60 shots=2,8,20 out=dir
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeBot } from './bots.js';
const o = Object.fromEntries(process.argv.slice(2).map((a) => a.split(/=(.*)/s)));
const [W, H] = (o.size || '390x844').split('x').map(Number), touch = (o.input || 'touch').startsWith('touch'), mode = o.mode || 'solo';
const out = o.out || join(tmpdir(), 'time-loan'); mkdirSync(out, { recursive: true });
const exe = o.chrome || process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(existsSync);
const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'tl-'))}`, '--no-first-run', '--mute-audio', `--lang=${o.lang || 'en'}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = await new Promise((res) => { let s = ''; chrome.stderr.on('data', (d) => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) res(m[0]); }); });
const pages = await (await fetch(ws.replace(/^ws/, 'http').replace(/\/devtools.*/, '/json'))).json();
const sock = new WebSocket(pages.find((p) => p.type === 'page').webSocketDebuggerUrl); await new Promise((r) => { sock.onopen = r; });
process.on('exit', () => chrome.kill());
let id = 0; const wait = new Map(), errors = [];
sock.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d.result ?? d.error); wait.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(d.params.entry.text + ' ' + d.params.entry.url); };
export const cmd = (method, params = {}) => new Promise((r) => { wait.set(++id, r); sock.send(JSON.stringify({ id, method, params })); });
const js = async (e) => { const r = await cmd('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const shot = async (n) => { const r = await cmd('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, `${o.name || 'shot'}-${n}.png`), Buffer.from(r.data, 'base64')); };
await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Log.enable');
await cmd('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: Number(o.dpr) || 1, mobile: touch });
await cmd('Emulation.setLocaleOverride', { locale: o.lang === 'de' ? 'de-DE' : 'en-US' });
if (touch) await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
if (o.calm) await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
const url = o.url || `http://localhost:${process.env.PORT || 4179}/time-loan/`;
await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `try{const d=Object.assign(JSON.parse(localStorage.getItem('time-loan-1')||'{}'),{lang:${JSON.stringify(o.lang || null)},taught:${!o.newcomer}},${o.data || '{}'});if(!localStorage.getItem('drv')){localStorage.setItem('drv','1');localStorage.setItem('time-loan-1',JSON.stringify(d))}}catch{}` });
await cmd('Page.navigate', { url }); await sleep(900);
const click = async (x, y) => {
  if (touch) { await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 9 }] }); await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
};
const press = async (sel, n = 0) => { const p = await js(`(()=>{const e=document.querySelectorAll(${JSON.stringify(sel)})[${n}];if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`); if (!p) throw new Error('no ' + sel); await click(...p); await sleep(o.quick ? 60 : 250); };
const fits = () => js(`(()=>{const p=document.querySelector('.gs-dialog .gs-card,.gs-card')||document.body,bad=[];document.querySelectorAll('button').forEach(b=>{const r=b.getBoundingClientRect();if(!r.width)return;if(b.scrollWidth>b.clientWidth+1||r.top<-1&&!p.contains(b)||r.right>innerWidth+1||r.left<-1||r.height<41.5)bad.push(b.textContent+' '+Math.round(r.width)+'x'+Math.round(r.height))});return{side:Math.max(document.documentElement.scrollWidth-innerWidth,p.scrollWidth-p.clientWidth),scroll:p.scrollHeight-p.clientHeight,bad}})()`);
const say = async (n) => console.log(n, JSON.stringify(await fits()));
await shot('menu'); await say('menu');
if (o.tour) { for (const p of ['goals', 'help', 'two']) { await press(`[data-act=${p}]`); await shot(p); await say(p); await js(`document.querySelector('.gs-card').scrollTop=600`); await shot(p + '2'); await press('[data-act=menu]'); } await press('[data-act=more]'); await shot('more'); await say('more'); await press('.gs-dialog button'); if (await js(`!!document.querySelector('.gs-dialog')`)) throw new Error('More games does not close'); }
if (o.persist) { // Language and sound must survive a reload.
  const state = () => js(`[document.documentElement.lang, document.title, document.querySelector('[data-act=play]').textContent, document.querySelector('[data-act=mute]').getAttribute('aria-label'), localStorage.getItem('series.lang'), localStorage.getItem('series.mute')].join(' | ')`);
  console.log('before', await state()); await press(o.lang === 'de' ? '[data-act=en]' : '[data-act=de]'); await press('[data-act=mute]'); const x = await state(); await cmd('Page.reload'); await sleep(900); const y = await state(); console.log('after ', y); if (x !== y) throw new Error('settings lost');
}
if (mode !== 'none') {
  if (mode === 'duel') { await press('[data-act=two]'); await press('[data-act=play]'); } else await press(mode === 'daily' ? '[data-act=daily]' : '[data-act=play]');
  if (o.setup) await js(o.setup);
  const names = (o.bot || 'casual').split(','); while (mode === 'duel' && names.length < 2) names.push(names[0]);
  const bots = names.map((n, i) => makeBot(n, Number(o.seed) || Date.now() % 1000, i));
  const at = (o.shots || '').split(',').filter(Boolean).map(Number), max = Number(o.max) || 60, t0 = Date.now(), seen = {}, frames = [];
  const keysDown = new Set(), pts = new Map(), CODES = { KeyA: 65, KeyD: 68, KeyW: 87, KeyS: 83, Space: 32, ArrowLeft: 37, ArrowRight: 39, ArrowUp: 38, ArrowDown: 40, Enter: 13 };
  const key = async (code, down) => { if (down === keysDown.has(code)) return; down ? keysDown.add(code) : keysDown.delete(code); await cmd('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key: code === 'Space' ? ' ' : code.replace('Key', '').toLowerCase().replace('arrow', 'Arrow'), windowsVirtualKeyCode: CODES[code] }); };
  // DevTools cannot lift one finger of two, so two-finger play uses synthetic pointer events; one-thumb play is real touch.
  const was = new Map();
  const sendTouch = async (type) => {
    if (o.input === 'touch1' && mode !== 'duel') return cmd('Input.dispatchTouchEvent', { type, touchPoints: [...pts].map(([k, p]) => ({ id: k, x: p.x, y: p.y })) });
    const evs = [];
    for (const [k, p] of pts) evs.push([was.has(k) ? 'pointermove' : 'pointerdown', k, p.x, p.y]);
    for (const [k, p] of was) if (!pts.has(k)) evs.push(['pointerup', k, p.x, p.y]);
    was.clear(); for (const [k, p] of pts) was.set(k, { ...p });
    return js(`${JSON.stringify(evs)}.forEach(([n,i,x,y])=>document.getElementById('stage').dispatchEvent(new PointerEvent(n,{bubbles:true,cancelable:true,pointerId:i,pointerType:'touch',clientX:x,clientY:y})))`);
  };
  if (o.debug) await js(`window.__log=[];for(const n of ['pointerdown','pointerup','pointercancel'])addEventListener(n,e=>__log.push([n,e.pointerId,Math.round(e.clientX),Math.round(e.clientY)]),true)`);
  if (o.blind) { // The published page has no handle for the bot, so press keys without looking.
    for (let i = 0, t0 = Date.now(); (Date.now() - t0) / 1000 < max; i++) {
      const K = ['KeyA', 'KeyW', 'KeyD', 'KeyS'][i % 4]; await key(K, true); await key('Space', i % 3 !== 2); if (mode === 'duel') { await key('ArrowLeft', i % 2 === 0); await key('Enter', i % 3 !== 1); } await sleep(550); await key(K, false);
      if (i % 12 === 9) await shot(i);
    }
    console.log(await js('document.body.dataset.screen'), 'errors', errors.length, errors.join()); await shot('end'); await cmd('Browser.close'); process.exit(0);
  }
  await js(`window.__f=[];(function f(t){__f.push(t);requestAnimationFrame(f)})(0)`);
  const get = () => js(`(()=>{const g=loan.game;return{screen:loan.screen,press:loan.view.press,v:{x:loan.view.x,y:loan.view.y,scale:loan.view.scale,portrait:loan.view.portrait},g:g&&{lesson:g.lesson,t:g.t,w:g.w,h:g.h,mode:g.mode,mutator:g.mutator,terms:g.terms,floor:g.floor,phase:g.phase,score:g.score,players:g.players,ents:g.ents,bullets:g.bullets,balls:g.balls,cause:g.cause,stats:g.stats}}})()`);
  let s, wasHold = [false, false], button = [null, null];
  while ((Date.now() - t0) / 1000 < max) {
    s = await get(); const el = (Date.now() - t0) / 1000;
    if (at.length && el >= at[0]) await shot(String(at.shift()).padStart(3, '0'));
    if (s.screen !== 'play' && !seen[s.screen + (s.g?.floor || '')]) { seen[s.screen + (s.g?.floor || '')] = 1; console.log(`${el.toFixed(1)}s ${s.screen} floor ${s.g?.floor} score ${s.g?.score}`); await sleep(200); await shot(`${s.screen}${s.g?.floor || ''}`); await say(s.screen); }
    const hintNow = await js(`document.querySelector('#hint.on span')?.textContent||''`); if (o.hints && hintNow !== seen.hint) { seen.hint = hintNow; console.log(`${el.toFixed(1)}s hint: ${hintNow || '-'}  (hits ${s.g.stats.hits}, own ${!!s.g.stats.own}, lives ${s.g.players[0].lives})`); }
    if (s.screen === 'over') break;
    if (s.screen !== 'play') { for (const k of [...keysDown]) await key(k, false); if (pts.size) { pts.clear(); await sendTouch('touchEnd'); } wasHold = [false, false]; await sleep(450); if (s.screen === 'draft') await press('.term', Math.floor(Math.random() * 3)); else if (s.screen === 'won' && o.stop === 'won') { console.log('WON after', s.g.t.toFixed(0), 's of play'); await press('[data-act=cash]'); await sleep(400); await shot('cashed'); await say('cashed'); await press('[data-act=menu]'); await shot('back'); break; } else await press('.main'); continue; }
    if (s.g.phase !== 'play') { await sleep(40); continue; }
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i](s.g, s.press), p = s.g.players[i];
      if (o.input === 'mouse') {
        const x = s.v.x + Math.min(s.g.w, Math.max(0, p.x + b.x * 50)) * s.v.scale, y = s.v.y + Math.min(s.g.h, Math.max(0, p.y + b.y * 50)) * s.v.scale;
        await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: wasHold[0] ? 1 : 0 });
        if (b.hold !== wasHold[0]) { await cmd('Input.dispatchMouseEvent', { type: b.hold ? 'mousePressed' : 'mouseReleased', x, y, button: 'left', clickCount: 1 }); wasHold[0] = b.hold; }
      } else if (o.input === 'keys') {
        const K = i ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'] : ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space'];
        await key(K[0], b.x < -0.4); await key(K[1], b.x > 0.4); await key(K[2], b.y < -0.4); await key(K[3], b.y > 0.4); await key(K[4], !!b.hold);
      } else {
        const zone = mode !== 'duel' ? [W / 2, H * 0.75] : s.v.portrait ? [W / 2, H * (i ? 0.25 : 0.75)] : [W * (i ? 0.75 : 0.25), H / 2], a = i * 2 + 1;
        if (!pts.has(a)) { pts.set(a, { x: zone[0], y: zone[1] }); await sendTouch('touchStart'); }
        if (o.input === 'touch1' && b.hold !== wasHold[i]) { const q = pts.get(a); pts.delete(a); await sendTouch('touchEnd'); if (b.hold) { pts.set(a, q); await sendTouch('touchStart'); await sleep(20); pts.delete(a); await sendTouch('touchEnd'); } pts.set(a, q); if (!b.hold) await sleep(340); await sendTouch('touchStart'); wasHold[i] = b.hold; }
        const f = pts.get(a); f.x += b.x * 14; f.y += b.y * 14;
        const lo = mode === 'duel' && s.v.portrait ? (i ? 5 : H / 2 + 5) : 5, hi = mode === 'duel' && s.v.portrait && i ? H / 2 - 5 : H - 5;
        if (f.x < 5 || f.x > W - 5 || f.y < lo || f.y > hi) { pts.delete(a); await sendTouch('touchEnd'); continue; }
        if (o.input !== 'touch1' && b.hold !== wasHold[i]) { button[i] ||= await js(`loan.view.button(${i})`); if (b.hold) { pts.set(a + 1, { ...button[i] }); await sendTouch('touchStart'); } else { pts.delete(a + 1); await sendTouch('touchEnd'); } wasHold[i] = b.hold; }
        await sendTouch('touchMove');
      }
    }
    await sleep(o.input === 'keys' ? 15 : 30);
  }
  const f = await js(`__f.slice(5).map((t,i,a)=>i?t-a[i-1]:0).slice(1)`), sorted = [...f].sort((a, b) => a - b);
  console.log(`fps ${(1000 / (f.reduce((a, b) => a + b, 0) / f.length)).toFixed(0)}, p95 frame ${sorted[Math.floor(f.length * 0.95)].toFixed(1)}ms`);
  if (s.g) console.log(`end ${s.g.t.toFixed(0)}s floor ${s.g.floor} score ${s.g.score} cause ${s.g.cause} lives ${s.g.players.map((p) => p.lives)}`, JSON.stringify(s.g.stats));
  if (o.debug) console.log(await js(`JSON.stringify(__log.slice(-14))`));
  if (o.after) { await sleep(300); console.log('after', JSON.stringify(await js(o.after))); await shot('after'); }
}
console.log('errors', errors.length, errors.slice(0, 3).join('\n'));
await cmd('Browser.close'); sock.close(); chrome.kill(); process.exit(0);
