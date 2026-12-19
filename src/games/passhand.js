// Pass the Hand. A drafting card game in three rounds.
// Everyone is dealt a hand. At the same time, each player keeps one card for
// their cabinet and passes the rest along (left, then right, then left). Keep
// going until the hands run out, then score your cabinet: gem sets, map pairs,
// chests you can open, coins and lanterns. Crowns stay all game and pay out at
// the end. Watch what your neighbors are collecting: what you pass, they keep.
//
// The host's phone is the referee. Hands live at private/<code>/hands/<uid>
// (only that player and the host can read them). Your chosen card id goes to
// private/<code>/plays/<uid>, which only the host reads. Cabinets, scores and
// the turn live in rooms/<code>. These paths already exist in the database
// rules, so this game needs no rules change.

import { ref, update, set, get, remove, onValue, off } from 'firebase/database';
import './passhand.css';
import {
  ROUNDS, MAX_SEATS, handSizeFor, buildDeck, scoreCabinet, crownBonus, glyph, cardName,
  KINDS, KIND_ORDER, GEM_SET, MAP_PAIR, CHEST_OPEN, CHEST_LOCKED, SPARE_KEY, LANTERN_MAX, CROWN_FIRST, CROWN_SECOND,
} from './passhand-cards.js';
import { token } from '../data.js';
import { esc, shuffle } from '../ui.js';

export const defaultSettings = { deck: 'family' };
export const noCardLevel = true; // no words on the cards, so no Family / Grown-ups picker

const playersOf = (room) => Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const nameOf = (room, uid) => room.players?.[uid]?.name || 'Someone';
const colorOf = (room, uid) => room.players?.[uid]?.color || 'white';
const newRid = (n, t) => `${n}-${t}-${Date.now().toString(36)}`;
const crownTxt = (n) => `${n} crown${n === 1 ? '' : 's'}`;
const dirWord = (dir) => (dir === 1 ? 'left' : 'right');

/* ---------- My hand (live) ---------- */

let hand = { key: '', data: null, unsub: null };
function watchHand(ctx) {
  const key = `${ctx.code}/${ctx.uid}`;
  if (hand.key === key) return hand.data;
  if (hand.unsub) hand.unsub();
  const r = ref(ctx.db, `private/${ctx.code}/hands/${ctx.uid}`);
  const cb = onValue(r, (snap) => { hand.data = snap.val() || { cards: [] }; ctx.render(); }, () => { hand.data = { cards: [] }; });
  hand = { key, data: null, unsub: () => off(r, 'value', cb) };
  return null;
}

/* ---------- Cards ---------- */

function shortName(c) {
  if (c.k === 'gem') return cardName(c).replace(' gem', '');
  if (c.k === 'map') return c.v === 'W' ? 'West' : 'East';
  if (c.k === 'coin') return `Coin ${c.v}`;
  return KINDS[c.k]?.name || c.k;
}
const th = (label, c) => `<th scope="col" title="${label}"><span class="ph-th">${glyph(c)}</span><span class="ph-th-label">${label}</span></th>`;

function card(c, { action, pressed, size = '' } = {}) {
  const k = KINDS[c.k] || {};
  const inner = `<span class="ph-glyph" aria-hidden="true">${glyph(c)}</span>
    <span class="ph-name">${esc(size === 'mini' ? shortName(c) : c.k === 'gem' || c.k === 'map' || c.k === 'coin' ? cardName(c) : k.name)}</span>
    ${size === 'mini' ? '' : `<span class="ph-rule">${esc(k.rule || '')}</span>`}`;
  if (action) {
    return `<button type="button" class="ph-card k-${c.k} ${size}" data-action="${action}" data-card="${esc(c.id)}" aria-pressed="${!!pressed}" aria-label="${esc(cardName(c))}. ${esc(k.rule || '')}">${inner}</button>`;
  }
  return `<div class="ph-card k-${c.k} ${size}" role="img" aria-label="${esc(cardName(c))}">${inner}</div>`;
}

