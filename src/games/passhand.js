// Spin & Snag (was Pass the Hand; id is still 'passhand'). A drafting game in
// three rounds, played with themed objects on a little animated table: treats
// on a conveyor belt, clothes on a rack or treasure on a lazy susan.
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
  ROUNDS, MAX_SEATS, handSizeFor, buildDeck, scoreCabinet, crownBonus, KIND_ORDER, CROWN_FIRST, CROWN_SECOND,
  GEM_SET, MAP_PAIR, CHEST_OPEN, CHEST_LOCKED, SPARE_KEY,
} from './passhand-cards.js';
import {
  THEMES, THEME_ORDER, DEFAULT_THEME, themeOf, art, cardName, shortName,
} from './passhand-themes.js';
import { scene } from './passhand-scene.js';
import { token } from '../data.js';
import { esc, shuffle } from '../ui.js';

export const defaultSettings = { deck: 'family', theme: DEFAULT_THEME };
export const noCardLevel = true; // no words on the cards, so no Family / Grown-ups picker

const playersOf = (room) => Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const nameOf = (room, uid) => room.players?.[uid]?.name || 'Someone';
const colorOf = (room, uid) => room.players?.[uid]?.color || 'white';
const newRid = (n, t) => `${n}-${t}-${Date.now().toString(36)}`;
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

const th = (T, col, c) => `<th scope="col" title="${T.cols[col]}"><span class="ph-th">${art(T, c)}</span><span class="ph-th-label">${T.cols[col]}</span></th>`;

export function card(T, c, { size = '' } = {}) {
  const rule = T.rules[c.k] || '';
  return `<div class="ph-card t-${T.id} k-${c.k} ${size}" role="img" aria-label="${esc(cardName(T, c))}${size === 'mini' ? '' : `. ${esc(rule)}`}">
    <span class="ph-glyph" aria-hidden="true">${art(T, c)}</span>
    <span class="ph-name">${esc(size === 'mini' ? shortName(T, c) : cardName(T, c))}</span>
    ${size === 'mini' ? '' : `<span class="ph-rule">${esc(rule)}</span>`}
  </div>`;
}

