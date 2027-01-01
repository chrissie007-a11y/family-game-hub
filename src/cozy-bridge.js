// Cozy Isles on My BoardRoom.
//
// Cozy Isles was built as a Claude artifact. It talks to the outside world
// through window.claude.use('db' | 'user' | 'room'), and nothing else. This
// file supplies those three with Firebase, so the game file itself stays
// exactly as it was in Claude (cozy/index.html is a copy of it).
//
// Each My BoardRoom table gets its own island. The table code comes from the
// address: cozy/?t=ABCD. Everything for that island lives under cozy/<code>:
//   c/<collection>/<id> = { j: the document as JSON text, at: time }
//     (stored as text so empty lists and nested arrays come back exactly)
//   ev/<topic>/<tab>   = the latest live ping from each open tab
// The game asks for documents by its own names (tables/main and
// tables/main/seats/<id>); a collection's "/" becomes "|" in the key.

import { ref, set, get, update, remove, onValue, onDisconnect, serverTimestamp } from 'firebase/database';
import { db, signIn } from './firebase.js';
import { COLORS, colorById, colorKey, freeLook, lookFill, lookIcon, token } from './looks.js';
import { brandMark } from './ui.js';
import { keepUpdated } from './update.js';
import { keepAwake } from './app-mode.js';
import { takeChat, showChat, showPlayers } from './chat.js';
import { iAmHere } from './here.js';
import { eject, isKicked, keepOut, stepOut } from './eject.js';

