// Rush Hour. A co-op shift on the floor of Dockside, a preppy clothing store.
// Customer tickets drop in, each asking for one to four pieces (piece, color,
// size). Every phone runs one or more racks (Tops, Bottoms, Outerwear,
// Accessories), so people shout to each other for the rest. A ticket sells
// when every piece is pulled; quick service earns a tip; customers who wait
// too long walk out. The whole team chases one sales number in a short shift.
//
// The host's phone is the referee. It owns rooms/<code>/rh (tickets, racks,
// totals) and spawns and expires tickets. Players send each pull to their own
// inbox at rooms/<code>/buzz/<uid>/<pushId>: that path is already writable by
// each player under the current database rules (Don't Say It uses it for its
// buzzer), so this game needs no rules change. The host matches each pull to
// a ticket and deletes it from the inbox.

import './rushhour.css';
import { ref, update, push, set, onValue } from 'firebase/database';
import { token } from '../data.js';
import { esc } from '../ui.js';
import { SECTIONS, SEC, ITEM, COL, COLORS, icon, label } from './dockside-catalog.js';

export const defaultSettings = { deck: 'family', seconds: 120 };
export const noCardLevel = true; // no card levels in this game

const INBOX = 'buzz';
const MAX_OPEN = 6;
const WRONG_LOCK = 1200;
const STAR_NAMES = ['Rough shift', 'Floor associate', 'Top seller', 'Store legend'];
const STAR_LINES = ['The store survived. Barely. Run it back.', 'Solid shift. The district manager nods.', 'Big numbers. Somebody order pizza.', 'Record day. Frame the receipt.'];

const NAMES = ['Brooke', 'Marcus', 'Priya', 'Dale', 'Sofia', 'Trent', 'Mrs. Abernathy', 'Jules', 'Coach Ray', 'Ines', 'Wes', 'Nadia', 'Grant', 'Kiki', 'Dr. Patel', 'Lou', 'Harper', 'Benji', 'Tamsin', 'Omar'];
const QUIPS = ['prom in two hours', 'Hamptons weekend', 'gift for the boyfriend', "for 'the boys'", 'lost a bet', 'interview Monday', 'yacht week, allegedly', 'first date tonight', '"just browsing"', 'matching with the dog', 'returning it tomorrow', 'needs it gift wrapped', 'on lunch break', 'double parked', 'wedding in Newport', 'has a coupon', 'saw it on TikTok', 'golf with the boss'];

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);
const money = (n) => '$' + Math.round(n || 0).toLocaleString('en-US');
const playersOf = (room) => Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const nameOf = (room, uid) => room.players?.[uid]?.name || 'Someone';

/* ---------- Server clock, so every phone shows the same timer ---------- */

let offset = 0;
let offsetWatched = false;
function now(db) {
  if (!offsetWatched) { offsetWatched = true; onValue(ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; }); }
  return Date.now() + offset;
}

let ticker = null;
function keepTicking(ctx, on) {
  if (on && !ticker) ticker = setInterval(() => ctx.render(), 300);
  if (!on && ticker) { clearInterval(ticker); ticker = null; }
}

/* ---------- Pace: the shift is tuned for 4 people, scaled for others ---------- */

function pace(n) {
  const f = [0.5, 0.5, 0.7, 0.85, 1, 1.1][Math.min(n, 5)] || 1.2;
  const r100 = (x) => Math.round(x / 100) * 100;
  return {
    f,
    goals: [3000, 4500, 5800].map((g) => r100(g * f)),
    patience: (items) => (20 + 12 * (1 - f) + items * (5 + 4 * (1 - f))) * 1000,
  };
}

// Racks split across the people on the floor (online players first).
function splitRacks(uids) {
  const racks = {};
  uids.forEach((u) => { racks[u] = []; });
  if (!uids.length) return racks;
  SECTIONS.forEach((s, i) => { racks[uids[i % uids.length]].push(s.id); });
  // More people than racks: the extras double up on a rack.
  uids.slice(SECTIONS.length).forEach((u, i) => { racks[u].push(SECTIONS[i % SECTIONS.length].id); });
  return racks;
}

/* ---------- Lobby ---------- */

