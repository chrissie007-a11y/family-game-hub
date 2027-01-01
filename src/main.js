import './style.css';
import './app-mode.css';
import {
  ref, onValue, update, set, remove, onDisconnect, serverTimestamp, push,
  query, orderByChild, limitToLast, off, get,
} from 'firebase/database';
import { db, auth, signIn, signInWithGoogle, signOutToGuest, usingEmulator } from './firebase.js';
import { colorById, colorKey, freeLook, lookPicker, token, DECK_LEVELS, levelById, GAMES, gameById, CATEGORIES, gameCats } from './data.js';
import * as fillblank from './games/fillblank.js';
import * as dontsay from './games/dontsay.js';
import * as lastcard from './games/lastcard.js';
import * as heist from './games/heist.js';
import * as bingo from './games/bingo.js';
import * as rushhour from './games/rushhour.js';
import * as passhand from './games/passhand.js';
import * as outfitduel from './games/outfitduel.js';
import * as wordgrid from './games/wordgrid.js';
import * as land from './games/land.js';
import * as golf from './games/golf.js';
import * as cozy from './games/cozy.js';
import { keepUpdated } from './update.js';
import { takeChat, showChat, showPlayers } from './chat.js';
import { HERE, hiding, iAmHere, setHiding, watchHere, whoIsHere } from './here.js';
import { eject, isKicked, keepOut, stepOut } from './eject.js';
import { isApp, isIOS, isAndroid, canInstallNow, watchInstall, installNow, hideInstallCard, showInstallCard, rememberTable, forgetTable, rememberedTable, keepAwake } from './app-mode.js';
import { LOBBY_MAX_AGE, isAway, isListed, tableStatus } from './tables.js';
import { esc, newCode, roomLink, brandMark, gameArt } from './ui.js';

export const HUB_NAME = 'My BoardRoom';
// Hub games, keyed by id. Each module exports render, start, handle, hostTick
// and optionally lobbyPanel and defaultSettings. Who Said That? was removed Dec 18.
const GAME_MODULES = { fillblank, dontsay, lastcard, heist, bingo, rushhour, passhand, outfitduel, wordgrid, land, golf, cozy };
const playableGames = () => GAMES.filter((g) => g.ready && !g.external && GAME_MODULES[g.id]);

const app = document.getElementById('app');

// Where this device keeps the player's profile. Defined before `state`,
// which reads them straight away (see loadProfile below).
const PROFILE_KEY = 'hub.profile';
const PROFILE_COOKIE = 'hub_profile';
const COOKIE_DAYS = 400; // the longest browsers allow

const state = {
  uid: null,
  profile: loadProfile(),
  route: parseRoute(),
  room: null,
  roomCode: null,
  roomMissing: false,
  lobbies: [],
  drafts: {},
  ui: {},
  toast: '',
  connected: false,
  account: { google: false },
};if (usingEmulator) window.__hub = { state, render: () => render() };


// The profile is kept in two places on this device: local storage and a
// long-lived cookie. Some browsers clear one but not the other (privacy
// cleaners, storage pressure), so either one is enough to remember you.

function readCookie(name) {
  const hit = document.cookie.split('; ').find((c) => c.startsWith(name + '='));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null;
}
function writeCookie(name, value) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = value == null
    ? `${name}=; Max-Age=0; Path=/; SameSite=Lax${secure}`
    : `${name}=${encodeURIComponent(value)}; Max-Age=${COOKIE_DAYS * 86400}; Path=/; SameSite=Lax${secure}`;
}
function validProfile(p) {
  return p && typeof p.name === 'string' && p.name.trim() && typeof p.color === 'string' ? p : null;
}
function storeProfileLocally(p) {
  const json = JSON.stringify({ name: p.name, color: p.color });
  try { localStorage.setItem(PROFILE_KEY, json); } catch {}
  try { writeCookie(PROFILE_COOKIE, json); } catch {}
}
function forgetProfileLocally() {
  try { localStorage.removeItem(PROFILE_KEY); } catch {}
  try { writeCookie(PROFILE_COOKIE, null); } catch {}
}

function loadProfile() {
  let p = null;
  try { p = validProfile(JSON.parse(localStorage.getItem(PROFILE_KEY))); } catch {}
  if (!p) { try { p = validProfile(JSON.parse(readCookie(PROFILE_COOKIE))); } catch {} }
  // Refresh both copies (and the cookie's expiry) on every visit.
  if (p) storeProfileLocally(p);
  return p;
}
function saveProfile(p, { remote = true } = {}) {
  state.profile = p;
  storeProfileLocally(p);
  // Also keep a copy under this player's id, so a guest whose browser
  // cleared the page's storage but kept the sign-in gets it back.
  if (remote && state.uid) {
    set(ref(db, `users/${state.uid}/profile`), { name: p.name, color: p.color }).catch((e) => console.warn('profile save', e));
  }
}

// Ask the browser not to clear this site's storage when space runs low.
try { navigator.storage?.persist?.().catch(() => {}); } catch {}

/* ---------- Optional Google account ---------- */

function readAccount(user) {
  const g = user?.providerData?.find((pd) => pd.providerId === 'google.com');
  state.account = g ? { google: true, email: g.email || user.email || '' } : { google: false };
}

// Signed in with Google: the saved profile wins; if there is none yet, save this device's one.
// A guest only gets the saved copy back when this device has lost its own.
async function syncAccountProfile() {
  if (!state.account?.google && state.profile) {
    // Back up a guest profile made before this copy existed.
    set(ref(db, `users/${state.uid}/profile`), { name: state.profile.name, color: state.profile.color }).catch(() => {});
    return;
  }
  try {
    const snap = await get(ref(db, `users/${state.uid}/profile`));
    if (snap.exists() && validProfile(snap.val())) saveProfile(snap.val(), { remote: false });
    else if (state.profile) saveProfile(state.profile);
  } catch (e) { console.warn('profile load', e); }
}

async function googleSignIn() {
  try {
    const { user, switched } = await signInWithGoogle();
    readAccount(user);
    if (switched) {
      // This Google account belongs to a profile from another device: load it and start fresh here.
      sessionStorage.setItem('hub.toast', 'Signed in. Welcome back!');
      state.uid = user.uid;
      await syncAccountProfile();
      location.reload();
      return;
    }
    await syncAccountProfile();
    toast('Saved. Your profile will follow you to any device where you sign in with Google.');
  } catch (e) {
    console.warn(e);
    if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
    if (e.code === 'auth/operation-not-allowed') toast('Google sign-in is not turned on in Firebase yet.');
    else if (e.code === 'auth/unauthorized-domain') toast('This website is not on the Firebase authorized domains list yet.');
    else if (e.code === 'auth/popup-blocked') toast('Your browser blocked the sign-in window. Allow pop-ups and try again.');
    else toast("Couldn't sign in with Google. Try again.");
  }
}

async function googleSignOut() {
  if (!confirm('Sign out of Google on this device? You will start fresh as a guest here.')) return;
  await signOutToGuest();
  forgetProfileLocally();
  location.hash = '#/';
  location.reload();
}