const params = new URLSearchParams(location.search);
const code = (params.get('t') || location.hash.replace(/^#\/?/, '') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
const watching = params.get('tv') === '1'; // the TV: shows the island, never plays
const tab = 't' + Math.random().toString(36).slice(2, 10);
const base = `cozy/${code}`;

const split = (path) => {
  const parts = String(path).split('/').filter(Boolean);
  const id = parts.pop();
  return { coll: parts.join('|') || '_', id };
};
const docRef = (path) => { const { coll, id } = split(path); return ref(db, `${base}/c/${coll}/${id}`); };
const collRef = (path) => ref(db, `${base}/c/${String(path).split('/').filter(Boolean).join('|')}`);
const parse = (v) => { try { return v && typeof v.j === 'string' ? JSON.parse(v.j) : null; } catch { return null; } };
const docSnap = (id, v) => { const data = parse(v); return { id, exists: data != null, data: () => data }; };

function makeDoc(path) {
  const r = docRef(path);
  return {
    async set(data) {
      await set(r, { j: JSON.stringify(data ?? null), at: serverTimestamp() });
      shareWithTV(path, data);
    },
    async delete() { await remove(r); },
    async get() { const s = await get(r); return docSnap(split(path).id, s.val()); },
    onSnapshot(cb, err) {
      return onValue(r, (s) => {
        const snap = docSnap(split(path).id, s.val());
        if (path === 'tables/main') onIsland(snap.data());
        cb(snap);
      }, (e) => err && err(e));
    },
  };
}
function makeCollection(path) {
  const r = collRef(path);
  const snap = (v) => {
    const docs = Object.entries(v || {}).map(([id, x]) => docSnap(id, x)).filter((d) => d.exists);
    return { docs, size: docs.length, empty: !docs.length, forEach: (f) => docs.forEach(f) };
  };
  return {
    async get() { return snap((await get(r)).val()); },
    onSnapshot(cb, err) { return onValue(r, (s) => { const v = snap(s.val()); cb(v); if (/\/seats$/.test(path)) syncSeat(v.docs); }, (e) => err && err(e)); },
  };
}

// Live pings (who just moved, stickers, seat changes). Each tab keeps its
// latest message per topic; listeners hear about changes after they start.
function makeRoom() {
  const handlers = {};
  const watching = {};
  const counts = {};
  function watch(topic) {
    if (watching[topic]) return;
    watching[topic] = true;
    const seen = {};
    let first = true;
    onValue(ref(db, `${base}/ev/${topic}`), (s) => {
      const all = s.val() || {};
      for (const [from, m] of Object.entries(all)) {
        const n = m?.n || 0;
        if (first || (seen[from] || 0) >= n) { seen[from] = Math.max(seen[from] || 0, n); continue; }
        seen[from] = n;
        let data = null;
        try { data = JSON.parse(m.d); } catch { /* keep null */ }
        for (const cb of handlers[topic] || []) { try { cb({ data, sameTab: from === tab, from }); } catch (e) { console.error(e); } }
      }
      first = false;
    });
  }
  return {
    on(topic, cb) { (handlers[topic] ||= []).push(cb); watch(topic); return () => { handlers[topic] = handlers[topic].filter((x) => x !== cb); }; },
    async emit(topic, data) {
      counts[topic] = (counts[topic] || 0) + 1;
      const r = ref(db, `${base}/ev/${topic}/${tab}`);
      if (counts[topic] === 1) onDisconnect(r).remove().catch(() => {});
      await set(r, { d: JSON.stringify(data ?? null), n: counts[topic], at: serverTimestamp() });
    },
  };
}

/* ---------- Your My BoardRoom look, on the island ---------- */

// Colors as saved on islands from before looks were shared, matched to the
// hub's colors so two players still can't end up with the same one.
const OLD = { pink: 'plaid', brown: 'black' };
const key = (c) => (String(c).includes('.') ? colorKey(c) : OLD[c] || c);
let seatLook = null; // this player's look at the hub table
const entries = {};
const look = {
  key,
  mine: () => hubRoom?.players?.[me]?.color || seatLook || 'blue',
  // What the game's drawing code needs: fill, plain color, ink, icon, name.
  entry(id) {
    if (!entries[id]) {
      const c = colorById(id);
      entries[id] = { id, c: lookFill(id), h: c.hex, f: c.ink, s: { svg: lookIcon(id) }, n: c.full };
    }
    return entries[id];
  },
  free: (want, used) => freeLook(want, used.map(key)),
  // A pass-and-play seat: the next free color with its own icon.
  guest(used) { const t = new Set(used.map(key)); return colorById((COLORS.find((c) => !t.has(c.id)) || COLORS[0]).id).look; },
};
// The look and name are only ever changed in the My BoardRoom profile. When a
// player comes back from there, their seat at the table picks up the change.
function profile() {
  try { const p = JSON.parse(localStorage.getItem('hub.profile') || 'null'); return p?.name ? p : null; } catch { return null; }
}
async function syncProfile(room) {
  const p = profile();
  const at = room?.players || {};
  if (!p || !at[me] || room.status !== 'lobby') return;
  const color = freeLook(p.color, Object.entries(at).filter(([id]) => id !== me).map(([, x]) => x.color));
  if (colorById(at[me].color).look === color && at[me].name === p.name) return;
  seatLook = color;
  await update(ref(db, `rooms/${code}/players/${me}`), { color, name: p.name }).catch(() => {});
}
// The island keeps its own list of seats; keep this player's in step.
let lastSeat = '';
function syncSeat(docs) {
  if (docs) seatDocs = docs;
  if (!me || island?.phase !== 'lobby' || !hubRoom?.players?.[me]) return;
  const seats = seatDocs.map((d) => d.data());
  const mineNow = seats.find((x) => x?.id === me);
  if (!mineNow) return;
  const color = look.free(look.mine(), seats.filter((x) => x && x.id !== me).map((x) => x.color));
  const name = String(hubRoom.players[me].name || mineNow.name).slice(0, 16);
  if (mineNow.color === color && mineNow.name === name) return;
  const want = `${color}|${name}`;
  if (lastSeat === want) return;
  lastSeat = want;
  makeDoc(`tables/main/seats/${me}`).set({ ...mineNow, color, name }).catch(() => { lastSeat = ''; });
}
let seatDocs = [];

// Fill in the name from the My BoardRoom profile, so nobody types it twice.
function prefill(seatName) {
  const p = profile() || { name: seatName };
  if (!p.name) return;
  const tryFill = () => {
    const nm = document.getElementById('nm');
    if (!nm) return;
    if (!nm.value) {
      nm.value = String(p.name).slice(0, 16);
      nm.dispatchEvent(new Event('input', { bubbles: true }));
    }
    obs.disconnect();
  };
  const obs = new MutationObserver(tryFill);
  obs.observe(document.body, { childList: true, subtree: true });
  tryFill();
}

/* ---------- One lobby: the island's, with the My BoardRoom table on top ---------- */

let me = null;
let hubRoom = null;     // rooms/<code> from My BoardRoom
let island = null;      // the game's own saved table (tables/main)
const hubLink = () => new URL(`../#/r/${code}`, location.href).href;
const isHubHost = () => !!hubRoom && hubRoom.host === me;
const escHtml = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Keep My BoardRoom up to date from the island: who is here, whether the game
// has started, and the table's place in Open tables.
function onIsland(data) {
  island = data;
  syncHub();
  syncSeat();
  autoStart();
}
let lastStatus = '';
let lastListing = '';
function syncHub() {
  if (!isHubHost() || window.__cozyBridge?.leaving) return;
  const phase = island?.phase;
  const status = !island || phase === 'lobby' ? 'lobby' : phase === 'over' ? 'over' : 'play';
  if (status !== lastStatus && status !== hubRoom.status) update(ref(db, `rooms/${code}`), { status }).catch(() => {});
  lastStatus = status;
  const players = Object.values(hubRoom.players || {});
  const hidden = hubRoom.settings?.private || status === 'over';
  const listing = hidden ? null : {
    game: 'cozy', name: hubRoom.name || 'Cozy Isles', hostName: hubRoom.players?.[me]?.name || '',
    createdAt: hubRoom.createdAt || Date.now(), count: players.length,
    online: Math.max(1, players.filter((p) => p.online).length),
    status: status === 'lobby' ? 'lobby' : 'playing', deck: 'family',
  };
  const key = JSON.stringify(listing);
  if (key === lastListing) return;
  lastListing = key;
  const lr = ref(db, `lobbies/${code}`);
  if (!listing) { remove(lr).catch(() => {}); return; }
  set(lr, listing).catch(() => {});
  // Listed as "host stepped away" for a while, then hidden (see tables.js).
  onDisconnect(lr).update({ online: 0, awayAt: serverTimestamp() }).catch(() => {});
}

let connected = false;
// "On the site now" on the home page.
function tellHere() {
  const at = hubRoom?.players?.[me];
  if (at) iAmHere({ db, uid: me, online: connected, profile: at, place: { game: 'cozy', status: hubRoom.status, code, name: hubRoom.name, open: !hubRoom.settings?.private && !hubRoom.settings?.locked && hubRoom.status !== 'over' } });
}
let lastRoom = null;
function presence() {
  const r = ref(db, `rooms/${code}/players/${me}/online`);
  onValue(ref(db, '.info/connected'), (s) => {
    connected = !!s.val();
    tellHere();
    if (!connected) return;
    onDisconnect(r).set(false).catch(() => {});
    set(r, true).catch(() => {});
  });
  onValue(ref(db, `rooms/${code}`), (s) => {
    const room = s.val();
    const chat = takeChat(room);
    const now = JSON.stringify(room);
    if (room && !room.players?.[me] && isKicked(room, me)) {
      // Removed by the host: the table page explains.
      stepOut(db, code, me).then(() => location.replace(hubLink()));
      return;
    }
    const same = now === lastRoom;
    lastRoom = now;
    showChat(room ? { db, room, chat, code, uid: me } : null);
    if (same) return; // only the chat changed
    hubRoom = room;
    if (!hubRoom) return;
    tellHere();
    if (isHubHost()) keepOut(db, code, hubRoom);
    syncHub();
    syncSeat();
    drawHubPanel();
    autoStart();
  });
}

// No island yet: the My BoardRoom host opens it straight away, so nobody
// sees the game's "Host a new game" screen. Then everyone takes a seat.
// Joining can be missed while the island is still being created, so it is
// tried a few times until a seat shows up. Once seated, it never rejoins on
// its own (someone who leaves their seat stays out).
let hosted = false;
let seatedOnce = false;
let joinTries = 0;
let lastJoin = 0;
function autoStart() {
  if (window.__cozyBridge?.leaving) return;
  const home = document.getElementById('scHome');
  const hostBtn = home && !home.classList.contains('hide') && home.querySelector('[data-a="host"]');
  if (hostBtn && !hosted && isHubHost()) { hosted = true; hostBtn.click(); }
  const lobbyOn = document.querySelector('#scLobby:not(.hide)');
  if (!lobbyOn || seatedOnce) return;
  const join = lobbyOn.querySelector('#lbJoin [data-a="join"]');
  if (!join) { if (lobbyOn.querySelector('#lbJoin')?.innerHTML) seatedOnce = true; return; }
  const nm = document.getElementById('nm');
  if (!nm || !nm.value.trim() || joinTries >= 5 || Date.now() - lastJoin < 1500) return;
  joinTries += 1;
  lastJoin = Date.now();
  setTimeout(() => { if (document.contains(join)) join.click(); else document.querySelector('#lbJoin [data-a="join"]')?.click(); autoStart(); }, 300);
}
setInterval(() => { if (!seatedOnce) autoStart(); }, 1600);

function hubPanel() {
  document.body.classList.add('br');
  const left = document.getElementById('lbLeft');
  const go = document.getElementById('lbGo');
  if (left && go) {
    const el = document.createElement('div');
    el.className = 'panel';
    el.id = 'brHub';
    left.insertBefore(el, left.firstChild);
    const own = document.createElement('div');
    own.className = 'panel';
    own.id = 'brHost';
    go.parentNode.insertBefore(own, go);
  }
  // The same bar as every other My BoardRoom page.
  const top = document.createElement('div');
  top.id = 'brTop';
  top.innerHTML = `<a class="bm" href="../#/" aria-label="My BoardRoom home">${brandMark}<span>My Board<em>Room</em></span></a><a class="bme" href="../#/me" aria-label="Edit your name and look"></a>`;
  document.body.insertBefore(top, document.getElementById('hd'));
  // After saving the profile, come back to this island.
  top.querySelector('.bme').addEventListener('click', () => { try { sessionStorage.setItem('hub.back', location.href); } catch { /* lands on the home page instead */ } });
  const home = document.getElementById('scHome');
  if (home) {
    const w = document.createElement('p');
    w.id = 'brWait';
    home.appendChild(w);
  }
  // Leave, on every screen, at the left of the top bar. The game's own sheet
  // (data-a="leaveAsk") offers stepping away or leaving for good.
  const hd = document.getElementById('hd');
  if (hd) {
    const back = document.createElement('button');
    back.type = 'button';
    back.id = 'brHome';
    back.className = 'btn sm';
    back.dataset.a = 'leaveAsk';
    back.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Leave';
    hd.insertBefore(back, hd.firstChild);
    // Wrap the "Cozy Isles" words so phones can hide them mid-game to make room.
    const brand = hd.querySelector('.brand');
    const txt = brand && [...brand.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    if (txt) { const sp = document.createElement('span'); sp.className = 'brname'; sp.textContent = txt.textContent; brand.replaceChild(sp, txt); }
    const lead = document.createElement('div');
    lead.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0';
    hd.insertBefore(lead, hd.firstChild);
    lead.appendChild(back);
    if (brand) lead.appendChild(brand);
    const game = document.getElementById('scGame');
    const mark = () => document.body.classList.toggle('br-game', !!game && !game.classList.contains('hide'));
    if (game) new MutationObserver(mark).observe(game, { attributes: true, attributeFilter: ['class'] });
    mark();
  }
  document.addEventListener('click', onHubClick);
  new MutationObserver(autoStart).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
}

function drawHubPanel() {
  const el = document.getElementById('brHub');
  const wait = document.getElementById('brWait');
  if (!hubRoom) return;
  const hostName = hubRoom.players?.[hubRoom.host]?.name || 'the host';
  if (wait) wait.textContent = isHubHost() ? 'Opening the island…' : `Waiting for ${hostName} to open the island…`;
  if (!el) return;
  const priv = !!hubRoom.settings?.private;
  const locked = !!hubRoom.settings?.locked;
  const host = isHubHost();
  const mine = hubRoom.players?.[me];
  const chip = document.querySelector('#brTop .bme');
  if (chip && mine) chip.innerHTML = `${token(mine.color, 34)}<b>${escHtml(mine.name)}</b>`;
  el.innerHTML = `<p class="brk">Cozy Isles</p><h1>${escHtml(hubRoom.name || 'Cozy Isles')}</h1>
    <div class="brmid"><p class="brk">Room code</p><div class="brcode" aria-label="Room code ${code.split('').join(' ')}">${code}</div></div>
    <div class="brrow"><button type="button" class="btn pri" data-br="share">Share the link</button><button type="button" class="btn" data-br="copy">Copy link</button></div>
    <p class="brnote">${locked ? 'Closed: nobody new can join.' : 'Anyone with the link can join.'}</p>`;
  const own = document.getElementById('brHost');
  own.classList.toggle('hide', !host);
  if (host) own.innerHTML = `<strong class="brlab">Who can find it</strong>
    <div class="brseg" role="group" aria-label="Who can find it">
      <button type="button" data-br="open" aria-pressed="${!priv}"><strong>Open</strong>Shows in Open tables.</button><button type="button" data-br="private" aria-pressed="${priv}"><strong>Private</strong>Only with your link or code.</button></div>
    <button type="button" class="btn" data-br="lock">${locked ? 'Reopen table' : 'Close table to new players'}</button>`;
}

async function onHubClick(e) {
  const b = e.target.closest?.('[data-br]');
  if (!b) return;
  const act = b.dataset.br;
  const link = hubLink();
  if (act === 'share') {
    if (navigator.share) { try { await navigator.share({ title: 'Cozy Isles', text: `Join my Cozy Isles table (code ${code})`, url: link }); return; } catch { /* fall back to copy */ } }
    copy(link);
  } else if (act === 'copy') copy(link);
  else if (!isHubHost()) return;
  else if (act === 'open' || act === 'private') {
    await update(ref(db, `rooms/${code}/settings`), { private: act === 'private' }).catch(() => {});
  } else if (act === 'lock') {
    await update(ref(db, `rooms/${code}/settings`), { locked: !hubRoom.settings?.locked }).catch(() => {});
  }
}
async function copy(t) {
  try { await navigator.clipboard.writeText(t); flash('Link copied.'); } catch { prompt('Copy this link:', t); }
}
function flash(t) {
  const n = document.querySelector('#brHub .brnote');
  if (n) { const old = n.textContent; n.textContent = t; setTimeout(() => { n.textContent = old; }, 1600); }
}

// Who takes over as host: someone still online if possible.
function nextHost(ids) {
  const at = hubRoom?.players || {};
  const all = [...new Set([...ids, ...Object.keys(at)])].filter((id) => id !== me && at[id]);
  return all.find((id) => at[id].online) || all[0] || null;
}
// Leave the table for good. The game has already given up the island seat.
async function leave(next) {
  if (!me || !hubRoom) return;
  const online = ref(db, `rooms/${code}/players/${me}/online`);
  try {
    await onDisconnect(online).cancel();
    if (isHubHost()) {
      if (!next) {
        // Nobody else is at the table: clear it away.
        await onDisconnect(ref(db, `lobbies/${code}`)).cancel();
        await remove(ref(db, `lobbies/${code}`));
        await remove(ref(db, `cozy/${code}`));
        await remove(ref(db, `rooms/${code}`));
        return;
      }
      if (hubRoom.players[next]?.online) await onDisconnect(ref(db, `lobbies/${code}`)).cancel();
      await set(ref(db, `rooms/${code}/host`), next);
    }
    await remove(ref(db, `rooms/${code}/players/${me}`));
  } catch (e) { console.warn('Leaving the table', e); }
}

/* ---------- The TV (myboardroom.party/tv) ---------- */

// The TV has no seat, so the database rules (rightly) keep it out of cozy/<code>,
// where everyone's cards are. Instead, whichever phone just moved leaves a copy
// that is safe for the whole room at rooms/<code>/done/<its own id>:
//   isle  the island, with hands and secret cards counted but not named
//   rev   the island's version, so the TV shows the newest copy
//   seats this phone's seats: first-player rolls and stickers only
function forEveryone(data) {
  const s = structuredClone(data);
  delete s.undo;
  delete s._hw;
  if (s.deck) s.deck = [];
  if (s.log) s.log = s.log.slice(0, 8);
  for (const p of s.players || []) {
    const n = Object.values(p.res || {}).reduce((a, b) => a + b, 0);
    p.res = { wood: n, brick: 0, wool: 0, grain: 0, ore: 0 }; // only the total is ever shown
    if (s.phase !== 'over') p.dev = (p.dev || []).map(() => ({ t: 'x', turn: 0 }));
    delete p.h;
  }
  return s;
}
function shareWithTV(path, data) {
  if (!me || !data) return;
  const mine = `rooms/${code}/done/${me}`;
  if (path === 'tables/main') update(ref(db, mine), { isle: JSON.stringify(forEveryone(data)), rev: data.rev || 0 }).catch(() => {});
  else if (path.startsWith('tables/main/seats/')) {
    const { id, name, color, at, ord, react } = data;
    update(ref(db, `${mine}/seats`), { [id]: JSON.stringify({ id, name, color, at, ord: ord || null, react: react || null }) }).catch(() => {});
  }
}
// On the TV: the same document and collection the game asks for, read from
// those copies. Nothing is ever written.
function tvDb() {
  const read = (room) => {
    const copies = Object.values(room?.done || {}).filter((d) => d && typeof d === 'object');
    const newest = copies.filter((d) => d.isle).sort((a, b) => (b.rev || 0) - (a.rev || 0))[0];
    return { main: newest ? JSON.parse(newest.isle) : null, seats: copies.flatMap((d) => Object.values(d.seats || {})).map((j) => JSON.parse(j)) };
  };
  const watch = (pick, cb, err) => {
    let was = null;
    return onValue(ref(db, `rooms/${code}`), (s) => { const v = pick(read(s.val())), key = JSON.stringify(v); if (key !== was) { was = key; cb(v); } }, (e) => err && err(e));
  };
  const idle = async () => {};
  return {
    doc: () => ({ set: idle, delete: idle, get: async () => ({ exists: false, data: () => null }), onSnapshot: (cb, err) => watch((v) => v.main, (d) => cb({ exists: !!d, data: () => d }), err) }),
    collection: () => ({ get: async () => ({ docs: [], forEach() {} }), onSnapshot: (cb, err) => watch((v) => v.seats, (list) => cb({ docs: list.map((d) => ({ id: d.id, exists: true, data: () => d })) }), err) }),
  };
}

let resolveReady;
const ready = new Promise((r) => { resolveReady = r; });
async function boot() {
  if (!code) { resolveReady(null); return; }
  const user = await signIn();
  if (watching) {
    document.body.classList.add('tvw');
    resolveReady({ db: tvDb(), user: { id: async () => 'tv' } });
    return;
  }
  // Only people seated at the My BoardRoom table can play its island (the
  // database rules say the same). Anyone else is sent to the table to join.
  const seatSnap = await get(ref(db, `rooms/${code}/players/${user.uid}`));
  const seated = seatSnap.exists();
  seatLook = seatSnap.val()?.color || null;
  if (!seated) {
    const room = (await get(ref(db, `rooms/${code}/game`))).val();
    if (room) { location.replace(`../#/r/${code}`); return; }
    resolveReady(null); // no such table: the game's own offline preview
    return;
  }
  me = user.uid;
  const room = (await get(ref(db, `rooms/${code}`))).val();
  await syncProfile(room);
  prefill(room?.players?.[me]?.name);
  hubPanel();
  presence();
  autoStart();
  keepUpdated({ base: '../', safe: () => !island || ['lobby', 'over'].includes(island.phase) });
  setInterval(() => keepAwake(!!island && !['lobby', 'over'].includes(island.phase)), 3000);
  resolveReady({
    db: { doc: makeDoc, collection: makeCollection },
    user: { id: async () => user.uid },
    room: makeRoom(),
  });
}
boot().catch((e) => { console.error('Cozy Isles could not connect', e); resolveReady(null); });

// The stub in cozy/index.html waits on this.
window.__cozyBridge = { use: async (name) => (await ready)?.[name] ?? null, code, nextHost, leave, look, players: () => showPlayers(), eject: (id) => (isHubHost() && hubRoom?.players?.[id] && id !== me ? eject(db, code, hubRoom, id) : null) };
if (window.__cozyBridgeWaiting) window.__cozyBridgeWaiting(window.__cozyBridge);