export function lobbyPanel(ctx) {
  const { room, isHost } = ctx;
  const secs = room.settings?.seconds || defaultSettings.seconds;
  const n = Object.keys(room.players || {}).length;
  const racks = splitRacks(playersOf(room).map(([u]) => u));
  return `
    <div class="rh-brand"><span>Dockside</span><em>Staff room games</em></div>
    <h2 class="rh-title">Rush Hour</h2>
    <p class="muted">Customers pour in with tickets like "navy polo, M". Your phone shows only your racks, so tap the piece, then the size, and shout to the others for the rest. Quick service earns tips. Wrong pulls freeze your rack for a second. Everyone chases one sales number.</p>
    <div class="stack" style="gap:6px"><strong>Who runs what</strong>
      <ul class="rh-split">${playersOf(room).map(([u, p]) => `<li>${token(p.color, 22)}<span>${esc(p.name)}</span><em>${racks[u].map((s) => SEC[s].name).join(', ')}</em></li>`).join('')}</ul>
      <p class="small muted">${n < 4 ? 'With fewer people, everyone runs more racks and customers come a little slower.' : 'One rack each. The last 30 seconds is the rush.'}</p>
    </div>
    ${isHost ? `<div class="stack" style="gap:8px"><strong>Shift length</strong>
      <div class="row">${[[90, '1:30'], [120, '2:00'], [180, '3:00']].map(([s, l]) => `<button type="button" class="chip" data-action="rh-secs" data-n="${s}" aria-pressed="${s === secs}" style="padding:6px 16px">${l}</button>`).join('')}</div></div>`
    : `<p><strong>${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} shift.</strong></p>`}`;
}

/* ---------- Host: referee ---------- */

export async function start(ctx) {
  const { db, room, code } = ctx;
  const players = playersOf(room);
  const online = players.filter(([, p]) => p.online !== false).map(([u]) => u);
  const uids = online.length ? online : players.map(([u]) => u);
  const secs = room.settings?.seconds || defaultSettings.seconds;
  const p = pace(uids.length);
  const t0 = now(db) + 3500; // count-in
  seen.clear();
  await update(ref(db, `rooms/${code}`), {
    status: 'play', gameAt: Date.now(), [INBOX]: null,
    rh: {
      startAt: t0, endsAt: t0 + secs * 1000, secs, nextAt: t0 + 1200, seq: 0,
      n: uids.length, goals: p.goals, racks: splitRacks(uids),
      sales: 0, served: 0, lost: 0, tips: 0, stats: null, tickets: null, last: null,
    },
  });
}

function makeTicket(rh, t) {
  const rushAt = rh.endsAt - Math.min(30000, rh.secs * 250);
  const rush = t >= rushAt;
  const prog = (t - rh.startAt) / (rh.endsAt - rh.startAt);
  const w = rush ? [0.15, 0.45, 0.3, 0.1] : prog < 0.25 ? [0.55, 0.35, 0.1, 0] : [0.3, 0.45, 0.2, 0.05];
  let r = Math.random(); let n = 1;
  for (let i = 0; i < 4; i++) { r -= w[i]; if (r <= 0) { n = i + 1; break; } }
  const items = [];
  while (items.length < n) {
    const sec = pick(SECTIONS); const it = pick(sec.items);
    if (items.some((x) => x.item === it.id)) continue;
    items.push({ sec: sec.id, item: it.id, color: pick(COLORS).id, size: it.sizes ? pick(it.sizes) : '', done: '' });
  }
  return { id: rh.seq + 1, name: pick(NAMES), quip: pick(QUIPS), items, born: t, patience: Math.round(pace(rh.n).patience(n)) };
}

function gapAfter(rh, t) {
  const rushAt = rh.endsAt - Math.min(30000, rh.secs * 250);
  const prog = Math.min(1, (t - rh.startAt) / Math.max(1, rushAt - rh.startAt));
  const g = t >= rushAt ? 1.9 : 6 - prog * 3;
  return (g / pace(rh.n).f) * rnd(0.8, 1.2) * 1000;
}

// Give any rack whose people all left to the online player with the fewest.
function fixRacks(room, rh) {
  const online = playersOf(room).filter(([, p]) => p.online !== false).map(([u]) => u);
  if (!online.length) return null;
  const racks = {};
  for (const u of online) racks[u] = [...(rh.racks?.[u] || [])];
  let changed = Object.keys(rh.racks || {}).some((u) => !racks[u]) || online.some((u) => !rh.racks?.[u]);
  for (const s of SECTIONS) {
    if (online.some((u) => racks[u].includes(s.id))) continue;
    const u = [...online].sort((a, b) => racks[a].length - racks[b].length)[0];
    racks[u].push(s.id); changed = true;
  }
  // Someone new with nothing to do shares the busiest person's first rack.
  for (const u of online) {
    if (racks[u].length) continue;
    const busiest = [...online].sort((a, b) => racks[b].length - racks[a].length)[0];
    racks[u].push(racks[busiest][0]); changed = true;
  }
  return changed ? racks : null;
}

