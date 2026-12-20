// Lay of the Land. An original tile-laying game in the Carcassonne style:
// take turns drawing a countryside tile, fit it onto the shared map so every
// edge matches, and you may stand one of your 7 pawns on a town, road, abbey
// or meadow of that tile. Finished towns, roads and abbeys score at once and
// send their pawns home; at the end, unfinished ones score a little and
// meadows score for the finished towns they border.
//
// Scoring: finished town 2 a tile + 2 a banner (unfinished 1 + 1). Road 1 a
// tile. Abbey 9 when surrounded (unfinished: 1 + each tile around it).
// Meadow (end only, can be turned off): 3 for each finished town it borders.
// Most pawns on a feature takes the points; ties all score in full.
//
// The host's phone is the referee, like Last Card: the bag of tiles is at
// private/<code>/bag (host only), the shared table is rooms/<code>/g, and moves
// go to private/<code>/guesses/<uid>/<id>. No database rule changes.

import { ref, update, set, get, push, onValue, off } from 'firebase/database';
import { token, colorById } from '../data.js';
import { esc, shuffle } from '../ui.js';
import {
  TILES, PAWNS, START_TILE, KIND_NAME, buildBag, key, unkey, spots, place, finalScore,
  pawnSpots, rotPoint, canPlaceAnywhere,
} from './landtiles.js';
import { DEFS_SVG, tileUse, pawn, tileCard } from './landart.js';
import './land.css';

export const defaultSettings = { meadows: true, length: 'full' };
export const noCardLevel = true;
const SHORT_TILES = 44;

const KINDS = ['town', 'road', 'abbey', 'meadow'];
const playersOf = (room) => Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const nameOf = (room, uid) => room.players?.[uid]?.name || 'Someone';
const activeOrder = (room, g) => (g.order || []).filter((u) => room.players?.[u]);
function nextFrom(order, uid) {
  if (!order.length) return uid;
  const i = Math.max(0, order.indexOf(uid));
  return order[(i + 1) % order.length];
}

// The database turns {0: 'x'} into an array; put pawns back into a plain object.
function cleanBoard(b) {
  const out = {};
  for (const [k, t] of Object.entries(b || {})) {
    const m = {};
    for (const [fi, u] of Object.entries(t.m || {})) if (u) m[fi] = u;
    out[k] = Object.keys(m).length ? { t: t.t, r: t.r || 0, m } : { t: t.t, r: t.r || 0 };
  }
  return out;
}

/* ---------- Lobby panel ---------- */

export function lobbyPanel(ctx) {
  const { room, isHost } = ctx;
  const meadows = room.settings?.meadows ?? defaultSettings.meadows;
  const length = room.settings?.length || defaultSettings.length;
  return `${DEFS_SVG}
    <h2>Lay of the Land</h2>
    <p class="muted">Draw a tile and fit it onto the shared countryside so every edge matches: road to road, town to town, meadow to meadow. Then stand one of your ${PAWNS} pawns on its town, road, abbey or meadow. Finish a town, road or abbey to score it and get your pawn back. Most pawns on a feature takes the points.</p>
    <div class="lt-legend">${tileCard('F', 0, 54)}${tileCard('J', 1, 54)}${tileCard('A', 0, 54)}${tileCard('L', 2, 54)}</div>
    <details class="lt-rules"><summary>How scoring works</summary>
      <ul>
        <li><strong>Town:</strong> finished, 2 points a tile and 2 a blue banner. Unfinished at the end, 1 and 1.</li>
        <li><strong>Road:</strong> 1 point a tile, finished or not.</li>
        <li><strong>Abbey:</strong> 9 points once all 8 tiles around it are filled. At the end, 1 plus 1 for each tile around it.</li>
        ${meadows ? '<li><strong>Meadow:</strong> pawns stay until the end, then score 3 for every finished town the meadow touches.</li>' : ''}
        <li>Can't stand on a town, road or meadow that already has a pawn, but two can join up later. Ties for most pawns all score.</li>
      </ul></details>
    ${isHost ? `
    <div class="stack" style="gap:8px"><strong>Game length</strong>
      <div class="row" style="gap:6px">${[['full', 'Full · 72 tiles'], ['short', `Quick · ${SHORT_TILES + 1} tiles`]].map(([v, l]) => `<button type="button" class="chip" data-action="lt-length" data-v="${v}" aria-pressed="${v === length}" style="padding:6px 14px">${l}</button>`).join('')}</div></div>
    <div class="row" style="justify-content:space-between;gap:10px">
      <div><strong>Meadows</strong><p class="small muted">${meadows ? 'On: pawns can lie in meadows and score for the finished towns nearby at the end.' : 'Off: simpler game. Pawns go on towns, roads and abbeys only.'}</p></div>
      <button class="btn small" data-action="lt-meadows">${meadows ? 'Turn off' : 'Turn on'}</button>
    </div>`
    : `<p><strong>${length === 'short' ? 'Quick game' : 'Full game'}.</strong> Meadows are ${meadows ? 'on' : 'off'}.</p>`}`;
}