// A cabinet grouped by kind, as small cards.
function cabinet(cards = [], size = 'mini') {
  if (!cards.length) return '<p class="small muted">Nothing yet.</p>';
  const sorted = [...cards].sort((a, b) => KIND_ORDER.indexOf(a.k) - KIND_ORDER.indexOf(b.k) || String(a.v).localeCompare(String(b.v)));
  return `<div class="ph-cabinet">${sorted.map((c) => card(c, { size })).join('')}</div>`;
}

function rulesList() {
  return `<ul class="ph-rules">
    <li><span class="ph-dot">${glyph({ k: 'gem', v: 'teal' })}</span><span><strong>Gems.</strong> A set of different colors scores ${GEM_SET.slice(1).map((p, i) => `${i + 1} color${i ? 's' : ''} ${p}`).join(', ')}. Repeats start a new set.</span></li>
    <li><span class="ph-dot">${glyph({ k: 'map', v: 'W' })}</span><span><strong>Map halves.</strong> A west and an east half make a map worth ${MAP_PAIR}. A lone half scores nothing.</span></li>
    <li><span class="ph-dot">${glyph({ k: 'chest' })}</span><span><strong>Chests and keys.</strong> Each key opens one chest for ${CHEST_OPEN}. A chest with no key costs ${Math.abs(CHEST_LOCKED)}. A spare key is worth ${SPARE_KEY}.</span></li>
    <li><span class="ph-dot">${glyph({ k: 'coin', v: 2 })}</span><span><strong>Coins.</strong> Worth their number, 1 to 3.</span></li>
    <li><span class="ph-dot">${glyph({ k: 'lantern' })}</span><span><strong>Lanterns.</strong> Each one scores 1 for every other kind of card in your cabinet, up to ${LANTERN_MAX}.</span></li>
    <li><span class="ph-dot">${glyph({ k: 'mirror' })}</span><span><strong>Mirrors.</strong> Count as any gem color or map half, whichever scores best.</span></li>
    <li><span class="ph-dot">${glyph({ k: 'crown' })}</span><span><strong>Crowns.</strong> Stay with you all game. At the end, most crowns +${CROWN_FIRST}, second most +${CROWN_SECOND}.</span></li>
  </ul>`;
}

/* ---------- Lobby panel ---------- */

export function lobbyPanel(ctx) {
  const n = Object.keys(ctx.room.players || {}).length;
  return `
    <h2>Pass the Hand</h2>
    <p class="muted">Three rounds of quick, quiet choices. Everyone looks at their hand, keeps one card for their cabinet, and passes the rest on. Then you do it again with the hand you were passed, until the cards run out.</p>
    <p class="muted">Build combos, and keep an eye on what your neighbors collect: every card you pass is one they might want.</p>
    <details class="ph-how"><summary>How cards score</summary>${rulesList()}</details>
    <p class="small muted">${n >= 2 ? `${Math.min(n, MAX_SEATS)} players: ${handSizeFor(Math.min(n, MAX_SEATS))} cards each round.` : '2 to 10 players.'} Card level doesn't matter for this game.</p>`;
}

/* ---------- Host: deal, resolve turns, score ---------- */

function dealRound(seats, n) {
  const size = handSizeFor(seats.length);
  const deck = shuffle(buildDeck(n));
  const hands = {};
  const rid = newRid(n, 1);
  seats.forEach((u, i) => { hands[u] = { rid, cards: deck.slice(i * size, (i + 1) * size) }; });
  return { size, hands, rid };
}

async function startRound(ctx, n, seats, extra = {}) {
  const { db, code } = ctx;
  const { size, hands, rid } = dealRound(seats, n);
  const dir = n % 2 === 1 ? 1 : -1;
  await set(ref(db, `private/${code}`), { hands });
  await update(ref(db, `rooms/${code}`), {
    status: 'draft', done: null, tableau: null, breakdown: null,
    round: { n, rid, turn: 1, size, dir, seats },
    ...extra,
  });
}

export async function start(ctx) {
  const { room } = ctx;
  const seats = playersOf(room).filter(([, p]) => p.online !== false).map(([u]) => u).slice(0, MAX_SEATS);
  await startRound(ctx, 1, seats, {
    totals: Object.fromEntries(seats.map((u) => [u, 0])),
    crowns: Object.fromEntries(seats.map((u) => [u, 0])),
    history: null,
  });
}