const seen = new Set(); // pulls already counted, while their delete is in flight
let hostBusy = false;
let hostAgain = false;
let lastRackFix = 0;

// The newest ctx the hub gave us. Database writes update the hub's room
// right away, so after each step this already holds the new state.
let latest = null;

async function hostLoop() {
  if (hostBusy) { hostAgain = true; return; }
  hostBusy = true;
  try {
    do { hostAgain = false; await hostStep(latest); } while (hostAgain);
  } catch (e) { console.error(e); }
  hostBusy = false;
}

async function hostStep(ctx) {
  const { db, room, code } = ctx;
  const rh = room?.rh;
  if (!rh || room.status !== 'play' || !ctx.isHost) return;
  const t = now(db);
  const up = {};
  const tickets = Object.fromEntries(Object.entries(rh.tickets || {}).map(([k, v]) => [k, structuredClone(v)]));
  const stats = structuredClone(rh.stats || {});
  let { sales = 0, served = 0, lost = 0, tips = 0, seq = 0 } = rh;
  let last = null;
  const touched = new Set();
  const open = () => Object.values(tickets).filter((x) => x && !x.gone).sort((a, b) => a.id - b.id);

  // 1. Pulls from every phone, oldest first.
  const pulls = [];
  for (const [uid, box] of Object.entries(room[INBOX] || {})) {
    if (!box || typeof box !== 'object') continue;
    for (const [k, p] of Object.entries(box)) {
      up[`${INBOX}/${uid}/${k}`] = null;
      if (seen.has(k) || !p) continue;
      seen.add(k); pulls.push({ uid, ...p });
    }
  }
  pulls.sort((a, b) => (a.t || 0) - (b.t || 0));
  for (const p of pulls) {
    if (t < rh.startAt || t >= rh.endsAt) continue;
    const match = (x) => !x.done && x.item === p.item && x.color === p.color && (x.size || '') === (p.size || '');
    let tk = tickets[p.tk] && !tickets[p.tk].gone && tickets[p.tk].items?.[p.ix] && match(tickets[p.tk].items[p.ix]) ? tickets[p.tk] : null;
    let ix = tk ? p.ix : -1;
    if (!tk) for (const c of open()) { const i = c.items.findIndex(match); if (i >= 0) { tk = c; ix = i; break; } }
    if (!tk) continue; // someone beat them to it
    tk.items[ix].done = p.uid;
    touched.add(tk.id);
    const st = stats[p.uid] || (stats[p.uid] = { pulls: 0, sales: 0, tips: 0 });
    st.pulls++;
    if (tk.items.every((x) => x.done)) {
      const base = tk.items.reduce((s, x) => s + ITEM[x.item].price, 0);
      const tip = (t - tk.born) < tk.patience / 2 ? Math.round(base * 0.15) : 0;
      sales += base + tip; tips += tip; served++;
      for (const x of tk.items) { const s2 = stats[x.done] || (stats[x.done] = { pulls: 0, sales: 0, tips: 0 }); s2.sales += ITEM[x.item].price; }
      st.tips += tip;
      tk.gone = 'sold';
      last = { kind: 'sold', at: t, text: tip ? `${tk.name} paid ${money(base)} + ${money(tip)} tip` : `${tk.name} paid ${money(base)}` };
    }
  }

  // 2. Customers who waited too long.
  for (const c of open()) {
    if (t - c.born >= c.patience) { c.gone = 'lost'; lost++; touched.add(c.id); last = { kind: 'lost', at: t, text: `${c.name} walked out` }; }
  }

  // 3. New customers.
  if (t >= rh.nextAt && t < rh.endsAt) {
    if (open().length < MAX_OPEN) {
      const c = makeTicket({ ...rh, seq }, t);
      seq = c.id; tickets[c.id] = c; touched.add(c.id);
    }
    up['rh/nextAt'] = t + gapAfter(rh, t);
  }

  for (const id of touched) up[`rh/tickets/${id}`] = tickets[id].gone ? null : tickets[id];
  if (touched.size || pulls.length) Object.assign(up, { 'rh/sales': sales, 'rh/served': served, 'rh/lost': lost, 'rh/tips': tips, 'rh/seq': seq, 'rh/stats': stats });
  if (last) up['rh/last'] = last;

  // 4. Racks of people who left.
  if (t - lastRackFix > 2000) {
    lastRackFix = t;
    const racks = fixRacks(room, rh);
    if (racks) up['rh/racks'] = racks;
  }

  // 5. Closing time.
  if (t >= rh.endsAt) { up.status = 'over'; up['rh/tickets'] = null; }

  if (Object.keys(up).length) await update(ref(db, `rooms/${code}`), up);
}

