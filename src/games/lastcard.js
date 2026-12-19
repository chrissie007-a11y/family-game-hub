// Last Card. A shedding card game: match the top card by suit or by value,
// play action cards on each other, and be the first to empty your hand.
// When you're down to one card, tap "Last card!" before anyone catches you,
// or you draw two.
//
// Four suits in jewel tones, each with its own color AND symbol so it works for
// color-blind players: Tide (emerald, wave), Ember (ruby, flame), Sun (topaz,
// sun) and Night (sapphire, moon). Per suit: one 0, two each of 1 to 9, two Skip, two
// Flip (reverses the direction), two Draw 2 and one Draw 4. Plus 4 Wild, 4 Wild
// Draw 4 and 2 Wild Draw 6.
//
// Draw cards stack: when you owe cards, you can pass them on with any draw card
// (+2, +4 or +6), with no limit on how long the chain gets. The host can
// switch to "same or bigger": then only a draw card worth at least as much as
// the one on top can be stacked (+4 on +2 is fine, +2 on +4 isn't).
//
// Optional "keep drawing" rule: on your turn, if you draw, you keep drawing
// until you get a card you can play.
//
// The host's phone is the referee. Hands live at private/<code>/hands/<uid>
// (only that player and the host can read them). The draw pile lives at
// private/<code>/pile. Players send their moves to
// private/<code>/guesses/<uid>/<id>, which only the host can read; the host
// checks each move, updates hands and the table, and deletes the move.
// This reuses the existing "guesses" rule, so no database rule changes.

import { ref, update, set, get, push, onValue, off } from 'firebase/database';
import { token } from '../data.js';
import { esc, shuffle } from '../ui.js';

export const defaultSettings = { target: 1, stack: true, stackRule: 'any', drawUntil: false };
// What canPlay needs to know about stacking: false (off), 'any' or 'bigger'.
export const stackModeOf = (settings) => ((settings?.stack ?? defaultSettings.stack) ? (settings?.stackRule === 'bigger' ? 'bigger' : 'any') : false);
export const noCardLevel = true; // no words on these cards, so no Family / Grown-ups picker
const HAND = 7;

export const SUITS = [
  { id: 'tide',  name: 'Tide',  hex: '#0f7a55' },
  { id: 'ember', name: 'Ember', hex: '#b01a3c' },
  { id: 'sun',   name: 'Sun',   hex: '#c58a12' },
  { id: 'night', name: 'Night', hex: '#2348a8' },
];
const suitById = (id) => SUITS.find((s) => s.id === id);

const SUIT_SVG = {
  tide: '<path d="M2.5 9.5c2.4 0 2.4-2.5 4.8-2.5s2.4 2.5 4.7 2.5 2.4-2.5 4.8-2.5 2.4 2.5 4.7 2.5M2.5 16c2.4 0 2.4-2.5 4.8-2.5s2.4 2.5 4.7 2.5 2.4-2.5 4.8-2.5 2.4 2.5 4.7 2.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  ember: '<path d="M12 2.5c.6 3.6 6.5 6 6.5 11.5a6.5 6.5 0 0 1-13 0c0-3.2 2-5.3 3.2-6.4.1 2 1 3.3 2.3 3.6-.5-3.4-.2-6 1-8.7z"/>',
  sun: '<circle cx="12" cy="12" r="4.6"/><path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3M4.8 4.8l2.1 2.1M17.1 17.1l2.1 2.1M4.8 19.2l2.1-2.1M17.1 6.9l2.1-2.1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  night: '<path d="M15.5 2.8a9.2 9.2 0 1 0 5.7 14.6A7.6 7.6 0 0 1 15.5 2.8z"/>',
};
const suitIcon = (id, cls = 'lc-sym') => `<svg class="${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${SUIT_SVG[id] || ''}</svg>`;

const GLYPH = {
  skip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M6.5 17.5l11-11"/></svg>',
  flip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h13l-3.5-3.5M20 15H7l3.5 3.5"/></svg>',
  wheel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 1 9 9h-4.2A4.8 4.8 0 0 0 12 7.2z" fill="#17a673"/><path d="M21 12a9 9 0 0 1-9 9v-4.2a4.8 4.8 0 0 0 4.8-4.8z" fill="#d42a52"/><path d="M12 21a9 9 0 0 1-9-9h4.2a4.8 4.8 0 0 0 4.8 4.8z" fill="#e8b53a"/><path d="M3 12a9 9 0 0 1 9-9v4.2A4.8 4.8 0 0 0 7.2 12z" fill="#3a6be0"/></svg>',
};

const VALUE_NAME = { skip: 'Skip', flip: 'Flip', d2: 'Draw 2', d4: 'Draw 4', wild: 'Wild', w4: 'Wild Draw 4', w6: 'Wild Draw 6' };
// How many cards each draw card makes the next player take.
export const DRAW = { d2: 2, d4: 4, w4: 4, w6: 6 };
export const cardName = (c) => (c.s === 'w' ? VALUE_NAME[c.v] : `${suitById(c.s)?.name} ${VALUE_NAME[c.v] || c.v}`);

