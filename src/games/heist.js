// The Heist. A quick bluffing game for 2 to 8 players.
//
// Everyone holds two secret crew cards. On your turn you make one move. Some
// moves need a specialist on your crew: you just say you have one, and you
// may be lying. Anyone can call your bluff. Get caught and you pay 2 to
// whoever called it; call an honest player and you pay them 2 instead.
// Loot in your pocket can be lifted or tipped off; loot in your stash is
// safe. First to the target in their stash wins.
//
// The host's phone is the referee. Hands live at private/<code>/hands/<uid>
// (only that player and the host can read them). The deck is at
// private/<code>/hdeck. The player whose turn it is writes their move to
// rooms/<code>/hmove; everyone answers a claim at rooms/<code>/hresp/<uid>.
// The host checks claims against the hidden hands and writes the result.

import { ref, update, set, get, remove, onValue, off, serverTimestamp } from 'firebase/database';
import { token } from '../data.js';
import { esc, shuffle } from '../ui.js';

export const defaultSettings = { target: 10, window: 20 };
// The hub's Family / Grown-ups / After Dark picker has nothing to choose here.
export const noCardLevel = true;

const FINE = 2;
const START_POCKET = 2;

export const ROLES = {
  safecracker: { name: 'Safecracker', does: 'Crack the safe: take 3 from the vault.', blocks: '' },
  pickpocket: { name: 'Pickpocket', does: 'Lift 2 from another player\u2019s pocket.', blocks: '' },
  lookout: { name: 'Lookout', does: 'Case a player: secretly see one of their cards.', blocks: 'Blocks a Lift.' },
  fence: { name: 'Fence', does: 'Launder up to 4 from your pocket into your stash.', blocks: 'Blocks a Tip-off.' },
  informant: { name: 'Informant', does: 'Tip off the guards: pay 1, and up to 4 of a player\u2019s pocket goes back to the vault.', blocks: '' },
};
const ROLE_IDS = Object.keys(ROLES);

export const MOVES = {
  grab: { name: 'Grab', role: null, short: 'Take 1 from the vault.' },
  stash: { name: 'Stash', role: null, short: 'Move up to 2 from your pocket into your stash.' },
  lielow: { name: 'Lie low', role: null, short: 'Swap one of your cards for a new one from the deck.', slot: true },
  crack: { name: 'Crack the safe', role: 'safecracker', short: 'Take 3 from the vault.' },
  lift: { name: 'Lift', role: 'pickpocket', short: 'Take 2 from a player\u2019s pocket.', target: true, blockedBy: 'lookout' },
  launder: { name: 'Launder', role: 'fence', short: 'Move up to 4 from your pocket into your stash.' },
  tipoff: { name: 'Tip off', role: 'informant', short: 'Pay 1. Up to 4 of a player\u2019s pocket goes back to the vault.', target: true, blockedBy: 'fence', cost: 1 },
  case: { name: 'Case', role: 'lookout', short: 'Secretly see one of a player\u2019s cards.', target: true },
};
const MOVE_ORDER = ['grab', 'stash', 'lielow', 'crack', 'lift', 'launder', 'tipoff', 'case'];

/* ---------- Art ---------- */

const GLYPH = {
  safecracker: '<circle cx="24" cy="24" r="14"/><circle cx="24" cy="24" r="5"/><path d="M24 10v4M24 34v4M10 24h4M34 24h4M14 14l2.8 2.8M31.2 31.2L34 34M34 14l-2.8 2.8M16.8 31.2L14 34"/>',
  pickpocket: '<path d="M15 36V20a3 3 0 0 1 6 0v-6a3 3 0 0 1 6 0v6-2a3 3 0 0 1 6 0v4a3 3 0 0 1 6 0v8c0 6-4 10-10 10h-4c-6 0-10-4-10-10z" transform="translate(-3 -2)"/><path d="M18 26v-4" />',
  lookout: '<circle cx="15" cy="28" r="7"/><circle cx="33" cy="28" r="7"/><path d="M22 28h4M10 22l4-10h4l2 9M38 22l-4-10h-4l-2 9"/>',
  fence: '<path d="M24 8l13 10-13 22L11 18z"/><path d="M11 18h26M19 18l5 22 5-22M18 8l-2 10M30 8l2 10"/>',
  informant: '<path d="M10 14h22a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H20l-7 6v-6h-3a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z"/><path d="M21 19v6M21 28.5v.5"/>',
  back: '<rect x="12" y="10" width="24" height="28" rx="3"/><circle cx="24" cy="24" r="6"/><path d="M24 18v-2M24 32v-2M18 24h-2M32 24h-2"/>',
};
const glyph = (id, size = 40) => `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${GLYPH[id] || ''}</svg>`;

const coin = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="#e2b04a" stroke="#a87920" stroke-width="1.2"/><path d="M5.5 8h5" stroke="#a87920" stroke-width="1.3" stroke-linecap="round"/></svg>';
const lock = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3" y="7" width="10" height="7" rx="1.6"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>';

