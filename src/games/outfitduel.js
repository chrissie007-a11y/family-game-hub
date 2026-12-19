// Outfit Duel. Each round shows a styling prompt with two vibe tags. Everyone
// is a women's look or a men's look (they alternate by default, and the
// wardrobes never mix). Everyone is dealt a private hand of 12 clothing cards
// (5 of each kind, shown on tabs) and has a timer to build a look: one top, bottom,
// shoes and extra. A dress counts as top and bottom. One restock a round swaps up to 2
// cards. Then all looks are shown without names and everyone votes for a
// favorite (not their own). Each look is shown on a drawn model. 3 points a vote, plus 1 for every 2 pieces that (secretly) fit
// the vibe. The last round counts double.
//
// Look: the Dockside house brand (navy, red, white, rugby stripes), shared by
// the store games. No real store names or logos.
//
// The host's phone is the referee, like the other hub games, and it uses only
// paths the database rules already allow:
//   private/<code>/hands/<uid>     { rid, cards, swapped }  (host writes, player reads)
//   private/<code>/plays/<uid>     { rid, text: "top.bottom.shoes.extra.tone" } (bottom -1 with a dress)
//   private/<code>/guesses/<uid>   { swap: { rid, cards }, vote: { rid, look } }
//   private/<code>/key             { rid, map: { lookId: uid } }
//   rooms/<code>/done/<uid>        true once locked in (dress) or voted (vote)

import { ref, update, set, get, remove, onValue, off } from 'firebase/database';
import { CARDS, PROMPTS, SLOTS, TONES, art, model, fitsSex, colorsOf, inHand, styleName, canTuck } from './outfitduel-cards.js';
import { token } from '../data.js';
import { esc, shuffle } from '../ui.js';
import './outfitduel.css';

export const defaultSettings = { rounds: 3, secs: 90, looks: 'alt' };
export const noCardLevel = true;
const HAND = 20; // 5 of each kind
const GRACE = 4000; // ms after the clock before the host fills in missing looks

const playersOf = (room) => Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const nameOf = (room, uid) => room.players?.[uid]?.name || 'Someone';
const newRid = (n) => `${n}-${Date.now().toString(36)}`;
const vibeOf = (room) => PROMPTS[room.round?.prompt]?.[1] || [];
// Pieces that fit the vibe. A dress does the work of two pieces, so it counts twice.
const fits = (cardIds, vibe) => cardIds.filter((i) => CARDS[i]?.t.some((t) => vibe.includes(t))).reduce((n, i) => n + (CARDS[i].dress ? 2 : 1), 0);
const sexOf = (room) => (room.round?.sex === 'w' ? 'w' : 'm');
const SEX_LABEL = { w: "Women's look", m: "Men's look" };
const isDress = (i) => !!CARDS[i]?.dress;
const ORDER = SLOTS.map(([s]) => s);
const LETTERS = 'ABCDEFGHIJKLMNOP';

/* ---------- Dealing ---------- */

// A hand is 5 different pieces (styles) of each kind. Each card is one
// colorway, but the player can wear that piece in any of its colors.
function dealHand(sex) {
  const deck = shuffle(CARDS.filter((c) => fitsSex(c, sex)).map((c) => c.i));
  const hand = [];
  for (const s of ORDER) {
    const seen = new Set();
    for (const i of deck) { if (CARDS[i].s !== s || seen.has(CARDS[i].g) || seen.size >= HAND / 4) continue; seen.add(CARDS[i].g); hand.push(i); }
  }
  return hand;
}

// The look as picked, one card per slot. Nothing is ever picked for a player:
// a slot left empty when time runs out stays empty (-1), and so does the
// bottom under a dress.
function keepLook(hand, partial = {}) {
  const look = ORDER.map((s) => (partial[s] != null && inHand(hand, partial[s]) && CARDS[partial[s]]?.s === s ? partial[s] : -1));
  if (isDress(look[0])) look[1] = -1;
  return look;
}
// What a look still needs: a dress means no bottom.
const needed = (look) => ORDER.filter((s) => !(s === 'bottom' && isDress(look.top)));
const wornOf = (look) => needed(look).map((s) => look[s]).filter((x) => x != null);

/* ---------- My hand (live) ---------- */

let hand = { key: '', val: null, unsub: null };
function watchHand(ctx) {
  const key = `${ctx.code}/${ctx.uid}`;
  if (hand.key === key) return hand.val;
  if (hand.unsub) hand.unsub();
  const r = ref(ctx.db, `private/${ctx.code}/hands/${ctx.uid}`);
  const cb = onValue(r, (snap) => { hand.val = snap.val() || { cards: [] }; ctx.render(); }, () => { hand.val = { cards: [] }; });
  hand = { key, val: null, unsub: () => off(r, 'value', cb) };
  return null;
}

// What this phone picked, kept per round so a reload still knows "your look".
function myPicks(ctx) {
  const rid = ctx.room.round?.rid;
  if (!ctx.ui.od || ctx.ui.od.rid !== rid) {
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(`od-${ctx.code}-${rid}`) || 'null'); } catch { /* ignore */ }
    let tone = 1;
    try { tone = Number(localStorage.getItem('od-tone') ?? 1) || 0; } catch { /* ignore */ }
    ctx.ui.od = saved || { rid, look: {}, marks: [], restock: false, locked: null, vote: null, tone };
  }
  return ctx.ui.od;
}
function savePicks(ctx) {
  try { sessionStorage.setItem(`od-${ctx.code}-${ctx.ui.od.rid}`, JSON.stringify(ctx.ui.od)); } catch { /* ignore */ }
}