export function buildDeck() {
  const cards = [];
  let n = 0;
  const add = (s, v) => cards.push({ id: `k${n++}`, s, v });
  for (const s of SUITS) {
    add(s.id, '0');
    for (let k = 0; k < 2; k++) {
      for (let v = 1; v <= 9; v++) add(s.id, String(v));
      add(s.id, 'skip'); add(s.id, 'flip'); add(s.id, 'd2');
    }
    add(s.id, 'd4');
  }
  for (let k = 0; k < 4; k++) { add('w', 'wild'); add('w', 'w4'); }
  for (let k = 0; k < 2; k++) add('w', 'w6');
  return cards;
}

// Can this card go on the table right now?
export function canPlay(card, h, stackMode) {
  if (h.pending > 0) {
    // You owe cards: a draw card passes the whole lot along.
    if (!stackMode || !DRAW[card.v]) return false;
    return stackMode !== 'bigger' || DRAW[card.v] >= (DRAW[h.top.v] || 0);
  }
  return card.s === 'w' || card.s === h.color || card.v === h.top.v;
}

const playersOf = (room) => Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const nameOf = (room, uid) => room.players?.[uid]?.name || 'Someone';
const SUIT_ORDER = { tide: 0, ember: 1, sun: 2, night: 3, w: 4 };
const VAL_ORDER = (v) => (/^\d$/.test(v) ? Number(v) : { skip: 10, flip: 11, d2: 12, d4: 13, wild: 14, w4: 15, w6: 16 }[v]);
const sortHand = (cards) => [...cards].sort((a, b) => SUIT_ORDER[a.s] - SUIT_ORDER[b.s] || VAL_ORDER(a.v) - VAL_ORDER(b.v));

/* ---------- Card art ---------- */

function face(c, extra = '') {
  const isWild = c.s === 'w';
  const plus = DRAW[c.v] ? `+${DRAW[c.v]}` : '';
  const big = /^\d$/.test(c.v) ? `<span class="lc-num${c.v === '6' || c.v === '9' ? ' lc-u' : ''}">${c.v}</span>`
    : isWild && plus ? `<span class="lc-wild4"><span class="lc-wheel">${GLYPH.wheel}</span><span class="lc-num lc-plus">${plus}</span></span>`
    : plus ? `<span class="lc-num lc-plus">${plus}</span>`
    : c.v === 'wild' ? `<span class="lc-wheel">${GLYPH.wheel}</span>`
    : `<span class="lc-glyph">${GLYPH[c.v]}</span>`;
  const corner = /^\d$/.test(c.v) ? c.v : plus || (c.v === 'wild' ? 'W' : (c.v === 'skip' ? '⦸' : '⇄'));
  const kind = plus ? ` draw d${DRAW[c.v]}` : '';
  return `<span class="lc-face ${isWild ? 'wild' : c.s}${kind}" ${extra}>
    <span class="lc-corner tl">${corner}</span>
    <span class="lc-oval">${big}</span>
    ${isWild ? '' : suitIcon(c.s)}
    <span class="lc-corner br">${corner}</span>
  </span>`;
}

const back = (cls = '') => `<span class="lc-back ${cls}" aria-hidden="true"><span></span></span>`;

/* ---------- My hand (live) ---------- */

let hand = { key: '', cards: null, unsub: null };
function watchHand(ctx) {
  const key = `${ctx.code}/${ctx.uid}`;
  if (hand.key === key) return hand.cards;
  if (hand.unsub) hand.unsub();
  const r = ref(ctx.db, `private/${ctx.code}/hands/${ctx.uid}`);
  const cb = onValue(r, (snap) => { hand.cards = snap.val()?.cards || []; ctx.render(); }, () => { hand.cards = []; });
  hand = { key, cards: null, unsub: () => off(r, 'value', cb) };
  return null;
}

/* ---------- Lobby panel ---------- */