function roleCard(id, opts = {}) {
  const r = ROLES[id];
  if (!r) return '';
  return `<div class="hs-card role-${id}${opts.small ? ' small' : ''}">
    <span class="hs-card-glyph">${glyph(id, opts.small ? 30 : 44)}</span>
    <span class="hs-card-name">${r.name}</span>
    ${opts.small ? '' : `<span class="hs-card-does">${esc(r.does)}</span>${r.blocks ? `<span class="hs-card-blocks">${esc(r.blocks)}</span>` : ''}`}
  </div>`;
}
const roleTag = (id) => `<span class="hs-tag role-${id}">${ROLES[id]?.name || ''}</span>`;

/* ---------- Helpers ---------- */

const playersOf = (room) => Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const nameOf = (room, uid) => room.players?.[uid]?.name || 'Someone';
const settingsOf = (room) => ({ ...defaultSettings, ...(room.settings || {}) });

let offset = 0;
let offsetWatched = false;
function now(db) {
  if (!offsetWatched) { offsetWatched = true; onValue(ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; }); }
  return Date.now() + offset;
}

// Count the timer down in place. Redrawing the whole screen twice a second
// would swap the buttons out from under a finger mid-tap.
let ticker = null;
function keepTicking(ctx, on) {
  if (on && !ticker) {
    ticker = setInterval(() => {
      document.querySelectorAll('.hs-timer[data-deadline]').forEach((el) => {
        const secs = Math.max(0, Math.ceil((Number(el.dataset.deadline) - now(ctx.db)) / 1000));
        if (el.textContent !== String(secs)) { el.textContent = secs; el.classList.toggle('low', secs <= 5); el.setAttribute('aria-label', `${secs} seconds left`); }
      });
    }, 250);
  }
  if (!on && ticker) { clearInterval(ticker); ticker = null; }
}

// My hand, live.
let hand = { key: '', val: null, unsub: null };
function watchHand(ctx) {
  const key = `${ctx.code}/${ctx.uid}`;
  if (hand.key === key) return hand.val;
  if (hand.unsub) hand.unsub();
  const r = ref(ctx.db, `private/${ctx.code}/hands/${ctx.uid}`);
  const cb = onValue(r, (snap) => { hand.val = snap.val() || { cards: [] }; ctx.render(); }, () => { hand.val = { cards: [] }; });
  hand = { key, val: null, unsub: () => off(r, 'value', cb) };
  return null;
}

function deckFor(n) {
  const copies = Math.max(3, Math.ceil((2 * n + 5) / ROLE_IDS.length));
  return shuffle(ROLE_IDS.flatMap((id) => Array(copies).fill(id)));
}
function draw(deck) {
  if (!deck.length) deck.push(...shuffle(ROLE_IDS));
  return deck.shift();
}

/* ---------- Lobby ---------- */

export function lobbyPanel(ctx) {
  const { room, isHost } = ctx;
  const s = settingsOf(room);
  return `
    <h2>The Heist</h2>
    <p class="muted">Everyone holds two secret crew cards. Each turn, make one move. The big moves need a specialist on your crew, so you just say you have one. You might be lying. Anyone can call your bluff.</p>
    <ul class="hs-rules">
      <li><strong>Caught bluffing?</strong> Pay ${FINE} to whoever called it, and your move fails.</li>
      <li><strong>Called an honest player?</strong> You pay them ${FINE}. They show the card and draw a fresh one.</li>
      <li><strong>Pocket vs stash.</strong> Loot in your pocket can be stolen. Loot in your stash is safe and counts toward the win.</li>
    </ul>
    ${isHost ? `
    <div class="stack" style="gap:8px"><strong>Loot in your stash to win</strong>
      <div class="row">${[8, 10, 14].map((n) => `<button type="button" class="chip" data-action="hs-target" data-n="${n}" aria-pressed="${n === s.target}" style="padding:6px 16px">${n}</button>`).join('')}</div></div>
    <div class="stack" style="gap:8px"><strong>Seconds to call a bluff</strong>
      <div class="row">${[10, 20, 30].map((n) => `<button type="button" class="chip" data-action="hs-window" data-n="${n}" aria-pressed="${n === s.window}" style="padding:6px 16px">${n}</button>`).join('')}</div></div>`
    : `<p><strong>First to ${s.target} in their stash wins. ${s.window} seconds to call a bluff.</strong></p>`}
    <details class="hs-sheet"><summary>The crew and the moves</summary>${cheatSheet()}</details>`;
}

function cheatSheet() {
  return `<div class="hs-sheet-body">
    <p class="small muted">Anyone, any time, no card needed:</p>
    <ul>${['grab', 'stash', 'lielow'].map((k) => `<li><strong>${MOVES[k].name}.</strong> ${esc(MOVES[k].short)}</li>`).join('')}</ul>
    <p class="small muted">Say you have the specialist:</p>
    <ul>${ROLE_IDS.map((id) => `<li>${roleTag(id)} ${esc(ROLES[id].does)} ${ROLES[id].blocks ? `<em>${esc(ROLES[id].blocks)}</em>` : ''}</li>`).join('')}</ul>
    <p class="small muted">The game ends when someone reaches the target in their stash, or the vault runs dry (then the biggest stash wins).</p>
  </div>`;
}