/* ---------- Host: setting up and refereeing ---------- */

function drawPlayable(bag, board, log) {
  // A tile that fits nowhere is set aside and another is drawn.
  while (bag.length) {
    const t = bag.pop();
    if (canPlaceAnywhere(board, t)) return t;
    log.push({ text: 'A tile that fit nowhere was set aside.' });
  }
  return null;
}

export async function start(ctx) {
  const { db, room, code } = ctx;
  const order = shuffle(playersOf(room).map(([u]) => u));
  let bag = shuffle(buildBag());
  if ((room.settings?.length || defaultSettings.length) === 'short') bag = bag.slice(0, SHORT_TILES);
  const board = { [key(0, 0)]: { t: START_TILE, r: 0 } };
  const log = [{ text: `${nameOf(room, order[0])} goes first.` }];
  const tile = drawPlayable(bag, board, log);
  const zero = () => Object.fromEntries(order.map((u) => [u, 0]));
  const g = {
    rid: Date.now().toString(36), order, turn: order[0], tile, left: bag.length, board,
    score: zero(), pawns: Object.fromEntries(order.map((u) => [u, PAWNS])),
    kinds: Object.fromEntries(order.map((u) => [u, { town: 0, road: 0, abbey: 0, meadow: 0 }])),
    last: null, seq: 1, log,
  };
  await set(ref(db, `private/${code}`), { bag });
  await update(ref(db, `rooms/${code}`), { status: 'play', g });
}