export function lobbyPanel(ctx) {
  const { room, isHost } = ctx;
  const target = room.settings?.target || defaultSettings.target;
  const stack = room.settings?.stack ?? defaultSettings.stack;
  const until = room.settings?.drawUntil ?? defaultSettings.drawUntil;
  const bigger = room.settings?.stackRule === 'bigger';
  return `
    <h2>Last Card</h2>
    <p class="muted">Match the top card by suit or by number. Skip, Flip and the +2, +4 and +6 draw cards shake things up, and Wilds change the suit. Get down to one card? Tap <strong>Last card!</strong> before someone catches you, or draw two. Empty your hand to win.</p>
    <div class="lc-suits-legend" aria-label="The four suits">${SUITS.map((s) => `<span class="lc-legend ${s.id}">${suitIcon(s.id)}${s.name}</span>`).join('')}</div>
    ${isHost ? `
    <div class="stack" style="gap:8px"><strong>How long</strong>
      <div class="row" style="gap:6px">${[[1, 'One hand'], [2, 'First to 2 hands'], [3, 'First to 3 hands']].map(([n, l]) => `<button type="button" class="chip" data-action="lc-target" data-n="${n}" aria-pressed="${n === target}" style="padding:6px 14px">${l}</button>`).join('')}</div></div>
    <div class="row" style="justify-content:space-between;gap:10px">
      <div><strong>Stack draw cards</strong><p class="small muted">${stack ? (bigger ? 'On: owe cards? Answer with a draw card worth the same or more to pass them all along. +4 can go on +2, but +2 can\'t go on +4.' : 'On: owe cards? Answer with any draw card (+2, +4, +6) to pass them all along. No limit.') : 'Off: a Draw card makes the next player draw and lose their turn.'}</p></div>
      <button class="btn small" data-action="lc-stack">${stack ? 'Turn off' : 'Turn on'}</button>
    </div>
    ${stack ? `<div class="stack" style="gap:8px"><strong>Which draw cards can stack</strong>
      <div class="row" style="gap:6px">${[['any', 'Any draw card'], ['bigger', 'Same or bigger only']].map(([k, l]) => `<button type="button" class="chip" data-action="lc-stackrule" data-rule="${k}" aria-pressed="${(k === 'bigger') === bigger}" style="padding:6px 14px">${l}</button>`).join('')}</div></div>` : ''}
    <div class="row" style="justify-content:space-between;gap:10px">
      <div><strong>Keep drawing until you can play</strong><p class="small muted">${until ? 'On: when you draw, you keep drawing until you get a card you can play.' : 'Off: draw one card. If it fits you can play it, otherwise your turn ends.'}</p></div>
      <button class="btn small" data-action="lc-until">${until ? 'Turn off' : 'Turn on'}</button>
    </div>`
    : `<p><strong>${target === 1 ? 'One hand.' : `First to win ${target} hands.`}</strong> Stacking draw cards is ${stack ? `on (${bigger ? 'same or bigger only' : 'any draw card'})` : 'off'}. Keep drawing until you can play is ${until ? 'on' : 'off'}.</p>`}`;
}

/* ---------- Host: the referee ---------- */

function activeOrder(room, h) {
  return (h.order || []).filter((u) => room.players?.[u]);
}
function nextFrom(order, uid, dir, steps = 1) {
  const n = order.length;
  if (!n) return uid;
  let i = order.indexOf(uid);
  if (i < 0) i = 0;
  return order[(((i + dir * steps) % n) + n) % n];
}

function dealHand(room, n) {
  const order = playersOf(room).map(([u]) => u);
  let pile = shuffle(buildDeck());
  const hands = {};
  for (const uid of order) hands[uid] = { cards: pile.splice(0, HAND) };
  // First card on the table is always a number card.
  let i = pile.findIndex((c) => /^\d$/.test(c.v));
  const top = pile.splice(i, 1)[0];
  const first = order[(n - 1) % order.length];
  const h = {
    n, rid: `${n}-${Date.now().toString(36)}`, order, turn: first, dir: 1, top, color: top.s,
    pending: 0, drew: null, drewId: null, seq: 1, called: null, exposed: null, winner: null,
    counts: Object.fromEntries(order.map((u) => [u, HAND])), pile: pile.length,
    log: [{ k: 'start', text: `${nameOf(room, first)} goes first.` }],
  };
  return { hands, pile, h };
}

export async function start(ctx) {
  const { db, room, code } = ctx;
  const { hands, pile, h } = dealHand(room, 1);
  await set(ref(db, `private/${code}`), { hands, pile, discard: [] });
  await update(ref(db, `rooms/${code}`), { status: 'play', hand: h, wins: Object.fromEntries(h.order.map((u) => [u, 0])) });
}

async function nextHand(ctx) {
  const { db, room, code } = ctx;
  const { hands, pile, h } = dealHand(room, (room.hand?.n || 0) + 1);
  const wins = { ...(room.wins || {}) };
  for (const u of h.order) wins[u] = wins[u] || 0;
  await set(ref(db, `private/${code}`), { hands, pile, discard: [] });
  await update(ref(db, `rooms/${code}`), { status: 'play', hand: h, wins });
}

// Watch the move inbox while this phone is the host.
let inbox = { key: '', unsub: null, latest: null, running: false, again: false, ctx: null, seen: new Set() };
function watchInbox(ctx) {
  const key = `${ctx.code}/${ctx.uid}`;
  if (inbox.key === key) { inbox.ctx = ctx; return; }
  stopInbox();
  inbox.ctx = ctx;
  const r = ref(ctx.db, `private/${ctx.code}/guesses`);
  const cb = onValue(r, (snap) => { inbox.latest = snap.val() || {}; drain(); }, () => {});
  inbox.key = key;
  inbox.unsub = () => off(r, 'value', cb);
}
function stopInbox() {
  if (inbox.unsub) inbox.unsub();
  inbox = { key: '', unsub: null, latest: null, running: false, again: false, ctx: null, seen: new Set() };
}

async function drain() {
  if (inbox.running) { inbox.again = true; return; }
  inbox.running = true;
  try {
    do {
      inbox.again = false;
      const moves = [];
      for (const [uid, list] of Object.entries(inbox.latest || {})) {
        for (const [id, m] of Object.entries(list || {})) if (!inbox.seen.has(id)) moves.push({ uid, id, ...m });
      }
      moves.sort((a, b) => (a.t || 0) - (b.t || 0) || (a.id < b.id ? -1 : 1));
      for (const m of moves) {
        inbox.seen.add(m.id);
        try { await applyMove(inbox.ctx, m); } catch (e) { console.error('move failed', e); }
      }
    } while (inbox.again);
  } finally { inbox.running = false; }
}

