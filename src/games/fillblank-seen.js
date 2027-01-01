// Which Fill the Blank cards a group has already had, and when. Every phone
// keeps its own list (prompts read out, cards held, cards played on the table)
// and shares it with the table in rooms/<code>/players/<uid>/fbSeen. Whoever
// hosts deals cards nobody there has seen first, then the ones they saw longest
// ago, so a new host or a new table doesn't start over.

import { PROMPTS, ANSWERS } from './fillblank-cards.js';

const KEY = 'boardroom-fb-seen';
const LEVELS = ['family', 'grownups', 'afterdark'];
const DECKS = { p: PROMPTS, a: ANSWERS };
const KINDS = ['p', 'a'];
const answerId = new Map(ANSWERS.map((c) => [c.text, c.id]));
const known = { p: new Set(PROMPTS.map((c) => c.id)), a: new Set(ANSWERS.map((c) => c.id)) };
const split = (id) => { const i = id.lastIndexOf('-'); return [id.slice(0, i), Number(id.slice(i + 1))]; };

// When a game started, counted in 10-minute steps, so it fits in three
// characters for years. Everyone in a game uses the same number.
// 0 is never seen, 1 is a card from before phones kept track.
const BEGIN = Date.UTC(2026, 11, 1);
const TOP = 64 ** 3 - 1;
const slotOf = (ms) => Math.min(TOP, Math.max(2, Math.floor((ms - BEGIN) / 600000)));

let mine = null; // { p: { id: slot }, a: { id: slot } }
function load() {
  if (mine) return mine;
  let v = {};
  try { v = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* start fresh */ }
  mine = {};
  for (const k of KINDS) {
    if (Array.isArray(v[k])) mine[k] = Object.fromEntries(v[k].map((id) => [id, 1])); // the first version kept a plain list
    else mine[k] = v[k] || Object.fromEntries(DECKS[k].filter((c) => c.old).map((c) => [c.id, 1]));
  }
  return mine;
}

// Call on every render. gameAt is when this game started.
export function record(gameAt, { prompt, hand = [], table = [] }) {
  const all = load();
  const slot = slotOf(gameAt || Date.now());
  let changed = false;
  const add = (k, id) => {
    if (!id || !known[k].has(id) || (all[k][id] || 0) >= slot) return;
    all[k][id] = slot;
    changed = true;
  };
  add('p', prompt);
  hand.forEach((c) => add('a', c?.id));
  table.forEach((c) => add('a', answerId.get(c?.text)));
  if (!changed) return;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage full or off */ }
}

// The list as text: "2:" and then, for each deck and level, three characters a card.
const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
const write = (n) => ABC[(n >> 12) & 63] + ABC[(n >> 6) & 63] + ABC[n & 63];
const read = (t) => (t?.length === 3 ? [...t].reduce((n, ch) => n * 64 + Math.max(0, ABC.indexOf(ch)), 0) : 0);

export function mySeen() {
  const all = load();
  return `2:${KINDS.flatMap((k) => LEVELS.map((l) => {
    const slots = [];
    for (const [id, s] of Object.entries(all[k])) { const [level, i] = split(id); if (level === l) slots[i] = s; }
    return Array.from(slots, (s) => write(s || 0)).join('');
  })).join('.')}`;
}

// Cards nobody here has seen first, then the longest ago. The cards come in
// shuffled, and equal ones keep that order.
export function freshFirst(k, cards, seenTexts) {
  const lists = seenTexts.filter((t) => String(t).startsWith('2:')).map((t) => t.slice(2).split('.'));
  const rank = new Map(cards.map((c) => {
    const [level, i] = split(c.id);
    const part = KINDS.indexOf(k) * LEVELS.length + LEVELS.indexOf(level);
    return [c.id, Math.max(0, ...lists.map((l) => read((l[part] || '').slice(i * 3, i * 3 + 3))))];
  }));
  return [...cards].sort((x, y) => rank.get(x.id) - rank.get(y.id));
}