function accountBlock() {
  if (state.account?.google) {
    return `<div class="stack" style="gap:6px;border-top:2px dashed var(--navy-soft);padding-top:14px">
      <p class="small"><strong>Saved with Google</strong>${state.account.email ? ` as ${esc(state.account.email)}` : ''}. Sign in with the same Google account on any device to get this profile.</p>
      <button class="linkish" data-action="google-signout" style="align-self:flex-start">Sign out on this device</button>
    </div>`;
  }
  return `<div class="stack" style="gap:8px;border-top:2px dashed var(--navy-soft);padding-top:14px">
    <p class="small muted">Optional: save your profile with Google so it follows you to your other phones and computers. You can keep playing as a guest without it.</p>
    <button class="btn block" data-action="google-signin">${googleG} Save my profile with Google</button>
  </div>`;
}

const googleG = `<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.8 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.8-6.1a24 24 0 0 0 0 21.6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>`;

function parseRoute() {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, arg] = h.split('/');
  if (name === 'r' && arg) return { name: 'room', code: arg.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) };
  if (name === 'new') return { name: 'create' };
  if (name === 'join') return { name: 'join' };
  if (name === 'me') return { name: 'profile' };
  if (name === 'app') return { name: 'app' };
  return { name: 'home' };
}
const go = (hash) => { location.hash = hash; };
// After the profile: back to the island someone came from, or the home page.
function goBack() {
  let back = '';
  try { back = sessionStorage.getItem('hub.back') || ''; sessionStorage.removeItem('hub.back'); } catch {}
  if (back.startsWith(new URL('./cozy/', location.href).href)) location.replace(back);
  else go('/');
}

let toastTimer;
function toast(msg) {
  state.toast = msg;
  render();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { state.toast = ''; render(); }, 2600);
}

/* ---------- Data subscriptions ---------- */

let roomUnsub = null;
let lobbiesUnsub = null;

function watchRoom(code) {
  if (state.roomCode === code) return;
  stopRoom();
  state.roomCode = code;
  state.room = null;
  state.roomMissing = false;
  state.ui = {};
  const r = ref(db, `rooms/${code}`);
  let last = null;
  const cb = onValue(r, (snap) => {
    const room = snap.val();
    const chat = takeChat(room);
    const now = JSON.stringify(room);
    const same = now === last;
    last = now;
    if (same && room) { chatFor(state.room, chat); return; } // only the chat changed: leave the game alone
    state.room = room;
    state.roomMissing = !snap.exists();
    chatFor(room, chat);
    tellHere();
    afterRoomChange();
    render();
  }, (err) => { console.error(err); state.roomMissing = true; render(); });
  roomUnsub = () => off(r, 'value', cb);
}
// Cozy Isles has the chat on its own page (src/cozy-bridge.js).
function chatFor(room, chat) {
  showChat(room && !GAME_MODULES[room.game]?.takeover ? { db, room, chat, code: state.roomCode, uid: state.uid } : null);
}
function stopRoom() {
  showChat(null);
  if (roomUnsub) roomUnsub();
  roomUnsub = null;
  state.roomCode = null;
  state.room = null;
}

function watchLobbies() {
  if (lobbiesUnsub) return;
  const q = query(ref(db, 'lobbies'), orderByChild('createdAt'), limitToLast(25));
  const cb = onValue(q, (snap) => {
    const list = [];
    snap.forEach((c) => { list.push({ code: c.key, ...c.val() }); });
    state.lobbies = list.reverse();
    cleanUpMyOldTables(list);
    render();
  }, (err) => console.error(err));
  lobbiesUnsub = () => off(q, 'value', cb);
}

// Tables for games that were removed from the hub, or left open for days,
// are hidden from everyone. When their host opens the hub, they're deleted.
const listingIsLive = (l) => !!GAME_MODULES[l.game] && isListed(l);
const cleanedUp = new Set();
function cleanUpMyOldTables(list) {
  for (const l of list) {
    if (cleanedUp.has(l.code) || l.code === state.roomCode) continue;
    const gone = !GAME_MODULES[l.game];
    // A Cozy Isles game can be paused for days, so its island is kept a week.
    const stale = Date.now() - (l.createdAt || 0) > LOBBY_MAX_AGE * (l.game === 'cozy' ? 21 : 3);
    cleanedUp.add(l.code);
    get(ref(db, `rooms/${l.code}/host`)).then(async (snap) => {
      if (snap.val() !== state.uid) return;
      if (gone || stale) {
        await update(ref(db), { [`lobbies/${l.code}`]: null });
        if (l.game === 'cozy') await remove(ref(db, `cozy/${l.code}`)).catch(() => {});
        return remove(ref(db, `rooms/${l.code}`));
      }
      // A game I hosted that already ended, but is still listed: unlist it.
      const status = (await get(ref(db, `rooms/${l.code}/status`))).val();
      if (status === 'over') return remove(ref(db, `lobbies/${l.code}`));
    }).catch(() => {});
  }
}

// Keep my entry in "On the site now" in step with what I'm doing.
function tellHere() {
  if (!state.uid) return;
  const room = state.room;
  const seated = state.route.name === 'room' && room?.players?.[state.uid];
  iAmHere({
    db, uid: state.uid, online: state.connected, profile: state.profile,
    place: seated ? { game: room.game, status: room.status, code: state.roomCode, name: room.name, open: !room.settings?.private && !room.settings?.locked && room.status !== 'over' } : null,
  });
}

// Keep my seat marked online while this page is open.
function watchPresence() {
  onValue(ref(db, '.info/connected'), (snap) => {
    state.connected = !!snap.val();
    tellHere();
    if (state.connected) {
      lastListing = '';
      markOnline();
      if (state.route.name === 'home') findMyTable(); // the app woke up on the home page
    }
    render();
  });
}
function markOnline() {
  const code = state.roomCode;
  if (!code || !state.room?.players?.[state.uid]) return;
  const r = ref(db, `rooms/${code}/players/${state.uid}/online`);
  onDisconnect(r).set(false);
  set(r, true).catch(() => {});
}

let lastOnlineMark = '';
function afterRoomChange() {
  const room = state.room;
  const code = state.roomCode;
  if (!room || !state.uid) return;
  const me = room.players?.[state.uid];
  if (!me && isKicked(room, state.uid)) {
    if (!state.ui.kicked) { state.ui.kicked = true; lastOnlineMark = ''; forgetTable(code); stepOut(db, code, state.uid); }
    return;
  }
  state.ui.kicked = false;
  if (me && !state.ui.left) { if (room.status === 'over') forgetTable(code); else rememberTable(code); }

  // Join automatically when arriving from a link (profile is already set).
  if (!me && state.profile && !state.ui.joining && !state.ui.left && !room.settings?.locked) {
    joinRoom(code);
    return;
  }
  if (me && lastOnlineMark !== code && state.connected) {
    lastOnlineMark = code;
    markOnline();
  }
  if (me && me.online === false && state.connected) markOnline();

  maybeClaimHost();
  if (room.host === state.uid) {
    syncLobbyListing();
    keepOut(db, code, room);
    const mod = GAME_MODULES[room.game];
    if (mod?.hostTick) mod.hostTick(gameCtx());
  }
}

// If the host's phone goes away, the longest-seated online player takes over.
function maybeClaimHost() {
  const room = state.room;
  const players = room.players || {};
  const host = players[room.host];
  if (host && host.online !== false) return;
  const online = Object.entries(players).filter(([, p]) => p.online).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
  if (online[0]?.[0] === state.uid && room.host !== state.uid) {
    set(ref(db, `rooms/${state.roomCode}/host`), state.uid).catch(() => {});
  }
}