/* ---------- Lobby panel ---------- */

export function lobbyPanel(ctx) {
  const { room, isHost } = ctx;
  const rounds = room.settings?.rounds || defaultSettings.rounds;
  const secs = room.settings?.secs || defaultSettings.secs;
  const looks = room.settings?.looks || defaultSettings.looks;
  const LOOKS = { alt: "Women's and men's, taking turns", w: "Women's only", m: "Men's only" };
  const chips = (act, list, cur, fmt) => `<div class="row">${list.map((n) => `<button type="button" class="chip" data-action="${act}" data-n="${n}" aria-pressed="${n === cur}" style="padding:6px 16px">${fmt(n)}</button>`).join('')}</div>`;
  return `
    <h2>Outfit Duel</h2>
    <p class="muted">Each round you get a styling prompt, like a women's look for a college campus tour, and a hand of clothing cards from that wardrobe. Build a look with a top, bottom (or a dress), shoes and one extra before the clock runs out. Then everyone votes for the best look without seeing names. Votes count most: 3 points a vote. Each piece secretly fits some styles, and the results show which ones matched the vibe: 1 bonus point for every 2 that fit. The last round counts double.</p>
    ${isHost ? `<div class="stack" style="gap:8px"><strong>Rounds</strong>${chips('od-rounds', [3, 5], rounds, (n) => n)}</div>
      <div class="stack" style="gap:8px"><strong>Time to dress</strong>${chips('od-secs', [60, 90, 120], secs, (n) => (n === 120 ? '2 min' : `${n} sec`))}</div>
      <div class="stack" style="gap:8px"><strong>Looks</strong>${chips('od-looks', ['alt', 'w', 'm'], looks, (n) => LOOKS[n])}</div>`
      : `<p><strong>${rounds} rounds, ${secs} seconds to dress. ${LOOKS[looks]}.</strong></p>`}`;
}

/* ---------- Host: rounds, looks, votes ---------- */

export async function start(ctx) {
  const { db, room, code } = ctx;
  const order = playersOf(room).map(([u]) => u);
  const prompts = shuffle(PROMPTS.map((_, i) => i));
  await set(ref(db, `private/${code}`), { prompts });
  await update(ref(db, `rooms/${code}`), {
    scores: Object.fromEntries(order.map((u) => [u, 0])), history: null,
  });
  await newRound(ctx, 1);
}

async function newRound(ctx, n) {
  const { db, room, code } = ctx;
  const pSnap = await get(ref(db, `private/${code}/prompts`));
  let prompts = pSnap.val() || [];
  if (!prompts.length) prompts = shuffle(PROMPTS.map((_, i) => i));
  const prompt = prompts.shift();
  const rid = newRid(n);
  const secs = room.settings?.secs || defaultSettings.secs;
  const rounds = room.settings?.rounds || defaultSettings.rounds;
  const pref = room.settings?.looks || defaultSettings.looks;
  // Alternate women's and men's looks, starting with either one at random.
  const sex = pref === 'w' || pref === 'm' ? pref : n === 1 || !room.round?.sex ? (Math.random() < 0.5 ? 'w' : 'm') : room.round.sex === 'w' ? 'm' : 'w';
  const changes = { [`private/${code}/prompts`]: prompts, [`private/${code}/key`]: null, [`private/${code}/plays`]: null, [`private/${code}/guesses`]: null };
  const dealt = {};
  for (const [uid] of playersOf(room)) { changes[`private/${code}/hands/${uid}`] = { rid, cards: dealHand(sex), swapped: false }; dealt[uid] = rid; }
  await update(ref(db), changes);
  await update(ref(db, `rooms/${code}`), {
    status: 'dress', done: null, dealt,
    round: { n, rid, prompt, sex, last: n >= rounds, deadline: Date.now() + secs * 1000 + 1500 },
  });
}

const busy = new Set();
async function once(key, fn) {
  if (busy.has(key)) return;
  busy.add(key);
  try { await fn(); } catch (e) { console.error(e); busy.delete(key); }
}

let hostCtx = null;
let guessWatch = { code: '', unsub: null };
function watchGuesses(ctx) {
  if (guessWatch.code === ctx.code) return;
  if (guessWatch.unsub) guessWatch.unsub();
  const r = ref(ctx.db, `private/${ctx.code}/guesses`);
  const cb = onValue(r, (snap) => { if (hostCtx?.isHost) handleSwaps(hostCtx, snap.val() || {}); }, () => {});
  guessWatch = { code: ctx.code, unsub: () => off(r, 'value', cb) };
}
function stopGuesses() { if (guessWatch.unsub) guessWatch.unsub(); guessWatch = { code: '', unsub: null }; }

