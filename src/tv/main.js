// My BoardRoom on the TV: myboardroom.party/tv, in any TV's web browser (Fire
// TV's Silk, for one). The TV only watches. It reads the same public
// rooms/<code> every phone reads, takes no seat, writes nothing, and never
// looks at private/<code>, so it can't show a hand or a secret word.
//
// Addresses (so the remote's Back button works): #/ home, #/code type a code,
// #/t/ABCD a table. Each game's screen is in scenes.js.
//
// Everything is laid out on a 1920 x 1080 page, then scaled to fit the TV.

import '../style.css';
import './tv.css';
import { ref, onValue, off, query, orderByChild, limitToLast } from 'firebase/database';
import { db, signIn } from '../firebase.js';
import { gameById } from '../data.js';
import { keepUpdated } from '../update.js';
import { isAway, isListed } from '../tables.js';
import { home, codeScreen, lobby, missing, waitingFor, table } from './scenes.js';
import { golfTV } from './golf-tv.js';
import { cozyTV } from './cozy-tv.js';

const ui = document.getElementById('ui');
const live = document.getElementById('live');
const stage = document.getElementById('tv');
const LIVE = { golf: golfTV, cozy: cozyTV }; // games with a picture that must not be redrawn

const state = { uid: null, route: parse(), room: null, code: '', missing: false, lobbies: [], typed: '', online: true };
let offset = 0;
const now = () => Date.now() + offset;

function parse() {
  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (name === 't' && arg) return { name: 'table', code: arg.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) };
  return { name: name === 'code' ? 'code' : 'home' };
}

/* ---------- Fit the TV ---------- */

function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px, ${(innerHeight - 1080 * s) / 2}px) scale(${s})`;
  stage.dataset.scale = s;
}
addEventListener('resize', fit);
fit();

/* ---------- Live data ---------- */

let stopRoom = null;
function watchRoom(code) {
  if (state.code === code) return;
  stopRoom?.();
  stopRoom = null;
  Object.assign(state, { code, room: null, missing: false });
  if (!code) return;
  const r = ref(db, `rooms/${code}`);
  const cb = onValue(r, (s) => { state.room = s.val(); state.missing = !s.exists(); render(); }, () => { state.missing = true; render(); });
  stopRoom = () => off(r, 'value', cb);
}
function watchLobbies() {
  onValue(query(ref(db, 'lobbies'), orderByChild('createdAt'), limitToLast(25)), (snap) => {
    const list = [];
    snap.forEach((c) => { list.push({ code: c.key, ...c.val() }); });
    state.lobbies = list.reverse();
    render();
  });
}
const openTables = () => state.lobbies.filter((l) => gameById(l.game)?.ready && isListed(l));
// Tables whose host stepped away drop off the list as time passes.
setInterval(() => { if (state.lobbies.some(isAway)) render(); }, 60000);

/* ---------- Drawing ---------- */

let shown = '';
let seen = new Set();
let mount = null; // { id, code, update, destroy }
let wake = null;  // redraw when the next timed thing happens

function setLive(id, ctx) {
  if (mount && (mount.id !== id || mount.code !== state.code)) { mount.destroy(); mount = null; live.innerHTML = ''; }
  if (id && !mount) mount = { id, code: state.code, ...LIVE[id](live) };
  mount?.update(ctx);
}

function render() {
  let html = '';
  let liveId = null;
  const wakes = [];
  const ctx = { room: state.room, code: state.code, now, at: (t) => { if (t > now()) wakes.push(t); } };
  try {
    if (!state.uid) html = waitingFor('Setting up the big screen…');
    else if (state.route.name === 'code') html = codeScreen(state.typed);
    else if (state.route.name === 'home') html = home(openTables());
    else if (state.missing) html = missing(state.code);
    else if (!state.room) html = waitingFor(`Opening table ${state.code}…`);
    else if (state.room.status === 'lobby') html = lobby(ctx);
    else {
      // The island shows its own winner, so it stays up at the end.
      if (LIVE[state.room.game] && (state.room.status !== 'over' || state.room.game === 'cozy')) liveId = state.room.game;
      html = table(ctx);
    }
  } catch (e) {
    // One odd save should never leave a blank TV.
    console.error(e);
    html = waitingFor('Follow along on your phones for a moment…');
  }
  setLive(liveId, ctx);
  keepAwake(state.route.name === 'table' && !!state.room);
  clearTimeout(wake);
  if (wakes.length) wake = setTimeout(render, Math.max(50, Math.min(...wakes) - now() + 30));
  if (!state.online) html += '<p class="t-offline">Reconnecting…</p>';
  if (html === shown) { tick(); return; }
  shown = html;
  const focus = document.activeElement?.dataset?.nav;
  ui.innerHTML = html;
  // Things marked data-in arrive with a little movement, but only the first time.
  const here = new Set();
  ui.querySelectorAll('[data-in]').forEach((el) => {
    here.add(el.dataset.in);
    if (!seen.has(el.dataset.in)) el.classList.add('t-enter');
  });
  seen = here;
  const nav = [...ui.querySelectorAll('[data-nav]')];
  (nav.find((n) => n.dataset.nav === focus) || nav.find((n) => n.dataset.first !== undefined) || nav[0])?.focus({ preventScroll: true });
  tick();
}

// Clocks and bars move in place, without redrawing the screen.
function tick() {
  const t = now();
  ui.querySelectorAll('[data-end]').forEach((el) => {
    const s = Math.max(0, Math.ceil((Number(el.dataset.end) - t) / 1000));
    const text = el.dataset.fmt === 'clock' ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s);
    if (el.textContent !== text) el.textContent = text;
    el.classList.toggle('low', s <= Number(el.dataset.low || 10));
  });
  ui.querySelectorAll('[data-from]').forEach((el) => {
    const a = Number(el.dataset.from), left = Math.max(0, Math.min(1, 1 - (t - a) / (Number(el.dataset.to) - a)));
    el.style.transform = `scaleX(${left.toFixed(3)})`;
    el.classList.toggle('low', left < 0.3);
  });
}
setInterval(tick, 200);

/* ---------- The remote ---------- */

function act(el) {
  const [what, arg] = el.dataset.nav.split(':');
  if (what === 'open') location.hash = `#/t/${arg}`;
  else if (what === 'home') location.hash = '#/';
  else if (what === 'code') { state.typed = ''; location.hash = '#/code'; }
  else if (what === 'key') type(arg);
  else if (what === 'del') type('');
}
function type(letter) {
  state.typed = letter ? (state.typed + letter).slice(0, 4) : state.typed.slice(0, -1);
  if (state.typed.length === 4) { const c = state.typed; state.typed = ''; location.replace(`#/t/${c}`); return; }
  render();
}
ui.addEventListener('click', (e) => { const el = e.target.closest('[data-nav]'); if (el) act(el); });