// A cabinet (tray, closet) grouped by kind, as small cards. The newest card pops in.
function cabinet(T, cards = [], { fresh = null, size = 'mini' } = {}) {
  if (!cards.length) return '<p class="small muted">Nothing yet.</p>';
  const sorted = [...cards].sort((a, b) => KIND_ORDER.indexOf(a.k) - KIND_ORDER.indexOf(b.k) || String(a.v).localeCompare(String(b.v)));
  return `<div class="ph-cabinet">${sorted.map((c) => {
    const html = card(T, c, { size });
    return fresh && c.id === fresh.id ? html.replace('class="ph-card ', `style="--late:${fresh.late}ms" class="ph-card fresh `) : html;
  }).join('')}</div>`;
}

function rulesList(T) {
  const sample = { gem: { k: 'gem', v: 'teal' }, map: { k: 'map', v: 'W' }, chest: { k: 'chest' }, coin: { k: 'coin', v: 2 }, lantern: { k: 'lantern' }, mirror: { k: 'mirror' }, crown: { k: 'crown' } };
  return `<ul class="ph-rules t-${T.id}">${Object.entries(T.long).map(([k, [title, text]]) => `<li><span class="ph-dot">${art(T, sample[k])}</span><span><strong>${esc(title)}.</strong> ${esc(text)}</span></li>`).join('')}</ul>`;
}

function themePicker(ctx) {
  const cur = themeOf(ctx.room).id;
  const show = { sweets: [{ k: 'gem', v: 'ruby' }, { k: 'map', v: 'E' }, { k: 'crown' }], closet: [{ k: 'gem', v: 'teal' }, { k: 'chest' }, { k: 'map', v: 'E' }], pets: [{ k: 'gem', v: 'ruby' }, { k: 'map', v: 'E' }, { k: 'chest' }], garden: [{ k: 'gem', v: 'violet' }, { k: 'lantern' }, { k: 'key' }], treasure: [{ k: 'gem', v: 'teal' }, { k: 'chest' }, { k: 'crown' }] };
  return `<div class="ph-themes" role="group" aria-label="Theme">${THEME_ORDER.map((id) => {
    const T = THEMES[id];
    const inner = `<span class="ph-theme-art">${show[id].map((c) => `<span>${art(T, c)}</span>`).join('')}</span>
      <span class="ph-theme-name">${esc(T.name)}</span><span class="ph-theme-blurb">${esc(T.blurb)}</span>`;
    return ctx.isHost
      ? `<button type="button" class="ph-theme t-${id}" data-action="ph-theme" data-theme="${id}" aria-pressed="${cur === id}">${inner}</button>`
      : `<div class="ph-theme t-${id}" aria-current="${cur === id}">${inner}</div>`;
  }).join('')}</div>`;
}

/* ---------- Lobby panel ---------- */

export function lobbyPanel(ctx) {
  const n = Object.keys(ctx.room.players || {}).length;
  const T = themeOf(ctx.room);
  return `
    <h2>Spin &amp; Snag</h2>
    <p class="muted">Three rounds of quick, sneaky choices. A little table spins around to you with a pile of ${T.items}. Snag one for your ${T.pile}, then it spins the rest on to the next player while theirs spins to you. Keep going until everything is gone.</p>
    <p class="muted">Build combos, and keep an eye on what your neighbors collect: everything you pass is something they might snag.</p>
    <div class="stack" style="gap:8px"><strong>Theme${ctx.isHost ? '' : `: ${esc(T.name)}`}</strong>${themePicker(ctx)}</div>
    <details class="ph-how"><summary>How ${esc(T.items)} score</summary>${rulesList(T)}</details>
    <p class="small muted">${n >= 2 ? `${Math.min(n, MAX_SEATS)} players: ${handSizeFor(Math.min(n, MAX_SEATS))} ${T.items} each round.` : '2 to 10 players.'} Same scoring in every theme.</p>`;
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
    history: null, sheets: null,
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
    // Every round's cards are kept, so the last screen can show where each point came from.
    [`sheets/${r.n}`]: tableau,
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
    case 'ph-theme':
      if (THEMES[el.dataset.theme]) await update(ref(db, `rooms/${code}/settings`), { theme: el.dataset.theme });
      break;
    case 'ph-select': ctx.ui.phSel = { rid: room.round.rid, id: el.dataset.card, t: Date.now() }; ctx.render(); break;
    case 'ph-keep': {
      const rid = room.round.rid;
      const id = ctx.ui.phSel?.rid === rid ? ctx.ui.phSel.id : null;
      const c = (hand.data?.cards || []).find((x) => x.id === id);
      if (!c || hand.data?.rid !== rid) { ctx.toast(`Tap one of the ${themeOf(room).items} first.`); return; }
      ctx.ui.phKept = { rid, card: c, t: Date.now() };
      ctx.render();
      try {
        await set(ref(db, `private/${code}/plays/${uid}`), { rid, text: c.id });
        await set(ref(db, `rooms/${code}/done/${uid}`), true);
      } catch (e) {
        console.error(e);
        ctx.ui.phKept = null;
        ctx.toast("Couldn't snag that. Try again.");
      }
      break;
    }
    case 'ph-undo': {
      ctx.ui.phKept = null;
      await set(ref(db, `rooms/${code}/done/${uid}`), null);
      break;
    }
    case 'ph-force':
      if (confirm('Snag something at random for anyone who hasn\'t chosen, and spin the table now?')) {
        busy.delete(`turn-${room.round.rid}`);
        once(`turn-${room.round.rid}`, () => resolveTurn(ctx, true));
      }
      break;
    case 'ph-who': ctx.ui.phWho = el.dataset.who; ctx.render(); break;
    case 'ph-next': nextRound(ctx); break;
    case 'ph-again':
      await remove(ref(db, `private/${code}`));
      await update(ref(db, `rooms/${code}`), {
        status: 'lobby', round: null, done: null, tableau: null, breakdown: null, totals: null, crowns: null, crownBonus: null, history: null, sheets: null, autoPicked: null,
      });
      break;
    default: break;
  }
}

/* ---------- Screens ---------- */

function header(ctx, sub) {
  const { room } = ctx;
  const r = room.round || {};
  const T = themeOf(room);
  return `<div class="row" style="justify-content:space-between;margin-bottom:12px">
    <div><p class="small muted">${esc(room.name)} · Spin &amp; Snag · ${esc(T.name)}</p><p style="font-weight:800">${sub || `Round ${r.n} of ${ROUNDS} · spins ${dirWord(r.dir)}`}</p></div>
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
  const turns = r.size - 1; // the last one is automatic
  return `<span class="ph-dots" aria-label="Snag ${r.turn} of ${turns}">${Array.from({ length: turns }, (_, i) => `<i class="${i + 1 < r.turn ? 'on' : i + 1 === r.turn ? 'now' : ''}"></i>`).join('')}</span>`;
}