async function handleSwaps(ctx, guesses) {
  const { db, code, room } = ctx;
  const rid = room.round?.rid;
  if (room.status !== 'dress') return;
  for (const [uid, g] of Object.entries(guesses)) {
    const sw = g?.swap;
    if (!sw || sw.rid !== rid) continue;
    once(`swap-${rid}-${uid}`, async () => {
      const hs = (await get(ref(db, `private/${code}/hands/${uid}`))).val();
      if (!hs || hs.rid !== rid || hs.swapped) return;
      const cards = [...(hs.cards || [])];
      for (const c of (sw.cards || []).slice(0, 2)) {
        const at = cards.indexOf(c);
        if (at < 0) continue;
        const pool = CARDS.filter((x) => x.s === CARDS[c].s && fitsSex(x, sexOf(room)) && !inHand(cards, x.i));
        if (pool.length) cards[at] = pool[Math.floor(Math.random() * pool.length)].i;
      }
      await set(ref(db, `private/${code}/hands/${uid}`), { rid, cards, swapped: true });
      await remove(ref(db, `private/${code}/guesses/${uid}/swap`));
    });
  }
}

export function hostTick(ctx) {
  const { room } = ctx;
  hostCtx = ctx;
  if (!room.round || room.status === 'lobby' || room.status === 'over') { if (room.status === 'lobby') stopGuesses(); return; }
  watchGuesses(ctx);
  const r = room.round;
  const done = room.done || {};
  const here = playersOf(room).filter(([, p]) => p.online).map(([u]) => u);

  if (room.status === 'dress') {
    // Anyone who joined after the deal gets a hand for this round.
    const late = playersOf(room).map(([u]) => u).filter((u) => room.dealt?.[u] !== r.rid);
    if (late.length) once(`deal-${r.rid}-${late.join(',')}`, () => dealLate(ctx, late));
    const dressing = here.filter((u) => room.dealt?.[u] === r.rid);
    const allIn = dressing.length && dressing.every((u) => done[u]);
    if (allIn || Date.now() > (r.deadline || 0) + GRACE) once(`vote-${r.rid}`, () => toVote(ctx));
  }
  if (room.status === 'vote') {
    const nobodyCanVote = (r.looks || []).length < 2;
    if (nobodyCanVote || (here.length && here.every((u) => done[u]))) once(`reveal-${r.rid}`, () => toReveal(ctx));
  }
}

async function dealLate(ctx, uids) {
  const { db, code, room } = ctx;
  const rid = room.round.rid;
  const changes = {};
  for (const uid of uids) {
    changes[`private/${code}/hands/${uid}`] = { rid, cards: dealHand(sexOf(room)), swapped: false };
    changes[`rooms/${code}/dealt/${uid}`] = rid;
    if (room.scores?.[uid] == null) changes[`rooms/${code}/scores/${uid}`] = 0;
  }
  await update(ref(db), changes);
}

async function toVote(ctx) {
  const { db, room, code } = ctx;
  const r = room.round;
  const [handsSnap, playsSnap] = await Promise.all([get(ref(db, `private/${code}/hands`)), get(ref(db, `private/${code}/plays`))]);
  const hands = handsSnap.val() || {};
  const plays = playsSnap.val() || {};
  const looks = [];
  for (const [uid] of playersOf(room)) {
    const h = hands[uid];
    if (!h || h.rid !== r.rid) continue;
    const p = plays[uid];
    const parts = p?.rid === r.rid ? String(p.text || '').split('.').map(Number) : [];
    const picked = parts.slice(0, 4);
    const tone = TONES[parts[4]] ? parts[4] : (Object.keys(room.players || {}).indexOf(uid) % TONES.length);
    const tuck = parts[5] === 1;
    const partial = {};
    for (const i of picked) if (inHand(h.cards, i)) partial[CARDS[i].s] = i;
    const cards = keepLook(h.cards || [], partial);
    // Someone who picked nothing at all sits this runway out.
    if (cards.some((i) => i >= 0)) looks.push({ uid, cards, tone, tuck });
  }
  const mixed = shuffle(looks).map((l, k) => ({ ...l, id: `L${k}` }));
  await set(ref(db, `private/${code}/key`), { rid: r.rid, map: Object.fromEntries(mixed.map((l) => [l.id, l.uid])) });
  await update(ref(db, `rooms/${code}`), {
    status: 'vote', done: null,
    'round/looks': mixed.map(({ id, cards, tone, tuck }) => ({ id, cards, tone, tuck })),
  });
}

async function toReveal(ctx) {
  const { db, room, code } = ctx;
  const r = room.round;
  const [keySnap, gSnap] = await Promise.all([get(ref(db, `private/${code}/key`)), get(ref(db, `private/${code}/guesses`))]);
  const key = keySnap.val();
  if (!key || key.rid !== r.rid) throw new Error('no key');
  const vibe = vibeOf(room);
  const mult = r.last ? 2 : 1;
  const votesFor = {};
  for (const [uid, g] of Object.entries(gSnap.val() || {})) {
    const v = g?.vote;
    if (!v || v.rid !== r.rid || !key.map[v.look] || key.map[v.look] === uid) continue;
    (votesFor[v.look] ||= []).push(uid);
  }
  const results = (r.looks || []).map((l) => {
    const voters = votesFor[l.id] || [];
    const m = fits(l.cards, vibe);
    return { id: l.id, uid: key.map[l.id], voters, votes: voters.length, m, bonus: Math.floor(m / 2), total: (voters.length * 3 + Math.floor(m / 2)) * mult };
  }).sort((a, b) => b.total - a.total || b.votes - a.votes);
  const scores = { ...(room.scores || {}) };
  for (const x of results) scores[x.uid] = (scores[x.uid] || 0) + x.total;
  const best = results[0];
  const bp = room.players?.[best?.uid] || {};
  const bestLook = (r.looks || []).find((l) => l.id === best?.id) || {};
  await update(ref(db, `rooms/${code}`), {
    status: 'reveal', scores,
    'round/results': results,
    ...(best ? { [`history/${r.n}`]: { prompt: r.prompt, sex: sexOf(room), uid: best.uid, name: bp.name || 'Someone', color: bp.color || 'white', cards: bestLook.cards || [], tone: bestLook.tone ?? 1, tuck: !!bestLook.tuck, total: best.total } } : {}),
  });
}