/* ---------- Host: deal, referee, resolve ---------- */

export async function start(ctx) {
  const { db, room, code } = ctx;
  const order = playersOf(room).map(([uid]) => uid);
  const deck = deckFor(order.length);
  const hands = {};
  const loot = {};
  const dealt = {};
  for (const uid of order) {
    hands[uid] = { cards: [draw(deck), draw(deck)] };
    loot[uid] = { pocket: START_POCKET, stash: 0 };
    dealt[uid] = true;
  }
  const first = order[Math.floor(Math.random() * order.length)];
  await set(ref(db, `private/${code}`), { hands, hdeck: deck });
  await update(ref(db, `rooms/${code}`), {
    status: 'play', loot, dealt, vault: 12 + 6 * order.length,
    h: { n: 1, turn: first, phase: 'choose', pk: '1-choose' },
    hmove: null, hresp: null, winners: null,
    log: [{ k: 'start', t: `${nameOf(room, first)} goes first. The vault holds ${12 + 6 * order.length}.` }],
  });
}

const busy = new Set();
async function once(key, fn) {
  if (busy.has(key)) return;
  busy.add(key);
  try { await fn(); } catch (e) { console.error(e); busy.delete(key); }
}

// The newest room the host has seen, so the deadline timer can act on it.
let hostCtx = null;
let hostTimer = null;

export function hostTick(ctx) {
  hostCtx = ctx;
  if (!hostTimer) hostTimer = setInterval(() => { if (hostCtx) step(hostCtx); }, 700);
  step(ctx);
}

const WINDOWS = ['claim', 'block', 'blockclaim'];

function responders(room, h) {
  const claimant = h.phase === 'blockclaim' ? h.block?.by : h.turn;
  if (h.phase === 'block') return room.players?.[h.move?.target]?.online ? [h.move.target] : [];
  return playersOf(room).filter(([u, p]) => u !== claimant && p.online && room.dealt?.[u]).map(([u]) => u);
}

function step(ctx) {
  const { room } = ctx;
  const h = room.h;
  if (!h || room.status !== 'play') return;

  const late = playersOf(room).map(([u]) => u).filter((u) => !room.dealt?.[u]);
  if (late.length) once(`deal-${late.join(',')}`, () => dealLate(ctx, late));

  if (h.phase === 'choose') {
    const mv = room.hmove;
    if (mv && mv.n === h.n && mv.by === h.turn) once(`mv-${h.pk}`, () => beginMove(ctx, mv));
    else if (!room.players?.[h.turn]) once(`gone-${h.pk}`, () => finish(ctx, { k: 'info', t: 'A player left, so their turn is skipped.' }));
    return;
  }
  if (!WINDOWS.includes(h.phase)) return;
  const resp = Object.entries(room.hresp || {}).filter(([, r]) => r?.pk === h.pk);
  const expected = responders(room, h);
  const expired = h.deadline && now(ctx.db) > h.deadline;

  if (h.phase === 'block') {
    const t = resp.find(([u]) => u === h.move.target)?.[1];
    if (t?.v === 'block') once(`res-${h.pk}`, () => toBlockClaim(ctx));
    else if (t?.v === 'pass' || expired || !expected.length) once(`res-${h.pk}`, () => resolveMove(ctx));
    return;
  }
  const calls = resp.filter(([, r]) => r.v === 'call').sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
  if (calls.length) { once(`res-${h.pk}`, () => challenge(ctx, calls[0][0])); return; }
  const passed = new Set(resp.filter(([, r]) => r.v === 'pass').map(([u]) => u));
  if (expired || expected.every((u) => passed.has(u))) {
    once(`res-${h.pk}`, () => (h.phase === 'claim' ? afterClaim(ctx) : blocked(ctx, null)));
  }
}

async function dealLate(ctx, uids) {
  const { db, code, room } = ctx;
  const deck = (await get(ref(db, `private/${code}/hdeck`))).val() || [];
  const changes = {};
  for (const uid of uids) {
    changes[`private/${code}/hands/${uid}`] = { cards: [draw(deck), draw(deck)] };
    changes[`rooms/${code}/dealt/${uid}`] = true;
    changes[`rooms/${code}/loot/${uid}`] = room.loot?.[uid] || { pocket: START_POCKET, stash: 0 };
  }
  changes[`private/${code}/hdeck`] = deck;
  await update(ref(db), changes);
}

// A working copy of the public numbers, changed in memory and written once.
function ledger(room) {
  const loot = {};
  for (const [u, l] of Object.entries(room.loot || {})) loot[u] = { pocket: l.pocket || 0, stash: l.stash || 0 };
  return {
    loot,
    vault: room.vault || 0,
    get(u) { if (!loot[u]) loot[u] = { pocket: 0, stash: 0 }; return loot[u]; },
    // Pay from pocket first, then from stash.
    pay(from, to, amt) {
      const a = this.get(from);
      const p = Math.min(a.pocket, amt); a.pocket -= p;
      const s = Math.min(a.stash, amt - p); a.stash -= s;
      if (to) this.get(to).pocket += p + s;
      else this.vault += p + s;
      return p + s;
    },
  };
}