// Read the live table, apply one move, write everything back in one update.
async function applyMove(ctx, m) {
  const { db, code } = ctx;
  const [roomSnap, privSnap] = await Promise.all([get(ref(db, `rooms/${code}`)), get(ref(db, `private/${code}`))]);
  const room = roomSnap.val();
  const priv = privSnap.val() || {};
  const changes = { [`private/${code}/guesses/${m.uid}/${m.id}`]: null };
  if (!room || room.status !== 'play' || !room.hand || m.rid !== room.hand.rid) { await update(ref(db), changes); return; }
  const res = referee(room, priv, m);
  Object.assign(changes, res.changes(code));
  await update(ref(db), changes);
}

// Pure game logic: given the table and a move, work out what changes.
export function referee(room, priv, m) {
  const h = structuredClone(room.hand);
  const stackOn = room.settings?.stack ?? defaultSettings.stack;
  const stackMode = stackModeOf(room.settings);
  const target = room.settings?.target || defaultSettings.target;
  const hands = {};
  const handOf = (u) => (hands[u] ??= [...(priv.hands?.[u]?.cards || [])]);
  let pile = [...(priv.pile || [])];
  let discard = [...(priv.discard || [])];
  let pileTouched = false;
  let wins = null;
  let status = null;
  const order = activeOrder(room, h);
  const who = nameOf(room, m.uid);
  const log = [];
  h.called = h.called || {};

  const draw = (u, k) => {
    const got = [];
    for (let i = 0; i < k; i++) {
      if (!pile.length && discard.length) { pile = shuffle(discard); discard = []; }
      if (!pile.length) break;
      got.push(pile.shift());
    }
    pileTouched = true;
    handOf(u).push(...got);
    delete h.called[u];
    if (h.exposed === u) h.exposed = null;
    return got;
  };
  const clearExposed = () => { if (h.exposed && h.exposed !== m.uid) h.exposed = null; };
  const advance = (steps = 1) => { h.turn = nextFrom(order, m.uid, h.dir, steps); h.drew = null; h.drewId = null; };

  const myTurn = h.turn === m.uid;
  switch (m.type) {
    case 'play': {
      if (!myTurn) break;
      const cards = handOf(m.uid);
      const idx = cards.findIndex((c) => c.id === m.cardId);
      if (idx < 0) break;
      const card = cards[idx];
      if (h.drew === m.uid && h.drewId !== card.id) break;
      if (!canPlay(card, h, stackMode)) break;
      if (card.s === 'w' && !suitById(m.color)) break;
      clearExposed();
      cards.splice(idx, 1);
      discard.push(h.top);
      pileTouched = true;
      h.top = card;
      h.color = card.s === 'w' ? m.color : card.s;
      let line = `${who} played ${cardName(card)}${card.s === 'w' ? `, now ${suitById(m.color).name}` : ''}.`;
      const solo = order.length <= 2;
      if (card.v === 'skip') { advance(2); line = `${who} skipped ${nameOf(room, nextFrom(order, m.uid, h.dir))}.`; }
      else if (card.v === 'flip') { h.dir = -h.dir; advance(solo ? 2 : 1); line = `${who} flipped the direction${solo ? ' and goes again' : ''}.`; }
      else if (DRAW[card.v]) {
        const k = DRAW[card.v];
        if (stackOn) { h.pending = (h.pending || 0) + k; advance(1); line += ` ${nameOf(room, h.turn)} owes ${h.pending} unless they stack.`; }
        else {
          const victim = nextFrom(order, m.uid, h.dir);
          draw(victim, k);
          advance(2);
          line += ` ${nameOf(room, victim)} draws ${k} and is skipped.`;
        }
      } else advance(1);
      log.push(line);
      if (cards.length === 1 && !h.called[m.uid]) h.exposed = m.uid;
      if (cards.length === 0) {
        h.winner = m.uid;
        h.exposed = null;
        wins = { ...(room.wins || {}) };
        wins[m.uid] = (wins[m.uid] || 0) + 1;
        status = wins[m.uid] >= target ? 'over' : 'between';
        log.push(`${who} played their last card and wins the hand!`);
      }
      break;
    }
    case 'draw': {
      if (!myTurn || h.pending > 0 || h.drew === m.uid) break;
      clearExposed();
      const until = room.settings?.drawUntil ?? defaultSettings.drawUntil;
      // With "keep drawing" on, draw until a card fits or both piles run dry.
      let c = null;
      let got = 0;
      do {
        [c] = draw(m.uid, 1);
        if (c) got++;
      } while (until && c && !canPlay(c, h, stackMode));
      const drew = got === 1 ? 'drew a card' : `drew ${got} cards`;
      if (c && canPlay(c, h, stackMode)) { h.drew = m.uid; h.drewId = c.id; log.push(`${who} ${drew}.`); }
      else { advance(1); log.push(`${who} ${got ? drew : 'had nothing to draw'} and passed.`); }
      break;
    }
    case 'pass': {
      if (!myTurn || h.drew !== m.uid) break;
      advance(1);
      log.push(`${who} kept the card and passed.`);
      break;
    }
    case 'take': {
      if (!myTurn || !(h.pending > 0)) break;
      clearExposed();
      const k = h.pending;
      draw(m.uid, k);
      h.pending = 0;
      advance(1);
      log.push(`${who} drew ${k}.`);
      break;
    }
    case 'call': {
      if (handOf(m.uid).length > 2) break;
      h.called[m.uid] = true;
      if (h.exposed === m.uid) h.exposed = null;
      log.push(`${who}: “Last card!”`);
      break;
    }
    case 'catch': {
      if (!h.exposed || h.exposed === m.uid || m.target !== h.exposed) break;
      const t = h.exposed;
      draw(t, 2);
      log.push(`${who} caught ${nameOf(room, t)}! ${nameOf(room, t)} draws 2.`);
      break;
    }
    case 'skipturn': {
      // Host only: move past someone who has gone away.
      if (m.uid !== room.host || room.players?.[h.turn]?.online !== false) break;
      const away = h.turn;
      if (h.pending > 0) { draw(away, h.pending); h.pending = 0; }
      h.turn = nextFrom(order, away, h.dir, 1); h.drew = null; h.drewId = null;
      log.push(`${nameOf(room, away)} is away, so their turn was skipped.`);
      break;
    }
    default: break;
  }

  // Someone who left the table can't hold the turn.
  if (!room.players?.[h.turn] && order.length) h.turn = nextFrom(order, h.turn, h.dir, 1);

  for (const [u, cards] of Object.entries(hands)) {
    h.counts = h.counts || {};
    h.counts[u] = cards.length;
    if (cards.length > 2 && h.called?.[u]) delete h.called[u];
  }
  if (!Object.keys(h.called).length) h.called = null;
  h.pile = pile.length;
  h.seq = (h.seq || 0) + 1;
  if (log.length) h.log = [...(h.log || []), ...log.map((text) => ({ text, uid: m.uid }))].slice(-4);

  return {
    hand: h, hands, pile, discard, wins, status,
    changes(code) {
      const c = { [`rooms/${code}/hand`]: h };
      for (const [u, cards] of Object.entries(hands)) c[`private/${code}/hands/${u}`] = { cards };
      if (pileTouched) { c[`private/${code}/pile`] = pile; c[`private/${code}/discard`] = discard; }
      if (wins) c[`rooms/${code}/wins`] = wins;
      if (status) c[`rooms/${code}/status`] = status;
      return c;
    },
  };
}

