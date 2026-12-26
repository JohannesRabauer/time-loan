import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { STRINGS, setLang, t, num } from '../public/js/i18n.js';
import { WORDS } from '../public/js/series.js';
import { GOALS, UNLOCKS, reached, poolFor, accountOpen, placeOpen, dailySetup, nearest } from '../public/js/goals.js';
import { TERM_IDS, ACCOUNT_IDS, DEF, BASE_TERMS, MUTATORS, PLACE_IDS } from '../public/js/content.js';
import { load, save } from '../public/js/store.js';
import { createGame } from '../public/js/rules.js';
const { en, de } = STRINGS;

test('both languages have the same keys and placeholders, and nothing is empty', () => {
  assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
  const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const k in en) { assert.ok(en[k] && de[k], k); assert.equal(holes(de[k]), holes(en[k]), k); }
});
test('German is informal and uses real umlauts', () => { for (const [k, s] of Object.entries(de)) { assert.ok(!/\b(Ihnen|Sie (können|müssen|haben|sind))\b/.test(s), k); assert.ok(!/\b(fuer|ueber|koennen|zurueck|naechste|Rueck|Waehl)/i.test(s), k); } });
test('every term, account, thing, goal and mutator has words', () => {
  for (const id of TERM_IDS) assert.ok(en['t_' + id] && en['td_' + id], id); for (const id of ACCOUNT_IDS) assert.ok(en['a_' + id] && en['ad_' + id], id);
  for (const id in DEF) if (!['tree', 'wall'].includes(id)) assert.ok(en['n_' + id] && en['d_' + id], id);
  for (const g of GOALS) assert.ok(en['g_' + g.id], g.id); for (const m of MUTATORS) assert.ok(en['m_' + m], m);
});
test('every key used in the page code exists', () => { for (const f of ['main.js', 'render.js']) for (const m of readFileSync(new URL('../public/js/' + f, import.meta.url), 'utf8').matchAll(/\bt\('(\w+)'[,)]/g)) assert.ok(en[m[1]] || WORDS.en[m[1]], m[1]); });
test('language choice and numbers', () => { setLang('de'); assert.equal(num(1234), '1.234'); assert.equal(num(1.5, 1), '1,5'); assert.equal(t('floorWord', { n: 2 }), 'Etage 2'); setLang('en'); assert.equal(num(1234), '1,234'); });
test('goals unlock everything there is, and the opening gift counts for nothing', () => {
  assert.deepEqual([...poolFor(GOALS.length)].sort(), [...TERM_IDS].sort()); assert.deepEqual(poolFor(0), BASE_TERMS);
  assert.ok(ACCOUNT_IDS.every((a) => accountOpen(a, GOALS.length))); assert.ok(PLACE_IDS.every((p) => en['p_' + p] && en['pd_' + p] && placeOpen(p, GOALS.length))); assert.ok(!placeOpen('dreh', 6)); assert.ok(!accountOpen('dispo', 2)); assert.ok(UNLOCKS.every((u) => u.at <= GOALS.length));
  const g = createGame({}); g.stats.trees = 5; assert.deepEqual(reached(g, []), []); g.stats.own = true; assert.deepEqual(reached(g, []), ['tree']); assert.deepEqual(reached(g, ['tree']), []);
  g.stats.mostDust = 8; assert.equal(nearest(g, []).id, 'dust');
});
test('the daily loan is the same for everyone and changes', () => { assert.deepEqual(dailySetup('2026-12-24', ACCOUNT_IDS, TERM_IDS), dailySetup('2026-12-24', ACCOUNT_IDS, TERM_IDS)); const s = new Set(); for (let d = 1; d < 29; d++) { const x = dailySetup(`2027-02-${String(d).padStart(2, '0')}`, ACCOUNT_IDS, TERM_IDS, PLACE_IDS); assert.ok(x.term && x.account && x.place); s.add(x.account + x.place); } assert.equal(s.size, 16); });
test('storage may be blocked, empty or broken', () => {
  const no = () => { throw new Error('blocked'); }; assert.equal(load(no).account, 'giro'); save(no, {});
  for (const v of [null, '{', '5', '{"goals":"x","best":[]}']) { const d = load(() => ({ getItem: () => v })); assert.ok(Array.isArray(d.goals) && !Array.isArray(d.best)); }
});
test('the page loads nothing from elsewhere', () => { const root = new URL('../public/', import.meta.url); for (const f of ['index.html', 'style.css', ...readdirSync(new URL('js/', root)).map((x) => 'js/' + x)]) { const s = readFileSync(new URL(f, root), 'utf8').replace('https://johannesrabauer.github.io/time-loan/', ''); assert.ok(!/(https?:)?\/\/(?!rabauer\.dev\/)[a-z0-9-]+\.[a-z]{2,}/i.test(s.replace(/\/\/ .*/g, '')), f); assert.ok(!/(src|href)="\//.test(s), f); } });