let lastListing = '';
function syncLobbyListing() {
  const room = state.room;
  const players = Object.values(room.players || {});
  const listing = {
    game: room.game,
    name: room.name,
    hostName: room.players?.[room.host]?.name || '',
    createdAt: room.createdAt || Date.now(),
    count: players.length,
    online: players.filter((p) => p.online).length,
    status: room.status === 'lobby' ? 'lobby' : 'playing',
    deck: room.settings?.deck || 'family',
  };
  // Private tables and finished games don't belong in Open tables.
  if (room.settings?.private || room.status === 'over') {
    if (lastListing === `hidden:${state.roomCode}`) return;
    lastListing = `hidden:${state.roomCode}`;
    onDisconnect(ref(db, `lobbies/${state.roomCode}`)).cancel().catch(() => {});
    remove(ref(db, `lobbies/${state.roomCode}`)).catch((e) => console.warn('listing', e));
    return;
  }
  const key = JSON.stringify(listing);
  if (key === lastListing) return;
  lastListing = key;
  const lr = ref(db, `lobbies/${state.roomCode}`);
  set(lr, listing).catch((e) => console.warn('listing', e));
  // If the host's page closes and nobody takes over, the table is listed as
  // "host stepped away" for a while, then hidden (see tables.js).
  onDisconnect(lr).update({ online: 0, awayAt: serverTimestamp() }).catch(() => {});
}

// I host this table and I'm back in the app, but only on the home page: list the
// table again, as "host stepped away" until someone is actually sitting at it.
async function relistMyTable(code, room) {
  if (room.host !== state.uid || room.settings?.private) return;
  const lr = ref(db, `lobbies/${code}`);
  const l = (await get(lr)).val();
  if (l && !isAway(l)) return;
  const players = Object.values(room.players || {});
  const online = players.filter((p) => p.online).length;
  // Someone may have opened the table while we were looking.
  if (state.route.name !== 'home') return;
  await set(lr, {
    game: room.game, name: room.name, hostName: room.players[state.uid].name || '',
    createdAt: room.createdAt || Date.now(), count: players.length, online,
    status: room.status === 'lobby' ? 'lobby' : 'playing', deck: room.settings?.deck || 'family',
    ...(online ? {} : { awayAt: serverTimestamp() }),
  });
}

// Still seated somewhere? Offer the way back, since phones close apps in the background.
async function findMyTable() {
  const code = rememberedTable();
  if (state.myTable?.code !== code) state.myTable = null;
  if (!code) return;
  try {
    const room = (await get(ref(db, `rooms/${code}`))).val();
    if (!room?.players?.[state.uid] || room.status === 'over' || !GAME_MODULES[room.game]) { forgetTable(code); state.myTable = null; render(); return; }
    if (state.route.name !== 'home') return;
    state.myTable = { code, name: room.name, game: room.game, status: room.status };
    render();
    relistMyTable(code, room).catch((e) => console.warn('listing', e));
  } catch { /* offline: ask again next time */ }
}

/* ---------- Actions ---------- */

async function joinRoom(code) {
  state.ui.joining = true;
  const p = state.profile;
  const color = freeLook(p.color, Object.entries(state.room?.players || {}).filter(([id]) => id !== state.uid).map(([, pl]) => pl.color));
  try {
    await set(ref(db, `rooms/${code}/players/${state.uid}`), {
      name: p.name, color, joinedAt: serverTimestamp(), online: true,
    });
    if (colorKey(color) !== colorKey(p.color)) toast(`${colorById(p.color).name} was taken, so you're ${colorById(color).name} at this table.`);
  } catch (e) {
    console.error(e);
    toast("Couldn't join that table.");
  }
  state.ui.joining = false;
}

async function createTable() {
  const d = state.drafts;
  const gameId = state.ui.newGame || playableGames()[0]?.id;
  const mod = GAME_MODULES[gameId];
  if (!mod) { toast('Pick a game first.'); return; }
  const name = (d['table-name'] || `${state.profile.name}'s table`).trim().slice(0, 40);
  const settings = { ...(mod.defaultSettings || {}), deck: state.ui.newDeck || 'family' };
  if (state.ui.newPrivate) settings.private = true;
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = newCode();
    const now = Date.now();
    try {
      await update(ref(db), {
        [`rooms/${code}`]: {
          host: state.uid, game: gameId, name, createdAt: now, status: 'lobby', settings,
          players: { [state.uid]: { name: state.profile.name, color: state.profile.color, joinedAt: now, online: true } },
        },
        ...(settings.private ? {} : { [`lobbies/${code}`]: {
          game: gameId, name, hostName: state.profile.name, createdAt: now, count: 1, online: 1, status: 'lobby', deck: settings.deck,
        } }),
      });
      state.drafts['table-name'] = '';
      go(`/r/${code}`);
      return;
    } catch (e) {
      console.warn('code taken or denied, retrying', e?.code);
    }
  }
  toast("Couldn't start a table. Check your connection and try again.");
}

async function leaveTable() {
  const code = state.roomCode;
  const room = state.room;
  if (!code || !room) return go('/');
  if (room.status !== 'lobby' && room.status !== 'over') {
    const msg = room.host === state.uid
      ? 'Leave this game? Someone else still here will take over as host, and the game carries on without you.'
      : 'Leave this game? The others will carry on without you.';
    if (!confirm(msg)) return;
  }
  state.ui.left = true;
  forgetTable(code);
  const others = Object.entries(room.players || {}).filter(([id, p]) => id !== state.uid && p.online);
  try {
    if (room.host === state.uid) {
      if (others.length) {
        await set(ref(db, `rooms/${code}/host`), others[0][0]);
      } else {
        await remove(ref(db, `lobbies/${code}`));
        await remove(ref(db, `private/${code}`));
        if (room.game === 'cozy') await remove(ref(db, `cozy/${code}`)).catch(() => {});
        await remove(ref(db, `rooms/${code}`));
        go('/');
        return;
      }
    }
    await onDisconnect(ref(db, `rooms/${code}/players/${state.uid}/online`)).cancel();
    await remove(ref(db, `rooms/${code}/players/${state.uid}`));
  } catch (e) { console.warn(e); }
  go('/');
}

async function share(code) {
  const url = roomLink(code);
  const text = `Come play with us on ${HUB_NAME}! Room code ${code}`;
  if (navigator.share) {
    try { await navigator.share({ title: HUB_NAME, text, url }); return; } catch { /* cancelled */ }
  }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Paste it in a text to the family.'); }
  catch { prompt('Copy this link:', url); }
}

/* ---------- Screens ---------- */

function topbar() {
  const p = state.profile;
  return `<header class="topbar">
    <a class="brand" href="#/" aria-label="${HUB_NAME} home">${brandMark}<span class="display wordmark">My Board<span>Room</span></span></a>
    ${p ? `<a class="me-chip" href="#/me" aria-label="Edit your name and look">${token(p.color, 34)}<span>${esc(p.name)}</span></a>` : ''}
  </header>
  ${usingEmulator ? '<p class="banner small" style="margin-bottom:14px">Test mode: running on the local Firebase emulator, not the real database.</p>' : ''}
  ${state.uid && !state.connected ? '<p class="banner small" style="margin-bottom:14px">Reconnecting…</p>' : ''}`;
}

const colorPicker = (selected, taken, action) => lookPicker(selected, taken, (look) => `data-action="${action}" data-color="${look}"`);