// Arrow keys go to the nearest thing in that direction.
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
document.addEventListener('keydown', (e) => {
  if (state.route.name === 'code') {
    if (/^[a-z]$/i.test(e.key) && !e.ctrlKey && !e.metaKey) { type(e.key.toUpperCase()); return; }
    if (e.key === 'Backspace') { e.preventDefault(); if (state.typed) type(''); else history.back(); return; }
  }
  const dir = ARROWS[e.key];
  if (!dir) return;
  const all = [...ui.querySelectorAll('[data-nav]')];
  if (!all.length) return;
  e.preventDefault();
  const cur = all.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) { all[0].focus(); return; }
  const mid = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const [cx, cy] = mid(cur);
  let best = null, score = Infinity;
  for (const el of all) {
    if (el === cur) continue;
    const [x, y] = mid(el), dx = x - cx, dy = y - cy;
    const along = dx * dir[0] + dy * dir[1], across = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]);
    if (along <= 4) continue;
    const s = along + across * 2.5;
    if (s < score) { score = s; best = el; }
  }
  best?.focus();
});

/* ---------- Keep the TV from going to sleep ---------- */

let lock = null, want = false;
async function sync() {
  if (!navigator.wakeLock || document.hidden) return;
  if (want && !lock) { try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { /* the TV decides */ } }
  else if (!want && lock) lock.release().catch(() => {});
}
function keepAwake(on) { if (on !== want) { want = on; sync(); } }
document.addEventListener('visibilitychange', sync);

/* ---------- Start ---------- */

function onRoute() {
  state.route = parse();
  watchRoom(state.route.name === 'table' ? state.route.code : '');
  render();
}
addEventListener('hashchange', onRoute);
render();
signIn().then((user) => {
  state.uid = user.uid;
  onValue(ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; });
  let was = false;
  onValue(ref(db, '.info/connected'), (s) => { const on = !!s.val(); state.online = on || !was; was ||= on; render(); });
  watchLobbies();
  onRoute();
}).catch((e) => { console.error(e); ui.innerHTML = waitingFor("Can't reach My BoardRoom. Check the TV's internet, then reload."); });

keepUpdated({ base: '../', safe: () => state.route.name !== 'table' || !state.room || ['lobby', 'over'].includes(state.room.status) });