const busy = new Set();
async function once(key, fn) {
  if (busy.has(key)) return;
  busy.add(key);
  try { await fn(); } catch (e) { console.error(e); busy.delete(key); }
}

export function hostTick(ctx) {
  const { room } = ctx;
  if (room.status !== 'draft' || !room.round) return;
  const r = room.round;
  const done = room.done || {};
  const here = r.seats.filter((u) => room.players?.[u]?.online);
  // Everyone still here has chosen: resolve. Players who are away get a card picked for them.
  if (here.length && here.every((u) => done[u])) once(`turn-${r.rid}`, () => resolveTurn(ctx));
}

async function resolveTurn(ctx, force = false) {
  const { db, room, code } = ctx;
  const r = room.round;
  const [handsSnap, playsSnap] = await Promise.all([
    get(ref(db, `private/${code}/hands`)), get(ref(db, `private/${code}/plays`)),
  ]);
  const hands = handsSnap.val() || {};
  const plays = playsSnap.val() || {};
  const tableau = {};
  for (const u of r.seats) tableau[u] = [...(room.tableau?.[u] || [])];

  // Each seat keeps one card.
  const left = {};
  const auto = [];
  for (const u of r.seats) {
    const cards = [...(hands[u]?.cards || [])];
    if (!cards.length) { left[u] = []; continue; }
    const want = plays[u]?.rid === r.rid ? plays[u].text : null;
    let i = cards.findIndex((c) => c.id === want);
    if (i < 0) {
      if (!force && room.players?.[u]?.online) throw new Error('waiting on a player');
      i = Math.floor(Math.random() * cards.length);
      auto.push(u);
    }
    tableau[u].push(cards.splice(i, 1)[0]);
    left[u] = cards;
  }

  // Pass what's left along. dir 1 = to the next seat ("left").
  const n = r.seats.length;
  const passed = {};
  r.seats.forEach((u, i) => { passed[r.seats[(i + r.dir + n) % n]] = left[u]; });

  const remaining = Math.max(0, ...Object.values(passed).map((c) => c.length));
  // The last card of a hand goes straight into the cabinet.
  if (remaining <= 1) {
    for (const u of r.seats) if (passed[u]?.length) tableau[u].push(...passed[u]);
    await endRound(ctx, tableau);
    return;
  }

  const rid = newRid(r.n, r.turn + 1);
  const newHands = {};
  for (const u of r.seats) newHands[u] = { rid, cards: passed[u] || [] };
  await update(ref(db), {
    [`private/${code}/hands`]: newHands,
    [`private/${code}/plays`]: null,
  });
  await update(ref(db, `rooms/${code}`), {
    tableau, done: null,
    'round/rid': rid, 'round/turn': r.turn + 1,
    autoPicked: auto.length ? Object.fromEntries(auto.map((u) => [u, true])) : null,
  });
}

async function endRound(ctx, tableau) {
  const { db, room, code } = ctx;
  const r = room.round;
  const totals = { ...(room.totals || {}) };
  const crowns = { ...(room.crowns || {}) };
  const breakdown = {};
  for (const u of r.seats) {
    const s = scoreCabinet(tableau[u]);
    crowns[u] = (crowns[u] || 0) + s.crowns;
    totals[u] = (totals[u] || 0) + s.total;
    breakdown[u] = { gems: s.gems, maps: s.maps, chests: s.chests, coins: s.coins, lanterns: s.lanterns, total: s.total, crowns: s.crowns };
  }
  const last = r.n >= ROUNDS;
  let bonus = null;
  if (last) {
    bonus = crownBonus(crowns);
    for (const [u, b] of Object.entries(bonus)) totals[u] = (totals[u] || 0) + b;
  }
  const best = r.seats.reduce((a, u) => (!a || breakdown[u].total > breakdown[a].total ? u : a), null);
  await update(ref(db), { [`private/${code}/plays`]: null, [`private/${code}/hands`]: null });
  await update(ref(db, `rooms/${code}`), {
    status: 'scored', tableau, breakdown, totals, crowns, crownBonus: bonus, done: null, autoPicked: null,
    'round/rid': newRid(r.n, 'end'),
    [`history/${r.n}`]: { best: best || '', pts: best ? breakdown[best].total : 0 },
  });
}

