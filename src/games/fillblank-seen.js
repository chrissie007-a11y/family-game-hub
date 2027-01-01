// Which Fill the Blank cards a group has already had. Every phone keeps its own
// list (prompts read out, cards held, cards played on the table) and shares it
// with the table in rooms/<code>/players/<uid>/fbSeen. Whoever hosts deals cards
// nobody there has seen first, so a new host or a new table doesn't start over.

import { PROMPTS, ANSWERS } from './fillblank-cards.js';

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const KEY = 'boardroom-fb-seen';
const LEVELS = ['family', 'grownups', 'afterdark'];
const DECKS = { p: PROMPTS, a: ANSWERS };
const KEEP = { p: 0.85, a: 0.75 }; // of each level. Past this, the longest-ago cards count as fresh again.

const size = {};
const known = {};
for (const k of ['p', 'a']) {
  known[k] = new Set(DECKS[k].map((c) => c.id));
  for (const l of LEVELS) size[k + l] = DECKS[k].filter((c) => c.level === l).length;
}
const answerId = new Map(ANSWERS.map((c) => [c.text, c.id]));
const levelOf = (id) => id.slice(0, id.lastIndexOf('-'));

// Drop the longest-ago cards once most of a level has been seen.
function trim(k, list) {
  const room = Object.fromEntries(LEVELS.map((l) => [l, Math.floor(size[k + l] * KEEP[k])]));
  return [...list].reverse().filter((id) => known[k].has(id) && room[levelOf(id)]-- > 0).reverse();
}

// Oldest first.
let mine = null;
function load() {
  if (mine) return mine;
  let v = {};
  try { v = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* start fresh */ }
  const was = (k) => shuffle(DECKS[k].filter((c) => c.old)).map((c) => c.id);
  mine = {};
  for (const k of ['p', 'a']) mine[k] = trim(k, Array.isArray(v[k]) ? v[k] : was(k));
  return mine;
}

// Call on every render. Each card counts once per game.
let game = { key: '', got: new Set() };
export function record(key, { prompt, hand = [], table = [] }) {
  if (game.key !== key) game = { key, got: new Set() };
  const fresh = { p: [], a: [] };
  const add = (k, id) => {
    if (!id || !known[k].has(id) || game.got.has(k + id)) return;
    game.got.add(k + id);
    fresh[k].push(id);
  };
  add('p', prompt);
  hand.forEach((c) => add('a', c?.id));
  table.forEach((c) => add('a', answerId.get(c?.text)));
  if (!fresh.p.length && !fresh.a.length) return;
  const all = load();
  for (const k of ['p', 'a']) {
    if (!fresh[k].length) continue;
    const now = new Set(fresh[k]);
    all[k] = trim(k, [...all[k].filter((id) => !now.has(id)), ...fresh[k]]);
  }
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage full or off */ }
}

// The list as a short text: one hex number string per deck and level, where
// bit i means card i has been seen.
function pack(ids, level) {
  const out = [];
  for (const id of ids) {
    if (levelOf(id) !== level) continue;
    const i = Number(id.slice(level.length + 1));
    out[i >> 2] = (out[i >> 2] || 0) | (1 << (i & 3));
  }
  return Array.from(out, (n) => (n || 0).toString(16)).join('');
}
export function mySeen() {
  const all = load();
  return ['p', 'a'].flatMap((k) => LEVELS.map((l) => pack(all[k], l))).join('.');
}
function has(text, k, id) {
  const level = levelOf(id);
  const part = String(text || '').split('.')[(k === 'a' ? LEVELS.length : 0) + LEVELS.indexOf(level)] || '';
  const i = Number(id.slice(level.length + 1));
  return !!((parseInt(part[i >> 2] || '0', 16) || 0) & (1 << (i & 3)));
}

// Put the cards the fewest people here have seen first. The cards come in
// shuffled, and equal ones keep that order.
export function freshFirst(k, cards, seenTexts) {
  const rank = new Map(cards.map((c) => [c.id, seenTexts.filter((t) => has(t, k, c.id)).length]));
  return [...cards].sort((x, y) => rank.get(x.id) - rank.get(y.id));
}