let inbox = { key: '', unsub: null, latest: null, running: false, again: false, ctx: null, seen: new Set() };
function watchInbox(ctx) {
  const k = `${ctx.code}/${ctx.uid}`;
  if (inbox.key === k) { inbox.ctx = ctx; return; }
  stopInbox();
  inbox.ctx = ctx;
  const r = ref(ctx.db, `private/${ctx.code}/guesses`);
  const cb = onValue(r, (snap) => { inbox.latest = snap.val() || {}; drain(); }, () => {});
  inbox.key = k;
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

async function applyMove(ctx, m) {
  const { db, code } = ctx;
  const [roomSnap, bagSnap] = await Promise.all([get(ref(db, `rooms/${code}`)), get(ref(db, `private/${code}/bag`))]);
  const room = roomSnap.val();
  const changes = { [`private/${code}/guesses/${m.uid}/${m.id}`]: null };
  if (!room || room.status !== 'play' || !room.g || m.rid !== room.g.rid) { await update(ref(db), changes); return; }
  const res = referee(room, bagSnap.val() || [], m);
  if (res) {
    changes[`rooms/${code}/g`] = res.g;
    changes[`private/${code}/bag`] = res.bag;
    if (res.status) changes[`rooms/${code}/status`] = res.status;
  }
  await update(ref(db), changes);
}

// Pure: the table, the bag and one move in; the new table and bag out (or null).
export function referee(room, bagIn, m) {
  const g = structuredClone(room.g);
  g.board = cleanBoard(g.board);
  const bag = [...bagIn];
  const order = activeOrder(room, g);
  const opts = { meadows: room.settings?.meadows ?? defaultSettings.meadows };
  const log = [];
  const who = nameOf(room, m.uid);

  if (m.type === 'place') {
    if (g.turn !== m.uid || !g.tile) return null;
    const fi = m.fi == null || m.fi === '' ? null : Number(m.fi);
    const res = place(g.board, g.tile, Number(m.x), Number(m.y), Number(m.r) % 4, fi, m.uid, { pawnsLeft: g.pawns?.[m.uid] || 0, meadows: opts.meadows });
    if (!res) return null;
    g.board = res.board;
    if (fi != null) g.pawns[m.uid] -= 1;
    for (const [u, n] of Object.entries(res.returned)) g.pawns[u] = (g.pawns[u] || 0) + n;
    let line = `${who} placed a tile`;
    if (fi != null) line += ` and stood a pawn on the ${KIND_NAME[TILES[g.tile].feats[fi].k].toLowerCase()}`;
    log.push({ text: `${line}.`, uid: m.uid });
    for (const e of res.events) {
      for (const u of e.win) {
        g.score[u] = (g.score[u] || 0) + e.pts;
        g.kinds[u] = g.kinds[u] || { town: 0, road: 0, abbey: 0, meadow: 0 };
        g.kinds[u][e.k] += e.pts;
      }
      const names = e.win.map((u) => nameOf(room, u)).join(' and ');
      log.push({ text: e.win.length ? `${names} finished ${e.k === 'abbey' ? 'an abbey' : `a ${e.size}-tile ${e.k}`}: +${e.pts}.` : `A ${e.k} was finished with nobody on it.`, pts: e.pts, uids: e.win });
    }
    g.last = { key: key(Number(m.x), Number(m.y)), uid: m.uid };
    g.turn = nextFrom(order, m.uid);
  } else if (m.type === 'skipturn') {
    // Host only: move past someone who has gone away. Their tile goes back in the bag.
    if (m.uid !== room.host || room.players?.[g.turn]?.online !== false) return null;
    if (g.tile) bag.splice(Math.floor(Math.random() * (bag.length + 1)), 0, g.tile);
    log.push({ text: `${nameOf(room, g.turn)} is away, so their turn was skipped.` });
    g.turn = nextFrom(order, g.turn);
  } else return null;

  if (!room.players?.[g.turn] && order.length) g.turn = nextFrom(order, g.turn);
  g.tile = drawPlayable(bag, g.board, log);
  g.left = bag.length;
  let status = null;
  if (!g.tile) {
    const fin = finalScore(g.board, opts);
    g.final = {};
    for (const line of fin.lines) {
      for (const u of line.win) {
        g.score[u] = (g.score[u] || 0) + line.pts;
        g.kinds[u] = g.kinds[u] || { town: 0, road: 0, abbey: 0, meadow: 0 };
        g.kinds[u][line.k] += line.pts;
        g.final[u] = (g.final[u] || 0) + line.pts;
      }
    }
    log.push({ text: 'The last tile is down. Unfinished features and meadows have been scored.' });
    status = 'over';
  }
  g.seq = (g.seq || 0) + 1;
  g.log = [...(g.log || []), ...log].slice(-6);
  return { g, bag, status };
}

export function hostTick(ctx) {
  if (ctx.room.status === 'play') watchInbox(ctx);
}

/* ---------- Board view: pan and zoom ---------- */

// The view is kept here, not in the room, so each phone looks where it likes.
// cx, cy: center in tile units. w: how many tiles fit across.
let view = { rid: '', cx: 0.5, cy: 0.5, w: 5, user: false };

function bounds(board) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const k of Object.keys(board)) { const [x, y] = unkey(k); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0: x0 - 1, y0: y0 - 1, x1: x1 + 2, y1: y1 + 2 };
}
function fitView(board) {
  const b = bounds(board);
  view.cx = (b.x0 + b.x1) / 2;
  view.cy = (b.y0 + b.y1) / 2;
  view.w = Math.max(4.2, Math.min(16, Math.max(b.x1 - b.x0, (b.y1 - b.y0) * 0.9)));
}
const viewBox = () => {
  const h = view.w * 1.1;
  return `${(view.cx - view.w / 2) * 100} ${(view.cy - h / 2) * 100} ${view.w * 100} ${h * 100}`;
};
function applyView() {
  const svg = document.getElementById('lt-board');
  if (svg) svg.setAttribute('viewBox', viewBox());
}
function zoomBy(f, ax, ay) {
  const nw = Math.max(2.4, Math.min(24, view.w * f));
  if (ax != null) { view.cx = ax + (view.cx - ax) * (nw / view.w); view.cy = ay + (view.cy - ay) * (nw / view.w); }
  view.w = nw;
  view.user = true;
  applyView();
}

