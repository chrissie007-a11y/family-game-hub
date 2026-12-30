// Customer Bingo. A bingo card that lasts a whole shift at a clothing store.
// Everyone gets a different 5 by 5 card (columns S H I F T, free middle
// square). Tap a square when it happens on the floor. First line of the
// shift scores 3, every later line 1, four corners 2, a full card 10.
//
// No referee needed. The host's Start writes a seed; each card is dealt from
// that seed and the player's id, so every phone can draw everyone's card and
// late joiners get one automatically. Marks live in rooms/<code>/done/<uid>
// as { cell: serverTime }, which each player writes for themselves (existing
// rule, nothing new to paste in Firebase). Scores, the first line and the
// floor feed are all worked out from those marks on every phone.

import { ref, set, update, remove, serverTimestamp } from 'firebase/database';
import { SQUARES, FREE } from './bingo-squares.js';
import { token } from '../data.js';
import { esc } from '../ui.js';
import './bingo.css';

export const noCardLevel = true;
export const defaultSettings = {};

const CENTER = 12;
const LETTERS = ['S', 'H', 'I', 'F', 'T'];
const LINES = [];
for (let i = 0; i < 5; i++) {
  LINES.push([0, 1, 2, 3, 4].map((j) => i * 5 + j));
  LINES.push([0, 1, 2, 3, 4].map((j) => j * 5 + i));
}
LINES.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
const CORNERS = [0, 4, 20, 24];
export const POINTS = { first: 3, line: 1, corners: 2, full: 10 };

const playersOf = (room) => Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));

/* ---------- Cards ---------- */