async function nextRound(ctx) {
  const { room } = ctx;
  const r = room.round;
  if (r.n >= ROUNDS) { await update(ref(ctx.db, `rooms/${ctx.code}`), { status: 'over' }); return; }
  // Anyone who joined since takes a seat now; anyone who left gives theirs up.
  const seats = playersOf(room).filter(([, p]) => p.online !== false).map(([u]) => u).slice(0, MAX_SEATS);
  const totals = { ...(room.totals || {}) };
  const crowns = { ...(room.crowns || {}) };
  for (const u of seats) { totals[u] = totals[u] || 0; crowns[u] = crowns[u] || 0; }
  await startRound(ctx, r.n + 1, seats, { totals, crowns });
}

/* ---------- Player actions ---------- */

export async function handle(act, el, ctx) {
  const { db, room, code, uid } = ctx;
  switch (act) {
    case 'ph-select': ctx.ui.phSel = { rid: room.round.rid, id: el.dataset.card }; ctx.render(); break;
    case 'ph-keep': {
      const rid = room.round.rid;
      const id = ctx.ui.phSel?.rid === rid ? ctx.ui.phSel.id : null;
      const c = (hand.data?.cards || []).find((x) => x.id === id);
      if (!c || hand.data?.rid !== rid) { ctx.toast('Tap a card first.'); return; }
      ctx.ui.phKept = { rid, card: c };
      ctx.render();
      try {
        await set(ref(db, `private/${code}/plays/${uid}`), { rid, text: c.id });
        await set(ref(db, `rooms/${code}/done/${uid}`), true);
      } catch (e) {
        console.error(e);
        ctx.ui.phKept = null;
        ctx.toast("Couldn't keep that card. Try again.");
      }
      break;
    }
    case 'ph-undo': {
      ctx.ui.phKept = null;
      await set(ref(db, `rooms/${code}/done/${uid}`), null);
      break;
    }
    case 'ph-force':
      if (confirm('Pick a random card for anyone who hasn\'t chosen, and pass the hands now?')) {
        busy.delete(`turn-${room.round.rid}`);
        once(`turn-${room.round.rid}`, () => resolveTurn(ctx, true));
      }
      break;
    case 'ph-next': nextRound(ctx); break;
    case 'ph-again':
      await remove(ref(db, `private/${code}`));
      await update(ref(db, `rooms/${code}`), {
        status: 'lobby', round: null, done: null, tableau: null, breakdown: null, totals: null, crowns: null, crownBonus: null, history: null, autoPicked: null,
      });
      break;
    default: break;
  }
}

/* ---------- Screens ---------- */

function header(ctx, sub) {
  const { room } = ctx;
  const r = room.round || {};
  return `<div class="row" style="justify-content:space-between;margin-bottom:12px">
    <div><p class="small muted">${esc(room.name)} · Pass the Hand</p><p style="font-weight:800">${sub || `Round ${r.n} of ${ROUNDS} · pass ${dirWord(r.dir)}`}</p></div>
    <div class="row" style="gap:8px"><span class="badge">Code ${esc(ctx.code)}</span></div>
  </div>`;
}

// Who I pass to, and who passes to me.
function neighbors(r, uid) {
  const i = r.seats.indexOf(uid);
  const n = r.seats.length;
  if (i < 0) return {};
  return { to: r.seats[(i + r.dir + n) % n], from: r.seats[(i - r.dir + n) % n] };
}

function progressDots(r) {
  const turns = r.size - 1; // the last card is automatic
  return `<span class="ph-dots" aria-label="Pick ${r.turn} of ${turns}">${Array.from({ length: turns }, (_, i) => `<i class="${i + 1 < r.turn ? 'on' : i + 1 === r.turn ? 'now' : ''}"></i>`).join('')}</span>`;
}