function profileScreen() {
  const p = state.profile || {};
  const name = state.drafts['profile-name'] ?? p.name ?? '';
  const color = state.ui.pickColor || p.color || 'blue';
  const pending = state.route.name === 'room' ? state.route.code : null;
  return `${topbar()}
  <main class="card stack pop" style="max-width:560px;margin:0 auto">
    <div class="profile-hero">${token(color, 96, colorById(color).full)}</div>
    <h1 class="center">${p.name ? 'Your profile' : `Welcome to ${HUB_NAME}!`}</h1>
    <p class="center muted">${pending ? `You're joining table <strong>${esc(pending)}</strong>. ` : ''}Pick a name and a look. No account needed: this device remembers you.</p>
    <label class="field">Your name
      <input type="text" id="profile-name" maxlength="24" autocomplete="nickname" placeholder="Grandma Jo" value="${esc(name)}">
    </label>
    <div class="stack" style="gap:8px"><strong>Your look</strong><p class="small muted">Mix any color, pattern and icon.</p>${colorPicker(color, [], 'pick-color')}</div>
    <button class="btn primary block" data-action="save-profile">${pending ? 'Join the table' : 'Save'}</button>
    ${p.name ? '<button type="button" class="linkish center" data-action="profile-cancel">Cancel</button>' : ''}
    ${accountBlock()}
    ${p.name ? `<a class="linkish center" href="#/app">${isApp ? 'Share the app' : 'Get the phone app'}</a>` : ''}
  </main>`;
}

function timeAgo(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  return `${Math.round(m / 60)} hr ago`;
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const PARADE = ['blue.stripes.star', 'orange.solid.dog', 'sky.dots.kitten', 'red.gingham.heart', 'yellow.solid.sun', 'plaid.party.none', 'green.waves.fish', 'purple.stars.moon', 'pink.dots.cupcake', 'navy.zigzag.boat', 'mint.solid.bunny'];

function myTableCard() {
  const t = state.myTable;
  if (!t) return '';
  return `<section class="app-card back">
    <span class="grow"><strong>${esc(t.name)}</strong><span class="small">${esc(gameById(t.game)?.name || '')} · your seat is saved</span></span>
    <a class="btn small" href="#/r/${esc(t.code)}">Go back in</a>
  </section>`;
}

function installCard() {
  if (!showInstallCard()) return '';
  return `<section class="app-card">${brandMark}
    <span class="grow"><strong>Get the app</strong><span class="small muted">Free, on your home screen.</span></span>
    <a class="btn small primary" href="#/app">Get it</a>
    <button type="button" class="shut" data-action="hide-app-card" aria-label="Hide this">×</button>
  </section>`;
}

function appScreen() {
  const iphone = `<h2>iPhone and iPad</h2><ol class="app-steps">
      <li>Open <strong>${esc(location.host)}</strong> in Safari.</li>
      <li>Tap the <strong>Share</strong> button (a square with an arrow pointing up). If you don't see it, tap <strong>•••</strong> first.</li>
      <li>Scroll down and tap <strong>Add to Home Screen</strong>. It may be under <strong>View More</strong>.</li>
      <li>Leave <strong>Open as Web App</strong> on if you see it, then tap <strong>Add</strong>.</li>
    </ol>`;
  const android = `<h2>Android</h2>${canInstallNow() ? '<button class="btn primary block" data-action="install-app">Install the app</button>' : `<ol class="app-steps">
      <li>Open <strong>${esc(location.host)}</strong> in Chrome.</li>
      <li>Tap the <strong>⋮</strong> menu at the top right.</li>
      <li>Tap <strong>Add to Home screen</strong>, then <strong>Install</strong>.</li>
    </ol>`}`;
  return `${topbar()}
  <main class="card stack pop" style="max-width:560px;margin:0 auto;gap:20px">
    <h1>${isApp ? 'You have the app' : 'Get the app'}</h1>
    <p class="muted">${isApp ? "To help someone else get it, share the steps below." : `${HUB_NAME} on your home screen, in its own full screen. It's free and updates itself.`}</p>
    ${isAndroid ? android : isIOS ? iphone : iphone + android}
    <p class="banner small">The app may ask for your name and look once. On iPhone, links in texts open in Safari, so to join from the app tap <strong>Join</strong> and type the code or paste the link.</p>
    <h2>On the TV</h2>
    <p>Open <strong>${esc(location.host)}/tv</strong> in your TV's web browser (on Fire TV, the Silk app). Pick a table and it shows the game big, while everyone plays on their phones.</p>
    ${isApp ? '<button class="btn block" data-action="share-app">Share the app</button>' : ''}
    <a class="linkish center" href="#/">Back</a>
  </main>`;
}

// Tabs along the bottom, only in the installed app and never during a game.
function appTabs() {
  const at = state.route.name;
  const tab = (name, href, icon, label, extra = '') => `<a href="${href}" ${extra} ${at === name ? 'aria-current="page"' : ''}>${icon}<span>${label}</span></a>`;
  return `<nav class="app-tabs" aria-label="Main">
    ${tab('home', '#/', icons.games, 'Games')}
    ${tab('create', '#/new', icons.plus, 'Start', 'data-action="choose-new-game" data-game=""')}
    ${tab('join', '#/join', icons.key, 'Join')}
    ${tab('profile', '#/me', icons.me, 'Me')}
  </nav>`;
}

function hereCard() {
  const list = whoIsHere();
  const open = !!state.ui.hereOpen;
  const where = (p) => {
    if (!p.game) return 'Looking around';
    const g = gameById(p.game)?.name || 'a game';
    return `${p.playing ? 'Playing' : 'Waiting to play'} ${g}${p.table ? ` · ${p.table}` : ''}`;
  };
  return `<section class="card here pop">
    <button type="button" class="here-top" data-action="here" aria-expanded="${open}">
      <span class="pulse"></span><strong>On the site now</strong><span class="here-faces" aria-hidden="true">${list.slice(0, 5).map((p) => token(p.color, 28)).join('')}</span><b>${list.length}</b><span class="here-arrow" aria-hidden="true">${open ? '−' : '+'}</span>
    </button>
    ${open ? `<ul>${list.map((p) => `<li>${token(p.color, 36)}<span class="grow"><strong>${esc(p.name)}${p.id === state.uid ? ' (you)' : ''}</strong><span class="small muted">${esc(where(p))}</span></span>${p.code && p.id !== state.uid ? `<a class="btn small" href="#/r/${esc(p.code)}">Join</a>` : ''}</li>`).join('') || '<li class="muted">Nobody is showing right now.</li>'}</ul>
      <div class="here-foot"><span class="small muted">${hiding() ? "You're hidden. Nobody sees you in this list." : 'Everyone on the site can see this list. Private tables are never named.'}</span><button type="button" class="btn small" data-action="here-hide">${hiding() ? 'Show me' : 'Hide me'}</button></div>` : ''}
  </section>`;
}

function homeScreen() {
  const p = state.profile;
  const fresh = state.lobbies.filter(listingIsLive);
  const ready = GAMES.filter((g) => g.ready);
  const soon = GAMES.filter((g) => !g.ready);
  const cat = currentShelf(ready);
  const shown = cat === 'all' ? ready : ready.filter((g) => gameCats(g.id).includes(cat));
  return `${topbar()}
  ${myTableCard()}${installCard()}
  <div class="home">
    <section class="hero pop">
      <div class="hero-text">
        <p class="eyebrow">${greeting()}, ${esc(p.name)}</p>
        <h1 class="hero-title">Game night,<br><em>reserved.</em></h1>
        <p class="hero-sub">Open a table, send the link, and play together from any phone or laptop.</p>
      </div>
      <div class="stack" style="gap:20px">
        <div class="hero-actions">
          <a class="btn primary big" href="#/new" data-action="choose-new-game" data-game="">${icons.plus} Start a table</a>
          <a class="btn glass big" href="#/join">${icons.key} Join with a code</a>
        </div>
        <div class="hero-foot"><div class="parade" aria-hidden="true">${PARADE.map((l) => token(l, 26)).join('')}</div><span>No sign-up. Just a name and a look.</span></div>
      </div>
    </section>

    <section class="card tables-card pop">
      <div class="section-head">
        <div><p class="kicker">Live</p><h2>Open tables</h2></div>
        ${fresh.length ? `<span class="live-pill"><span class="pulse"></span>${fresh.length} open</span>` : ''}
      </div>
      ${fresh.length ? `<div class="tables">${fresh.map((l) => {
        const g = gameById(l.game);
        return `<a class="table-row" href="#/r/${esc(l.code)}" style="--grad:${g?.grad || 'var(--ink)'}">
          <span class="table-art">${gameArt[g?.art] || ''}</span>
          <span class="grow">
            <span class="table-name">${esc(l.name)}</span>
            <span class="small muted table-meta">${esc(g?.name || l.game)} · ${tableStatus(l)} · ${timeAgo(l.createdAt)}</span>
            <span class="table-tags">${GAME_MODULES[l.game]?.noCardLevel ? '' : `<span class="badge ${esc(l.deck)}">${esc(levelById(l.deck).name)}</span>`}<span class="badge">${icons.people} ${l.count || 1}</span></span>
          </span>
          <span class="btn small primary join-btn">Join</span>
        </a>`;
      }).join('')}</div>`
        : `<div class="empty">${emptyTable}<p><strong>It's quiet in here.</strong><br><span class="muted small">Start a table and it will show up for everyone.</span></p></div>`}
      <p class="tip">${icons.chat} Share a table's link in the family group chat and everyone can jump straight in.</p>
    </section>

    ${hereCard()}

    <section class="games-wrap">
      <div class="section-head"><div><p class="kicker">The collection</p><h2>Games</h2></div></div>
      ${shelfChips(ready)}
      ${cat === 'all' ? shelfRows(ready) : `<div class="shelf featured">${shown.map(homeTile).join('')}</div>`}
      <div class="section-head soon-head"><h3>Coming soon</h3><span class="small muted">In the workshop</span></div>
      <div class="soon-row">${soon.map((g) => `
        <div class="soon-tile" style="--grad:${g.grad}">
          <span class="soon-art">${gameArt[g.art] || ''}</span>
          <span><strong>${esc(g.name)}</strong><span class="small muted">${esc(g.blurb)}</span></span>
        </div>`).join('')}</div>
    </section>
  </div>`;
}

const icons = {
  games: '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="4.5"/><g fill="currentColor" stroke="none"><circle cx="8.8" cy="8.8" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="15.2" cy="15.2" r="1.5"/></g></svg>',
  me: '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c.6-4 3.6-6 7.5-6s6.9 2 7.5 6"/></svg>',
  plus: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  key: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/></svg>',
  people: '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="9" cy="8" r="4"/><path d="M1.5 21c0-4.4 3.4-7.5 7.5-7.5s7.5 3.1 7.5 7.5z"/><circle cx="17.5" cy="9" r="3"/><path d="M15.8 14.2c3.7-.5 6.7 2.3 6.7 6.8h-4.6c0-2.6-.8-5-2.1-6.8z"/></svg>',
  chat: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H11l-5 4v-4H4z"/></svg>',
  arrow: '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  clock: '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  play: '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M7 4.5v15l12-7.5z"/></svg>',
};

const emptyTable = `<svg class="empty-art" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="32" cy="34" rx="22" ry="8"/><path d="M14 38v10M50 38v10M32 42v12"/><rect x="25" y="20" width="10" height="10" rx="2.5" transform="rotate(-12 30 25)"/></svg>`;

// Filter chips above the games: "All" plus each shelf that has a game on it.
const SHELF_KEY = 'boardroom-shelf';
function currentShelf(ready) {
  const saved = state.ui.shelf ?? (() => { try { return localStorage.getItem(SHELF_KEY); } catch { return null; } })();
  return ready.some((g) => gameCats(g.id).includes(saved)) ? saved : 'all';
}
function shelfChips(ready) {
  const cat = currentShelf(ready);
  const shelves = CATEGORIES.map((c) => ({ ...c, n: ready.filter((g) => gameCats(g.id).includes(c.id)).length })).filter((c) => c.n);
  const chip = (id, name, n) => `<button type="button" class="filter-chip" data-action="pick-shelf" data-shelf="${id}" aria-pressed="${cat === id}">${esc(name)}<span class="filter-n">${n}</span></button>`;
  return `<div class="filter-row" role="group" aria-label="Filter games by type">${chip('all', 'All', ready.length)}${shelves.map((c) => chip(c.id, c.name, c.n)).join('')}</div>`;
}

const homeTile = (g) => gameTile(g, g.external ? `href="${g.external}" target="_blank" rel="noopener"` : `href="#/new" data-action="choose-new-game" data-game="${g.id}"`);

// Under "All": one labeled row per category. A game in two categories shows in both.
function shelfRows(ready) {
  const rows = CATEGORIES.map((c) => ({ ...c, games: ready.filter((g) => gameCats(g.id).includes(c.id)) }));
  const loose = ready.filter((g) => !gameCats(g.id).length);
  if (loose.length) rows.push({ id: 'more', name: 'More games', games: loose });
  return rows.filter((r) => r.games.length).map((r) => `
    <section class="shelf-row" aria-labelledby="shelf-${r.id}">
      <div class="shelf-head">
        <h3 id="shelf-${r.id}">${esc(r.name)}<span class="shelf-count">${r.games.length}</span></h3>
        ${r.id === 'more' ? '' : `<button type="button" class="linkish shelf-more" data-action="pick-shelf" data-shelf="${r.id}">View ${icons.arrow}</button>`}
      </div>
      <div class="shelf">${r.games.map(homeTile).join('')}</div>
    </section>`).join('');
}

// "2 to 8 players · 15 min" becomes two small tags with icons.
function metaTags(meta) {
  const [players, time] = String(meta || '').split(' · ');
  if (!time) return `<span>${esc(meta)}</span>`;
  return `<span class="meta-tags"><span class="meta-tag">${icons.people} ${esc(players.replace(/ players?$/, ''))}</span><span class="meta-tag">${icons.clock} ${esc(time)}</span></span>`;
}

function gameTile(g, attrs, pressed) {
  const tag = g.ready ? 'a' : 'div';
  return `<${tag} class="game ${g.ready ? '' : 'soon'}" style="--grad:${g.grad || 'var(--ink)'}" ${attrs} ${pressed !== undefined ? `aria-pressed="${pressed}" role="button" tabindex="0"` : ''}>
    <div class="game-art">${gameArt[g.art] || ''}${g.external ? '<span class="sticker">Plays in Claude</span>' : ''}</div>
    <div class="game-body">
      <h3>${esc(g.name)}</h3>
      <p class="small muted">${esc(g.blurb)}</p>
      <p class="game-meta">${metaTags(g.meta)}${pressed === undefined && g.ready ? `<span class="play-chip">Play ${icons.arrow}</span>` : ''}</p>
    </div>
  </${tag}>`;
}

// The game this table is for, with a way to switch.
function gamePickBlock(playable, gameId) {
  const g = gameById(gameId);
  return `<div class="picked-game" style="--grad:${g.grad || 'var(--ink)'}">
    <span class="picked-art">${gameArt[g.art] || ''}</span>
    <span class="grow"><strong>${esc(g.name)}</strong><span class="small muted">${esc(g.blurb)}</span>${metaTags(g.meta)}</span>
    ${playable.length > 1 ? `<button type="button" class="btn small" data-action="change-game">Change</button>` : ''}
  </div>`;
}

// One compact row per game on the Pick a game list.
function pickRow(g, on) {
  return `<button type="button" class="pick-row" data-action="choose-new-game" data-game="${g.id}" aria-pressed="${on}" style="--grad:${g.grad || 'var(--ink)'}">
    <span class="picked-art">${gameArt[g.art] || ''}</span>
    <span class="grow"><strong>${esc(g.name)}</strong><span class="small muted">${esc(g.blurb)}</span>${metaTags(g.meta)}</span>
    <span class="pick-go">${icons.arrow}</span>
  </button>`;
}

function privacyPicker(isPrivate, action) {
  return `<div class="levels" role="group" aria-label="Who can find this table" style="grid-template-columns:repeat(2,1fr)">
    <button type="button" class="level" data-action="${action}" data-v="0" aria-pressed="${!isPrivate}"><strong>Open</strong><span>Shows in Open tables for anyone on ${HUB_NAME}.</span></button>
    <button type="button" class="level" data-action="${action}" data-v="1" aria-pressed="${isPrivate}"><strong>Private</strong><span>Hidden. Only people with your link or code can join.</span></button>
  </div>`;
}

function levelPicker(selected, action = 'pick-deck') {
  return `<div class="levels" role="group" aria-label="Card level">${DECK_LEVELS.map((l) => `
    <button type="button" class="level" data-action="${action}" data-level="${l.id}" aria-pressed="${l.id === selected}">
      <strong>${l.name}</strong><span>${l.blurb}</span>
    </button>`).join('')}</div>`;
}

function createScreen() {
  const playable = playableGames();
  if (!playable.length) {
    const cozy = GAMES.find((g) => g.external);
    return `${topbar()}
  <main class="card stack pop center" style="max-width:560px;margin:0 auto">
    <h1>New games are on the way</h1>
    <p class="muted">There's no game to start in ${HUB_NAME} just yet. The next one is being built.</p>
    ${cozy ? `<a class="btn primary block" href="${cozy.external}" target="_blank" rel="noopener">Play ${esc(cozy.name)} in Claude</a>` : ''}
    <a class="linkish center" href="#/">Back</a>
  </main>`;
  }
  const chosen = state.ui.newGame && GAME_MODULES[state.ui.newGame] ? state.ui.newGame : null;
  // No game picked yet (they pressed Start a table): show the list first, nothing else.
  if (!chosen || state.ui.pickingGame) {
    return `${topbar()}
  <main class="card stack pop" style="max-width:820px;margin:0 auto">
    <h1>Pick a game</h1>
    <div class="pick-list">${playable.map((g) => pickRow(g, g.id === chosen)).join('')}</div>
    <a class="linkish center" href="#/">Back</a>
  </main>`;
  }
  const gameId = chosen;
  const deck = state.ui.newDeck || 'family';
  return `${topbar()}
  <main class="card stack pop" style="max-width:720px;margin:0 auto">
    <h1>Start a table</h1>
    ${gamePickBlock(playable, gameId)}
    <label class="field">Table name
      <input type="text" id="table-name" maxlength="40" placeholder="${esc(state.profile.name)}'s table" value="${esc(state.drafts['table-name'] || '')}">
    </label>
    ${GAME_MODULES[gameId].noCardLevel ? '' : `<div class="stack" style="gap:8px"><strong>Card level</strong>${levelPicker(deck, 'new-deck')}</div>`}
    <div class="stack" style="gap:8px"><strong>Who can find it</strong>${privacyPicker(!!state.ui.newPrivate, 'new-private')}</div>
    <button class="btn primary block" data-action="create">Open the table</button>
    <a class="linkish center" href="#/">Back</a>
  </main>`;
}

function joinScreen() {
  const code = state.drafts['join-code'] || '';
  return `${topbar()}
  <main class="card stack pop" style="max-width:480px;margin:0 auto">
    <h1>Join a table</h1>
    <p class="muted">Type the 4-letter code from the host's screen, or paste the link they sent.</p>
    <label class="field">Room code
      <input type="text" id="join-code" class="code-input" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="${esc(code)}">
    </label>
    <button class="btn primary block" data-action="join-code">Join</button>
    <a class="linkish center" href="#/">Back</a>
  </main>`;
}

function seatsBlock(room) {
  const players = Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
  return `<div class="seats">${players.map(([id, p]) => `
    <div class="seat ${p.online ? '' : 'away'}">
      ${token(p.color, 38, colorById(p.color).full)}
      <div style="min-width:0">
        <div class="name">${esc(p.name)}${id === state.uid ? ' (you)' : ''}</div>
        <div class="small muted">${id === room.host ? 'Host · ' : ''}${p.online ? 'here' : 'away'}</div>
      </div>
      ${room.host === state.uid && id !== state.uid ? `<button type="button" class="seat-x" data-action="eject" data-uid="${esc(id)}" aria-label="Remove ${esc(p.name)}">×</button>` : ''}
    </div>`).join('')}
    <button class="seat empty" data-action="share" style="font:inherit;cursor:pointer">+ Invite someone</button>
  </div>`;
}

function waitingRoom(room) {
  const isHost = room.host === state.uid;
  const mod = GAME_MODULES[room.game];
  const game = gameById(room.game);
  const deck = room.settings?.deck || 'family';
  const taken = new Set(Object.entries(room.players || {}).filter(([id]) => id !== state.uid).map(([, p]) => p.color));
  const me = room.players?.[state.uid];
  const count = Object.keys(room.players || {}).length;
  return `<div class="grid-2">
    <section class="card stack pop">
      <div class="row" style="justify-content:space-between">
        <div><p class="small muted">${esc(game?.name || '')}</p><h1>${esc(room.name)}</h1></div>
        ${mod.noCardLevel ? '' : `<span class="badge ${deck}">${levelById(deck).name} cards</span>`}
      </div>
      <div class="center stack" style="gap:6px;padding:10px 0">
        <p class="small muted">Room code</p>
        <div class="code-big" aria-label="Room code ${[...state.roomCode].join(' ')}">${esc(state.roomCode)}</div>
      </div>
      <p class="small muted center">Got a TV? Open <strong>${esc(location.host)}/tv</strong> in its web browser and pick this table to watch on the big screen.</p>
      <div class="row"><button class="btn sun" data-action="share" style="flex:1">Share the link</button><button class="btn" data-action="copy-link" style="flex:1">Copy link</button></div>
      <h2>At the table (${count})</h2>
      ${seatsBlock(room)}
      ${me ? `<details><summary style="cursor:pointer;font-weight:700;min-height:44px;display:flex;align-items:center">Change my look</summary>${colorPicker(me.color, taken, 'seat-color')}</details>` : ''}
    </section>
    <section class="card stack pop">
      ${mod.lobbyPanel ? mod.lobbyPanel(gameCtx()) : ''}
      ${isHost ? `
        ${mod.noCardLevel ? '' : `<div class="stack" style="gap:8px"><strong>Card level</strong>${levelPicker(deck, 'room-deck')}</div>`}
        <div class="stack" style="gap:8px"><strong>Who can find it</strong>${privacyPicker(!!room.settings?.private, 'room-private')}</div>
        ${lockToggle(room)}
        <button class="btn go block" data-action="start" ${count < (mod.minPlayers || 2) ? 'disabled' : ''}>Start the game</button>
        <p class="small muted center">${count < 3 ? `Best with 3 or more players. You can start with ${mod.minPlayers === 1 ? 'just you to practice' : '2 to try it out'}.` : 'Everyone here? Start when ready.'}</p>`
        : `<p class="banner center">Waiting for ${esc(room.players?.[room.host]?.name || 'the host')} to start…</p>`}
      <button class="linkish" data-action="leave">Leave this table</button>
    </section>
  </div>`;
}

function lockToggle(room) {
  const locked = !!room.settings?.locked;
  return `<div class="row" style="justify-content:space-between;gap:10px">
    <div><strong>${locked ? 'Table closed' : 'Table open to new players'}</strong><p class="small muted">${locked ? 'Nobody new can join, even with the link.' : 'Close it once everyone is here.'}</p></div>
    <button class="btn small" data-action="room-lock">${locked ? 'Reopen' : 'Close table'}</button>
  </div>`;
}

function roomScreen() {
  const code = state.route.code;
  if (state.roomMissing) {
    return `${topbar()}<main class="card stack center" style="max-width:480px;margin:0 auto">
      <h1>Table ${esc(code)} isn't open</h1><p class="muted">Check the code, or ask the host to send the link again.</p>
      <a class="btn primary" href="#/join">Try another code</a><a class="linkish" href="#/">Back to ${HUB_NAME}</a></main>`;
  }
  const room = state.room;
  if (!room) return `${topbar()}<p class="center muted">Opening table ${esc(code)}…</p>`;
  if (!room.players?.[state.uid]) {
    if (isKicked(room, state.uid)) return `${topbar()}<main class="card stack center" style="max-width:480px;margin:0 auto"><h1>You're no longer at this table</h1><p class="muted">The host removed you from ${esc(room.name)}. If that was a mistake, ask them to let you back in.</p><a class="btn primary" href="#/">Back to ${HUB_NAME}</a></main>`;
    if (state.ui.left) return `${topbar()}<main class="card stack center" style="max-width:480px;margin:0 auto"><h1>You left ${esc(room.name)}</h1><button class="btn primary" data-action="rejoin">Join again</button><a class="linkish" href="#/">Back to ${HUB_NAME}</a></main>`;
    if (room.settings?.locked) return `${topbar()}<main class="card stack center" style="max-width:480px;margin:0 auto"><h1>${esc(room.name)} is closed</h1><p class="muted">The host closed this table to new players. Ask them to reopen it.</p><a class="linkish" href="#/">Back to ${HUB_NAME}</a></main>`;
    return `${topbar()}<p class="center muted">Taking a seat…</p>`;
  }
  const mod = GAME_MODULES[room.game];
  if (!mod) return `${topbar()}<p class="card">This table is for a game this hub doesn't have yet.</p>`;
  // A game with its own lobby and screens on another page (Cozy Isles).
  if (mod.takeover) return `${topbar()}${mod.takeover(gameCtx())}`;
  if (room.status === 'lobby') return `${topbar()}${waitingRoom(room)}`;
  const isHost = room.host === state.uid;
  const foot = `<div class="room-foot">
    ${isHost && room.status !== 'over' ? '<button class="btn small" data-action="end-game">End game for everyone</button>' : ''}
    ${isHost && room.status !== 'over' ? '<button class="btn small" data-action="players">Remove a player</button>' : ''}
    ${isHost ? `<button class="btn small" data-action="room-lock">${room.settings?.locked ? 'Reopen table' : 'Close table to new players'}</button>` : ''}
    <button class="btn small" data-action="leave">Leave table</button>
  </div>`;
  return `${topbar()}${mod.render(gameCtx())}${foot}`;
}