// Drag to pan, pinch or wheel to zoom, tap to pick. Taps are read on pointer up
// so a drag never places a tile by mistake.
let latest = null;
const ptrs = new Map();
let gesture = null;
function svgPoint(svg, clientX, clientY) {
  const r = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  const s = Math.min(r.width / vb.width, r.height / vb.height);
  const ox = r.left + (r.width - vb.width * s) / 2;
  const oy = r.top + (r.height - vb.height * s) / 2;
  return { x: (vb.x + (clientX - ox) / s) / 100, y: (vb.y + (clientY - oy) / s) / 100, s };
}
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (e) => {
    const svg = e.target.closest?.('#lt-board');
    if (!svg) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) gesture = { moved: false, x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy, target: e.target.closest('[data-lt]') };
    else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      gesture = { pinch: true, d: Math.hypot(a.x - b.x, a.y - b.y), w: view.w, moved: true };
    }
  });
  document.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId) || !gesture) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const svg = document.getElementById('lt-board');
    if (!svg) return;
    if (gesture.pinch && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > 10) { view.w = Math.max(2.4, Math.min(24, gesture.w * gesture.d / d)); view.user = true; applyView(); }
      return;
    }
    const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
    if (!gesture.moved && Math.hypot(dx, dy) < 9) return;
    gesture.moved = true;
    const s = svgPoint(svg, 0, 0).s / 100;
    view.cx = gesture.cx - dx / (s * 100);
    view.cy = gesture.cy - dy / (s * 100);
    view.user = true;
    applyView();
  });
  const end = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    const gst = gesture;
    if (ptrs.size === 0) gesture = null;
    if (e.type === 'pointerup' && gst && !gst.moved && !gst.pinch && gst.target && latest) {
      handle(gst.target.dataset.lt, gst.target, latest);
    }
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  document.addEventListener('wheel', (e) => {
    const svg = e.target.closest?.('#lt-board');
    if (!svg) return;
    e.preventDefault();
    const p = svgPoint(svg, e.clientX, e.clientY);
    zoomBy(e.deltaY > 0 ? 1.12 : 1 / 1.12, p.x, p.y);
  }, { passive: false });
  // Keyboard: Enter on a focused spot or pawn choice.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target.closest?.('[data-lt]');
    if (el && latest) { e.preventDefault(); handle(el.dataset.lt, el, latest); }
  });
}

/* ---------- Player actions ---------- */

const isBusy = (ctx) => {
  const b = ctx.ui.ltBusy;
  return !!b && b.seq === ctx.room.g?.seq && Date.now() - b.at < 6000;
};

function myPick(ctx) {
  const p = ctx.ui.ltPick;
  const g = ctx.room.g;
  return p && p.seq === g.seq && p.rid === g.rid ? p : null;
}