function otherCabinets(ctx) {
  const { room, uid } = ctx;
  const T = themeOf(room);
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
    const status = room.status === 'draft' ? (done[u] ? '<span class="ph-ready">Snagged</span>' : `<span class="ph-thinking">${away ? 'Away' : 'Choosing'}</span>`) : '';
    return `<div class="ph-other">
      <div class="row" style="justify-content:space-between;gap:8px">
        <span class="row" style="gap:8px">${token(colorOf(room, u), 26)}<strong>${esc(nameOf(room, u))}</strong>${tag ? `<span class="ph-tag">${tag}</span>` : ''}</span>
        <span class="row" style="gap:8px">${status}<span class="small muted">${s.total} this round · ${(room.crowns?.[u] || 0) + s.crowns} ${esc(T.cols.crowns.toLowerCase())}</span></span>
      </div>
      ${cabinet(T, cards)}
    </div>`;
  }).join('')}</div>`;
}

function myScoreLine(T, cards, crownsBefore) {
  const s = scoreCabinet(cards);
  const c = T.cols;
  const bits = [
    s.gems && `${c.gems.toLowerCase()} ${s.gems}`, s.maps && `${c.maps.toLowerCase()} ${s.maps}`,
    s.chests && `${c.chests.toLowerCase()} ${s.chests > 0 ? s.chests : `−${Math.abs(s.chests)}`}`,
    s.coins && `${c.coins.toLowerCase()} ${s.coins}`, s.lanterns && `${c.lanterns.toLowerCase()} ${s.lanterns}`,
  ].filter(Boolean);
  const warn = s.locked ? ` <span class="ph-warn">${esc(T.lockedWarn(s.locked))}</span>` : '';
  return `<p class="ph-score"><span class="ph-big">${s.total}</span> <span class="muted small">this round${bits.length ? ` (${bits.join(', ')})` : ''} · ${crownsBefore + s.crowns} ${esc(c.crowns.toLowerCase())} all game</span>${warn}</p>`;
}

// When each new hand first showed up on this phone, so its arrival animation
// keeps going smoothly across live redraws instead of restarting.
let arrived = { rid: '', t: 0 };
const ARRIVE_MS = 2600;

function draftScreen(ctx) {
  const { room, uid } = ctx;
  const T = themeOf(room);
  const r = room.round;
  const seated = r.seats.includes(uid);
  const nb = neighbors(r, uid);
  const mine = room.tableau?.[uid] || [];
  const tools = ctx.isHost ? (() => {
    const waiting = r.seats.filter((u) => !room.done?.[u]);
    const awayWaiting = waiting.filter((u) => !room.players?.[u]?.online);
    if (!waiting.length) return '';
    return `<div class="row" style="justify-content:center;gap:8px;margin-top:4px"><button class="btn small" data-action="ph-force">${awayWaiting.length ? 'Snag for players who are away' : 'Snag for anyone still choosing'}</button></div>`;
  })() : '';

  if (!seated) {
    return `${header(ctx)}
    <div class="grid-2">
      <main class="card stack pop"><h2>You're watching this round</h2><p class="muted">You'll get a seat at the table when the next round starts.</p>${tools}</main>
      <section class="card stack pop"><h2>Around the table</h2>${otherCabinets(ctx)}</section>
    </div>`;
  }

  const now = Date.now();
  const h = watchHand(ctx);
  const fresh = h && h.rid === r.rid;
  if (fresh && arrived.rid !== h.rid) arrived = { rid: h.rid, t: now };
  const arriveLate = fresh ? now - arrived.t : 0;
  const kept = ctx.ui.phKept?.rid === r.rid ? ctx.ui.phKept : null;
  const chose = !!(room.done?.[uid] || kept);
  const sel = ctx.ui.phSel?.rid === r.rid ? ctx.ui.phSel : null;
  const cards = fresh ? h.cards || [] : [];
  const selCard = cards.find((c) => c.id === sel?.id);
  const auto = room.autoPicked?.[uid];
  const waitingOn = r.seats.filter((u) => u !== uid && !room.done?.[u]).map((u) => nameOf(room, u));

  const stage = scene({
    T, cards, fresh, chose,
    selId: chose ? null : sel?.id, selLate: sel ? now - (sel.t || 0) : 9999,
    keptId: chose ? (kept?.card.id || null) : null, keptLate: kept ? now - (kept.t || 0) : 9999,
    arriveLate: arriveLate < ARRIVE_MS ? arriveLate : null,
    from: nameOf(room, nb.from), to: nameOf(room, nb.to), dir: r.dir, now,
  });

  let detail;
  if (!fresh) detail = '';
  else if (chose) {
    const k = kept?.card;
    detail = `<div class="ph-detail kept">${k ? card(T, k) : ''}
      <div class="stack" style="gap:6px"><strong>Snagged${k ? `: ${esc(cardName(T, k))}` : ''}!</strong>
      <span class="muted small">${waitingOn.length ? `Waiting on ${esc(waitingOn.join(', '))}. ` : ''}Then the ${esc(T.sceneName)} spins your leftovers to ${esc(nameOf(room, nb.to))}, and ${esc(nameOf(room, nb.from))}'s come to you.</span>
      <button class="linkish" data-action="ph-undo" style="align-self:flex-start">Change my mind</button></div></div>`;
  } else if (selCard) {
    detail = `<div class="ph-detail">${card(T, selCard)}
      <div class="stack" style="gap:10px;flex:1"><span class="muted small">The rest spin ${dirWord(r.dir)} to <strong>${esc(nameOf(room, nb.to))}</strong>.</span>
      <button class="btn primary block" data-action="ph-keep">Snag the ${esc(cardName(T, selCard).toLowerCase())}</button></div></div>`;
  } else {
    detail = `<div class="ph-detail empty"><p class="muted small">Tap something ${esc(T.where)} to take a closer look, then snag it.</p>
      <button class="btn primary block" disabled>Pick one to snag</button></div>`;
  }

  const last = mine[mine.length - 1];
  const freshCab = last && fresh && arriveLate < 1800 && r.turn > 1 ? { id: last.id, late: -Math.max(0, arriveLate - 500) } : null;

  return `${header(ctx)}
  <div class="grid-2 ph-grid">
    <main class="card stack pop">
      <div class="row" style="justify-content:space-between"><h2>${chose ? 'Snagged!' : 'Your turn to snag'}</h2>${progressDots(r)}</div>
      ${auto ? '<p class="banner small">You were away, so something was snagged for you last turn.</p>' : ''}
      ${stage}
      ${detail}
      ${tools}
      <div class="ph-mine">
        <div class="row" style="justify-content:space-between"><h3>Your ${esc(T.pile)}</h3><details class="ph-how inline"><summary>Scoring</summary>${rulesList(T)}</details></div>
        ${myScoreLine(T, mine, room.crowns?.[uid] || 0)}
        ${cabinet(T, mine, { fresh: freshCab })}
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