export function hostTick(ctx) {
  latest = ctx;
  if (ctx.room.status === 'play') hostLoop();
}

/* ---------- Player actions ---------- */

// Sale, walk-out and wrong-pull messages show in the score bar at the top,
// never as a pop-up, so they can't cover the size buttons.
const local = { flash: null, pending: new Set(), lockUntil: 0, lastEvent: 0, pick: null, tab: null, gameAt: 0 };

function needs(rh, sec, item, color) {
  let n = 0;
  for (const c of Object.values(rh.tickets || {})) for (const [i, x] of (c.items || []).entries()) {
    if (!x.done && !local.pending.has(`${c.id}:${i}`) && x.sec === sec && x.item === item && x.color === color) n++;
  }
  return n;
}

async function pull(ctx, item, color, size) {
  const { db, room, code, uid } = ctx;
  local.pick = null;
  const rh = room.rh;
  const list = Object.values(rh.tickets || {}).sort((a, b) => a.id - b.id);
  let hit = null;
  for (const c of list) {
    const i = (c.items || []).findIndex((x, j) => !x.done && !local.pending.has(`${c.id}:${j}`) && x.item === item && x.color === color && (x.size || '') === (size || ''));
    if (i >= 0) { hit = { tk: c.id, ix: i }; break; }
  }
  if (!hit) {
    local.lockUntil = Date.now() + WRONG_LOCK;
    try { navigator.vibrate?.(120); } catch { /* not supported */ }
    local.flash = { text: 'Nobody asked for that. Back on the shelf.', kind: 'bad', at: Date.now() };
    ctx.render();
    setTimeout(() => ctx.render(), WRONG_LOCK + 50);
    return;
  }
  local.pending.add(`${hit.tk}:${hit.ix}`);
  try { navigator.vibrate?.(20); } catch { /* not supported */ }
  ctx.render();
  await set(push(ref(db, `rooms/${code}/${INBOX}/${uid}`)), { item, color, size: size || '', tk: hit.tk, ix: hit.ix, t: now(db) });
}

export async function handle(act, el, ctx) {
  const { db, room, code } = ctx;
  switch (act) {
    case 'rh-secs': await update(ref(db, `rooms/${code}/settings`), { seconds: Number(el.dataset.n) }); break;
    case 'rh-tab': local.tab = el.dataset.sec; local.pick = null; ctx.render(); break;
    case 'rh-tile': {
      if (Date.now() < local.lockUntil || room.status !== 'play') return;
      const it = ITEM[el.dataset.item];
      if (!it.sizes) { pull(ctx, el.dataset.item, el.dataset.color, ''); return; }
      local.pick = { item: el.dataset.item, color: el.dataset.color };
      ctx.render();
      break;
    }
    case 'rh-size': if (local.pick) pull(ctx, local.pick.item, local.pick.color, el.dataset.size); break;
    case 'rh-cancel': local.pick = null; ctx.render(); break;
    case 'rh-again': if (ctx.isHost) start(ctx); break;
    case 'rh-lobby': if (ctx.isHost) await update(ref(db, `rooms/${code}`), { status: 'lobby', rh: null, [INBOX]: null }); break;
    default: break;
  }
}

// The screen redraws several times a second, which can swap a button out
// between finger down and finger up and lose the tap. So rack taps are
// read on pointer down and fired on pointer up (if the finger didn't drag).
let press = null;
const fire = (d) => { if (latest) handle(d.rh, { dataset: d }, latest); };
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest?.('[data-rh]');
  press = b ? { d: { ...b.dataset }, x: e.clientX, y: e.clientY, at: Date.now() } : null;
}, true);
document.addEventListener('pointerup', (e) => {
  const p = press; press = null;
  if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 14 && Date.now() - p.at < 900) fire(p.d);
}, true);
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-rh]');
  if (b && e.detail === 0) fire({ ...b.dataset }); // keyboard
}, true);