const busy = new Set();
async function once(key, fn) {
  if (busy.has(key)) return;
  busy.add(key);
  try { await fn(); } catch (e) { console.error(e); busy.delete(key); }
}

export function hostTick(ctx) {
  const { room } = ctx;
  if (room.status === 'play') watchInbox(ctx);
  // Someone joined between hands or late: they get cards at the next deal.
}

/* ---------- Player actions ---------- */

// side moves (Last card!, Catch!) don't use up your turn: they keep your
// selected card and don't lock the buttons while the host catches up.
function sendMove(ctx, move, side = false) {
  const { db, code, uid, room } = ctx;
  if (!side) {
    ctx.ui.lcBusy = { seq: room.hand.seq, at: Date.now() };
    ctx.ui.lcSel = null;
  }
  ctx.render();
  return set(push(ref(db, `private/${code}/guesses/${uid}`)), { ...move, rid: room.hand.rid, t: Date.now() })
    .catch(() => {
      if (!side) ctx.ui.lcBusy = null;
      if (move.type === 'call') ctx.ui.lcCalled = null;
      ctx.toast("That move didn't go through. Try again.");
      ctx.render();
    });
}

// Shows "Last card called" straight away, before the host's phone confirms it.
// It counts until your hand size changes (you play, draw or get caught).
const calledLocally = (ctx, n) => {
  const c = ctx.ui.lcCalled;
  return !!c && c.rid === ctx.room.hand?.rid && c.n === n && Date.now() - c.at < 8000;
};

const isBusy = (ctx) => {
  const b = ctx.ui.lcBusy;
  return !!b && b.seq === ctx.room.hand?.seq && Date.now() - b.at < 6000;
};