/* ---------- Where the points came from ---------- */

const signed = (v) => (v < 0 ? `−${Math.abs(v)}` : `${v}`);

// The cards everyone finished a round with. Older tables only kept the last round.
export function sheetOf(room, n) {
  return room.sheets?.[n] || (room.round?.n === n && room.status !== 'draft' ? room.tableau : null) || null;
}

// Each player's points by round, plus the crown bonus. null = that round wasn't kept.
export function finalRows(room) {
  return Object.keys(room.totals || {}).map((u) => ({
    u, s: room.totals[u] || 0, bonus: room.crownBonus?.[u] || 0, crowns: room.crowns?.[u] || 0,
    rounds: Array.from({ length: ROUNDS }, (_, i) => { const sheet = sheetOf(room, i + 1); return sheet ? scoreCabinet(sheet[u] || []).total : null; }),
  })).sort((a, b) => b.s - a.s || b.crowns - a.crowns);
}

// One line per kind of card, saying how it scored.
function pointLines(T, cards) {
  const s = scoreCabinet(cards);
  const has = (...ks) => cards.some((c) => ks.includes(c.k));
  const key = T.names.key.toLowerCase();
  const lines = [];
  if (s.gemSets.length) lines.push([{ k: 'gem', v: 'teal' }, T.cols.gems, s.gemSets.map((n, i) => `${i ? 'set' : 'Set'} of ${n} = ${GEM_SET[n]}`).join(', '), s.gems]);
  if (has('map') || s.mapPairs) {
    lines.push([{ k: 'map', v: 'W' }, T.cols.maps, [s.mapPairs && `${s.mapPairs} ${s.mapPairs === 1 ? 'pair' : 'pairs'} × ${MAP_PAIR}`, s.loneHalves && `${s.loneHalves} without a match`].filter(Boolean).join(', '), s.maps]);
  }
  if (has('chest', 'key')) {
    lines.push([{ k: 'chest' }, T.cols.chests, [s.opened && `${s.opened} with a ${key} × ${CHEST_OPEN}`, s.locked && `${s.locked} without a ${key} × ${signed(CHEST_LOCKED)}`, s.spareKeys && `${s.spareKeys} spare ${key} × ${SPARE_KEY}`].filter(Boolean).join(', '), s.chests]);
  }
  if (has('coin')) lines.push([{ k: 'coin', v: 2 }, T.cols.coins, cards.filter((c) => c.k === 'coin').map((c) => c.v).join(' + '), s.coins]);
  if (has('lantern')) lines.push([{ k: 'lantern' }, T.cols.lanterns, `${cards.filter((c) => c.k === 'lantern').length} × ${s.lanternEach} other ${s.lanternEach === 1 ? 'kind' : 'kinds'}`, s.lanterns]);
  if (s.crowns) lines.push([{ k: 'crown' }, T.cols.crowns, `${s.crowns} saved for the end`, null]);
  const wild = s.wild.length ? `<p class="small muted">${esc(T.names.mirror)} counted as: ${s.wild.map((c) => esc(cardName(T, c).toLowerCase())).join(', ')}.</p>` : '';
  return `<ul class="ph-lines t-${T.id}">${lines.map(([c, label, how, pts]) => `<li><span class="ph-dot">${art(T, c)}</span><span class="grow"><strong>${esc(label)}</strong><small>${esc(how)}</small></span><b>${pts == null ? '·' : signed(pts)}</b></li>`).join('')}</ul>${wild}`;
}

