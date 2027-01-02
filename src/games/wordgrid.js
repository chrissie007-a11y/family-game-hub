// Word Grid. A grid of letter tiles; everyone hunts for words at the same
// time before the clock runs out. Words are chains of touching tiles (side
// or corner), each tile used once per word. Drag across the tiles, tap them
// one by one, or type the word. The host picks how shared words score: nothing
// (classic), 1 point each, or their normal points. A word only one player
// found scores double, unless the host turns that off.
// Colors: green = counted, red = not a real word, amber = anything else
// (too short, already found, not on the board). Blue = still tracing.
//
// Data:
//   rooms/<code>/wg       host only: { n, size, min, shared, x, board, startsAt, endsAt,
//                          phase: 'play' | 'scored', total, best, res, totals }
//     res[uid].w is 'word:points' or, for a shared word, 'word:points:s'
//   private/<code>/guesses/<uid>  each player's words so far: { n, w: 'cat dog' }
//                          (existing rule: player writes, host reads).
// The host's phone scores the round a moment after the clock ends.
// Nothing new to paste in Firebase.

import { ref, set, update, get, remove, onValue } from 'firebase/database';
import { token } from '../data.js';
import { esc } from '../ui.js';
import { loadDict, dictReady, isWord, solve, pathFor, adjacent, dealBoard, points } from './wordgrid-dict.js';
import { armMusic, musicOn, setMusic, drive, stopMusic, finale } from './wordgrid-music.js';
import './wordgrid.css';

export const noCardLevel = true;
export const minPlayers = 1; // practice alone, or play with up to 10
export const defaultSettings = { size: 4, mins: 3 };
// Round lengths in minutes (1 and 1.5 show as 60 and 90 seconds).
const ROUND_MINS = [1, 1.5, 2, 3, 4];
const minsLabel = (m) => (m < 2 ? `${Math.round(m * 60)} seconds` : `${m} minutes`);

const playersOf = (room) => Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
// Shortest word that counts: the host picks 3 or 4 letters. If they haven't,
// the 4 x 4 board uses 3 and the 5 x 5 board uses 4.
const minFor = (room) => {
  const pick = Number(room.settings?.minLen);
  if (pick === 3 || pick === 4) return pick;
  return (room.settings?.size || defaultSettings.size) === 5 ? 4 : 3;
};
// What a word is worth when more than one player found it: 0 (classic), 1, or
// FULL for its normal points.
const FULL = 9;
const sharedFor = (room) => { const n = Number(room.settings?.shared); return n === 1 || n === FULL ? n : 0; };
const sharedPts = (shared, w) => (shared === FULL ? points(w) : shared || 0);
// What a word only one player found is multiplied by. Playing alone, every
// word is unique, so nothing is doubled.
const doubleOn = (room) => room.settings?.unique !== 1;
const timesFor = (room) => (doubleOn(room) && Object.keys(room.players || {}).length > 1 ? 2 : 1);
const SHARED_RULE = { 0: 'score nothing', 1: 'score 1 point each', [FULL]: 'score their normal points' };
const COUNT_IN = 3000;
const GRACE = 2500; // after the clock, wait for the last words to arrive

/* ---------- Server clock, so every phone shows the same timer ---------- */

let offset = 0;
let offsetWatched = false;
function now(db) {
  if (!offsetWatched) { offsetWatched = true; onValue(ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; }); }
  return Date.now() + offset;
}

/* ---------- Lobby ---------- */