function gameCtx() {
  return {
    db, room: state.room, code: state.roomCode, uid: state.uid,
    isHost: state.room?.host === state.uid,
    me: state.room?.players?.[state.uid],
    ui: state.ui, drafts: state.drafts, toast, render,
    levelPicker,
  };
}

/* ---------- Render with focus kept ---------- */

let lastScreenKey = '';
let renderGen = 0;
function render() {
  // A game screen can write to the database while it is being drawn, and
  // that write can draw a newer screen before this one finishes. If so,
  // keep the newer one.
  const gen = ++renderGen;
  let html;
  if (!state.uid) html = `<p class="center muted" style="padding-top:30vh">Loading ${HUB_NAME}…</p>`;
  else if (!state.profile || state.route.name === 'profile') html = profileScreen();
  else if (state.route.name === 'create') html = createScreen();
  else if (state.route.name === 'join') html = joinScreen();
  else if (state.route.name === 'app') html = appScreen();
  else if (state.route.name === 'room') html = roomScreen();
  else html = homeScreen();
  if (gen !== renderGen) return;
  keepAwake(state.route.name === 'room' && !!state.room && !['lobby', 'over'].includes(state.room.status));
  if (isApp && state.uid && state.profile && state.route.name !== 'room') html += appTabs();
  if (state.toast) html += `<div class="toast" role="status">${esc(state.toast)}</div>`;

  // Play the pop-in animation only when the screen changes, not on every live update.
  const screenKey = `${state.route.name}|${state.room?.status}|${state.room?.round?.rid}|${state.room?.done?.[state.uid] ? 1 : 0}`;
  if (screenKey === lastScreenKey) html = html.replaceAll(' pop"', '"');
  lastScreenKey = screenKey;

  const active = document.activeElement;
  const focusId = active?.id;
  const sel = focusId && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
  const openDetails = [...app.querySelectorAll('details[open]')].length;
  const chipScroll = app.querySelector('.filter-row')?.scrollLeft;
  app.innerHTML = html;
  const chips = app.querySelector('.filter-row');
  if (chips) {
    // Keep the chip row where it was on live updates, and the picked chip in view.
    if (chipScroll != null) chips.scrollLeft = chipScroll;
    const on = chips.querySelector('[aria-pressed=true]');
    if (on && (on.offsetLeft < chips.scrollLeft || on.offsetLeft + on.offsetWidth > chips.scrollLeft + chips.clientWidth)) {
      chips.scrollLeft = on.offsetLeft - 16;
    }
  }
  if (openDetails) app.querySelectorAll('details').forEach((d) => { d.open = true; });
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el) { el.focus(); if (sel) try { el.setSelectionRange(sel[0], sel[1]); } catch { /* not text */ } }
  }
}