// Why a player did or didn't get the crown bonus.
function bonusReason(T, room, u) {
  const mine = room.crowns?.[u] || 0;
  const word = T.cols.crowns.toLowerCase();
  if (!mine) return `No ${word} all game`;
  const all = Object.values(room.crowns || {});
  const ahead = [...new Set(all.filter((c) => c > mine))].length;
  const same = all.filter((c) => c === mine).length;
  const firstTied = all.filter((c) => c === Math.max(...all)).length > 1;
  const have = `${mine} ${word} all game`;
  if (ahead === 0) return same > 1 ? `${have}, tied for the most. ${same} players split ${CROWN_FIRST} + ${CROWN_SECOND}, rounded down` : `${have}, the most`;
  if (ahead === 1 && !firstTied) return same > 1 ? `${have}, tied for second. ${same} players split ${CROWN_SECOND}, rounded down` : `${have}, second most`;
  return `${have}, not enough for a bonus`;
}

// Pick a player, see how every point was worked out. Starts on your own.
function pointsCard(ctx, rounds, final) {
  const { room, uid } = ctx;
  const T = themeOf(room);
  const people = final ? finalRows(room).map((x) => x.u) : room.round.seats;
  const who = people.includes(ctx.ui.phWho) ? ctx.ui.phWho : people.includes(uid) ? uid : people[0];
  const kept = rounds.filter((n) => sheetOf(room, n));
  if (!who || !kept.length) return '';
  const row = finalRows(room).find((x) => x.u === who);
  return `<h2>How the points add up</h2>
    <div class="ph-who" role="group" aria-label="Show points for">${people.map((u) => `<button type="button" class="chip" data-action="ph-who" data-who="${esc(u)}" aria-pressed="${u === who}">${token(colorOf(room, u), 26)}${esc(nameOf(room, u))}</button>`).join('')}</div>
    ${kept.map((n) => {
    const cards = sheetOf(room, n)[who] || [];
    return `<section class="ph-sheet"><h3><span>Round ${n}</span><b>${signed(scoreCabinet(cards).total)}</b></h3>
      ${cards.length ? `${cabinet(T, cards)}${pointLines(T, cards)}` : '<p class="small muted">Wasn\'t playing this round.</p>'}</section>`;
  }).join('')}
    ${final || room.crownBonus ? `<section class="ph-sheet"><h3><span>${esc(T.cols.crowns)} bonus</span><b>${row.bonus ? `+${row.bonus}` : 0}</b></h3><p class="small muted">${esc(bonusReason(T, room, who))}.</p></section>` : ''}
    ${final ? `<p class="ph-sum"><span>Final points</span><b>${signed(row.s)}</b></p>` : ''}`;
}