async function nextRound(ctx) {
  const { db, room, code } = ctx;
  if (room.round.last) { await update(ref(db, `rooms/${code}`), { status: 'over' }); return; }
  await newRound(ctx, room.round.n + 1);
}

/* ---------- Player actions ---------- */

// Picks so far, saved as a draft play so the host's phone has them even if
// this phone drops off before locking in. Locking in marks done.
function saveDraft(ctx) {
  const { db, code, uid, room } = ctx;
  const od = ctx.ui.od;
  const h = hand.val;
  if (!h || h.rid !== room.round?.rid || od.locked) return;
  set(ref(db, `private/${code}/plays/${uid}`), { rid: room.round.rid, text: [...keepLook(h.cards || [], od.look), od.tone ?? 1, od.tuck ? 1 : 0].join('.') }).catch(() => {});
}

async function lockIn(ctx, auto = false) {
  const { db, code, uid, room } = ctx;
  const od = myPicks(ctx);
  const h = hand.val;
  if (!h || h.rid !== room.round.rid || od.locked) return;
  const cards = keepLook(h.cards || [], od.look);
  if (!auto && needed(od.look).some((s) => od.look[s] == null || !inHand(h.cards, od.look[s]))) { ctx.toast('Finish the look first.'); return; }
  od.locked = cards; od.restock = false;
  savePicks(ctx);
  await set(ref(db, `private/${code}/plays/${uid}`), { rid: room.round.rid, text: [...cards, od.tone ?? 1, od.tuck ? 1 : 0].join('.') });
  await set(ref(db, `rooms/${code}/done/${uid}`), true);
  if (auto) ctx.toast(cards.some((i) => i >= 0) ? 'Time! Your look was locked in as you had it.' : 'Time! You didn\'t pick anything this round.');
}

export async function handle(act, el, ctx) {
  const { db, room, code, uid } = ctx;
  switch (act) {
    case 'od-rounds': await update(ref(db, `rooms/${code}/settings`), { rounds: Number(el.dataset.n) }); break;
    case 'od-secs': await update(ref(db, `rooms/${code}/settings`), { secs: Number(el.dataset.n) }); break;
    case 'od-looks': await update(ref(db, `rooms/${code}/settings`), { looks: el.dataset.n }); break;
    case 'od-card': {
      const od = myPicks(ctx);
      if (od.locked) return;
      const i = Number(el.dataset.i);
      if (od.restock) {
        od.marks = od.marks.includes(i) ? od.marks.filter((x) => x !== i) : od.marks.length < 2 ? [...od.marks, i] : od.marks;
      } else {
        const s = CARDS[i].s;
        // Tapping the piece you wear takes it off; otherwise put it on in the color you last chose for it.
        const on = od.look[s] != null && CARDS[od.look[s]]?.g === CARDS[i].g;
        od.colors ||= {};
        od.look[s] = on ? null : (od.colors[CARDS[i].g.id] ?? i);
        saveDraft(ctx);
      }
      savePicks(ctx); ctx.render();
      break;
    }
    case 'od-color': {
      const od = myPicks(ctx);
      if (od.locked) return;
      const i = Number(el.dataset.i);
      if (!CARDS[i] || !inHand(hand.val?.cards, i)) return;
      od.look[CARDS[i].s] = i;
      (od.colors ||= {})[CARDS[i].g.id] = i;
      saveDraft(ctx); savePicks(ctx); ctx.render();
      break;
    }
    case 'od-next-tab': {
      const od = myPicks(ctx);
      od.tab = ORDER[(ORDER.indexOf(od.tab) + 1) % ORDER.length];
      savePicks(ctx); ctx.render();
      document.querySelector('.od-tabs')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      break;
    }
    case 'od-tuck': {
      const od = myPicks(ctx);
      if (od.locked) return;
      od.tuck = el.dataset.t === '1';
      saveDraft(ctx); savePicks(ctx); ctx.render();
      break;
    }
    case 'od-tab': { const od = myPicks(ctx); od.tab = el.dataset.s; savePicks(ctx); ctx.render(); break; }
    case 'od-tone': {
      const od = myPicks(ctx);
      od.tone = Number(el.dataset.t);
      try { localStorage.setItem('od-tone', String(od.tone)); } catch { /* ignore */ }
      savePicks(ctx); ctx.render();
      break;
    }
    case 'od-restock': { const od = myPicks(ctx); od.restock = true; od.marks = []; ctx.render(); break; }
    case 'od-restock-cancel': { const od = myPicks(ctx); od.restock = false; od.marks = []; ctx.render(); break; }
    case 'od-restock-go': {
      const od = myPicks(ctx);
      if (!od.marks.length) return;
      for (const i of od.marks) if (CARDS[od.look[CARDS[i].s]]?.g === CARDS[i].g) od.look[CARDS[i].s] = null;
      const marks = od.marks;
      od.restock = false; od.marks = []; od.swapAsked = true;
      savePicks(ctx); ctx.render();
      await set(ref(db, `private/${code}/guesses/${uid}/swap`), { rid: room.round.rid, cards: marks });
      break;
    }
    case 'od-lock': await lockIn(ctx); break;
    case 'od-vote': { const od = myPicks(ctx); if (!room.done?.[uid]) { od.vote = el.dataset.look; savePicks(ctx); ctx.render(); } break; }
    case 'od-vote-go': {
      const od = myPicks(ctx);
      if (!od.vote) { ctx.toast('Tap a look first.'); return; }
      await set(ref(db, `private/${code}/guesses/${uid}/vote`), { rid: room.round.rid, look: od.vote });
      await set(ref(db, `rooms/${code}/done/${uid}`), true);
      break;
    }
    case 'od-force-vote': busy.delete(`vote-${room.round.rid}`); once(`vote-${room.round.rid}`, () => toVote(ctx)); break;
    case 'od-force-reveal': busy.delete(`reveal-${room.round.rid}`); once(`reveal-${room.round.rid}`, () => toReveal(ctx)); break;
    case 'od-next': once(`next-${room.round.rid}`, () => nextRound(ctx)); break;
    case 'od-again':
      await remove(ref(db, `private/${code}`));
      await update(ref(db, `rooms/${code}`), { status: 'lobby', round: null, done: null, dealt: null });
      break;
    default: break;
  }
}