function otherCabinets(ctx) {
  const { room, uid } = ctx;
  const r = room.round;
  const nb = neighbors(r, uid);
  const done = room.done || {};
  const order = r.seats.includes(uid)
    ? (() => { const i = r.seats.indexOf(uid); return [...r.seats.slice(i + 1), ...r.seats.slice(0, i)]; })()
    : r.seats;
  return `<div class="stack" style="gap:12px">${order.map((u) => {
    const cards = room.tableau?.[u] || [];
    const s = scoreCabinet(cards);
    const tag = u === nb.to && u === nb.from ? 'You pass to each other' : u === nb.to ? 'You pass to them' : u === nb.from ? 'Passes to you' : '';
    const away = room.players?.[u] && !room.players[u].online;
    const status = room.status === 'draft' ? (done[u] ? '<span class="ph-ready">Chosen</span>' : `<span class="ph-thinking">${away ? 'Away' : 'Choosing'}</span>`) : '';
    return `<div class="ph-other">
      <div class="row" style="justify-content:space-between;gap:8px">
        <span class="row" style="gap:8px">${token(colorOf(room, u), 26)}<strong>${esc(nameOf(room, u))}</strong>${tag ? `<span class="ph-tag">${tag}</span>` : ''}</span>
        <span class="row" style="gap:8px">${status}<span class="small muted">${s.total} this round · ${crownTxt((room.crowns?.[u] || 0) + s.crowns)}</span></span>
      </div>
      ${cabinet(cards)}
    </div>`;
  }).join('')}</div>`;
}

function myScoreLine(cards, crownsBefore) {
  const s = scoreCabinet(cards);
  const bits = [
    s.gems && `gems ${s.gems}`, s.maps && `maps ${s.maps}`, s.chests && `chests ${s.chests > 0 ? s.chests : `−${Math.abs(s.chests)}`}`,
    s.coins && `coins ${s.coins}`, s.lanterns && `lanterns ${s.lanterns}`,
  ].filter(Boolean);
  const warn = s.locked ? ` <span class="ph-warn">${s.locked} chest${s.locked > 1 ? 's' : ''} without a key</span>` : '';
  return `<p class="ph-score"><span class="ph-big">${s.total}</span> <span class="muted small">this round${bits.length ? ` (${bits.join(', ')})` : ''} · ${crownsBefore + s.crowns} crown${crownsBefore + s.crowns === 1 ? '' : 's'} all game</span>${warn}</p>`;
}

