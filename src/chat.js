// Table chat, in the waiting room and through every game. A tab on the right
// edge opens it; drag the tab up or down if it's in the way.
//
// It lives in its own element beside the page, so game screens redrawing never
// touch it. Each player writes only under their own seat, which the database
// rules already allow: rooms/<code>/players/<uid>/chat/<key> = { t: text, at: time }.
// takeChat() lifts the messages out of the room before the games see it, so a
// new message doesn't redraw the game.

import { ref, push, set, update, serverTimestamp } from 'firebase/database';
import { token } from './looks.js';
import { eject, letBack } from './eject.js';
import './chat.css';

const MAX = 240;   // characters in a message
const KEEP = 40;   // messages kept per player
const QUICK = ['😂', '👏', '🔥', '😱', '💀', '❤️'];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage off */ } },
};

// Remove the chat from a room fresh from the database, and hand it back.
export function takeChat(room) {
  const out = [];
  for (const [uid, p] of Object.entries(room?.players || {})) {
    if (!p || typeof p !== 'object' || !p.chat) continue;
    for (const [id, m] of Object.entries(p.chat)) if (typeof m?.t === 'string') out.push({ id, uid, t: m.t.slice(0, MAX), at: Number(m.at) || 0 });
    delete p.chat;
  }
  return out;
}

const bubble = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5c-1.2 0-2.3-.3-3.3-.8L4 20l1.7-4.7A7.5 7.5 0 1 1 20 11.5z"/></svg>';
const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/></svg>';

let db, uid, code = '', room = null, open = false, readTo = 0, lastSend = 0, popTimer, started = false;
let listing = false;    // the host's list of players is showing instead of the messages
let msgs = new Map();   // id → message. Kept when someone leaves, while this page is open.
const people = new Map(); // uid → { name, color }, also kept
let el = null;
const $ = (s) => el.querySelector(s);
const popsOn = () => store.get('hub.chat.pops') !== 'off';
const sorted = () => [...msgs.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));

function build() {
  el = document.createElement('div');
  el.className = 'chat';
  el.hidden = true;
  el.innerHTML = `
    <button type="button" class="chat-tab" aria-label="Open table chat" aria-expanded="false">${bubble}<b class="chat-n" hidden></b></button>
    <button type="button" class="chat-pop" hidden></button>
    <div class="chat-shade" hidden></div>
    <section class="chat-box" role="dialog" aria-label="Table chat" hidden>
      <header><h2>Table chat</h2><button type="button" class="chat-pops chat-people" hidden>Players</button><button type="button" class="chat-pops chat-mute"></button><button type="button" class="chat-x" aria-label="Close chat">×</button></header>
      <div class="chat-log" role="log" aria-live="polite" tabindex="0"></div>
      <div class="chat-seats" hidden></div>
      <div class="chat-quick">${QUICK.map((q) => `<button type="button" data-q="${q}" aria-label="Send ${q}">${q}</button>`).join('')}</div>
      <form><input type="text" id="chat-text" maxlength="${MAX}" autocomplete="off" enterkeyhint="send" placeholder="Message the table" aria-label="Message the table"><button type="submit" aria-label="Send">${arrow}</button></form>
      <p class="chat-err" role="alert" hidden>That didn't work. Check your connection and try again.</p>
    </section>`;
  document.body.appendChild(el);

  // Typing and tapping here must never reach the game underneath.
  for (const t of ['keydown', 'keyup', 'input', 'change', 'click', 'pointerdown', 'pointerup', 'pointermove', 'focusout']) el.addEventListener(t, (e) => e.stopPropagation());

  const tab = $('.chat-tab');
  const place = (y) => { const h = innerHeight; const at = Math.min(h - 130, Math.max(70, y)); tab.style.top = `${at}px`; $('.chat-pop').style.top = `${at}px`; };
  const home = () => place(innerHeight * (Number(store.get('hub.chat.y')) || 0.3));
  home();
  addEventListener('resize', () => { home(); fit(); });
  let drag = null;
  let moved = false;
  tab.addEventListener('pointerdown', (e) => { drag = { y: e.clientY, top: tab.offsetTop }; moved = false; tab.setPointerCapture(e.pointerId); });
  tab.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (Math.abs(e.clientY - drag.y) > 8) moved = true;
    if (moved) place(drag.top + e.clientY - drag.y);
  });
  const end = () => { if (drag && moved) store.set('hub.chat.y', (tab.offsetTop / innerHeight).toFixed(3)); drag = null; };
  tab.addEventListener('pointerup', end);
  tab.addEventListener('pointercancel', end);
  tab.addEventListener('click', () => { if (moved) { moved = false; return; } show(true); });

  $('.chat-pop').addEventListener('click', () => show(true));
  $('.chat-shade').addEventListener('click', () => show(false));
  $('.chat-x').addEventListener('click', () => show(false));
  $('.chat-people').addEventListener('click', () => turn(!listing));
  $('.chat-seats').addEventListener('click', onSeats);
  $('.chat-mute').addEventListener('click', () => { store.set('hub.chat.pops', popsOn() ? 'off' : 'on'); drawPops(); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) show(false); });
  $('.chat-quick').addEventListener('click', (e) => { const q = e.target.closest('[data-q]')?.dataset.q; if (q) send(q); });
  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const box = $('#chat-text');
    const text = box.value.trim();
    if (!text) return;
    box.value = '';
    if (!await send(text) && !box.value) box.value = text;
  });
  // Keep the box above the phone's keyboard.
  window.visualViewport?.addEventListener('resize', fit);
  window.visualViewport?.addEventListener('scroll', fit);
  drawPops();
}