/* ---------- Clock ---------- */

let clockCtx = null;
setInterval(() => {
  const ctx = clockCtx;
  if (!ctx || ctx.room.status !== 'dress') return;
  const r = ctx.room.round;
  const left = Math.max(0, (r.deadline || 0) - Date.now());
  const total = (ctx.room.settings?.secs || defaultSettings.secs) * 1000;
  const sec = Math.ceil(left / 1000);
  const el = document.getElementById('od-clock');
  if (el) el.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const bar = document.getElementById('od-bar');
  if (bar) { bar.style.width = `${Math.min(100, (left / total) * 100)}%`; bar.classList.toggle('low', sec <= 10); }
  if (left <= 0 && hand.val?.rid === r.rid && !ctx.room.done?.[ctx.uid]) lockIn(ctx, true);
  if (ctx.isHost) hostTick(ctx);
}, 400);

/* ---------- Screens ---------- */

const slotName = (s) => SLOTS.find((x) => x[0] === s)[1];

function header(ctx, sub) {
  const { room } = ctx;
  const rounds = room.settings?.rounds || defaultSettings.rounds;
  return `<div class="od-head"><div class="od-brand">Dockside <span>Outfit Duel</span></div>
    <div class="od-meta">${esc(sub || `Round ${room.round?.n || 1} of ${rounds}`)}${room.round?.last && room.status !== 'over' ? ' · double points' : ''} · Code ${esc(ctx.code)}</div></div>`;
}

function promptCard(room, label) {
  const [text, vibe] = PROMPTS[room.round.prompt] || ['', []];
  return `<section class="od-prompt"><p class="od-lab"><span class="od-sex">${SEX_LABEL[sexOf(room)]}</span> · ${esc(label)}</p><h2>${esc(text)}</h2>
    <div class="od-vibes"><span>The vibe:</span>${vibe.map((v) => `<b>${v}</b>`).join('')}</div></section>`;
}

function board(cards, labels = true) {
  const bySlot = Object.fromEntries((cards || []).filter((i) => CARDS[i]).map((i) => [CARDS[i].s, i]));
  return `<div class="od-board">${SLOTS.map(([s, l]) => (bySlot[s] != null
    ? `<div class="od-slot full">${art(CARDS[bySlot[s]])}${labels ? `<span>${esc(CARDS[bySlot[s]].n)}</span>` : ''}</div>`
    : `<div class="od-slot"><span>${l}</span></div>`)).join('')}</div>`;
}

// The model on a small runway, wearing whatever is picked so far.
const stage = (cards, tone, label, sex, final = true, tuck = false) => `<div class="od-stage">${model(cards, tone, { label, sex, final, tuck })}</div>`;
const names = (cards) => (cards || []).filter((i) => CARDS[i]).map((i) => `<li>${esc(CARDS[i].n)}</li>`).join('');

function pieceList(cards) {
  const bySlot = Object.fromEntries((cards || []).filter((i) => CARDS[i]).map((i) => [CARDS[i].s, i]));
  const dress = isDress(bySlot.top);
  return `<ul class="od-pieces">${SLOTS.map(([s, l]) => (s === 'bottom' && dress
    ? `<li class="on skip"><span>${l}</span>Not needed with a dress</li>`
    : `<li class="${bySlot[s] != null ? 'on' : ''}"><span>${s === 'top' ? 'Top or dress' : l}</span>${bySlot[s] != null ? esc(CARDS[bySlot[s]].n) : 'Pick one'}</li>`)).join('')}</ul>`;
}