function draftScreen(ctx) {
  const { room, uid } = ctx;
  const r = room.round;
  const seated = r.seats.includes(uid);
  const nb = neighbors(r, uid);
  const mine = room.tableau?.[uid] || [];
  const tools = ctx.isHost ? (() => {
    const waiting = r.seats.filter((u) => !room.done?.[u]);
    const awayWaiting = waiting.filter((u) => !room.players?.[u]?.online);
    if (!waiting.length) return '';
    return `<div class="row" style="justify-content:center;gap:8px;margin-top:4px"><button class="btn small" data-action="ph-force">${awayWaiting.length ? 'Pick for players who are away' : 'Pick for anyone still choosing'}</button></div>`;
  })() : '';

  if (!seated) {
    return `${header(ctx)}
    <div class="grid-2">
      <main class="card stack pop"><h2>You're watching this round</h2><p class="muted">You'll be dealt in when the next round starts.</p>${tools}</main>
      <section class="card stack pop"><h2>Cabinets</h2>${otherCabinets(ctx)}</section>
    </div>`;
  }

  const h = watchHand(ctx);
  const fresh = h && h.rid === r.rid;
  const kept = ctx.ui.phKept?.rid === r.rid ? ctx.ui.phKept.card : null;
  const chose = room.done?.[uid] || kept;
  const sel = ctx.ui.phSel?.rid === r.rid ? ctx.ui.phSel.id : null;
  const cards = fresh ? h.cards || [] : [];
  const selCard = cards.find((c) => c.id === sel);
  const auto = room.autoPicked?.[uid];

  let handBlock;
  if (!fresh) handBlock = '<p class="muted center ph-wait">Passing hands…</p>';
  else if (chose) {
    handBlock = `<div class="ph-kept">${kept ? card(kept) : ''}
      <div class="stack" style="gap:6px"><strong>Kept${kept ? `: ${esc(cardName(kept))}` : ''}.</strong><span class="muted small">Waiting for the others, then you'll pass ${dirWord(r.dir)} to ${esc(nameOf(room, nb.to))} and get ${esc(nameOf(room, nb.from))}'s hand.</span>
      <button class="linkish" data-action="ph-undo" style="align-self:flex-start">Change my mind</button></div></div>`;
  } else {
    handBlock = `<p class="small muted">Tap a card to keep. The rest go ${dirWord(r.dir)} to <strong>${esc(nameOf(room, nb.to))}</strong>.</p>
      <div class="ph-hand" role="group" aria-label="Your hand">${cards.map((c) => card(c, { action: 'ph-select', pressed: c.id === sel })).join('')}</div>
      <button class="btn primary block" data-action="ph-keep" ${selCard ? '' : 'disabled'}>${selCard ? `Keep the ${esc(cardName(selCard).toLowerCase())}` : 'Pick a card to keep'}</button>`;
  }

  return `${header(ctx)}
  <div class="grid-2 ph-grid">
    <main class="card stack pop">
      <div class="row" style="justify-content:space-between"><h2>Your hand</h2>${progressDots(r)}</div>
      ${auto ? '<p class="banner small">You were away, so a card was picked for you last turn.</p>' : ''}
      ${handBlock}
      ${tools}
      <div class="ph-mine">
        <div class="row" style="justify-content:space-between"><h3>Your cabinet</h3><details class="ph-how inline"><summary>Scoring</summary>${rulesList()}</details></div>
        ${myScoreLine(mine, room.crowns?.[uid] || 0)}
        ${cabinet(mine)}
      </div>
    </main>
    <section class="card stack pop">
      <h2>Around the table</h2>
      ${otherCabinets(ctx)}
    </section>
  </div>`;
}

function standings(room, highlightRound) {
  const rows = Object.keys(room.totals || {}).filter((u) => room.players?.[u] || room.totals[u])
    .map((u) => ({ u, s: room.totals[u] || 0 })).sort((a, b) => b.s - a.s);
  const top = rows[0]?.s;
  return `<div class="scoreboard">${rows.map((x) => `<div class="score-row ${x.s === top && top > 0 ? 'first' : ''}">${token(colorOf(room, x.u), 32)}<span class="grow">${esc(nameOf(room, x.u))}</span>${highlightRound && room.breakdown?.[x.u] ? `<span class="plus">+${room.breakdown[x.u].total + (room.crownBonus?.[x.u] || 0)}</span>` : ''}<span class="pts">${x.s}</span></div>`).join('')}</div>`;
}