/* ---------- Screens ---------- */

const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function ticketCard(rh, c, t, mine) {
  const left = Math.max(0, 1 - (t - c.born) / c.patience);
  return `<article class="rh-tk">
    <div class="rh-tkhead"><h3>${esc(c.name)}</h3><span>${esc(c.quip)}</span><span class="rh-no">#${c.id}</span></div>
    <div class="rh-chips">${(c.items || []).map((x, i) => {
      const done = x.done || local.pending.has(`${c.id}:${i}`);
      const cls = done ? 'done' : mine.includes(x.sec) ? 'mine' : '';
      return `<span class="rh-chip ${cls}">${icon(x.item, x.color)}${label(x)}${x.size ? ` <b>${x.size}</b>` : ''}</span>`;
    }).join('')}</div>
    <div class="rh-bar"><i class="${left < 0.3 ? 'warn' : ''}" style="width:${(left * 100).toFixed(1)}%"></i></div>
  </article>`;
}

function playScreen(ctx) {
  const { room, db, uid } = ctx;
  const rh = room.rh;
  const t = now(db);
  keepTicking(ctx, true);
  if (ctx.isHost) setTimeout(hostLoop, 0);

  // A new shift: forget this phone's pending pulls.
  if (local.gameAt !== room.gameAt) Object.assign(local, { gameAt: room.gameAt, flash: null, pending: new Set(), lockUntil: 0, pick: null, tab: null, lastEvent: rh.last?.at || 0 });
  // Pending pulls the host has finished with.
  for (const k of [...local.pending]) {
    const [tk, ix] = k.split(':');
    const x = rh.tickets?.[tk]?.items?.[ix];
    if (!x || x.done) local.pending.delete(k);
  }
  if (rh.last && rh.last.at > local.lastEvent) {
    local.lastEvent = rh.last.at;
    local.flash = { text: rh.last.text, kind: rh.last.kind === 'sold' ? 'good' : 'bad', at: Date.now() };
  }

  const mine = rh.racks?.[uid] || [];
  if (!mine.includes(local.tab)) local.tab = mine[0] || null;

  if (t < rh.startAt) {
    return `<main class="rh rh-countin"><div>
      <p class="rh-brandline">Dockside · Rush Hour</p>
      <b>${Math.ceil((rh.startAt - t) / 1000)}</b>
      <p>${mine.length ? `You run ${mine.map((s) => SEC[s].name).join(' and ')}` : 'Finding you a rack…'}</p>
    </div></main>`;
  }

  const left = rh.endsAt - t;
  const rush = left <= Math.min(30000, rh.secs * 250);
  const goals = rh.goals || [1, 2, 3];
  const next = goals.find((g) => (rh.sales || 0) < g);
  const tickets = Object.values(rh.tickets || {}).sort((a, b) => a.id - b.id);
  const sec = local.tab ? SEC[local.tab] : null;
  const locked = Date.now() < local.lockUntil;
  const pickIt = local.pick && ITEM[local.pick.item];

  return `<main class="rh">
    <header class="rh-hud">
      <div class="rh-hudrow"><span class="rh-clock ${left <= 10000 ? 'low' : ''}" role="timer">${fmt(left)}</span>
        <div class="rh-sales"><b>${money(rh.sales)}</b><small>${next ? `Next star at ${money(next)}` : 'Store legend pace'}</small></div></div>
      <div class="rh-goal"><i style="width:${Math.min(100, ((rh.sales || 0) / goals[2]) * 100)}%"></i>${goals.map((g, i) => `<em class="${(rh.sales || 0) >= g ? 'hit' : ''}" style="left:${(g / goals[2]) * 100}%">${i + 1}</em>`).join('')}</div>
      ${local.flash && Date.now() - local.flash.at < 2200
        ? `<p class="rh-feed rh-flash ${local.flash.kind}" role="status">${esc(local.flash.text)}</p>`
        : `<p class="rh-feed">${rh.last ? esc(rh.last.text) : 'Doors open. Here they come.'}</p>`}
    </header>
    ${rush ? '<div class="rh-rush">Rush hour. Tickets double.</div>' : ''}
    <section class="rh-tickets">${tickets.length ? tickets.map((c) => ticketCard(rh, c, t, mine)).join('') : '<p class="small muted center" style="padding:24px 0">Floor\'s quiet. Fold something.</p>'}</section>
    <section class="rh-racks">
      ${mine.length > 1 ? `<div class="rh-tabs">${mine.map((s) => {
        const waiting = tickets.some((c) => c.items.some((x) => !x.done && x.sec === s));
        return `<button type="button" data-rh="rh-tab" data-sec="${s}" aria-pressed="${s === local.tab}">${SEC[s].name}${waiting && s !== local.tab ? '<span class="dot"></span>' : ''}</button>`;
      }).join('')}</div>` : ''}
      ${sec ? `<div class="rh-rackname"><h3>${sec.name}</h3><span>${locked ? 'Wrong pull. One sec…' : 'Tap a piece, then a size'}</span></div>
      <div class="rh-shelf ${locked ? 'locked' : ''}">${sec.items.flatMap((it) => COLORS.map((c) => {
        const n = needs(rh, sec.id, it.id, c.id);
        return `<button type="button" class="rh-tile" data-rh="rh-tile" data-item="${it.id}" data-color="${c.id}" aria-label="${c.name} ${it.name}">${icon(it.id, c.id)}<span>${c.name} ${it.name}</span>${n ? `<em>${n}</em>` : ''}</button>`;
      })).join('')}</div>` : '<p class="small muted center">You\'re between racks. Help call out tickets!</p>'}
    </section>
    ${pickIt ? `<div class="rh-sizes"><div class="rh-sizepanel">
      <div class="rh-sizetop">${icon(local.pick.item, local.pick.color)}<b>${COL[local.pick.color].name} ${pickIt.name}</b><button type="button" data-rh="rh-cancel">Cancel</button></div>
      <div class="rh-szrow">${pickIt.sizes.map((s) => `<button type="button" data-rh="rh-size" data-size="${s}">${s}</button>`).join('')}</div>
    </div></div>` : ''}
  </main>`;
}