function waitingOn(ctx, verb) {
  const { room } = ctx;
  const done = room.done || {};
  const list = playersOf(room).filter(([, p]) => p.online);
  return `<div class="row od-wait" style="gap:8px" aria-label="Who is ready">${list.map(([u, p]) => `
    <span class="chip" style="${done[u] ? '' : 'border-style:dashed;opacity:.7'}">${token(p.color, 24)}${esc(p.name)}${done[u] ? ' ✓' : ''}<span class="sr-only">${done[u] ? ` has ${verb}` : ' is still going'}</span></span>`).join('')}</div>`;
}

function dressScreen(ctx) {
  const { room, uid } = ctx;
  const r = room.round;
  const h = watchHand(ctx);
  const od = myPicks(ctx);
  const vibe = vibeOf(room);
  const total = (room.settings?.secs || defaultSettings.secs) * 1000;
  const left = Math.max(0, (r.deadline || 0) - Date.now());
  const sec = Math.ceil(left / 1000);
  const clock = `<div class="od-clockrow"><span class="od-clock" id="od-clock">${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}</span><div class="od-track"><i id="od-bar" class="${sec <= 10 ? 'low' : ''}" style="width:${Math.min(100, (left / total) * 100)}%"></i></div></div>`;
  const hostBtn = ctx.isHost && Object.keys(room.done || {}).length ? '<div class="row" style="justify-content:center"><button class="btn small" data-action="od-force-vote">Everyone to voting now</button></div>' : '';

  if (room.done?.[uid] || od.locked) {
    return `${header(ctx)}${promptCard(room, 'Locked in')}${clock}
      <div class="od-dress">${stage(od.locked || [], od.tone, 'Your locked-in look', sexOf(room), false, !!od.tuck)}<div>${pieceList(od.locked || [])}<p class="muted">Looking sharp. Waiting for the others…</p></div></div>
      ${waitingOn(ctx, 'locked in')}${hostBtn}`;
  }
  if (!h || h.rid !== r.rid) {
    return `${header(ctx)}${promptCard(room, 'Get dressed')}<p class="muted center">${h ? 'You joined mid-round. You\'ll be dealt in shortly…' : 'Dealing your cards…'}</p>${waitingOn(ctx, 'locked in')}${hostBtn}`;
  }
  const cards = h.cards || [];
  // Drop picks that a restock took away.
  for (const s of ORDER) if (od.look[s] != null && !inHand(cards, od.look[s])) od.look[s] = null;
  od.marks = od.marks.filter((i) => cards.includes(i));
  const sex = sexOf(room);
  const wearing = wornOf(od.look);
  const wornG = new Set(wearing.map((i) => CARDS[i]?.g));
  const wornAs = (i) => wearing.find((w) => CARDS[w]?.g === CARDS[i].g);
  const missing = needed(od.look).length - wearing.length;
  const full = missing === 0;
  if (!ORDER.includes(od.tab)) od.tab = 'top'; // every round starts on Tops
  const TAB = { top: 'Tops', bottom: 'Bottoms', shoes: 'Shoes', extra: 'Extras' };
  const tabs = `<div class="od-tabs" role="tablist" aria-label="Your cards by kind">${ORDER.map((s) => { const got = s === 'bottom' && isDress(od.look.top) ? 'dress' : od.look[s] != null ? 'got' : '';
    return `<button type="button" role="tab" class="${got}" data-action="od-tab" data-s="${s}" aria-selected="${od.tab === s}">${TAB[s]}<span>${got ? '✓' : cards.filter((i) => CARDS[i]?.s === s).length}</span></button>`; }).join('')}</div>`;
  const sorted = cards.filter((i) => CARDS[i]?.s === od.tab);
  const cur = od.look[od.tab] != null && !(od.tab === 'bottom' && isDress(od.look.top)) ? od.look[od.tab] : null;
  const sw = (v) => { const a = v.c; const b = v.c2 || v.c;
    if (['stripe', 'rugby', 'pin'].includes(v.p)) return `repeating-linear-gradient(0deg, ${a} 0 4px, ${b} 4px ${v.p === 'pin' ? 5 : 8}px)`;
    if (['check', 'plaid'].includes(v.p)) return `repeating-linear-gradient(0deg, transparent 0 4px, ${b}99 4px 7px), repeating-linear-gradient(90deg, ${a} 0 4px, ${b}99 4px 7px)`;
    if (['dot', 'floral', 'sequin'].includes(v.p)) return `radial-gradient(circle, ${b} 0 2px, transparent 2.5px) 0 0 / 8px 8px, ${a}`;
    if (v.p === 'cable' || v.p === 'shine') return `linear-gradient(135deg, ${a}, ${b})`;
    return v.c2 && v.c2 !== v.c && !v.p ? `linear-gradient(135deg, ${a} 0 55%, ${b} 55% 100%)` : a; };
  const swatches = cur != null && !od.restock ? `<div class="od-colors"><p class="small"><b>${esc(styleName(cur))} color:</b> ${esc(CARDS[cur].v.name)}</p><div class="od-sw" role="group" aria-label="Colors and patterns">${colorsOf(cur).map((c) => `<button type="button" data-action="od-color" data-i="${c.i}" aria-pressed="${c.i === cur}" aria-label="${esc(c.v.name)}" title="${esc(c.v.name)}" style="background:${sw(c.v)}"></button>`).join('')}</div></div>` : '';
  const swapUsed = h.swapped || od.swapAsked;
  // Pants over the shoes, or tucked into them (shows best with boots).
  const tuckPick = !isDress(od.look.top) && canTuck(od.look.bottom, od.look.shoes)
    ? `<div class="od-tuck" role="group" aria-label="Pants and shoes"><button type="button" data-action="od-tuck" data-t="0" aria-pressed="${!od.tuck}">Pants over boots</button><button type="button" data-action="od-tuck" data-t="1" aria-pressed="${!!od.tuck}">Tucked into boots</button></div>` : '';
  const tones = `<div class="od-tones" role="group" aria-label="Model skin tone">${TONES.map((t, k) => `<button type="button" data-action="od-tone" data-t="${k}" aria-pressed="${k === od.tone}" style="background:${t}" aria-label="Skin tone ${k + 1}"></button>`).join('')}</div>`;
  return `${header(ctx)}${promptCard(room, `Round ${r.n} · get dressed`)}${clock}
    <div class="od-dress">${stage(wearing, od.tone, 'Your model', sex, false, !!od.tuck)}<div class="od-side">${pieceList(wearing)}${tuckPick}<p class="small muted" style="margin:4px 0">Model</p>${tones}<p class="small muted">Which pieces fit the vibe stays secret until the results.</p></div></div>
    <div class="od-handhead"><h3 class="od-h">${od.restock ? 'Tap up to 2 cards to swap' : 'Your hand'}</h3><button type="button" class="btn small" data-action="od-next-tab">Next: ${TAB[ORDER[(ORDER.indexOf(od.tab) + 1) % ORDER.length]]} →</button></div>${tabs}
    ${od.tab === 'bottom' && isDress(od.look.top) && !od.restock ? '<p class="small muted" style="margin:0 0 8px">You\'re wearing a dress, so no bottom is needed. Pick one here only if you swap the dress for a top.</p>' : ''}
    ${swatches}
    <div class="od-hand" role="tabpanel" aria-label="${TAB[od.tab]}">${sorted.map((i) => { const on = wornG.has(CARDS[i].g); const c = CARDS[on ? wornAs(i) : (od.colors?.[CARDS[i].g.id] ?? i)]; const cls = od.restock ? (od.marks.includes(i) ? 'marked' : '') : (on ? 'worn' : '');
      return `<button type="button" class="od-card ${cls}" data-action="od-card" data-i="${i}" aria-pressed="${od.restock ? od.marks.includes(i) : on}"><span class="sl">${c.dress ? 'Dress' : slotName(c.s)}</span>${art(c, sex)}<span class="nm">${esc(styleName(i))}</span><span class="small od-ncol">${colorsOf(i).length} colors</span></button>`; }).join('')}</div>
    <div class="od-actions">${od.restock
      ? `<button class="btn" data-action="od-restock-cancel">Cancel</button><button class="btn od-navy" data-action="od-restock-go" ${od.marks.length ? '' : 'disabled'}>Swap ${od.marks.length || ''} card${od.marks.length === 1 ? '' : 's'}</button>`
      : `<button class="btn" data-action="od-restock" ${swapUsed ? 'disabled' : ''}>${h.swapped ? 'Swap used' : od.swapAsked ? 'Swapping…' : 'Swap 2 cards'}</button><button class="btn od-red" data-action="od-lock" ${full ? '' : 'disabled'}>${full ? 'Lock in my look' : `Fill ${missing} more`}</button>`}</div>
    ${waitingOn(ctx, 'locked in')}${hostBtn}`;
}