function hash(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
}
function rng(seed) {
  let a = hash(seed)();
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const cards = new Map();
// 25 square ids for this player (-1 is the free middle). Same on every phone.
export function cardFor(room, uid) {
  const key = `${room.bingo?.seed}|${uid}`;
  if (cards.has(key)) return cards.get(key);
  const r = rng(key);
  const ids = SQUARES.map((_, i) => i);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const card = ids.slice(0, 24);
  card.splice(CENTER, 0, -1);
  cards.set(key, card);
  return card;
}
export const label = (id) => (id < 0 ? FREE : SQUARES[id] || '');

/* ---------- Scoring (worked out from marks) ---------- */

function marksOf(room, uid) {
  const m = room.done?.[uid];
  const out = { [CENTER]: 0 };
  if (m && typeof m === 'object') for (const [k, v] of Object.entries(m)) out[k] = typeof v === 'number' ? v : 0;
  return out;
}

// Everything about one player: lines, when their first line landed, points.
function tally(room, uid) {
  const marks = marksOf(room, uid);
  const has = (c) => c in marks;
  const lines = LINES.filter((l) => l.every(has));
  const firstAt = lines.length ? Math.min(...lines.map((l) => Math.max(...l.map((c) => marks[c])))) : Infinity;
  const corners = CORNERS.every(has);
  const full = Object.keys(marks).length >= 25;
  return { uid, marks, lines, firstAt, corners, full, count: Object.keys(marks).length - 1 };
}

export function standings(room) {
  const rows = playersOf(room).map(([u, p]) => ({ p, ...tally(room, u) }));
  const withLine = rows.filter((r) => r.lines.length).sort((a, b) => a.firstAt - b.firstAt);
  const firstUid = withLine[0]?.uid || null;
  for (const r of rows) {
    r.first = r.uid === firstUid;
    r.score = (r.lines.length ? (r.first ? POINTS.first : POINTS.line) + (r.lines.length - 1) * POINTS.line : 0)
      + (r.corners ? POINTS.corners : 0) + (r.full ? POINTS.full : 0);
  }
  rows.sort((a, b) => b.score - a.score || b.count - a.count || (a.p.joinedAt || 0) - (b.p.joinedAt || 0));
  return { rows, firstUid };
}

/* ---------- Floor feed ---------- */

export function feed(room, rowsByUid) {
  const items = [];
  for (const [u, p] of playersOf(room)) {
    const card = cardFor(room, u);
    const t = rowsByUid[u];
    for (const [c, ts] of Object.entries(t.marks)) {
      if (Number(c) === CENTER || !ts) continue;
      items.push({ ts, uid: u, p, sq: card[c] });
    }
    for (const l of t.lines) {
      const ts = Math.max(...l.map((c) => t.marks[c]));
      items.push({ ts: ts + 1, uid: u, p, line: true, first: t.first && ts === t.firstAt });
    }
  }
  return items.sort((a, b) => b.ts - a.ts);
}

const clock = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/* ---------- Lobby ---------- */

export function lobbyPanel() {
  return `
    <h2>Customer Bingo</h2>
    <p class="muted">One card lasts the whole shift. Everyone gets a different 5 by 5 card of everyday moments on the floor, like "Asks for it in a medium" or "Pushes the pull door". Tap a square when it happens.</p>
    <div class="cb-points">
      <span><strong>${POINTS.first}</strong> first line of the shift</span>
      <span><strong>${POINTS.line}</strong> every other line</span>
      <span><strong>${POINTS.corners}</strong> four corners</span>
      <span><strong>${POINTS.full}</strong> full card</span>
    </div>
    <p class="small muted">Anyone who joins later gets their own card straight away. Keep this tab open, or come back to it with the same link.</p>`;
}

/* ---------- Host ---------- */

export async function start(ctx) {
  const { db, code } = ctx;
  await update(ref(db, `rooms/${code}`), {
    status: 'play', done: null, gameAt: Date.now(),
    bingo: { seed: Math.random().toString(36).slice(2, 10), startedAt: serverTimestamp() },
  });
}

export function hostTick() { /* nothing to referee */ }

/* ---------- Actions ---------- */

let lastLines = null;
let lastFirst = null;
let lastKey = '';

export async function handle(act, el, ctx) {
  const { db, room, code, uid } = ctx;
  switch (act) {
    case 'cb-mark': {
      const c = Number(el.dataset.cell);
      if (c === CENTER || room.status !== 'play') return;
      const r = ref(db, `rooms/${code}/done/${uid}/${c}`);
      if (marksOf(room, uid)[c] !== undefined) await remove(r);
      else await set(r, serverTimestamp());
      break;
    }
    case 'cb-too': {
      const c = Number(el.dataset.cell);
      if (marksOf(room, uid)[c] === undefined) await set(ref(db, `rooms/${code}/done/${uid}/${c}`), serverTimestamp());
      break;
    }
    case 'cb-close-win': ctx.ui.cbWin = null; ctx.render(); break;
    case 'cb-again':
      lastLines = null; lastFirst = null;
      await update(ref(db, `rooms/${code}`), { status: 'lobby', done: null, bingo: null });
      break;
    default: break;
  }
}

/* ---------- Screens ---------- */

function header(ctx, sub) {
  return `<div class="cb-head">
    <div class="cb-brand">${dockside}<span>Dockside Games</span></div>
    <div class="cb-head-meta"><span>${esc(ctx.room.name)}</span><span class="cb-code">${esc(ctx.code)}</span></div>
  </div>
  <div class="cb-stripe"></div>
  ${sub ? `<p class="cb-sub">${sub}</p>` : ''}`;
}

const dockside = `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="6" fill="#fff"/><path d="M3 9a6 6 0 0 1 6-6h11v17H3z" fill="#c8202f"/><path d="M20 20h17v11a6 6 0 0 1-6 6H20z" fill="#c8202f"/><path d="M20 3h11a6 6 0 0 1 6 6v11H20zM3 20h17v17H9a6 6 0 0 1-6-6z" fill="#14284b"/><rect x="3" y="3" width="34" height="34" rx="6" fill="none" stroke="#fff" stroke-width="2"/></svg>`;

function board(ctx, uid, rowsByUid, interactive) {
  const { room } = ctx;
  const card = cardFor(room, uid);
  const t = rowsByUid[uid];
  const win = new Set(t.lines.flat());
  // How many other players have marked the same square on their own card.
  const seen = new Map();
  for (const [u] of playersOf(room)) {
    if (u === uid) continue;
    const other = cardFor(room, u);
    for (const c of Object.keys(rowsByUid[u].marks)) if (Number(c) !== CENTER) seen.set(other[c], (seen.get(other[c]) || 0) + 1);
  }
  return `<div class="cb-board">
    <div class="cb-letters" aria-hidden="true">${LETTERS.map((l) => `<div>${l}</div>`).join('')}</div>
    <div class="cb-grid">${card.map((sq, i) => {
      const on = i in t.marks;
      const n = sq < 0 ? 0 : seen.get(sq) || 0;
      const cls = `cb-sq${on ? ' on' : ''}${win.has(i) ? ' win' : ''}${sq < 0 ? ' free' : ''}`;
      const inner = `${esc(label(sq))}${n ? `<span class="cb-seen" aria-label="${n} other${n === 1 ? '' : 's'} saw this">${n}</span>` : ''}`;
      return interactive && sq >= 0
        ? `<button type="button" class="${cls}" data-action="cb-mark" data-cell="${i}" aria-pressed="${on}">${inner}</button>`
        : `<div class="${cls}">${inner}</div>`;
    }).join('')}</div>
  </div>`;
}

function leaderboard(rows, uid) {
  return `<ul class="cb-lb">${rows.map((r) => `<li class="${r.uid === uid ? 'me' : ''}">
    ${token(r.p.color, 34)}
    <span class="grow"><b>${esc(r.p.name)}${r.uid === uid ? ' (you)' : ''}</b>
      <small>${r.count} of 24 · ${r.lines.length} line${r.lines.length === 1 ? '' : 's'}${r.first ? ' · first Bingo' : ''}${r.corners ? ' · corners' : ''}</small>
      <span class="cb-meter"><i style="width:${Math.round((r.count / 24) * 100)}%"></i></span></span>
    <span class="cb-pts">${r.score}</span></li>`).join('')}</ul>`;
}

function feedList(ctx, items, myCard, myMarks) {
  if (!items.length) return '<p class="muted small">Nothing yet. The first square anyone taps shows up here.</p>';
  return `<ul class="cb-feed">${items.slice(0, 40).map((f) => {
    const who = f.uid === ctx.uid ? 'You' : esc(f.p.name);
    if (f.line) return `<li class="cb-big"><time>${clock(f.ts)}</time>${who} ${f.first ? 'called the first Bingo of the shift' : 'got a line'}</li>`;
    const idx = myCard.indexOf(f.sq);
    const can = f.uid !== ctx.uid && idx >= 0 && !(idx in myMarks) && ctx.room.status === 'play';
    return `<li><time>${clock(f.ts)}</time><b>${who}</b> saw "${esc(label(f.sq).replace(/[“”]/g, ''))}"${can ? `<button type="button" class="cb-too" data-action="cb-too" data-cell="${idx}">Saw it too</button>` : ''}</li>`;
  }).join('')}</ul>`;
}

function celebrate(ctx, me, firstUid) {
  const key = `${ctx.code}|${ctx.room.bingo?.seed}`;
  if (key !== lastKey) { lastKey = key; lastLines = null; lastFirst = null; }
  // Show a Bingo! card when your own line count goes up while you watch.
  if (lastLines !== null && me.lines.length > lastLines) {
    ctx.ui.cbWin = me.first && me.lines.length === 1
      ? `First line of the shift. That's ${POINTS.first} points.`
      : `${me.lines.length === 1 ? 'You got a line' : 'Another line'}. Plus ${POINTS.line}.`;
  }
  // A quick note when someone else calls the first Bingo.
  if (lastFirst !== null && firstUid && firstUid !== lastFirst && firstUid !== ctx.uid) {
    const name = ctx.room.players?.[firstUid]?.name || 'Someone';
    setTimeout(() => ctx.toast(`${name} called the first Bingo of the shift.`), 0);
  }
  lastLines = me.lines.length;
  lastFirst = firstUid || '';
}

function playScreen(ctx) {
  const { room, uid } = ctx;
  const { rows, firstUid } = standings(room);
  const byUid = Object.fromEntries(rows.map((r) => [r.uid, r]));
  const me = byUid[uid];
  if (!me) return '<p class="card">Taking a seat…</p>';
  celebrate(ctx, me, firstUid);
  const items = feed(room, byUid);
  return `<div class="cb">
    ${header(ctx)}
    <div class="cb-layout">
      <section class="cb-main">
        <h1 class="cb-title">Customer Bingo</h1>
        <p class="cb-lede">Tap a square when it happens on the floor. Tap again to undo.</p>
        ${board(ctx, uid, byUid, true)}
      </section>
      <aside class="cb-side">
        <div class="cb-panel"><h2>On shift</h2>${leaderboard(rows, uid)}</div>
        <div class="cb-panel"><h2>Floor feed</h2>${feedList(ctx, items, cardFor(room, uid), me.marks)}</div>
      </aside>
    </div>
    ${ctx.ui.cbWin ? `<div class="cb-toast" role="dialog" aria-modal="true" aria-labelledby="cb-win-t"><div class="cb-toast-box"><h2 id="cb-win-t">Bingo!</h2><p>${esc(ctx.ui.cbWin)}</p><button type="button" class="cb-btn" data-action="cb-close-win" autofocus>Back to the floor</button></div></div>` : ''}
  </div>`;
}

function overScreen(ctx) {
  const { room, uid } = ctx;
  const { rows } = standings(room);
  const byUid = Object.fromEntries(rows.map((r) => [r.uid, r]));
  const top = rows[0]?.score ?? 0;
  const winners = top > 0 ? rows.filter((r) => r.score === top) : [];
  const hostName = room.players?.[room.host]?.name || 'The host';
  return `<div class="cb">
    ${header(ctx)}
    <div class="cb-layout">
      <section class="cb-main cb-over">
        ${winners.length ? `<div class="cb-winners">${winners.map((w) => token(w.p.color, 72, w.p.name)).join('')}</div>
        <h1 class="cb-title">${winners.map((w) => esc(w.p.name)).join(' and ')} ${winners.length > 1 ? 'win' : 'wins'} the shift</h1>`
        : '<h1 class="cb-title">Shift over</h1><p class="cb-lede">Nobody scored this time.</p>'}
        ${leaderboard(rows, uid)}
        ${ctx.isHost ? '<button type="button" class="cb-btn block" data-action="cb-again">New shift, new cards</button>' : `<p class="cb-lede">${esc(hostName)} can start a new shift.</p>`}
        <a class="linkish" href="#/">Back to the hub</a>
      </section>
      <aside class="cb-side"><h2 class="cb-card-h">Your card</h2>${byUid[uid] ? board(ctx, uid, byUid, false) : ''}</aside>
    </div>
  </div>`;
}

export function render(ctx) {
  const s = ctx.room.status;
  if (!ctx.room.bingo?.seed) return '<p class="card">Dealing cards…</p>';
  if (s === 'play') return playScreen(ctx);
  if (s === 'over') return overScreen(ctx);
  return '<p class="card">Loading…</p>';
}