export function lobbyPanel(ctx) {
  const { room, isHost } = ctx;
  loadDict().catch(() => {});
  armMusic();
  const size = room.settings?.size || defaultSettings.size;
  const mins = room.settings?.mins || defaultSettings.mins;
  const min = minFor(room);
  const shared = sharedFor(room);
  return `
    <h2>Word Grid</h2>
    <p class="muted">Everyone gets the same grid of letters and the same clock. Find words by chaining tiles that touch, side or corner, using each tile once. Drag across the tiles, tap them one at a time, or just type. ${doubleOn(room) ? '<strong>A word nobody else finds scores double.</strong> ' : ''}Words more than one player finds ${SHARED_RULE[shared]}, so hunt for the long, odd ones.</p>
    <div class="wg-points" aria-label="Points by word length">
      <span><b>1</b>${min === 3 ? '3 or 4' : '4'} letters</span><span><b>2</b>5 letters</span><span><b>3</b>6 letters</span><span><b>5</b>7 letters</span><span><b>11</b>8 or more</span>
    </div>
    ${isHost ? `
    <div class="stack" style="gap:8px"><strong>Board</strong>
      <div class="row" style="gap:6px">${[[4, '4 × 4 classic'], [5, '5 × 5 big']].map(([n, l]) => `<button type="button" class="chip" data-action="wg-size" data-n="${n}" aria-pressed="${n === size}" style="padding:6px 14px">${l}</button>`).join('')}</div>
</div>
    <div class="stack" style="gap:8px"><strong>Shortest word</strong>
      <div class="row" style="gap:6px">${[3, 4].map((n) => `<button type="button" class="chip" data-action="wg-minlen" data-n="${n}" aria-pressed="${n === min}" style="padding:6px 14px">${n} letters</button>`).join('')}</div>
      <p class="small muted">Words of ${min} letters or more count.</p></div>
    <div class="stack" style="gap:8px"><strong>Words more than one player finds</strong>
      <div class="row" style="gap:6px">${[[0, 'No points'], [1, '1 point each'], [FULL, 'Normal points']].map(([n, l]) => `<button type="button" class="chip" data-action="wg-shared" data-n="${n}" aria-pressed="${n === shared}" style="padding:6px 14px">${l}</button>`).join('')}</div>
      <p class="small muted">${shared === FULL ? 'Everyone who found a shared word gets its usual points.' : shared ? 'Everyone who found a shared word gets 1 point, no matter how long it is.' : 'Shared words are struck out and score nothing.'}</p></div>
    <div class="stack" style="gap:8px"><strong>Words only one player finds</strong>
      <div class="row" style="gap:6px">${[[2, 'Double points'], [1, 'Normal points']].map(([n, l]) => `<button type="button" class="chip" data-action="wg-unique" data-n="${n}" aria-pressed="${(n === 2) === doubleOn(room)}" style="padding:6px 14px">${l}</button>`).join('')}</div></div>
    <div class="stack" style="gap:8px"><strong>Time each round</strong>
      <div class="row" style="gap:6px">${ROUND_MINS.map((n) => `<button type="button" class="chip" data-action="wg-mins" data-n="${n}" aria-pressed="${n === mins}" style="padding:6px 14px">${minsLabel(n)}</button>`).join('')}</div></div>`
    : `<p><strong>${size === 5 ? '5 × 5 big board' : '4 × 4 board'}, words of ${min} letters or more.</strong> ${minsLabel(mins)} a round. ${doubleOn(room) ? 'Unique words score double. ' : ''}Shared words ${SHARED_RULE[shared]}.</p>`}
    <p class="small muted">Words are checked against ENABLE, the free word list that word games use in place of the official Scrabble dictionary.</p>`;
}

/* ---------- Host ---------- */

async function newRound(ctx, keepTotals) {
  const { db, code, room } = ctx;
  await loadDict();
  const size = room.settings?.size || defaultSettings.size;
  const mins = room.settings?.mins || defaultSettings.mins;
  const min = minFor(room);
  const { board, words } = dealBoard(size, min);
  const t = now(db);
  const n = (room.wg?.n || 0) + 1;
  await remove(ref(db, `private/${code}/guesses`)).catch(() => {});
  await update(ref(db, `rooms/${code}`), {
    status: 'play', gameAt: Date.now(),
    wg: {
      n, size, min, shared: sharedFor(room), x: timesFor(room), board, total: words.size,
      startsAt: t + COUNT_IN, endsAt: t + COUNT_IN + mins * 60000,
      phase: 'play', totals: keepTotals ? room.wg?.totals || null : null,
    },
  });
}

export async function start(ctx) {
  try { await newRound(ctx, false); } catch (e) { console.error(e); ctx.toast("Couldn't load the word list. Check your connection and try again."); }
}

let latest = null;        // freshest ctx, for timers
let scoredRound = '';
let scoreTimer = null;