function voteScreen(ctx) {
  const { room, uid } = ctx;
  const od = myPicks(ctx);
  const looks = room.round.looks || [];
  const mineKey = (od.locked || []).join('.');
  const voted = room.done?.[uid];
  const canVote = looks.length > 1;
  return `${header(ctx)}${promptCard(room, voted ? 'Vote in' : 'Vote for the best look')}
    <p class="muted" style="margin-top:12px">${voted ? 'Vote counted. Waiting for the others…' : 'Names are hidden. Tap your favorite. You can\'t vote for your own.'}</p>
    <div class="od-runway">${looks.map((l, k) => { const mine = mineKey && l.cards.join('.') === mineKey; const picked = od.vote === l.id;
      return `<button type="button" class="od-look ${mine ? 'mine' : ''} ${picked ? 'picked' : ''}" data-action="od-vote" data-look="${l.id}" ${mine || voted ? 'disabled' : ''}>
        <div class="od-lt"><h4>Look ${LETTERS[k]}</h4>${mine ? '<span class="small">Yours</span>' : picked ? '<span class="od-tag">Your vote</span>' : ''}</div>
        ${stage(l.cards, l.tone, `Look ${LETTERS[k]}`, sexOf(room), true, !!l.tuck)}<ul>${names(l.cards)}${l.cards.filter((i) => i >= 0).length < needed({ top: l.cards[0] }).length ? '<li class="od-short">Ran out of time</li>' : ''}</ul></button>`; }).join('')}</div>
    ${!voted && canVote ? `<div class="od-actions"><button class="btn od-red" data-action="od-vote-go" ${od.vote ? '' : 'disabled'}>${od.vote ? 'Lock in my vote' : 'Tap a look to vote'}</button></div>` : ''}
    ${waitingOn(ctx, 'voted')}
    ${ctx.isHost ? '<div class="row" style="justify-content:center"><button class="btn small" data-action="od-force-reveal">Show results now</button></div>' : ''}`;
}