export async function handle(act, el, ctx) {
  const { db, room, code } = ctx;
  const g = room.g;
  switch (act) {
    case 'lt-length': await update(ref(db, `rooms/${code}/settings`), { length: el.dataset.v }); return;
    case 'lt-meadows': await update(ref(db, `rooms/${code}/settings`), { meadows: !(room.settings?.meadows ?? defaultSettings.meadows) }); return;
    case 'lt-again':
      await set(ref(db, `private/${code}`), null);
      await update(ref(db, `rooms/${code}`), { status: 'lobby', g: null });
      return;
    case 'lt-zoomin': zoomBy(1 / 1.3); return;
    case 'lt-zoomout': zoomBy(1.3); return;
    case 'lt-fit': view.user = false; fitView(cleanBoard(g.board)); applyView(); return;
    default: break;
  }
  if (!g || room.status !== 'play') return;
  const mine = g.turn === ctx.uid;
  switch (act) {
    case 'lt-spot': {
      if (!mine || isBusy(ctx)) return;
      const x = Number(el.dataset.x), y = Number(el.dataset.y);
      const rs = JSON.parse(el.dataset.rs || '[]');
      const cur = myPick(ctx);
      if (cur && cur.x === x && cur.y === y) { handle('lt-rotate', null, ctx); return; }
      ctx.ui.ltPick = { x, y, r: rs.includes(ctx.ui.ltRot) ? ctx.ui.ltRot : rs[0], rs, fi: null, seq: g.seq, rid: g.rid };
      ctx.render();
      return;
    }
    case 'lt-rotate': {
      const p = myPick(ctx);
      if (!p) { ctx.ui.ltRot = ((ctx.ui.ltRot || 0) + 1) % 4; ctx.render(); return; }
      const i = p.rs.indexOf(p.r);
      p.r = p.rs[(i + 1) % p.rs.length];
      ctx.ui.ltRot = p.r;
      p.fi = null;
      ctx.render();
      return;
    }
    case 'lt-pawn': {
      const p = myPick(ctx);
      if (!p) return;
      const fi = Number(el.dataset.fi);
      p.fi = p.fi === fi ? null : fi;
      ctx.render();
      return;
    }
    case 'lt-pawnchip': {
      const p = myPick(ctx);
      if (!p) return;
      p.fi = Number(el.dataset.ltFi);
      ctx.render();
      return;
    }
    case 'lt-nopawn': { const p = myPick(ctx); if (p) { p.fi = null; ctx.render(); } return; }
    case 'lt-cancel': ctx.ui.ltPick = null; ctx.render(); return;
    case 'lt-place': {
      const p = myPick(ctx);
      if (!p || !mine || isBusy(ctx)) return;
      ctx.ui.ltBusy = { seq: g.seq, at: Date.now() };
      ctx.render();
      set(push(ref(db, `private/${code}/guesses/${ctx.uid}`)), { type: 'place', x: p.x, y: p.y, r: p.r, fi: p.fi ?? '', rid: g.rid, t: Date.now() })
        .catch(() => { ctx.ui.ltBusy = null; ctx.toast("That move didn't go through. Try again."); ctx.render(); });
      return;
    }
    case 'lt-skipturn':
      set(push(ref(db, `private/${code}/guesses/${ctx.uid}`)), { type: 'skipturn', rid: g.rid, t: Date.now() }).catch(() => {});
      return;
    default: break;
  }
}

/* ---------- Screens ---------- */

function header(ctx, sub) {
  const { room } = ctx;
  return `<div class="row" style="justify-content:space-between;margin-bottom:12px">
    <div><p class="small muted">${esc(room.name)} · Lay of the Land</p><p style="font-weight:800">${sub}</p></div>
    <span class="badge">Code ${esc(ctx.code)}</span>
  </div>`;
}

function scoreStrip(ctx) {
  const { room, uid } = ctx;
  const g = room.g;
  return `<div class="lt-players" role="list" aria-label="Players, in turn order">${activeOrder(room, g).map((u) => {
    const p = room.players[u];
    const left = g.pawns?.[u] ?? 0;
    return `<div role="listitem" class="lt-player${g.turn === u && room.status === 'play' ? ' turn' : ''}${p.online === false ? ' away' : ''}">
      ${token(p.color, 30)}
      <div class="lt-ptxt"><span class="name">${esc(p.name)}</span>
        <span class="lt-pawns" aria-label="${left} pawns left">${Array.from({ length: PAWNS }, (_, i) => `<i class="${i < left ? 'on' : ''}" style="--c:${colorById(p.color).hex}"></i>`).join('')}</span></div>
      <span class="lt-score">${g.score?.[u] || 0}</span>
    </div>`;
  }).join('')}</div>`;
}