function fit() {
  const v = window.visualViewport;
  if (!v || !open) return;
  const gap = Math.max(0, innerHeight - v.height - v.offsetTop);
  const box = $('.chat-box');
  box.style.setProperty('--kb', `${gap}px`);
  box.style.setProperty('--vh', `${v.height}px`);
  bottom();
}
const bottom = () => { const log = $('.chat-log'); log.scrollTop = log.scrollHeight; };
function drawPops() {
  const b = $('.chat-mute');
  b.textContent = popsOn() ? 'Pop-ups on' : 'Pop-ups off';
  b.setAttribute('aria-pressed', String(popsOn()));
}

function show(on) {
  open = on;
  $('.chat-box').hidden = !on;
  $('.chat-shade').hidden = !on;
  $('.chat-tab').hidden = on;
  $('.chat-tab').setAttribute('aria-expanded', String(on));
  if (on) { hidePop(); turn(false); draw(); fit(); bottom(); $('.chat-x').focus({ preventScroll: true }); markRead(); }
  else { document.activeElement?.blur?.(); badge(); $('.chat-tab').focus({ preventScroll: true }); }
}
// The host's side of the box: who is here, with a way to remove them.
const isHost = () => !!room && room.host === uid;
function turn(on) {
  listing = on && isHost();
  for (const s of ['.chat-log', '.chat-quick', '.chat-box form', '.chat-mute']) $(s).hidden = listing;
  $('.chat-seats').hidden = !listing;
  $('.chat-people').textContent = listing ? 'Back to chat' : 'Players';
  $('.chat-people').hidden = !isHost();
  $('.chat-box h2').textContent = listing ? 'Players' : 'Table chat';
  $('.chat-err').hidden = true;
  if (listing) drawSeats(); else if (open) { draw(); bottom(); markRead(); }
}
function drawSeats() {
  const row = (id, name, color, act, label) => `<li>${color ? token(color, 36) : ''}<span>${esc(name)}</span>${act ? `<button type="button" data-${act}="${esc(id)}">${label}</button>` : '<em>You</em>'}</li>`;
  const here = Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
  const out = Object.entries(room.kicked || {});
  const shut = !!room.settings?.locked;
  $('.chat-seats').innerHTML = `<ul>${here.map(([id, p]) => row(id, p.name, p.color, id === uid ? '' : 'out', 'Remove')).join('')}</ul>
    ${out.length ? `<h3>Removed</h3><ul>${out.map(([id, name]) => row(id, name, '', 'in', 'Let back in')).join('')}</ul>` : ''}
    <div class="chat-lock"><p>${shut ? 'The table is closed. Nobody new can join.' : 'Anyone with the link can still join.'}</p><button type="button" data-lock>${shut ? 'Reopen table' : 'Close table'}</button></div>`;
}
async function onSeats(e) {
  const b = e.target.closest('button');
  if (!b || !isHost()) return;
  $('.chat-err').hidden = true;
  try {
    if (b.dataset.out) await eject(db, code, room, b.dataset.out);
    else if (b.dataset.in) await letBack(db, code, b.dataset.in);
    else await update(ref(db, `rooms/${code}/settings`), { locked: !room.settings?.locked });
  } catch (err) { console.error(err); $('.chat-err').hidden = false; }
}
// Open the box on the list of players (from a button elsewhere on the page).
export function showPlayers() {
  if (!el || el.hidden || !isHost()) return;
  show(true);
  turn(true);
}