/* ---------- Events ---------- */

app.addEventListener('input', (e) => {
  const el = e.target;
  if (!el.id) return;
  if (el.id === 'join-code') el.value = (/#\/r\/([a-z]{4})/i.exec(el.value)?.[1] || /room code ([a-z]{4})\b/i.exec(el.value)?.[1] || el.value).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  state.drafts[el.id] = el.value;
});

app.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  const map = { 'profile-name': 'save-profile', 'join-code': 'join-code', 'table-name': 'create' };
  const act = map[e.target.id];
  if (act) { e.preventDefault(); handle(act, e.target); }
  else if (state.room) { const mod = GAME_MODULES[state.room.game]; mod?.onEnter?.(e.target.id, gameCtx()); }
});

// Buttons marked data-fast (Got it, Skip, Buzz) act the moment they are
// pressed. Live screens redraw every half second for the timer, and a normal
// click is lost if the button is redrawn between finger down and finger up.
app.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const el = e.target.closest('[data-action][data-fast]');
  if (!el || el.disabled) return;
  e.preventDefault();
  handle(el.dataset.action, el);
});

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  // Pointer presses on fast buttons were handled on pointerdown; keyboard
  // presses (detail 0) still come through here.
  if (el.dataset.fast !== undefined && e.detail !== 0) { e.preventDefault(); return; }
  const act = el.dataset.action;
  if (el.tagName === 'A' && act === 'choose-new-game') { state.ui.newGame = el.dataset.game || null; state.ui.pickingGame = !el.dataset.game; return; }
  e.preventDefault();
  handle(act, el);
});