function boardSvg(ctx, board, interactive) {
  const { room, uid } = ctx;
  const g = room.g;
  const mine = interactive && g.turn === uid && room.status === 'play';
  const pick = mine ? myPick(ctx) : null;
  const meadows = room.settings?.meadows ?? defaultSettings.meadows;
  if (view.rid !== g.rid) { view = { rid: g.rid, cx: 0.5, cy: 0.5, w: 5, user: false }; }
  // Keep the whole map in view as it grows, unless the player has moved it.
  if (!view.user) fitView(pick ? { ...board, [key(pick.x, pick.y)]: 1 } : board);

  let tiles = '';
  let pawns = '';
  for (const [k, t] of Object.entries(board)) {
    const [x, y] = unkey(k);
    tiles += tileUse(t.t, x, y, t.r);
    for (const [fi, u] of Object.entries(t.m || {})) {
      const a = rotPoint(TILES[t.t].feats[fi].a, t.r);
      const col = room.players?.[u]?.color || g.colors?.[u] || 'white';
      const lying = TILES[t.t].feats[fi].k === 'meadow';
      pawns += pawn(col, x * 100 + a[0], y * 100 + a[1] - 4, 30, lying ? 'data-lying="1"' : '');
    }
  }
  let last = '';
  if (g.last?.key && board[g.last.key]) {
    const [x, y] = unkey(g.last.key);
    const c = colorById(room.players?.[g.last.uid]?.color || 'white').hex;
    last = `<rect class="lt-last" x="${x * 100 + 2}" y="${y * 100 + 2}" width="96" height="96" rx="4" fill="none" stroke="${c}" stroke-width="5"/>`;
  }

  let marks = '';
  if (mine && g.tile && !isBusy(ctx)) {
    for (const s of spots(board, g.tile)) {
      const on = pick && pick.x === s.x && pick.y === s.y;
      if (on) continue;
      marks += `<rect class="lt-spot" data-lt="lt-spot" data-x="${s.x}" data-y="${s.y}" data-rs="${esc(JSON.stringify(s.rs))}" tabindex="0" role="button" aria-label="Place here" x="${s.x * 100 + 4}" y="${s.y * 100 + 4}" width="92" height="92" rx="8"/>`;
    }
  }
  let ghost = '';
  if (pick) {
    const k = key(pick.x, pick.y);
    const tmp = { ...board, [k]: { t: g.tile, r: pick.r } };
    const free = pawnSpots(tmp, k);
    const canPawn = (g.pawns?.[uid] || 0) > 0;
    const feats = TILES[g.tile].feats;
    ghost = `<g class="lt-ghost">${tileUse(g.tile, pick.x, pick.y, pick.r, `data-lt="lt-rotate" data-x="${pick.x}" data-y="${pick.y}"`)}
      <rect x="${pick.x * 100 + 1.5}" y="${pick.y * 100 + 1.5}" width="97" height="97" rx="3" fill="none" stroke="#0e8a84" stroke-width="3" stroke-dasharray="8 5" pointer-events="none"/>
      ${canPawn ? feats.map((f, fi) => {
        if (!free[fi] || (f.k === 'meadow' && !meadows)) return '';
        const a = rotPoint(f.a, pick.r);
        const cx = pick.x * 100 + a[0], cy = pick.y * 100 + a[1];
        if (pick.fi === fi) return `<g data-lt="lt-pawn" data-fi="${fi}" role="button" aria-label="Remove pawn">${pawn(room.players[uid].color, cx, cy - 4, 32)}</g>`;
        return `<g class="lt-anchor" data-lt="lt-pawn" data-fi="${fi}" tabindex="0" role="button" aria-label="Pawn on the ${KIND_NAME[f.k]}"><circle cx="${cx}" cy="${cy}" r="13" fill="transparent"/><circle cx="${cx}" cy="${cy}" r="7.5"/></g>`;
      }).join('') : ''}
    </g>`;
  }
  return `<svg id="lt-board" class="lt-board" viewBox="${viewBox()}" preserveAspectRatio="xMidYMid meet" role="application" aria-label="The countryside map">
    ${tiles}${last}${marks}${pawns}${ghost}
  </svg>`;
}