function finalTable(room, T) {
  const cell = (v) => (v == null ? '–' : signed(v));
  const rows = finalRows(room);
  return `<div class="ph-table-wrap"><table class="ph-table ph-final t-${T.id}"><caption>Final points</caption>
    <thead><tr><th scope="col">Player</th>${rows[0]?.rounds.map((_, i) => `<th scope="col"><abbr title="Round ${i + 1}">R${i + 1}</abbr></th>`).join('') || ''}<th scope="col" title="${esc(T.cols.crowns)} bonus"><span class="ph-th">${art(T, { k: 'crown' })}</span><span class="ph-th-label">Bonus</span></th><th scope="col">Total</th></tr></thead>
    <tbody>${rows.map((x) => `<tr class="${x.s === rows[0].s ? 'first' : ''}"><th scope="row"><span class="row" style="gap:6px;flex-wrap:nowrap">${token(colorOf(room, x.u), 24)}<span class="ph-nm">${esc(nameOf(room, x.u))}</span></span></th>${x.rounds.map((v) => `<td>${cell(v)}</td>`).join('')}<td>${x.bonus ? `+${x.bonus}` : 0}</td><td><strong>${signed(x.s)}</strong></td></tr>`).join('')}</tbody></table></div>`;
}

function scoredScreen(ctx) {
  const { room } = ctx;
  const T = themeOf(room);
  const r = room.round;
  const last = r.n >= ROUNDS;
  const rows = r.seats.map((u) => ({ u, b: room.breakdown?.[u] || {} })).sort((a, b) => (b.b.total || 0) - (a.b.total || 0));
  const fmt = (v) => (v ? (v < 0 ? `−${Math.abs(v)}` : v) : '·');
  const crownWord = T.cols.crowns.toLowerCase();
  return `${header(ctx, `Round ${r.n} of ${ROUNDS} · scores`)}
  <div class="grid-2">
    <main class="card stack pop">
      <h2>Round ${r.n}: every ${esc(T.pile)}</h2>
      <div class="ph-table-wrap"><table class="ph-table t-${T.id}">
        <thead><tr><th scope="col">Player</th>${th(T, 'gems', { k: 'gem', v: 'teal' })}${th(T, 'maps', { k: 'map', v: 'W' })}${th(T, 'chests', { k: 'chest' })}${th(T, 'coins', { k: 'coin', v: 2 })}${th(T, 'lanterns', { k: 'lantern' })}${last ? th(T, 'crowns', { k: 'crown' }) : ''}<th scope="col">Total</th></tr></thead>
        <tbody>${rows.map(({ u, b }) => `<tr><th scope="row"><span class="row" style="gap:6px;flex-wrap:nowrap">${token(colorOf(room, u), 22)}<span class="ph-nm">${esc(nameOf(room, u))}</span></span></th>
          <td>${fmt(b.gems)}</td><td>${fmt(b.maps)}</td><td>${fmt(b.chests)}</td><td>${fmt(b.coins)}</td><td>${fmt(b.lanterns)}</td>${last ? `<td>${fmt(room.crownBonus?.[u])}</td>` : ''}<td><strong>${(b.total || 0) + (last ? room.crownBonus?.[u] || 0 : 0)}</strong></td></tr>`).join('')}</tbody>
      </table></div>
      <p class="small muted">${last ? `${esc(T.cols.crowns)} all game: ${r.seats.map((u) => `${esc(nameOf(room, u))} ${room.crowns?.[u] || 0}`).join(', ')}. Most +${CROWN_FIRST}, second +${CROWN_SECOND}.` : `${esc(T.cols.crowns)} carry over. So far: ${r.seats.map((u) => `${esc(nameOf(room, u))} ${room.crowns?.[u] || 0}`).join(', ')}.`}</p>
      <div class="ph-points stack">${pointsCard(ctx, [r.n], false)}</div>
    </main>
    <section class="card stack pop">
      <h2>Standings</h2>
      ${standings(room, true)}
      ${ctx.isHost ? `<button class="btn primary block" data-action="ph-next">${last ? 'See the winner' : `Spin up round ${r.n + 1}`}</button>`
        : `<p class="banner center">${esc(nameOf(room, room.host))} ${last ? 'reveals the winner' : 'starts the next round'}.</p>`}
      ${last ? '' : `<p class="small muted center">Round ${r.n + 1} spins ${dirWord(-r.dir)}. ${esc(crownWord[0].toUpperCase() + crownWord.slice(1))} stay with you.</p>`}
    </section>
  </div>`;
}