export async function handle(act, el, ctx) {
  const { db, room, code } = ctx;
  switch (act) {
    case 'lc-target': await update(ref(db, `rooms/${code}/settings`), { target: Number(el.dataset.n) }); break;
    case 'lc-until': await update(ref(db, `rooms/${code}/settings`), { drawUntil: !(room.settings?.drawUntil ?? defaultSettings.drawUntil) }); break;
    case 'lc-stackrule': await update(ref(db, `rooms/${code}/settings`), { stackRule: el.dataset.rule === 'bigger' ? 'bigger' : 'any' }); break;
    case 'lc-stack': await update(ref(db, `rooms/${code}/settings`), { stack: !(room.settings?.stack ?? defaultSettings.stack) }); break;
    case 'lc-select': {
      const id = el.dataset.card;
      const h = room.hand;
      const card = (hand.cards || []).find((c) => c.id === id);
      if (!card) return;
      if (ctx.ui.lcSel?.id === id && ctx.ui.lcSel.seq === h.seq && card.s !== 'w') { handle('lc-play', null, ctx); return; }
      ctx.ui.lcSel = { id, seq: h.seq, rid: h.rid };
      ctx.render();
      break;
    }
    case 'lc-play': {
      if (isBusy(ctx)) return;
      const sel = ctx.ui.lcSel?.rid === room.hand.rid ? ctx.ui.lcSel.id : null;
      if (!sel) return;
      sendMove(ctx, { type: 'play', cardId: sel, color: el?.dataset.color || null });
      break;
    }
    case 'lc-draw': if (!isBusy(ctx)) sendMove(ctx, { type: 'draw' }); break;
    case 'lc-pass': if (!isBusy(ctx)) sendMove(ctx, { type: 'pass' }); break;
    case 'lc-take': if (!isBusy(ctx)) sendMove(ctx, { type: 'take' }); break;
    case 'lc-call': {
      const n = (hand.cards || []).length;
      if (n < 1 || n > 2 || calledLocally(ctx, n)) return;
      ctx.ui.lcCalled = { rid: room.hand.rid, n, at: Date.now() };
      sendMove(ctx, { type: 'call' }, true);
      break;
    }
    case 'lc-catch': sendMove(ctx, { type: 'catch', target: el.dataset.uid }, true); break;
    case 'lc-skipturn': sendMove(ctx, { type: 'skipturn' }); break;
    case 'lc-next': once(`next-${room.hand?.rid}`, () => nextHand(ctx)); break;
    case 'lc-again':
      await set(ref(db, `private/${code}`), null);
      await update(ref(db, `rooms/${code}`), { status: 'lobby', hand: null, wins: null });
      break;
    default: break;
  }
}

/* ---------- Taps ---------- */

// The table redraws on every move anyone makes. A plain click is lost when
// the button is swapped out between finger down and finger up, which is
// exactly when "Last card!" and "Catch!" matter most. So in-game buttons use
// data-lc: read on pointer down, fired on pointer up if the finger didn't drag.
let latest = null;
let press = null;
const fire = (d) => { if (latest && d.lc) handle(d.lc, { dataset: d }, latest); };
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest?.('[data-lc]');
    press = b && !b.disabled ? { d: { ...b.dataset }, x: e.clientX, y: e.clientY, at: Date.now() } : null;
  }, true);
  document.addEventListener('pointerup', (e) => {
    const p = press; press = null;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 14 && Date.now() - p.at < 1200) fire(p.d);
  }, true);
  document.addEventListener('pointercancel', () => { press = null; }, true);
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-lc]');
    if (b && !b.disabled && e.detail === 0) fire({ ...b.dataset }); // keyboard
  }, true);
}

/* ---------- Screens ---------- */

function header(ctx, sub) {
  const { room } = ctx;
  const target = room.settings?.target || defaultSettings.target;
  return `<div class="row" style="justify-content:space-between;margin-bottom:12px">
    <div><p class="small muted">${esc(room.name)} · Last Card</p><p style="font-weight:800">${sub || (target > 1 ? `Hand ${room.hand?.n || 1} · first to ${target} hands` : 'One hand · empty your hand to win')}</p></div>
    <span class="badge">Code ${esc(ctx.code)}</span>
  </div>`;
}

function seats(ctx) {
  const { room, uid } = ctx;
  const h = room.hand;
  const order = activeOrder(room, h);
  return `<div class="lc-seats" role="list" aria-label="Players, in turn order">${order.map((u) => {
    const p = room.players[u];
    const n = h.counts?.[u] ?? 0;
    const turn = h.turn === u;
    const exposed = h.exposed === u;
    const called = h.called?.[u];
    return `<div role="listitem" class="lc-seat${turn ? ' turn' : ''}${p.online === false ? ' away' : ''}">
      ${token(p.color, 34)}
      <div class="lc-seat-txt"><span class="name">${esc(p.name)}${u === uid ? ' (you)' : ''}</span>
        <span class="lc-count">${back('mini')}${n} card${n === 1 ? '' : 's'}${called && n <= 2 ? ' · <b>last card!</b>' : ''}${p.online === false ? ' · away' : ''}</span></div>
      ${exposed && u !== uid ? `<button class="btn small lc-catch" data-lc="lc-catch" data-uid="${esc(u)}">Catch!</button>` : ''}
      ${turn ? '<span class="sr-only">their turn</span>' : ''}
    </div>`;
  }).join('')}</div>`;
}