function markRead() {
  const last = sorted().at(-1)?.at || 0;
  if (last > readTo) { readTo = last; store.set('hub.chat.read', JSON.stringify({ code, at: readTo })); }
  badge();
}
function badge() {
  const n = [...msgs.values()].filter((m) => m.uid !== uid && m.at > readTo).length;
  const b = $('.chat-n');
  b.hidden = !n;
  b.textContent = n > 9 ? '9+' : n;
  $('.chat-tab').setAttribute('aria-label', n ? `Open table chat, ${n} new` : 'Open table chat');
}
function hidePop() { clearTimeout(popTimer); $('.chat-pop').hidden = true; }
let popId = '';
function pop(m) {
  popId = m.id;
  const p = people.get(m.uid);
  const b = $('.chat-pop');
  b.innerHTML = `${p ? token(p.color, 28) : ''}<span><strong>${esc(p?.name || 'Someone')}</strong> ${esc(m.t)}</span>`;
  b.hidden = false;
  clearTimeout(popTimer);
  popTimer = setTimeout(hidePop, 4500);
}

const onlyEmoji = (t) => t.length <= 12 && /^(\p{Extended_Pictographic}|\u200d|\ufe0f|[\u{1F3FB}-\u{1F3FF}]|\s)+$/u.test(t);
function draw() {
  const log = $('.chat-log');
  const stuck = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
  let prev = null;
  log.innerHTML = sorted().map((m) => {
    const mine = m.uid === uid;
    const p = people.get(m.uid);
    const same = prev && prev.uid === m.uid && m.at - prev.at < 180000;
    prev = m;
    const time = new Date(m.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return `${same ? '' : `<p class="chat-who${mine ? ' mine' : ''}">${mine ? '' : `${p ? token(p.color, 22) : ''}${esc(p?.name || 'Someone')} · `}${time}</p>`}<div class="chat-msg${mine ? ' mine' : ''}${onlyEmoji(m.t) ? ' big' : ''}">${esc(m.t)}</div>`;
  }).join('') || '<p class="chat-none">No messages yet. Everyone at the table can see what you write here.</p>';
  if (stuck) bottom();
}

async function send(text) {
  if (!room?.players?.[uid] || Date.now() - lastSend < 400) return false;
  lastSend = Date.now();
  const mine = sorted().filter((m) => m.uid === uid);
  const path = `rooms/${code}/players/${uid}/chat`;
  $('.chat-err').hidden = true;
  try {
    await set(push(ref(db, path)), { t: text.slice(0, MAX), at: serverTimestamp() });
    bottom();
    const old = mine.slice(0, Math.max(0, mine.length + 1 - KEEP));
    if (old.length) { old.forEach((m) => msgs.delete(m.id)); update(ref(db, path), Object.fromEntries(old.map((m) => [m.id, null]))).catch(() => {}); }
    return true;
  } catch (e) { console.error('chat', e); $('.chat-err').hidden = false; return false; }
}

// Call with every new copy of the room (chat already taken out), or with no
// room when this player isn't at a table.
export function showChat(ctx) {
  const seated = ctx?.room?.players?.[ctx.uid];
  if (!seated) {
    if (el) { if (open) show(false); hidePop(); el.hidden = true; }
    if (!ctx?.room) { code = ''; room = null; }
    return;
  }
  if (!el) build();
  ({ db, uid } = ctx);
  if (code !== ctx.code) {
    code = ctx.code;
    msgs = new Map();
    people.clear();
    started = false;
    if (open) show(false);
    hidePop();
    let saved = null;
    try { saved = JSON.parse(store.get('hub.chat.read') || 'null'); } catch { /* none */ }
    readTo = saved?.code === code ? saved.at : 0;
  }
  room = ctx.room;
  el.hidden = false;
  for (const [id, p] of Object.entries(room.players || {})) people.set(id, { name: p.name, color: p.color });
  const fresh = (ctx.chat || []).filter((m) => !msgs.has(m.id));
  for (const m of ctx.chat || []) msgs.set(m.id, m);
  for (const [id, m] of msgs) if (room.kicked?.[m.uid]) msgs.delete(id); // gone with the player
  if (!$('.chat-pop').hidden && !msgs.has(popId)) hidePop();
  $('.chat-people').hidden = !isHost();
  if (listing && !isHost()) turn(false);
  if (open && listing) drawSeats();
  else if (open) { draw(); markRead(); } else {
    badge();
    const last = fresh.filter((m) => m.uid !== uid && m.at > readTo).sort((a, b) => a.at - b.at).at(-1);
    if (started && last && popsOn()) pop(last); // not for old messages when the page opens
  }
  started = true;
}