function overScreen(ctx) {
  const { room } = ctx;
  const T = themeOf(room);
  const rows = Object.keys(room.totals || {}).map((u) => ({ u, s: room.totals[u] || 0 })).sort((a, b) => b.s - a.s);
  const top = rows[0]?.s ?? 0;
  const winners = rows.filter((x) => x.s === top);
  // Ties go to the player with more crowns (cupcakes, sunglasses).
  const most = Math.max(0, ...winners.map((w) => room.crowns?.[w.u] || 0));
  const champs = winners.length > 1 ? winners.filter((w) => (room.crowns?.[w.u] || 0) === most) : winners;
  const hist = Object.entries(room.history || {}).filter(([, h]) => h);
  return `${header(ctx, 'Game over')}
  <div class="grid-2">
    <section class="card stack pop center">
      <div class="row" style="justify-content:center">${champs.map((w) => token(colorOf(room, w.u), 72, nameOf(room, w.u))).join('')}</div>
      <h1>${champs.map((w) => esc(nameOf(room, w.u))).join(' and ')} ${champs.length > 1 ? 'win' : 'wins'}!</h1>
      ${winners.length > 1 && champs.length < winners.length ? `<p class="small muted">Tied on points, won on ${esc(T.cols.crowns.toLowerCase())}.</p>` : ''}
      ${sheetOf(room, ROUNDS) ? finalTable(room, T) : standings(room)}
      ${ctx.isHost ? '<button class="btn primary block" data-action="ph-again">Play again</button>' : `<p class="banner">${esc(nameOf(room, room.host))} can start another game.</p>`}
      <a class="linkish" href="#/">Back to the hub</a>
    </section>
    <div class="stack" style="gap:16px">
    ${sheetOf(room, ROUNDS) ? `<section class="card stack pop">${pointsCard(ctx, [1, 2, 3], true)}</section>` : ''}
    <section class="card stack pop">
      <h2>Best ${esc(T.pile)} each round</h2>
      ${hist.length ? `<div class="stack" style="gap:8px">${hist.map(([n, h]) => `<div class="score-row">${token(colorOf(room, h.best), 26)}<span class="grow">Round ${esc(n)}: ${esc(nameOf(room, h.best))}</span><span class="pts">${h.pts}</span></div>`).join('')}</div>` : '<p class="muted">No rounds were finished.</p>'}
      <details class="ph-how"><summary>How ${esc(T.items)} score</summary>${rulesList(T)}</details>
    </section>
    </div>
  </div>`;
}

export function render(ctx) {
  const s = ctx.room.status;
  if (s === 'draft') return draftScreen(ctx);
  if (s === 'scored') return scoredScreen(ctx);
  if (s === 'over') return overScreen(ctx);
  return '<p class="card">Loading…</p>';
}