function scheduleScoring(ctx) {
  const wg = ctx.room.wg;
  if (!ctx.isHost || ctx.room.status !== 'play' || wg?.phase !== 'play') return;
  const key = `${ctx.code}|${wg.n}`;
  if (scoredRound === key) return;
  const wait = wg.endsAt + GRACE - now(ctx.db);
  if (wait <= 0) { scoreRound(); return; }
  if (scoreTimer?.key === `${key}|${wg.endsAt}`) return;
  clearTimeout(scoreTimer?.id);
  scoreTimer = { key: `${key}|${wg.endsAt}`, id: setTimeout(() => { scoreTimer = null; scoreRound(); }, wait + 50) };
}

async function scoreRound() {
  const ctx = latest;
  if (!ctx) return;
  const { db, code, room } = ctx;
  const wg = room.wg;
  if (!ctx.isHost || room.status !== 'play' || wg?.phase !== 'play') return;
  if (now(db) < wg.endsAt + GRACE - 200) { scheduleScoring(ctx); return; }
  const key = `${code}|${wg.n}`;
  if (scoredRound === key) return;
  scoredRound = key;
  try {
    await loadDict();
    const legal = solve(wg.board, wg.size, wg.min);
    const snap = await get(ref(db, `private/${code}/guesses`));
    const all = snap.val() || {};
    const lists = {};
    for (const [u] of playersOf(room)) {
      const g = all[u];
      const list = g && g.n === wg.n && typeof g.w === 'string' ? g.w.split(' ') : [];
      lists[u] = [...new Set(list.map((w) => w.toLowerCase()).filter((w) => legal.has(w)))];
    }
    const count = new Map();
    for (const l of Object.values(lists)) for (const w of l) count.set(w, (count.get(w) || 0) + 1);
    const res = {};
    const totals = { ...(wg.totals || {}) };
    for (const [u, l] of Object.entries(lists)) {
      let p = 0;
      const parts = l.sort((a, b) => b.length - a.length || a.localeCompare(b)).map((w) => {
        const dup = count.get(w) > 1;
        const pts = dup ? sharedPts(wg.shared, w) : points(w) * (wg.x || 1);
        p += pts;
        return `${w}:${pts}${dup ? ':s' : ''}`;
      });
      res[u] = { w: parts.join(' '), p, n: l.length };
      totals[u] = (totals[u] || 0) + p;
    }
    const best = [...legal].filter((w) => !count.has(w)).sort((a, b) => b.length - a.length || a.localeCompare(b)).slice(0, 12);
    await update(ref(db, `rooms/${code}/wg`), { phase: 'scored', res, totals, best, found: count.size });
  } catch (e) {
    console.error('scoring', e);
    scoredRound = '';
    setTimeout(() => latest && scheduleScoring(latest), 3000);
  }
}

export function hostTick(ctx) {
  latest = ctx;
  scheduleScoring(ctx);
}

/* ---------- Actions ---------- */

export async function handle(act, el, ctx) {
  const { db, code, room } = ctx;
  switch (act) {
    case 'wg-size': await update(ref(db, `rooms/${code}/settings`), { size: Number(el.dataset.n) }); break;
    case 'wg-mins': await update(ref(db, `rooms/${code}/settings`), { mins: Number(el.dataset.n) }); break;
    case 'wg-minlen': await update(ref(db, `rooms/${code}/settings`), { minLen: Number(el.dataset.n) }); break;
    case 'wg-shared': await update(ref(db, `rooms/${code}/settings`), { shared: Number(el.dataset.n) }); break;
    case 'wg-unique': await update(ref(db, `rooms/${code}/settings`), { unique: Number(el.dataset.n) }); break;
    case 'wg-next':
      if (ctx.isHost && room.wg?.phase === 'scored') {
        el.disabled = true;
        try { await newRound(ctx, true); } catch (e) { console.error(e); el.disabled = false; ctx.toast("Couldn't deal a new board. Try again."); }
      }
      break;
    case 'wg-finish': if (ctx.isHost) await update(ref(db, `rooms/${code}`), { status: 'over' }); break;
    case 'wg-again':
      if (ctx.isHost) {
        await remove(ref(db, `private/${code}/guesses`)).catch(() => {});
        await update(ref(db, `rooms/${code}`), { status: 'lobby', wg: null });
      }
      break;
    default: break;
  }
}

export function onEnter() { /* the word box handles Enter itself */ }