function pushLog(room, entries) {
  return [...(room.log || []), ...entries].slice(-10);
}

function newPhase(ctx, h, phase, withDeadline = true) {
  const s = settingsOf(ctx.room);
  return { ...h, phase, pk: `${h.n}-${phase}`, deadline: withDeadline ? now(ctx.db) + s.window * 1000 : null };
}

async function beginMove(ctx, mv) {
  const { db, room, code } = ctx;
  const h = room.h;
  const M = MOVES[mv.kind];
  if (!M) throw new Error('bad move');
  const L = ledger(room);
  const move = { kind: mv.kind, target: M.target ? mv.target || null : null, slot: M.slot ? (mv.slot === 1 ? 1 : 0) : null };
  if (M.target && (!move.target || move.target === h.turn || !room.players?.[move.target])) throw new Error('bad target');
  if (M.cost && L.get(h.turn).pocket < M.cost) throw new Error('cannot pay');
  if (M.cost) { L.get(h.turn).pocket -= M.cost; L.vault += M.cost; }
  if (!M.role) return resolveMove(ctx, { ...h, move }, L);
  const who = nameOf(room, h.turn);
  const tgt = move.target ? ` (${nameOf(room, move.target)})` : '';
  await update(ref(db, `rooms/${code}`), {
    h: { ...newPhase(ctx, h, 'claim'), move },
    loot: L.loot, vault: L.vault, hresp: null,
    log: pushLog(room, [{ k: 'claim', role: M.role, t: `${who} says they have the ${ROLES[M.role].name}: ${M.name}${tgt}.` }]),
  });
}

async function readHand(ctx, uid) {
  return (await get(ref(ctx.db, `private/${ctx.code}/hands/${uid}/cards`))).val() || [];
}

// Show the card, shuffle it back in, draw a fresh one.
async function swapOut(ctx, uid, role) {
  const { db, code } = ctx;
  const [cards, deck] = await Promise.all([readHand(ctx, uid), get(ref(db, `private/${code}/hdeck`)).then((s) => s.val() || [])]);
  const i = cards.indexOf(role);
  if (i < 0) return;
  deck.push(role);
  const fresh = shuffle(deck);
  cards[i] = draw(fresh);
  await update(ref(db, `private/${code}`), { [`hands/${uid}/cards`]: cards, hdeck: fresh });
}

async function challenge(ctx, caller) {
  const { room } = ctx;
  const h = room.h;
  const onBlock = h.phase === 'blockclaim';
  const claimant = onBlock ? h.block.by : h.turn;
  const role = onBlock ? h.block.role : MOVES[h.move.kind].role;
  const cards = await readHand(ctx, claimant);
  const L = ledger(room);
  const cName = nameOf(room, caller);
  const kName = nameOf(room, claimant);
  if (cards.includes(role)) {
    const paid = L.pay(caller, claimant, FINE);
    await swapOut(ctx, claimant, role);
    const entry = { k: 'honest', role, who: claimant, t: `${cName} called ${kName}'s bluff, but ${kName} really had the ${ROLES[role].name}. ${paid ? `${cName} pays ${paid}.` : `${cName} has nothing to pay.`}` };
    if (onBlock) return blocked(ctx, entry, L);
    return afterClaim(ctx, entry, L);
  }
  const paid = L.pay(claimant, caller, FINE);
  const entry = { k: 'caught', role, who: claimant, t: `${cName} caught ${kName} bluffing. No ${ROLES[role].name}! ${paid ? `${kName} pays ${paid}.` : `${kName} has nothing to pay.`}` };
  if (onBlock) return resolveMove(ctx, null, L, [entry, { k: 'info', t: 'The block fails.' }]);
  return finish(ctx, entry, L);
}

async function afterClaim(ctx, entry = null, L = null) {
  const { db, room, code } = ctx;
  const h = room.h;
  const M = MOVES[h.move.kind];
  const target = h.move.target;
  if (M.blockedBy && room.players?.[target]) {
    L = L || ledger(room);
    await update(ref(db, `rooms/${code}`), {
      h: newPhase(ctx, h, 'block'), hresp: null, loot: L.loot, vault: L.vault,
      log: entry ? pushLog(room, [entry]) : room.log || null,
    });
    return;
  }
  return resolveMove(ctx, null, L, entry ? [entry] : []);
}

async function toBlockClaim(ctx) {
  const { db, room, code } = ctx;
  const h = room.h;
  const role = MOVES[h.move.kind].blockedBy;
  await update(ref(db, `rooms/${code}`), {
    h: { ...newPhase(ctx, h, 'blockclaim'), block: { by: h.move.target, role } },
    hresp: null,
    log: pushLog(room, [{ k: 'claim', role, t: `${nameOf(room, h.move.target)} says they have the ${ROLES[role].name} and blocks it.` }]),
  });
}

async function blocked(ctx, entry, L = null) {
  const { room } = ctx;
  const h = room.h;
  const M = MOVES[h.move.kind];
  return finish(ctx, [...(entry ? [entry] : []), { k: 'info', t: `${M.name} is blocked.` }], L);
}