async function handle(act, el) {
  const room = state.room;
  switch (act) {
    case 'pick-color': state.ui.pickColor = el.dataset.color; render(); break;
    case 'save-profile': {
      const name = (state.drafts['profile-name'] ?? state.profile?.name ?? '').trim().slice(0, 24);
      if (!name) { toast('Type your name first.'); return; }
      const color = state.ui.pickColor || state.profile?.color || 'blue';
      saveProfile({ name, color });
      tellHere();
      state.ui.pickColor = null;
      window.scrollTo(0, 0);
      if (state.route.name === 'room') { afterRoomChange(); render(); }
      else if (state.route.name === 'home') { watchLobbies(); render(); }
      else goBack();
      break;
    }
    case 'profile-cancel': goBack(); break;
    case 'google-signin': googleSignIn(); break;
    case 'google-signout': googleSignOut(); break;
    case 'pick-shelf':
      state.ui.shelf = el.dataset.shelf;
      try { localStorage.setItem(SHELF_KEY, el.dataset.shelf); } catch {}
      render(); break;
    case 'choose-new-game': state.ui.newGame = el.dataset.game; state.ui.pickingGame = false; render(); window.scrollTo(0, 0); break;
    case 'change-game': state.ui.pickingGame = true; render(); window.scrollTo(0, 0); break;
    case 'new-deck': state.ui.newDeck = el.dataset.level; render(); break;
    case 'new-rounds': state.ui.newRounds = Number(el.dataset.n); render(); break;
    case 'create': createTable(); break;
    case 'join-code': {
      const code = (state.drafts['join-code'] || '').toUpperCase();
      if (code.length !== 4) { toast('Room codes have 4 letters.'); return; }
      state.drafts['join-code'] = '';
      go(`/r/${code}`);
      break;
    }
    case 'install-app': await installNow(); render(); break;
    case 'hide-app-card': hideInstallCard(); render(); break;
    case 'share-app': {
      const url = `${location.origin}${location.pathname}#/app`;
      if (navigator.share) { try { await navigator.share({ title: HUB_NAME, text: `Get ${HUB_NAME} on your phone`, url }); } catch { /* cancelled */ } break; }
      try { await navigator.clipboard.writeText(url); toast('Link copied.'); } catch { prompt('Copy this link:', url); }
      break;
    }
    case 'share': share(state.roomCode); break;
    case 'copy-link':
      try { await navigator.clipboard.writeText(roomLink(state.roomCode)); toast('Link copied.'); }
      catch { prompt('Copy this link:', roomLink(state.roomCode)); }
      break;
    case 'seat-color':
      await update(ref(db, `rooms/${state.roomCode}/players/${state.uid}`), { color: el.dataset.color });
      saveProfile({ ...state.profile, color: el.dataset.color });
      break;
    case 'room-deck':
      await update(ref(db, `rooms/${state.roomCode}/settings`), { deck: el.dataset.level });
      break;
    case 'start': GAME_MODULES[room.game].start(gameCtx()); break;
    case 'leave': leaveTable(); break;
    case 'players': showPlayers(); break;
    case 'here': state.ui.hereOpen = !state.ui.hereOpen; render(); break;
    case 'here-hide': setHiding(!hiding()); render(); break;
    case 'eject':
      try { if (await eject(db, state.roomCode, room, el.dataset.uid)) toast('Removed. Close the table to keep new people out.'); }
      catch (e) { console.error(e); toast("Couldn't remove them. Try again."); }
      break;
    case 'new-private': state.ui.newPrivate = el.dataset.v === '1'; render(); break;
    case 'room-private': await update(ref(db, `rooms/${state.roomCode}/settings`), { private: el.dataset.v === '1' }); break;
    case 'room-lock': {
      const locked = !room.settings?.locked;
      await update(ref(db, `rooms/${state.roomCode}/settings`), { locked });
      toast(locked ? 'Table closed. Nobody new can join.' : 'Table reopened.');
      break;
    }
    case 'end-game':
      if (confirm('End the game for everyone and show the final scores?')) await update(ref(db, `rooms/${state.roomCode}`), { status: 'over' });
      break;
    case 'rejoin': state.ui.left = false; joinRoom(state.roomCode); break;
    default: {
      const mod = room && GAME_MODULES[room.game];
      if (mod?.handle) mod.handle(act, el, gameCtx());
    }
  }
}