function mapControls() {
  return `<div class="lt-mapctl">
    <button type="button" class="lt-mapbtn" data-action="lt-zoomin" aria-label="Zoom in">+</button>
    <button type="button" class="lt-mapbtn" data-action="lt-zoomout" aria-label="Zoom out">−</button>
    <button type="button" class="lt-mapbtn small" data-action="lt-fit" aria-label="Show the whole map">Fit</button>
  </div>`;
}

function myPanel(ctx) {
  const { room, uid } = ctx;
  const g = room.g;
  const mine = g.turn === uid;
  const dealtIn = (g.order || []).includes(uid);
  const pick = mine ? myPick(ctx) : null;
  const busy = isBusy(ctx);
  const meadows = room.settings?.meadows ?? defaultSettings.meadows;
  const r = pick ? pick.r : (ctx.ui.ltRot || 0);
  const tp = g.tile ? `<button type="button" class="lt-current" data-action="lt-rotate" aria-label="This turn's tile. Tap to turn it.">${tileCard(g.tile, r, 92)}<span class="lt-turnhint" aria-hidden="true">↻</span></button>` : '';
  let body = '';
  if (!dealtIn) body = '<p class="muted">You joined mid-game, so you are watching this one. You can play the next game.</p>';
  else if (!mine) {
    const p = room.players?.[g.turn];
    body = `<p class="lt-status">${p ? token(p.color, 22) : ''} ${esc(nameOf(room, g.turn))} is placing this tile.</p>
      <p class="small muted">You have ${g.pawns?.[uid] ?? 0} pawn${g.pawns?.[uid] === 1 ? '' : 's'} left.</p>`;
  } else if (busy) body = '<p class="lt-status you">Placing…</p>';
  else if (!pick) body = '<p class="lt-status you">Your turn. Tap a glowing square on the map to place your tile.</p><p class="small muted">Tap it again to turn it. Only turns that fit are offered.</p>';
  else {
    const k = key(pick.x, pick.y);
    const free = pawnSpots({ ...cleanBoard(g.board), [k]: { t: g.tile, r: pick.r } }, k);
    const left = g.pawns?.[uid] || 0;
    const feats = TILES[g.tile].feats;
    const choices = feats.map((f, fi) => ({ f, fi })).filter(({ f, fi }) => free[fi] && (f.k !== 'meadow' || meadows));
    body = `<p class="lt-status you">${pick.rs.length > 1 ? `Tap the tile to turn it (${pick.rs.length} ways fit).` : 'Only one way fits here.'}</p>
      <div class="stack" style="gap:6px"><strong class="small">Stand a pawn? <span class="muted">(${left} left)</span></strong>
      ${left ? `<div class="lt-chips">
        <button type="button" class="chip" data-action="lt-nopawn" aria-pressed="${pick.fi == null}">No pawn</button>
        ${choices.map(({ f, fi }) => `<button type="button" class="chip" data-lt-fi="${fi}" data-action="lt-pawnchip" aria-pressed="${pick.fi === fi}">${KIND_NAME[f.k]}${choices.filter((c) => c.f.k === f.k).length > 1 ? ` ${choices.filter((c) => c.f.k === f.k).indexOf(choices.find((c) => c.fi === fi)) + 1}` : ''}</button>`).join('')}
      </div>` : '<p class="small muted">All your pawns are out. Finish something to get them back.</p>'}</div>
      <div class="lt-actions">
        <button class="btn" data-action="lt-cancel">Move</button>
        <button class="btn primary big" data-action="lt-place">Place tile${pick.fi != null ? ` + pawn on ${KIND_NAME[feats[pick.fi].k].toLowerCase()}` : ''}</button>
      </div>`;
  }
  const away = room.players?.[g.turn]?.online === false;
  return `<section class="card lt-panel${mine ? ' my-turn' : ''}">
    <div class="lt-panel-top">${tp}<div class="stack grow" style="gap:6px">${body}</div></div>
    ${ctx.isHost && away && !mine ? `<button class="btn small" data-action="lt-skipturn">${esc(nameOf(room, g.turn))} is away · skip their turn</button>` : ''}
  </section>`;
}