function scoredScreen(ctx) {
  const { room } = ctx;
  const r = room.round;
  const last = r.n >= ROUNDS;
  const rows = r.seats.map((u) => ({ u, b: room.breakdown?.[u] || {} })).sort((a, b) => (b.b.total || 0) - (a.b.total || 0));
  const fmt = (v) => (v ? (v < 0 ? `−${Math.abs(v)}` : v) : '·');
  return `${header(ctx, `Round ${r.n} of ${ROUNDS} · scores`)}
  <div class="grid-2">
    <main class="card stack pop">
      <h2>Round ${r.n} cabinets</h2>
      <div class="ph-table-wrap"><table class="ph-table">
        <thead><tr><th scope="col">Player</th>${th('Gems', { k: 'gem', v: 'teal' })}${th('Maps', { k: 'map', v: 'W' })}${th('Chests', { k: 'chest' })}${th('Coins', { k: 'coin', v: 2 })}${th('Lanterns', { k: 'lantern' })}${last ? th('Crowns', { k: 'crown' }) : ''}<th scope="col">Total</th></tr></thead>
        <tbody>${rows.map(({ u, b }) => `<tr><th scope="row"><span class="row" style="gap:6px;flex-wrap:nowrap">${token(colorOf(room, u), 22)}${esc(nameOf(room, u))}</span></th>
          <td>${fmt(b.gems)}</td><td>${fmt(b.maps)}</td><td>${fmt(b.chests)}</td><td>${fmt(b.coins)}</td><td>${fmt(b.lanterns)}</td>${last ? `<td>${fmt(room.crownBonus?.[u])}</td>` : ''}<td><strong>${(b.total || 0) + (last ? room.crownBonus?.[u] || 0 : 0)}</strong></td></tr>`).join('')}</tbody>
      </table></div>
      <p class="small muted">${last ? `Crowns all game: ${r.seats.map((u) => `${esc(nameOf(room, u))} ${room.crowns?.[u] || 0}`).join(', ')}. Most +${CROWN_FIRST}, second +${CROWN_SECOND}.` : `Crowns carry over. So far: ${r.seats.map((u) => `${esc(nameOf(room, u))} ${room.crowns?.[u] || 0}`).join(', ')}.`}</p>
      <details class="ph-how"><summary>See every cabinet</summary><div class="stack" style="gap:12px;margin-top:10px">${r.seats.map((u) => `<div><p class="row" style="gap:6px">${token(colorOf(room, u), 20)}<strong>${esc(nameOf(room, u))}</strong></p>${cabinet(room.tableau?.[u] || [])}</div>`).join('')}</div></details>
    </main>
    <section class="card stack pop">
      <h2>Standings</h2>
      ${standings(room, true)}
      ${ctx.isHost ? `<button class="btn primary block" data-action="ph-next">${last ? 'See the winner' : `Deal round ${r.n + 1}`}</button>`
        : `<p class="banner center">${esc(nameOf(room, room.host))} ${last ? 'reveals the winner' : 'deals the next round'}.</p>`}
      ${last ? '' : `<p class="small muted center">Round ${r.n + 1} passes ${dirWord(-r.dir)}.</p>`}
    </section>
  </div>`;
}

function overScreen(ctx) {
  const { room } = ctx;
  const rows = Object.keys(room.totals || {}).map((u) => ({ u, s: room.totals[u] || 0 })).sort((a, b) => b.s - a.s);
  const top = rows[0]?.s ?? 0;
  const winners = rows.filter((x) => x.s === top);
  // Ties go to the player with more crowns.
  const most = Math.max(0, ...winners.map((w) => room.crowns?.[w.u] || 0));
  const champs = winners.length > 1 ? winners.filter((w) => (room.crowns?.[w.u] || 0) === most) : winners;
  const hist = Object.entries(room.history || {});
  return `${header(ctx, 'Game over')}
  <div class="grid-2">
    <section class="card stack pop center">
      <div class="row" style="justify-content:center">${champs.map((w) => token(colorOf(room, w.u), 72, nameOf(room, w.u))).join('')}</div>
      <h1>${champs.map((w) => esc(nameOf(room, w.u))).join(' and ')} ${champs.length > 1 ? 'win' : 'wins'}!</h1>
      ${winners.length > 1 && champs.length < winners.length ? '<p class="small muted">Tied on points, won on crowns.</p>' : ''}
      ${standings(room)}
      ${ctx.isHost ? '<button class="btn primary block" data-action="ph-again">Play again</button>' : `<p class="banner">${esc(nameOf(room, room.host))} can start another game.</p>`}
      <a class="linkish" href="#/">Back to the hub</a>
    </section>
    <section class="card stack pop">
      <h2>Best cabinet each round</h2>
      ${hist.length ? `<div class="stack" style="gap:8px">${hist.map(([n, h]) => `<div class="score-row">${token(colorOf(room, h.best), 26)}<span class="grow">Round ${esc(n)}: ${esc(nameOf(room, h.best))}</span><span class="pts">${h.pts}</span></div>`).join('')}</div>` : '<p class="muted">No rounds were finished.</p>'}
      <details class="ph-how"><summary>How cards score</summary>${rulesList()}</details>
    </section>
  </div>`;
}

export function render(ctx) {
  const s = ctx.room.status;
  if (s === 'draft') return draftScreen(ctx);
  if (s === 'scored') return scoredScreen(ctx);
  if (s === 'over') return overScreen(ctx);
  return '<p class="card">Loading…</p>';
}