async function resolveMove(ctx, hIn = null, L = null, pre = []) {
  const { db, room, code } = ctx;
  const h = hIn || room.h;
  L = L || ledger(room);
  const mv = h.move;
  const me = L.get(h.turn);
  const who = nameOf(room, h.turn);
  const tn = mv.target ? nameOf(room, mv.target) : '';
  const out = [...pre];
  switch (mv.kind) {
    case 'grab': { const n = Math.min(1, L.vault); L.vault -= n; me.pocket += n; out.push({ k: 'move', t: `${who} grabs ${n} from the vault.` }); break; }
    case 'crack': { const n = Math.min(3, L.vault); L.vault -= n; me.pocket += n; out.push({ k: 'move', t: `${who} cracks the safe for ${n}.` }); break; }
    case 'stash': { const n = Math.min(2, me.pocket); me.pocket -= n; me.stash += n; out.push({ k: 'move', t: `${who} stashes ${n}.` }); break; }
    case 'launder': { const n = Math.min(4, me.pocket); me.pocket -= n; me.stash += n; out.push({ k: 'move', t: `${who} launders ${n} into their stash.` }); break; }
    case 'lift': {
      const t = L.get(mv.target); const n = Math.min(2, t.pocket); t.pocket -= n; me.pocket += n;
      out.push({ k: 'move', t: n ? `${who} lifts ${n} from ${tn}.` : `${who} goes for ${tn}'s pocket, but it's empty.` }); break;
    }
    case 'tipoff': {
      const t = L.get(mv.target); const n = Math.min(4, t.pocket); t.pocket -= n; L.vault += n;
      out.push({ k: 'move', t: n ? `${who} tips off the guards. ${tn} loses ${n} back to the vault.` : `${who} tips off the guards, but ${tn}'s pocket is empty.` }); break;
    }
    case 'case': {
      const cards = await readHand(ctx, mv.target);
      if (cards.length) {
        const seen = cards[Math.floor(Math.random() * cards.length)];
        const intel = (await get(ref(db, `private/${code}/hands/${h.turn}/intel`))).val() || [];
        intel.push({ about: mv.target, role: seen, n: h.n });
        await set(ref(db, `private/${code}/hands/${h.turn}/intel`), intel.slice(-6));
      }
      out.push({ k: 'move', t: `${who} cases ${tn} and sees one of their cards.` }); break;
    }
    case 'lielow': {
      const [cards, deck] = await Promise.all([readHand(ctx, h.turn), get(ref(db, `private/${code}/hdeck`)).then((s) => s.val() || [])]);
      const i = mv.slot === 1 && cards.length > 1 ? 1 : 0;
      if (cards.length) {
        deck.push(cards[i]);
        const fresh = shuffle(deck);
        cards[i] = draw(fresh);
        await update(ref(db, `private/${code}`), { [`hands/${h.turn}/cards`]: cards, hdeck: fresh });
      }
      out.push({ k: 'move', t: `${who} lies low and swaps a card.` }); break;
    }
    default: break;
  }
  return finish(ctx, out, L);
}

// Log what happened, check for a winner, and pass the turn on.
async function finish(ctx, entries, L = null) {
  const { db, room, code } = ctx;
  const h = room.h;
  L = L || ledger(room);
  const list = Array.isArray(entries) ? entries : [entries];
  const s = settingsOf(room);
  const ids = playersOf(room).map(([u]) => u).filter((u) => room.dealt?.[u]);
  const reached = ids.filter((u) => L.get(u).stash >= s.target);
  if (reached.length || L.vault <= 0) {
    const pool = reached.length ? reached : ids;
    const best = Math.max(...pool.map((u) => L.get(u).stash));
    let top = pool.filter((u) => L.get(u).stash === best);
    const bestPocket = Math.max(...top.map((u) => L.get(u).pocket));
    top = top.filter((u) => L.get(u).pocket === bestPocket);
    if (!reached.length) list.push({ k: 'info', t: 'The vault is empty. Biggest stash wins.' });
    await update(ref(db, `rooms/${code}`), { status: 'over', winners: top, loot: L.loot, vault: L.vault, hmove: null, hresp: null, log: pushLog(room, list) });
    return;
  }
  // Next player still here, in seat order.
  const online = new Set(playersOf(room).filter(([, p]) => p.online).map(([u]) => u));
  let next = ids.find((u) => online.has(u)) || ids[0];
  const i = ids.indexOf(h.turn);
  for (let k = 1; k <= ids.length; k++) { const u = ids[(Math.max(i, 0) + k) % ids.length]; if (online.has(u)) { next = u; break; } }
  const n = h.n + 1;
  await update(ref(db, `rooms/${code}`), {
    h: { n, turn: next, phase: 'choose', pk: `${n}-choose` },
    hmove: null, hresp: null, loot: L.loot, vault: L.vault, log: pushLog(room, list),
  });
}

/* ---------- Player actions ---------- */