/* ---------- The live board ----------
   The hub redraws the whole screen on every room change, which would break
   a drag in the middle of a word. So the board is one element kept between
   redraws and slotted back into place each time. */

let play = null;

// One letter cube: a top, a softened edge, the front, and whichever side
// faces the middle of the board (that's the one you'd see from above).
const cube = (t, i, size) => {
  const c = i % size, mid = (size - 1) / 2;
  const side = c < mid ? 'r' : c > mid ? 'l' : '';
  return `<div class="wg-tile" data-i="${i}" style="--i:${i};--turn:${(i * 7) % 5 - 2}"><i class="fr"></i>${side ? `<i class="sd ${side}"></i>` : ''}<i class="ed"></i><b class="tp"></b><span>${esc(t)}</span></div>`;
};
const speaker = (on) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>${on ? '<path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>' : '<path d="M17 9.5l5 5M22 9.5l-5 5"/>'}</svg>`;

function createPlay(ctx) {
  const { room, code, uid, db } = ctx;
  const wg = room.wg;
  const { size, min, board, n } = wg;
  const storeKey = `wg.${code}.${n}.${board.join('')}`;
  let found = [];
  try { found = JSON.parse(localStorage.getItem(storeKey)) || []; } catch { found = []; }

  const node = document.createElement('div');
  node.className = 'wg-live';
  node.innerHTML = `
    <div class="wg-hud">
      <div class="wg-clock" role="timer" aria-live="off">0:00</div>
      <div class="wg-mine"><b class="wg-count">0</b><small>words</small></div>
      <div class="wg-mine"><b class="wg-pts">0</b><small>points if unique</small></div>
      <button type="button" class="wg-sound" aria-label="Music"></button>
    </div>
    <div class="wg-word" aria-live="polite"><span class="wg-letters"></span><span class="wg-msg"></span></div>
    <div class="wg-tray">
      <div class="wg-stage"><div class="wg-grid s${size}" style="--n:${size}">
        ${board.map((t, i) => cube(t, i, size)).join('')}
        <svg class="wg-path" viewBox="0 0 ${size * 100} ${size * 100}" aria-hidden="true"><polyline points=""/></svg>
      </div></div>
      <div class="wg-cover" hidden></div>
    </div>
    <div class="wg-ctrls">
      <button type="button" class="btn small wg-clear" disabled>Clear</button>
      <input id="wg-type" class="wg-type" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="20" placeholder="Or type a word" aria-label="Type a word, then press Enter">
      <button type="button" class="btn small primary wg-go" disabled>Enter</button>
    </div>
    <div class="wg-found">
      <h3>Your words</h3>
      <ul class="wg-list"></ul>
    </div>`;

  const $ = (s) => node.querySelector(s);
  const grid = $('.wg-grid');
  const tiles = [...node.querySelectorAll('.wg-tile')];
  const line = $('.wg-path polyline');
  const input = $('.wg-type');
  const clockEl = $('.wg-clock');
  const cover = $('.wg-cover');
  let path = [];
  let dragging = false, moved = false, tapMode = false, pendingSubmit = false;
  let over = false;
  let msgTimer = null;
  let flushTimer = null;

  armMusic();
  const soundBtn = $('.wg-sound');
  const drawSound = () => { soundBtn.innerHTML = speaker(musicOn()); soundBtn.setAttribute('aria-pressed', musicOn()); soundBtn.title = musicOn() ? 'Turn music off' : 'Turn music on'; };
  soundBtn.addEventListener('click', () => { setMusic(!musicOn()); drawSound(); });
  drawSound();

  const wordOf = (p) => p.map((i) => board[i]).join('').toUpperCase();

  function drawPath() {
    tiles.forEach((t, i) => { t.classList.toggle('on', path.includes(i)); t.classList.toggle('last', path[path.length - 1] === i); });
    line.setAttribute('points', path.map((i) => { const t = tiles[i], k = (size * 100) / (grid.offsetWidth || 1); return `${(t.offsetLeft + t.offsetWidth / 2) * k},${(t.offsetTop + t.offsetHeight / 2) * k}`; }).join(' '));
    if (path.length) { $('.wg-letters').textContent = wordOf(path); $('.wg-msg').textContent = ''; node.querySelector('.wg-word').className = 'wg-word'; }
    else if (!$('.wg-msg').textContent) $('.wg-letters').textContent = '';
    $('.wg-clear').disabled = !path.length && !input.value;
    $('.wg-go').disabled = over || (!path.length && !input.value.trim());
  }

  function say(text, kind, word) {
    const w = node.querySelector('.wg-word');
    w.className = `wg-word ${kind}`;
    $('.wg-letters').textContent = word || '';
    $('.wg-msg').textContent = text;
    void w.offsetWidth; w.classList.add('wg-anim');
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { if (!path.length) { w.className = 'wg-word'; $('.wg-letters').textContent = ''; $('.wg-msg').textContent = ''; } }, 1600);
  }

  const worth = (w) => points(w) * (ctx.room.wg.x || 1); // if nobody else finds it
  function drawList() {
    const pts = found.reduce((s, w) => s + worth(w), 0);
    $('.wg-count').textContent = found.length;
    $('.wg-pts').textContent = pts;
    $('.wg-list').innerHTML = found.length
      ? [...found].reverse().map((w) => `<li><span>${esc(w.toUpperCase())}</span><em>${worth(w)}</em></li>`).join('')
      : `<li class="wg-empty">Nothing yet. Words of ${min} letters or more count.</li>`;
  }

  function flush() {
    clearTimeout(flushTimer);
    flushTimer = null;
    return set(ref(db, `private/${code}/guesses/${uid}`), { n, w: found.join(' ') }).catch((e) => console.warn('save words', e));
  }

  // Light up the tiles of a word that was just entered.
  let flashTimer = null;
  function clearFlash() { clearTimeout(flashTimer); tiles.forEach((t) => t.classList.remove('good', 'bad', 'meh')); }
  function flash(p, kind) {
    clearFlash();
    if (!p) return;
    p.forEach((i) => tiles[i].classList.add(kind));
    flashTimer = setTimeout(clearFlash, 650);
  }

  function tryWord(word, p) {
    const w = word.toLowerCase();
    if (over) return;
    const tell = (text, kind) => { say(text, kind, word); flash(p, kind); };
    if (found.includes(w)) return tell('You already have that one', 'meh');
    if (!dictReady()) return tell('Still loading the word list…', 'meh');
    // The list starts at 3 letters, so shorter ones can't be called wrong.
    if (w.length >= 3 && !isWord(w)) return tell('Not a word', 'bad');
    if (w.length < min) return tell(`Words need ${min} letters or more`, 'meh');
    found.push(w);
    try { localStorage.setItem(storeKey, JSON.stringify(found)); } catch {}
    tell(`+${worth(w)}`, 'good');
    drawList();
    if (!flushTimer) flushTimer = setTimeout(flush, 800);
  }

  function submitPath() {
    const p = path;
    path = []; tapMode = false;
    drawPath();
    if (p.length) tryWord(wordOf(p), p);
  }

  function submitTyped() {
    const word = input.value.replace(/[^a-z]/gi, '').toUpperCase();
    input.value = '';
    if (!word) { drawPath(); return; }
    const p = pathFor(word, board, size);
    path = []; tapMode = false; drawPath();
    if (!p) { clearFlash(); return say('Not on the board', 'meh', word); }
    tryWord(word, p);
  }

  // Which tile is under the finger. While dragging, only count the middle of
  // a tile, so cutting a corner on a diagonal doesn't grab a neighbor.
  // The cubes stand up off the board, so measure where their tops really are.
  let tops = [];
  function measure() {
    tops = tiles.map((t) => { const r = t.querySelector('.tp').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; });
  }
  function cellAt(x, y, strict) {
    let best = null, near = Infinity;
    tops.forEach((c, i) => { const d = Math.hypot(x - c.x, y - c.y); if (d < near) { near = d; best = i; } });
    return best != null && near <= tops[best].w * (strict ? 0.46 : 0.75) ? best : null;
  }

  function onDown(e) {
    // One finger at a time, and not while the letters are still covered.
    if (over || e.button > 0 || !e.isPrimary || grid.classList.contains('hidden')) return;
    measure();
    const i = cellAt(e.clientX, e.clientY, false);
    if (i == null) return;
    e.preventDefault();
    clearFlash();
    input.value = '';
    dragging = true; moved = false; pendingSubmit = false;
    const last = path[path.length - 1];
    if (tapMode && path.length) {
      if (i === last) pendingSubmit = true;
      else if (path.length >= 2 && i === path[path.length - 2]) path.pop();
      else if (adjacent(last, i, size) && !path.includes(i)) path.push(i);
      else path = [i];
    } else path = [i];
    drawPath();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }
  function onMove(e) {
    if (!dragging || over) return;
    const i = cellAt(e.clientX, e.clientY, true);
    const last = path[path.length - 1];
    if (i == null || i === last) return;
    if (path.length >= 2 && i === path[path.length - 2]) { path.pop(); moved = true; }
    else if (adjacent(last, i, size) && !path.includes(i)) { path.push(i); moved = true; }
    else return;
    pendingSubmit = false;
    drawPath();
  }
  function onUp() {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    if (!dragging) return;
    dragging = false;
    if (moved && path.length >= 2) submitPath();
    else if (pendingSubmit) submitPath();
    else { tapMode = true; drawPath(); }
  }
  // The cubes stand up past the grid's own box, so the top row sticks out above
  // it. Listen on the whole board, and never let a swipe there scroll the page.
  // (touch-action alone isn't enough: iPhones can miss it on 3D pieces.)
  const tray = $('.wg-tray');
  tray.addEventListener('pointerdown', onDown);
  tray.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  $('.wg-clear').addEventListener('click', () => { path = []; tapMode = false; input.value = ''; drawPath(); });
  $('.wg-go').addEventListener('click', () => { if (input.value.trim()) submitTyped(); else submitPath(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); submitTyped(); }
    else if (e.key === 'Escape') { input.value = ''; drawPath(); }
  });
  input.addEventListener('input', () => {
    const v = input.value.replace(/[^a-z]/gi, '').toUpperCase();
    if (v !== input.value) input.value = v;
    path = (v && pathFor(v, board, size)) || [];
    tapMode = false;
    drawPath();
    if (v && !path.length) { $('.wg-letters').textContent = v; $('.wg-msg').textContent = 'not on the board'; node.querySelector('.wg-word').className = 'wg-word soft'; }
  });
  // On a laptop, start typing anywhere and the letters go in the word box.
  const onKey = (e) => {
    if (over || !node.isConnected || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (/^[a-z]$/i.test(e.key)) input.focus();
  };
  window.addEventListener('keydown', onKey);

  function tick() {
    const t = now(db);
    if (t < wg.startsAt) {
      cover.hidden = false;
      cover.innerHTML = `<div class="wg-count-in">${Math.ceil((wg.startsAt - t) / 1000)}</div>`;
      grid.classList.add('hidden');
      clockEl.textContent = fmt(wg.endsAt - wg.startsAt);
      return;
    }
    if (grid.classList.contains('hidden')) { grid.classList.remove('hidden'); grid.classList.add('deal'); cover.hidden = true;
      // Redraws put the board back on the page, which would replay the deal.
      setTimeout(() => grid.classList.remove('deal'), 1500); }
    const cur = latest?.room?.wg;
    const left = (cur && latest.code === code && cur.n === n ? cur.endsAt : wg.endsAt) - t;
    clockEl.textContent = fmt(Math.max(0, left));
    clockEl.classList.toggle('low', left <= 15000);
    if (node.isConnected) drive(left, wg.endsAt - wg.startsAt); else stopMusic();
    if (left <= 0 && !over) {
      over = true;
      finale();
      path = []; drawPath();
      input.blur(); input.disabled = true;
      cover.hidden = false;
      cover.innerHTML = '<div class="wg-timeup"><b>Time!</b><span>Adding up everyone\'s words…</span></div>';
      flush();
    }
  }
  const clockTimer = setInterval(tick, 200);

  drawList();
  drawPath();
  tick();
  if (found.length) flush();
  loadDict().catch(() => say("Couldn't load the word list. Check your connection.", 'bad'));

  return {
    key: `${code}|${n}|${uid}`,
    node,
    input,
    destroy() {
      clearInterval(clockTimer);
      stopMusic();
      clearTimeout(msgTimer);
      clearTimeout(flashTimer);
      if (flushTimer) flush();
      window.removeEventListener('keydown', onKey);
      onUp();
      node.remove();
    },
  };
}

const fmt = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function mountPlay(ctx) {
  const key = `${ctx.code}|${ctx.room.wg.n}|${ctx.uid}`;
  if (play && play.key !== key) { play.destroy(); play = null; }
  const fresh = !play;
  if (!play) play = createPlay(ctx);
  const hadFocus = document.activeElement === play.input;
  const p = play;
  queueMicrotask(() => {
    const slot = document.getElementById('wg-mount');
    if (!slot || play !== p) return;
    slot.replaceWith(p.node);
    if (hadFocus) p.input.focus({ preventScroll: true });
    // On a phone, bring the whole grid into view when the round starts.
    if (fresh) {
      const tray = p.node.querySelector('.wg-tray').getBoundingClientRect();
      if (tray.bottom > window.innerHeight) window.scrollBy({ top: Math.min(tray.bottom - window.innerHeight + 8, p.node.getBoundingClientRect().top - 8), behavior: 'smooth' });
    }
  });
}

function dropPlay() { if (play) { play.destroy(); play = null; } }

/* ---------- Screens ---------- */

function header(ctx, sub) {
  const wg = ctx.room.wg;
  return `<div class="wg-head">
    <div><span class="wg-kicker">Word Grid · Round ${wg?.n || 1}</span><h1>${sub}</h1></div>
    <span class="wg-code">${esc(ctx.room.name)} · ${esc(ctx.code)}</span>
  </div>`;
}

function standingsList(ctx, title) {
  const { room, uid } = ctx;
  const totals = room.wg?.totals || {};
  const rows = playersOf(room).map(([u, p]) => ({ u, p, t: totals[u] || 0, r: room.wg?.res?.[u]?.p }))
    .sort((a, b) => b.t - a.t || (a.p.joinedAt || 0) - (b.p.joinedAt || 0));
  return `<div class="wg-panel"><h2>${title}</h2><ul class="wg-stand">${rows.map((r, i) => `<li class="${r.u === uid ? 'me' : ''}">
    <span class="wg-rank">${i + 1}</span>${token(r.p.color, 30)}
    <span class="grow">${esc(r.p.name)}${r.u === uid ? ' (you)' : ''}</span>
    ${r.r != null && room.wg?.phase === 'scored' && room.status !== 'over' ? `<small>+${r.r}</small>` : ''}
    <b>${r.t}</b></li>`).join('')}</ul></div>`;
}

function miniBoard(wg) {
  return `<div class="wg-mini s${wg.size}" style="--n:${wg.size}" aria-label="The board">${wg.board.map((t) => `<span>${esc(t)}</span>`).join('')}</div>`;
}

function playScreen(ctx) {
  latest = ctx;
  if (ctx.isHost) scheduleScoring(ctx);
  mountPlay(ctx);
  return `<div class="wg wg-playing">
    ${header(ctx, 'Find words')}
    <div class="wg-layout">
      <section class="wg-main"><div id="wg-mount"></div></section>
      <aside class="wg-side">
        ${standingsList(ctx, 'Scores so far')}
        <div class="wg-panel wg-how"><h2>How to play</h2>
          <p>Drag across touching tiles, side or corner, and let go. Or tap tiles one by one and tap the last one again. On a keyboard, just type and press Enter.</p>
          <p>Each tile once per word. Words of ${ctx.room.wg.min} letters or more. ${ctx.room.wg.x > 1 ? '<b>Words nobody else finds score double.</b> ' : ''}Words more than one player finds ${SHARED_RULE[ctx.room.wg.shared || 0]}.</p>
          <p><b class="wg-key good">Green</b> is a real word. <b class="wg-key bad">Red</b> isn't a word.</p>
        </div>
      </aside>
    </div>
  </div>`;
}

function resultsScreen(ctx) {
  dropPlay();
  const { room, uid } = ctx;
  const wg = room.wg;
  const res = wg.res || {};
  const rows = playersOf(room).map(([u, p]) => ({ u, p, r: res[u] || { w: '', p: 0, n: 0 } }))
    .sort((a, b) => b.r.p - a.r.p || (a.p.joinedAt || 0) - (b.p.joinedAt || 0));
  const hostName = room.players?.[room.host]?.name || 'The host';
  return `<div class="wg">
    ${header(ctx, 'Round results')}
    <div class="wg-layout">
      <section class="wg-main">
        <div class="wg-results">${rows.map(({ u, p, r }) => {
          const words = r.w ? r.w.split(' ').map((s) => s.split(':')) : [];
          return `<div class="wg-res ${u === uid ? 'me' : ''}">
            <div class="wg-res-head">${token(p.color, 34)}<b class="grow">${esc(p.name)}${u === uid ? ' (you)' : ''}</b><span class="wg-res-n">${words.length} word${words.length === 1 ? '' : 's'}</span><span class="wg-res-pts">${r.p}<small> pts</small></span></div>
            ${words.length ? `<ul class="wg-chips">${words.map(([w, pts, s]) => `<li class="${pts === '0' ? 'dup' : s ? 'shared' : ''}" title="${pts === '0' || s ? 'Someone else found this too' : `${pts} point${pts === '1' ? '' : 's'}`}">${esc(w.toUpperCase())}${pts === '0' ? '' : `<em>${pts}</em>`}</li>`).join('')}</ul>`
              : '<p class="small muted">No words this round.</p>'}
          </div>`;
        }).join('')}</div>
        <p class="small muted wg-legend">${wg.x > 1 ? 'Words only one player found scored double. ' : ''}${wg.shared ? `<span class="wg-sharedkey">DASHED</span> words were found by more than one player, so they ${SHARED_RULE[wg.shared]}.` : '<span class="wg-dupkey">STRUCK</span> words were found by more than one player, so they score nothing.'}</p>
        ${wg.best?.length ? `<div class="wg-panel"><h2>Nobody found</h2>
          <p class="small muted">This board had ${wg.total} words. You found ${wg.found || 0} between you. The longest ones nobody spotted:</p>
          <ul class="wg-chips best">${wg.best.map((w) => `<li>${esc(w.toUpperCase())}<em>${points(w) * (wg.x || 1)}</em></li>`).join('')}</ul></div>` : ''}
      </section>
      <aside class="wg-side">
        ${miniBoard(wg)}
        ${standingsList(ctx, 'Total score')}
        ${ctx.isHost
          ? `<button type="button" class="btn go block big" data-action="wg-next">Next round</button>
             <button type="button" class="btn block" data-action="wg-finish">Finish and show the winner</button>`
          : `<p class="muted center">${esc(hostName)} starts the next round.</p>`}
      </aside>
    </div>
  </div>`;
}

function overScreen(ctx) {
  dropPlay();
  const { room } = ctx;
  const totals = room.wg?.totals || {};
  const rows = playersOf(room).map(([u, p]) => ({ u, p, t: totals[u] || 0 })).sort((a, b) => b.t - a.t);
  const top = rows[0]?.t ?? 0;
  const winners = top > 0 ? rows.filter((r) => r.t === top) : [];
  const hostName = room.players?.[room.host]?.name || 'The host';
  const rounds = room.wg?.phase === 'scored' ? room.wg.n : (room.wg?.n || 1) - 1;
  return `<div class="wg wg-over">
    <div class="wg-panel center">
      <span class="wg-kicker">Word Grid · ${rounds} round${rounds === 1 ? '' : 's'}</span>
      ${winners.length ? `<div class="wg-winners">${winners.map((w) => token(w.p.color, 72, w.p.name)).join('')}</div>
        <h1>${winners.map((w) => esc(w.p.name)).join(' and ')} ${winners.length > 1 ? 'win' : 'wins'}</h1>`
        : '<h1>Game over</h1><p class="muted">Nobody scored this time.</p>'}
    </div>
    ${standingsList(ctx, 'Final scores')}
    ${ctx.isHost ? '<button type="button" class="btn go block big" data-action="wg-again">Play again</button>' : `<p class="muted center">${esc(hostName)} can start a new game.</p>`}
    <a class="linkish center" href="#/">Back to the hub</a>
  </div>`;
}

export function render(ctx) {
  const s = ctx.room.status;
  const wg = ctx.room.wg;
  if (s === 'over') return overScreen(ctx);
  if (!wg?.board) { dropPlay(); return '<p class="card">Shaking the letters…</p>'; }
  if (wg.phase === 'scored') return resultsScreen(ctx);
  return playScreen(ctx);
}