function scoreboard(room) {
  const rows = playersOf(room).map(([u, p]) => ({ u, p, s: room.scores?.[u] || 0 })).sort((a, b) => b.s - a.s);
  const max = Math.max(1, ...rows.map((r) => r.s));
  return `<div class="od-scores">${rows.map((r) => `<div>${token(r.p.color, 28)}<b>${esc(r.p.name)}</b><span class="w"><i style="width:${(r.s / max) * 100}%"></i></span><span class="pts">${r.s}</span></div>`).join('')}</div>`;
}

function revealScreen(ctx) {
  const { room } = ctx;
  const r = room.round;
  const vibe = vibeOf(room);
  const res = r.results || [];
  const top = res[0]?.total;
  const look = (id) => (r.looks || []).find((l) => l.id === id) || { cards: [] };
  return `${header(ctx)}${promptCard(room, `Round ${r.n} results`)}
    <div class="od-runway">${res.map((x) => { const p = room.players?.[x.uid] || { name: 'Someone', color: 'white' }; const l = look(x.id);
      return `<div class="od-look"><div class="od-lt"><h4>${token(p.color, 22)} ${esc(p.name)}</h4>${x.total === top && top > 0 ? '<span class="od-tag">Best dressed</span>' : ''}</div>
        ${stage(l.cards, l.tone, `${p.name}'s look`, sexOf(room), true, !!l.tuck)}
        <ul><li>${x.votes} vote${x.votes === 1 ? '' : 's'}${x.voters?.length ? ` from ${x.voters.map((u) => esc(nameOf(room, u))).join(', ')}` : ''}</li><li>${x.m} of 4 fit the vibe (${vibe.join(', ')}), +${x.bonus ?? Math.floor(x.m / 2)} bonus</li></ul><ul class="od-fitlist">${l.cards.filter((i) => CARDS[i]).map((i) => { const ok = CARDS[i].t.some((t) => vibe.includes(t)); return `<li class="${ok ? 'ok' : ''}">${ok ? '✓' : '·'} ${esc(CARDS[i].n)} <span>${CARDS[i].t.join(', ')}</span></li>`; }).join('')}</ul>
        <p class="od-pts">+${x.total} points</p></div>`; }).join('')}</div>
    <h3 class="od-h">Standings</h3>${scoreboard(room)}
    ${ctx.isHost ? `<div class="od-actions"><button class="btn od-red" data-action="od-next">${r.last ? 'See final standings' : 'Next round'}</button></div>`
      : `<p class="banner center" style="margin-top:12px">${esc(nameOf(room, room.host))} starts the next round.</p>`}`;
}

function overScreen(ctx) {
  const { room } = ctx;
  const rows = playersOf(room).map(([u, p]) => ({ u, p, s: room.scores?.[u] || 0 })).sort((a, b) => b.s - a.s);
  const top = rows[0]?.s ?? 0;
  const winners = rows.filter((x) => x.s === top);
  const hist = Object.values(room.history || {});
  return `${header(ctx, 'Game over')}
    <section class="od-prompt"><p class="od-lab">Best dressed on the floor</p><h2>${winners.map((w) => esc(w.p.name)).join(' and ')} ${winners.length > 1 ? 'win' : 'wins'} with ${top} points</h2></section>
    <h3 class="od-h">Final standings</h3>${scoreboard(room)}
    ${hist.length ? `<h3 class="od-h">Winning looks</h3><div class="od-runway">${hist.map((h) => `<div class="od-look"><div class="od-lt"><h4>${token(h.color, 22)} ${esc(h.name)}</h4><span class="small">+${h.total}</span></div><p class="small muted" style="margin:0">${h.sex === 'w' ? "Women's" : "Men's"} look · ${esc(PROMPTS[h.prompt]?.[0] || '')}</p>${stage(h.cards, h.tone ?? 1, `${h.name}'s winning look`, h.sex === 'w' ? 'w' : 'm', true, !!h.tuck)}</div>`).join('')}</div>` : ''}
    ${ctx.isHost ? '<div class="od-actions"><button class="btn od-red" data-action="od-again">Play again</button></div>' : `<p class="banner center" style="margin-top:14px">${esc(nameOf(room, room.host))} can start another game.</p>`}
    <p class="center"><a class="linkish" href="#/">Back to the hub</a></p>`;
}

export function render(ctx) {
  clockCtx = ctx;
  const s = ctx.room.status;
  let html = '<p class="card">Loading…</p>';
  if (s === 'dress') html = dressScreen(ctx);
  else if (s === 'vote') html = voteScreen(ctx);
  else if (s === 'reveal') html = revealScreen(ctx);
  else if (s === 'over') html = overScreen(ctx);
  return `<div class="od">${html}</div>`;
}