function tableCenter(ctx) {
  const h = ctx.room.hand;
  const suit = suitById(h.color);
  const anim = ctx.ui.lcSeenTop !== h.top.id ? ' land' : '';
  ctx.ui.lcSeenTop = h.top.id;
  return `<div class="lc-table">
    <div class="lc-pile-wrap">
      <button type="button" class="lc-pile" data-lc="lc-draw" ${canDrawNow(ctx) ? '' : 'disabled'} aria-label="Draw a card (${h.pile} left)">
        ${back('stack')}${back()}
      </button>
      <span class="small muted">${h.pile} left</span>
    </div>
    <div class="lc-pile-wrap">
      <div class="lc-discard${anim}" aria-label="Top card: ${esc(cardName(h.top))}">${face(h.top)}</div>
      <span class="lc-now ${suit.id}">${suitIcon(suit.id)}${suit.name}${h.top.s === 'w' ? ' (chosen)' : ''}</span>
    </div>
    <div class="lc-dir" title="Direction of play" aria-label="Play goes ${h.dir > 0 ? 'clockwise' : 'counterclockwise'}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="${h.dir < 0 ? 'transform:scaleX(-1)' : ''}"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v4h-4"/></svg>
    </div>
  </div>`;
}

function canDrawNow(ctx) {
  const h = ctx.room.hand;
  return h.turn === ctx.uid && !(h.pending > 0) && h.drew !== ctx.uid && !isBusy(ctx);
}

function statusLine(ctx) {
  const { room, uid } = ctx;
  const h = room.hand;
  const mine = h.turn === uid;
  if (!mine) {
    const p = room.players?.[h.turn];
    return `<p class="lc-status">${p ? token(p.color, 22) : ''} ${esc(nameOf(room, h.turn))}'s turn${h.pending > 0 ? ` · owes ${h.pending} cards` : ''}</p>`;
  }
  if (h.pending > 0) return `<p class="lc-status you">Your turn · you owe ${h.pending} cards. Stack a draw card or take them.</p>`;
  if (h.drew === uid) return '<p class="lc-status you">You drew a card you can play. Play it or keep it.</p>';
  if (room.settings?.drawUntil) return '<p class="lc-status you">Your turn · match the suit or the number, or draw until one fits.</p>';
  return '<p class="lc-status you">Your turn · match the suit or the number, or draw.</p>';
}