/* ---------- Boot ---------- */

function onRoute() {
  state.route = parseRoute();
  if (state.route.name === 'room' && state.route.code === HERE) { go('/'); return; } // not a table
  if (state.route.name === 'room') watchRoom(state.route.code);
  else stopRoom();
  if (state.route.name === 'home') { watchLobbies(); if (state.uid) findMyTable(); }
  tellHere();
  window.scrollTo(0, 0);
  render();
}
window.addEventListener('hashchange', onRoute);
// Tables whose host stepped away drop off the list as time passes.
setInterval(() => { if (state.route.name === 'home' && state.lobbies.some(isAway)) render(); }, 60000);
watchInstall(() => render());

render();
signIn().then(async (user) => {
  state.uid = user.uid;
  readAccount(user);
  await syncAccountProfile();
  const t = sessionStorage.getItem('hub.toast');
  if (t) { sessionStorage.removeItem('hub.toast'); setTimeout(() => toast(t), 300); }
  watchPresence();
  watchHere({ db, uid: state.uid }, () => { if (state.route.name === 'home') render(); });
  onRoute();
}).catch((e) => {
  console.error(e);
  app.innerHTML = `<main class="card stack center" style="max-width:480px;margin:20vh auto 0"><h1>Can't reach ${HUB_NAME}</h1><p class="muted">Check your internet and reload the page.</p></main>`;
});

// Exposed for the game modules.
export { push, ref, update, set, remove };

// Move to a newer version of the site between games, never in the middle of one.
keepUpdated({ base: './', safe: () => state.route.name !== 'room' || !state.room || ['lobby', 'between', 'over'].includes(state.room.status) || (state.room.status === 'play' && state.room.turn?.phase === 'ready') });