function logList(g) {
  const log = (g.log || []).slice(-4).reverse();
  return `<ul class="lt-log" aria-live="polite">${log.map((l, i) => `<li${i ? ' class="old"' : ''}>${esc(l.text)}</li>`).join('')}</ul>`;
}

function playScreen(ctx) {
  const { room, uid } = ctx;
  const g = room.g;
  const board = cleanBoard(g.board);
  // Gentle nudge when it becomes your turn.
  if (g.turn === uid && ctx.ui.ltTurnSeen !== g.seq) {
    ctx.ui.ltTurnSeen = g.seq;
    if (ctx.ui.ltWasOther) { try { navigator.vibrate?.(60); } catch { /* fine */ } }
  }
  ctx.ui.ltWasOther = g.turn !== uid;
  const sub = `${g.left} tile${g.left === 1 ? '' : 's'} left in the bag`;
  return `${DEFS_SVG}${header(ctx, sub)}
  <main class="lt-room">
    ${scoreStrip(ctx)}
    <div class="lt-mapwrap">${boardSvg(ctx, board, true)}${mapControls()}</div>
    ${myPanel(ctx)}
    ${logList(g)}
  </main>`;
}

function overScreen(ctx) {
  const { room } = ctx;
  const g = room.g;
  const rows = activeOrder(room, g).map((u) => ({ u, p: room.players[u], s: g.score?.[u] || 0, k: g.kinds?.[u] || {} })).sort((a, b) => b.s - a.s);
  const top = rows[0]?.s ?? 0;
  const winners = rows.filter((r) => r.s === top);
  return `${DEFS_SVG}${header(ctx, 'Game over')}
  <div class="grid-2 lt-over">
    <section class="card stack pop center">
      <div class="row" style="justify-content:center">${winners.map((w) => token(w.p.color, 56, w.p.name)).join('')}</div>
      <h1>${winners.map((w) => esc(w.p.name)).join(' and ')} ${winners.length > 1 ? 'win' : 'wins'}!</h1>
      <div class="scoreboard">${rows.map((r, i) => `<div class="score-row ${i === 0 ? 'first' : ''}">${token(r.p.color, 32)}<span class="grow">${esc(r.p.name)}
        <span class="small muted lt-kinds">${KINDS.filter((k) => r.k[k]).map((k) => `${KIND_NAME[k]}s ${r.k[k]}`).join(' · ') || 'no points'}</span></span><span class="pts">${r.s}</span></div>`).join('')}</div>
      <p class="small muted">End-of-game points (unfinished features${room.settings?.meadows === false ? '' : ' and meadows'}) are included.</p>
      ${ctx.isHost ? '<button class="btn primary block" data-action="lt-again">Play again</button>' : `<p class="banner">${esc(nameOf(room, room.host))} can start another game.</p>`}
      <a class="linkish" href="#/">Back to the hub</a>
    </section>
    <section class="card stack pop">
      <h2>The finished map</h2>
      <div class="lt-mapwrap done">${boardSvg(ctx, cleanBoard(g.board), false)}${mapControls()}</div>
    </section>
  </div>`;
}

export function render(ctx) {
  latest = ctx;
  if (!ctx.isHost && inbox.unsub) stopInbox();
  const s = ctx.room.status;
  if (!ctx.room.g) return '<p class="card">Loading…</p>';
  if (s === 'play') return playScreen(ctx);
  if (s === 'over') return overScreen(ctx);
  return '<p class="card">Loading…</p>';
}