function playScreen(ctx) {
  const { room, uid } = ctx;
  const h = room.hand;
  const stackMode = stackModeOf(room.settings);
  const cards = watchHand(ctx);
  const dealtIn = (h.order || []).includes(uid);
  const mine = h.turn === uid && dealtIn;
  const busyNow = isBusy(ctx);
  // A selection lasts until you send a move, so a "Last card!" call or someone
  // else's move doesn't unselect your card.
  const sel = ctx.ui.lcSel?.rid === h.rid ? ctx.ui.lcSel.id : null;
  const list = sortHand(cards || []);
  const selCard = list.find((c) => c.id === sel);
  const playable = (c) => mine && canPlay(c, h, stackMode) && (h.drew !== uid || h.drewId === c.id);
  const selOk = selCard && playable(selCard);
  const n = list.length;
  const calledNow = !!h.called?.[uid] || calledLocally(ctx, n);
  const showCall = dealtIn && n > 0 && n <= 2 && !calledNow;
  const callHint = n === 1 ? (h.exposed === uid ? 'Quick, before someone catches you!' : 'Say it now or risk drawing 2')
    : 'Say it before you play your next card';

  let actions = '';
  if (mine && selOk && selCard.s === 'w') {
    actions = `<p class="small muted center">Pick the new suit</p><div class="lc-colors">${SUITS.map((s) => `<button type="button" class="lc-color ${s.id}" data-lc="lc-play" data-color="${s.id}" ${busyNow ? 'disabled' : ''}>${suitIcon(s.id)}${s.name}</button>`).join('')}</div>`;
  } else if (mine && selOk) {
    actions = `<button class="btn primary block big" data-lc="lc-play" ${busyNow ? 'disabled' : ''}>Play ${esc(cardName(selCard))}</button>`;
  } else if (mine && h.pending > 0) {
    actions = `<button class="btn primary block big" data-lc="lc-take" ${busyNow ? 'disabled' : ''}>Take ${h.pending} cards</button>`;
  } else if (mine && h.drew === uid) {
    actions = `<button class="btn block" data-lc="lc-pass" ${busyNow ? 'disabled' : ''}>Keep it and pass</button>`;
  } else if (mine) {
    actions = `<button class="btn block" data-lc="lc-draw" ${busyNow ? 'disabled' : ''}>${room.settings?.drawUntil ? (list.some(playable) ? 'Draw until one fits instead' : 'No match. Draw until one fits') : (list.some(playable) ? 'Draw a card instead' : 'No match. Draw a card')}</button>`;
  }

  const away = room.players?.[h.turn]?.online === false;
  const log = (h.log || []).slice(-3).reverse();
  return `${header(ctx)}
  <main class="lc-room${mine ? ' my-turn' : ''}">
    ${seats(ctx)}
    <section class="lc-felt">
      ${tableCenter(ctx)}
      ${statusLine(ctx)}
      ${h.exposed && h.exposed !== uid && dealtIn && room.players?.[h.exposed] ? `<button type="button" class="lc-catch-big" data-lc="lc-catch" data-uid="${esc(h.exposed)}"><span class="lc-call-big">Catch ${esc(nameOf(room, h.exposed))}!</span><span class="lc-call-hint">They didn't say Last card. Tap to make them draw 2.</span></button>` : ''}
      <ul class="lc-log" aria-live="polite">${log.map((l, i) => `<li${i ? ' class="old"' : ''}>${esc(l.text)}</li>`).join('')}</ul>
      ${ctx.isHost && away ? `<button class="btn small glass" data-lc="lc-skipturn">${esc(nameOf(room, h.turn))} is away · skip their turn</button>` : ''}
    </section>
    <section class="card stack lc-mine">
      ${!dealtIn ? '<p class="muted center">You joined mid-hand. You\'ll be dealt in next hand.</p>'
        : cards === null ? '<p class="muted center">Dealing your cards…</p>' : `
      <div class="row" style="justify-content:space-between">
        <strong>Your hand · ${n} card${n === 1 ? '' : 's'}</strong>
        ${!showCall && calledNow && n <= 2 ? '<span class="badge live">Last card called</span>' : ''}
      </div>
      ${showCall ? `<button type="button" class="lc-call" data-lc="lc-call"><span class="lc-call-big">Last card!</span><span class="lc-call-hint">${callHint}</span></button>` : ''}
      <div class="lc-hand" role="group" aria-label="Your cards">${list.map((c) => {
        const ok = playable(c);
        return `<button type="button" class="lc-card${ok ? ' ok' : ''}${mine && !ok ? ' dim' : ''}" data-lc="lc-select" data-card="${esc(c.id)}" aria-pressed="${c.id === sel}" aria-label="${esc(cardName(c))}${ok ? ', playable' : ''}">${face(c)}</button>`;
      }).join('')}</div>
      ${actions}`}
    </section>
  </main>`;
}

function standings(room, highlight) {
  const h = room.hand || {};
  const rows = playersOf(room).map(([u, p]) => ({ u, p, w: room.wins?.[u] || 0, left: h.counts?.[u] })).sort((a, b) => b.w - a.w || (a.left ?? 99) - (b.left ?? 99));
  return `<div class="scoreboard">${rows.map((r) => `<div class="score-row ${r.u === highlight ? 'first' : ''}">${token(r.p.color, 32)}<span class="grow">${esc(r.p.name)}<span class="small muted"> · ${r.u === highlight ? 'went out' : r.left != null ? `${r.left} left` : 'sat out'}</span></span><span class="pts">${r.w}</span></div>`).join('')}</div>`;
}

function betweenScreen(ctx) {
  const { room } = ctx;
  const h = room.hand;
  const wp = room.players?.[h.winner] || { name: 'Someone', color: 'white' };
  const target = room.settings?.target || defaultSettings.target;
  return `${header(ctx, `Hand ${h.n} done`)}
  <div class="grid-2">
    <main class="card stack pop center">
      <div class="lc-discard land" style="margin:6px auto;--cw:96px">${face(h.top)}</div>
      <div class="row" style="justify-content:center">${token(wp.color, 44)}<h1>${esc(wp.name)} went out!</h1></div>
      <p class="muted">First to ${target} hands wins the game.</p>
    </main>
    <section class="card stack pop">
      <h2>Hands won</h2>
      ${standings(room, h.winner)}
      ${ctx.isHost ? '<button class="btn primary block" data-action="lc-next">Deal the next hand</button>'
        : `<p class="banner center">${esc(nameOf(room, room.host))} deals the next hand.</p>`}
    </section>
  </div>`;
}

function overScreen(ctx) {
  const { room } = ctx;
  const rows = playersOf(room).map(([u, p]) => ({ u, p, w: room.wins?.[u] || 0 })).sort((a, b) => b.w - a.w);
  const top = rows[0]?.w ?? 0;
  const winners = top > 0 ? rows.filter((r) => r.w === top) : [];
  return `${header(ctx, 'Game over')}
  <section class="card stack pop center" style="max-width:640px;margin:0 auto">
    ${room.hand?.top ? `<div class="lc-discard land" style="margin:6px auto;--cw:96px">${face(room.hand.top)}</div>` : ''}
    ${winners.length ? `<div class="row" style="justify-content:center">${winners.map((w) => token(w.p.color, 64, w.p.name)).join('')}</div>
      <h1>${winners.map((w) => esc(w.p.name)).join(' and ')} ${winners.length > 1 ? 'win' : 'wins'}!</h1>` : '<h1>Game ended</h1><p class="muted">Nobody went out this time.</p>'}
    ${standings(room, room.hand?.winner)}
    ${ctx.isHost ? '<button class="btn primary block" data-action="lc-again">Play again</button>' : `<p class="banner">${esc(nameOf(room, room.host))} can start another game.</p>`}
    <a class="linkish" href="#/">Back to the hub</a>
  </section>`;
}

export function render(ctx) {
  latest = ctx;
  if (!ctx.isHost && inbox.unsub) stopInbox();
  const s = ctx.room.status;
  if (s === 'play' && ctx.room.hand) return playScreen(ctx);
  if (s === 'between') return betweenScreen(ctx);
  if (s === 'over') return overScreen(ctx);
  return '<p class="card">Loading…</p>';
}