export async function handle(act, el, ctx) {
  const { db, room, code, uid } = ctx;
  const h = room.h;
  switch (act) {
    case 'hs-target': await update(ref(db, `rooms/${code}/settings`), { target: Number(el.dataset.n) }); break;
    case 'hs-window': await update(ref(db, `rooms/${code}/settings`), { window: Number(el.dataset.n) }); break;
    case 'hs-move': ctx.ui.hsMove = { n: h.n, kind: el.dataset.kind }; ctx.ui.hsTarget = null; ctx.ui.hsSlot = null; ctx.render(); break;
    case 'hs-target-pick': ctx.ui.hsTarget = el.dataset.uid; ctx.render(); break;
    case 'hs-slot': ctx.ui.hsSlot = Number(el.dataset.slot); ctx.render(); break;
    case 'hs-go': {
      const sel = ctx.ui.hsMove?.n === h.n ? ctx.ui.hsMove.kind : null;
      const M = MOVES[sel];
      if (!M) { ctx.toast('Pick a move first.'); return; }
      if (M.target && !ctx.ui.hsTarget) { ctx.toast('Pick who to aim it at.'); return; }
      if (M.slot && ctx.ui.hsSlot == null) { ctx.toast('Pick which card to swap.'); return; }
      if (M.cost && (room.loot?.[uid]?.pocket || 0) < M.cost) { ctx.toast(`You need ${M.cost} in your pocket.`); return; }
      await set(ref(db, `rooms/${code}/hmove`), { by: uid, n: h.n, kind: sel, target: M.target ? ctx.ui.hsTarget : null, slot: M.slot ? ctx.ui.hsSlot : null });
      ctx.ui.hsMove = null;
      break;
    }
    case 'hs-call': case 'hs-pass': case 'hs-block':
      await set(ref(db, `rooms/${code}/hresp/${uid}`), { pk: h.pk, v: act.slice(3), at: serverTimestamp() });
      break;
    case 'hs-skip':
      if (await ctx.confirm(`Skip ${nameOf(room, h.turn)}'s turn?`)) once(`skip-${h.pk}`, () => finish(ctx, { k: 'info', t: `${nameOf(room, h.turn)} is away, so their turn is skipped.` }));
      break;
    case 'hs-again':
      await remove(ref(db, `private/${code}`));
      await update(ref(db, `rooms/${code}`), { status: 'lobby', h: null, hmove: null, hresp: null, loot: null, dealt: null, vault: null, winners: null, log: null });
      break;
    default: break;
  }
}

/* ---------- Screens ---------- */

function header(ctx, sub) {
  const { room } = ctx;
  const s = settingsOf(room);
  return `<div class="row" style="justify-content:space-between;margin-bottom:12px">
    <div><p class="small muted">${esc(room.name)} · The Heist</p><p style="font-weight:800">${sub || `Turn ${room.h?.n || 1} · first to ${s.target} in their stash`}</p></div>
    <div class="row" style="gap:8px"><span class="badge hs-vault">${coin} Vault ${room.vault ?? 0}</span><span class="badge">Code ${esc(ctx.code)}</span></div>
  </div>`;
}

function crewBoard(ctx) {
  const { room, uid } = ctx;
  const h = room.h || {};
  const s = settingsOf(room);
  return `<div class="hs-crew">${playersOf(room).filter(([u]) => room.dealt?.[u]).map(([u, p]) => {
    const l = room.loot?.[u] || { pocket: 0, stash: 0 };
    const pct = Math.min(100, Math.round((l.stash / s.target) * 100));
    return `<div class="hs-seat${u === h.turn ? ' turn' : ''}${p.online ? '' : ' away'}">
      ${token(p.color, 34)}
      <div class="hs-seat-main">
        <div class="hs-seat-name">${esc(p.name)}${u === uid ? ' <span class="muted">(you)</span>' : ''}${u === h.turn ? `<span class="hs-turn-dot">${u === uid ? 'Your move' : 'Their move'}</span>` : ''}</div>
        <div class="hs-meter" role="img" aria-label="Stash ${l.stash} of ${s.target}"><span style="width:${pct}%"></span></div>
      </div>
      <div class="hs-nums"><span title="Pocket">${coin} ${l.pocket}</span><span title="Stash" class="hs-stash">${lock} ${l.stash}</span></div>
    </div>`;
  }).join('')}</div>
  <p class="small muted hs-legend">${coin} pocket (can be stolen) · ${lock} stash (safe)</p>`;
}

function myHand(ctx) {
  const hv = watchHand(ctx);
  if (!hv) return '<p class="muted">Dealing your cards…</p>';
  const intel = (hv.intel || []).slice().reverse();
  return `<div class="hs-hand">${(hv.cards || []).map((c) => roleCard(c)).join('')}</div>
    ${intel.length ? `<div class="hs-intel"><p class="small" style="font-weight:700">What you've seen</p>${intel.map((i) => `<p class="small">${esc(nameOf(ctx.room, i.about))} had the ${roleTag(i.role)} <span class="muted">(turn ${i.n}, may have changed)</span></p>`).join('')}</div>` : ''}`;
}