function overScreen(ctx) {
  keepTicking(ctx, false);
  const { room } = ctx;
  const rh = room.rh || {};
  const goals = rh.goals || [1, 2, 3];
  const stars = goals.filter((g) => (rh.sales || 0) >= g).length;
  const stats = rh.stats || {};
  const people = playersOf(room).map(([u, p]) => ({ u, p, s: stats[u] || { pulls: 0, sales: 0, tips: 0 } }))
    .sort((a, b) => b.s.pulls - a.s.pulls || b.s.sales - a.s.sales);
  const bigSales = [...people].sort((a, b) => b.s.sales - a.s.sales)[0];
  return `<main class="rh rh-over">
    <section class="rh-endtop">
      <div class="rh-stars" aria-label="${stars} of 3 stars">${[0, 1, 2].map((i) => `<span class="${i < stars ? 'on' : ''}">&#9733;</span>`).join('')}</div>
      <h1>${money(rh.sales)}</h1>
      <h2>${STAR_NAMES[stars]}</h2>
      <p>${STAR_LINES[stars]}</p>
      <div class="rh-stats"><div><b>${rh.served || 0}</b>customers served</div><div><b>${rh.lost || 0}</b>walked out</div><div><b>${money(rh.tips)}</b>in tips</div></div>
    </section>
    <section class="card stack">
      <h2>Crew board</h2>
      <ul class="rh-board">${people.map(({ u, p, s }, i) => `<li>${token(p.color, 34)}<div><strong>${esc(p.name)}</strong><small>${money(s.sales)} sold${i === 0 && s.pulls ? ' · MVP' : ''}${bigSales.u === u && s.sales ? ' · biggest sales' : ''}</small></div><b>${s.pulls}<small>pulls</small></b></li>`).join('')}</ul>
      ${ctx.isHost ? `<div class="row"><button class="btn primary" data-action="rh-again" style="flex:1">Run it back</button><button class="btn" data-action="rh-lobby" style="flex:1">Back to the table</button></div>`
        : `<p class="banner center">${esc(nameOf(room, room.host))} can start another shift.</p>`}
      <a class="linkish" href="#/">Back to the hub</a>
    </section>
  </main>`;
}

export function render(ctx) {
  latest = ctx;
  const s = ctx.room.status;
  if (s === 'play' && ctx.room.rh) return playScreen(ctx);
  if (s === 'over') return overScreen(ctx);
  keepTicking(ctx, false);
  return '<p class="card">Loading…</p>';
}