function logBlock(ctx) {
  const log = (ctx.room.log || []).slice().reverse();
  if (!log.length) return '';
  const [latest, ...rest] = log;
  return `<div class="hs-news ${latest.k}" role="status">${latest.role ? `<span class="hs-news-glyph role-${latest.role}">${glyph(latest.role, 26)}</span>` : ''}<p>${esc(latest.t)}</p></div>
    ${rest.length ? `<ul class="hs-log">${rest.slice(0, 6).map((e) => `<li class="${e.k}">${esc(e.t)}</li>`).join('')}</ul>` : ''}`;
}

function timer(ctx) {
  const d = ctx.room.h?.deadline;
  if (!d) return '';
  const secs = Math.max(0, Math.ceil((d - now(ctx.db)) / 1000));
  return `<span class="hs-timer${secs <= 5 ? ' low' : ''}" data-deadline="${d}" aria-label="${secs} seconds left">${secs}</span>`;
}

// "Lift 2 from Dana's pocket", or "lift 2 from your pocket" when it's aimed at me.
function moveDesc(room, move, uid) {
  const t = move.target === uid ? 'you' : esc(nameOf(room, move.target));
  const their = move.target === uid ? 'your' : `${t}'s`;
  switch (move.kind) {
    case 'crack': return 'crack the safe for 3';
    case 'launder': return 'launder up to 4 into their stash';
    case 'lift': return `lift 2 from ${their} pocket`;
    case 'tipoff': return `tip off the guards about ${t}`;
    case 'case': return `case ${t} and see one of ${move.target === uid ? 'your' : 'their'} cards`;
    default: return MOVES[move.kind].name.toLowerCase();
  }
}

function choosePanel(ctx) {
  const { room, uid } = ctx;
  const h = room.h;
  if (h.turn !== uid) {
    const away = room.players?.[h.turn]?.online === false;
    return `<div class="hs-stage">
      <p class="hs-stage-kicker">${token(room.players?.[h.turn]?.color, 24)} ${esc(nameOf(room, h.turn))}'s move</p>
      <p class="hs-stage-big">Planning the next job…</p>
      ${ctx.isHost && away ? '<button class="btn small" data-action="hs-skip">They\'re away. Skip their turn</button>' : ''}
    </div>`;
  }
  const cards = hand.val?.cards || [];
  const sel = ctx.ui.hsMove?.n === h.n ? ctx.ui.hsMove.kind : null;
  const M = MOVES[sel];
  const pocket = room.loot?.[uid]?.pocket || 0;
  const others = playersOf(room).filter(([u]) => u !== uid && room.dealt?.[u]);
  return `<div class="hs-stage mine">
    <p class="hs-stage-kicker">Your move</p>
    <div class="hs-moves" role="group" aria-label="Moves">${MOVE_ORDER.map((k) => {
      const m = MOVES[k];
      const have = m.role && cards.includes(m.role);
      const poor = (m.cost && pocket < m.cost) || ((k === 'stash' || k === 'launder') && pocket < 1);
      return `<button type="button" class="hs-move${m.role ? ` role-${m.role}` : ' basic'}" data-action="hs-move" data-kind="${k}" aria-pressed="${k === sel}" ${poor ? 'disabled' : ''}>
        <span class="hs-move-name">${m.name}</span>
        <span class="hs-move-short">${esc(m.short)}</span>
        <span class="hs-move-need">${m.role ? `${have ? '<b>In your hand</b> · ' : '<b class="bluff">Bluff</b> · '}needs ${ROLES[m.role].name}` : 'No card needed'}</span>
      </button>`;
    }).join('')}</div>
    ${M?.target ? `<div class="stack" style="gap:6px"><strong>Aim it at</strong><div class="row" style="gap:6px">${others.map(([u, p]) => `<button type="button" class="chip" data-action="hs-target-pick" data-uid="${u}" aria-pressed="${ctx.ui.hsTarget === u}">${token(p.color, 22)}${esc(p.name)} <span class="small muted">${coin}${room.loot?.[u]?.pocket || 0}</span></button>`).join('')}</div></div>` : ''}
    ${M?.slot ? `<div class="stack" style="gap:6px"><strong>Swap which card?</strong><div class="row" style="gap:6px">${cards.map((c, i) => `<button type="button" class="chip" data-action="hs-slot" data-slot="${i}" aria-pressed="${ctx.ui.hsSlot === i}">${ROLES[c]?.name || 'Card'}</button>`).join('')}</div></div>` : ''}
    <button class="btn primary block big" data-action="hs-go" ${M ? '' : 'disabled'}>${M ? (M.role ? `Claim the ${ROLES[M.role].name}: ${M.name}` : M.name) : 'Pick a move'}</button>
  </div>`;
}

function windowPanel(ctx) {
  const { room, uid } = ctx;
  const h = room.h;
  const mine = room.hresp?.[uid]?.pk === h.pk ? room.hresp[uid].v : null;
  const actor = nameOf(room, h.turn);
  if (h.phase === 'block') {
    const role = MOVES[h.move.kind].blockedBy;
    const isTarget = h.move.target === uid;
    return `<div class="hs-stage">
      <p class="hs-stage-kicker">${esc(actor)} is going to ${moveDesc(room, h.move, uid)} ${timer(ctx)}</p>
      ${isTarget ? `<p class="hs-stage-big">Block it with the ${ROLES[role].name}?</p>
        <p class="small muted">Say you have the ${ROLES[role].name}, whether you do or not. Anyone can call your bluff.</p>
        ${mine ? '<p class="banner center">Sent.</p>' : `<div class="hs-respond"><button class="btn go big" data-action="hs-block">Block with the ${ROLES[role].name}</button><button class="btn big" data-action="hs-pass">Let it happen</button></div>`}`
      : `<p class="hs-stage-big">${esc(nameOf(room, h.move.target))} can block with the ${roleTag(role)}…</p>`}
    </div>`;
  }
  const claimant = h.phase === 'blockclaim' ? h.block.by : h.turn;
  const role = h.phase === 'blockclaim' ? h.block.role : MOVES[h.move.kind].role;
  const what = h.phase === 'blockclaim' ? `to block ${esc(actor)}'s ${MOVES[h.move.kind].name}` : `to ${moveDesc(room, h.move, uid)}`;
  const canAnswer = claimant !== uid && room.dealt?.[uid];
  return `<div class="hs-stage claim">
    <div class="hs-claim">
      ${roleCard(role, { small: true })}
      <div><p class="hs-stage-kicker">${esc(nameOf(room, claimant))} says they have the ${ROLES[role].name} ${timer(ctx)}</p>
      <p class="hs-stage-big">${what}</p></div>
    </div>
    ${canAnswer ? (mine ? `<p class="banner center">${mine === 'call' ? 'You called the bluff. Checking…' : 'You let it slide. Waiting on the others…'}</p>`
      : `<div class="hs-respond"><button class="btn big hs-call" data-action="hs-call">Call the bluff</button><button class="btn big" data-action="hs-pass">Let it slide</button></div>
         <p class="small muted center">Wrong call costs you ${FINE}. Right call wins you ${FINE}.</p>`)
    : `<p class="muted center">${claimant === uid ? 'Keep a straight face. Waiting to see if anyone calls it…' : 'Waiting…'}</p>`}
  </div>`;
}

function playScreen(ctx) {
  const { room } = ctx;
  const h = room.h;
  watchHand(ctx);
  keepTicking(ctx, WINDOWS.includes(h.phase));
  return `${header(ctx)}
  <div class="hs-layout">
    <main class="card stack pop hs-main">
      ${h.phase === 'choose' ? choosePanel(ctx) : windowPanel(ctx)}
      ${logBlock(ctx)}
    </main>
    <aside class="stack" style="gap:14px">
      <section class="card stack"><h2>Your crew</h2>${myHand(ctx)}<p class="small muted">Only you can see these.</p></section>
      <section class="card stack"><h2>The table</h2>${crewBoard(ctx)}</section>
      <details class="card hs-sheet"><summary>The crew and the moves</summary>${cheatSheet()}</details>
    </aside>
  </div>`;
}

function overScreen(ctx) {
  const { room } = ctx;
  keepTicking(ctx, false);
  const rows = playersOf(room).filter(([u]) => room.dealt?.[u]).map(([u, p]) => ({ u, p, l: room.loot?.[u] || { pocket: 0, stash: 0 } }))
    .sort((a, b) => b.l.stash - a.l.stash || b.l.pocket - a.l.pocket);
  const winners = (room.winners || []).length ? rows.filter((r) => room.winners.includes(r.u)) : rows.filter((r) => r.l.stash === rows[0]?.l.stash);
  return `${header(ctx, 'The job is done')}
  <div class="grid-2">
    <section class="card stack pop center">
      <div class="row" style="justify-content:center">${winners.map((w) => token(w.p.color, 72, w.p.name)).join('')}</div>
      <h1>${winners.map((w) => esc(w.p.name)).join(' and ')} ${winners.length > 1 ? 'pull' : 'pulls'} off the heist</h1>
      <div class="scoreboard">${rows.map((r, i) => `<div class="score-row ${i === 0 ? 'first' : ''}">${token(r.p.color, 32)}<span class="grow">${esc(r.p.name)}</span><span class="small muted">${coin} ${r.l.pocket}</span><span class="pts">${lock} ${r.l.stash}</span></div>`).join('')}</div>
      ${ctx.isHost ? '<button class="btn primary block" data-action="hs-again">Play again</button>' : `<p class="banner">${esc(nameOf(room, room.host))} can start another game.</p>`}
      <a class="linkish" href="#/">Back to the hub</a>
    </section>
    <section class="card stack pop"><h2>How it ended</h2>${logBlock(ctx) || '<p class="muted">No moves were made.</p>'}</section>
  </div>`;
}

export function render(ctx) {
  if (!ctx.isHost) { hostCtx = null; if (hostTimer) { clearInterval(hostTimer); hostTimer = null; } }
  const s = ctx.room.status;
  if (s === 'play' && ctx.room.h) return playScreen(ctx);
  if (s === 'over') return overScreen(ctx);
  return '<p class="card">Loading…</p>';
}
