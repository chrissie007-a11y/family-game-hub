// Fill the Blank. Each round a judge reads a prompt with a blank. Everyone
// else plays their funniest answer card from their hand (or writes their own,
// a few times a game). The judge picks a favorite without knowing who played
// it, and that player scores a point. First to the target score wins.
//
// The host's phone is the referee. Hands live at private/<code>/hands/<uid>,
// readable only by that player (and the host). Plays go to
// private/<code>/plays/<uid>, readable only by the host, which shuffles them
// and shows them without names. The judge writes their pick to rooms/<code>/pick.

import { ref, update, set, get, remove, push, onValue, off } from 'firebase/database';
import { PROMPTS, ANSWERS } from './fillblank-cards.js';
import { token, levelById, DECK_LEVELS, COLORS } from '../data.js';
import { esc, shuffle } from '../ui.js';

export const defaultSettings = { deck: 'family', target: 7 };
const HAND = 7;
const WRITE_INS = 3; // write-your-own answers per player per game

const rankOf = (level) => levelById(level).rank;

// Josh Moe: an optional computer player the host can add in the waiting room.
// He lives only in this game (not in rooms/<code>/players), so he never counts
// as a real seat elsewhere in the hub. The host's phone plays a random card
// from his hand each round. He never judges.
export const JOSH = 'josh-moe';
const joshOn = (room) => !!room.settings?.josh;
function josh(room) {
  const taken = new Set(Object.values(room.players || {}).map((p) => p.color));
  const color = (COLORS.find((c) => !taken.has(c.id)) || COLORS[0]).id;
  return { name: 'Josh Moe', color, joinedAt: Number.MAX_SAFE_INTEGER, online: true, bot: true };
}
const playerOf = (room, uid) => (uid === JOSH ? (joshOn(room) || room.scores?.[JOSH] !== undefined ? josh(room) : undefined) : room.players?.[uid]);
const playersOf = (room) => {
  const list = Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
  return joshOn(room) ? [...list, [JOSH, josh(room)]] : list;
};
const nameOf = (room, uid) => playerOf(room, uid)?.name || 'Someone';
const newRid = (n) => `${n}-${Date.now().toString(36)}`;

// Put the answer into the prompt's blank (or after it, if there's no blank).
function filled(prompt, answer, cls = 'blank') {
  const a = answer ? `<span class="${cls}">${esc(answer.replace(/\.$/, ''))}</span>` : '<span class="blank empty">&nbsp;</span>';
  const t = esc(prompt);
  return t.includes('____') ? t.replace('____', a) : `${t} ${a}`;
}

/* ---------- My hand (live) ---------- */

let hand = { key: '', cards: null, unsub: null };
function watchHand(ctx) {
  const key = `${ctx.code}/${ctx.uid}`;
  if (hand.key === key) return hand.cards;
  if (hand.unsub) hand.unsub();
  const r = ref(ctx.db, `private/${ctx.code}/hands/${ctx.uid}`);
  const cb = onValue(r, (snap) => { hand.cards = snap.val()?.cards || []; ctx.render(); }, () => { hand.cards = []; });
  hand = { key, cards: null, unsub: () => off(r, 'value', cb) };
  return null;
}

/* ---------- Lobby panel ---------- */

export function lobbyPanel(ctx) {
  const { room, isHost } = ctx;
  const target = room.settings?.target || defaultSettings.target;
  const custom = Object.values(room.custom || {});
  const kind = ctx.ui.fbKind || 'answer';
  const level = ctx.ui.fbLevel || 'family';
  const nPrompts = custom.filter((c) => c.kind === 'prompt').length;
  const nAnswers = custom.length - nPrompts;
  return `
    <h2>Fill the Blank</h2>
    <p class="muted">Each round one player is the judge and reads a card with a blank. Everyone else plays their funniest answer from their hand. The judge picks a favorite without knowing whose it is. That player gets a point.</p>
    ${isHost ? `<div class="stack" style="gap:8px"><strong>Points to win</strong>
      <div class="row">${[5, 7, 10].map((n) => `<button type="button" class="chip" data-action="fb-target" data-n="${n}" aria-pressed="${n === target}" style="padding:6px 16px">${n}</button>`).join('')}</div></div>`
      : `<p><strong>First to ${target} points wins.</strong></p>`}
    ${isHost ? `<div class="stack" style="gap:8px"><strong>Extra player</strong>
      <div class="row" style="gap:8px">${token(josh(room).color, 28)}<span class="grow">Josh Moe plays a card from his hand every round. He never judges.</span></div>
      <div class="row" role="group" aria-label="Play with Josh Moe">
        <button type="button" class="chip" data-action="fb-josh" data-on="1" aria-pressed="${joshOn(room)}" style="padding:6px 16px">With Josh</button>
        <button type="button" class="chip" data-action="fb-josh" data-on="0" aria-pressed="${!joshOn(room)}" style="padding:6px 16px">Without</button>
      </div></div>`
      : joshOn(room) ? `<p class="row" style="gap:8px">${token(josh(room).color, 24)} <span><strong>Josh Moe</strong> is playing too.</span></p>` : ''}
    <div class="stack" style="gap:8px">
      <strong>Write your own card</strong>
      <div class="row" style="gap:6px" role="group" aria-label="Kind of card">
        <button type="button" class="chip" data-action="fb-kind" data-kind="answer" aria-pressed="${kind === 'answer'}" style="padding:6px 12px">Answer card</button>
        <button type="button" class="chip" data-action="fb-kind" data-kind="prompt" aria-pressed="${kind === 'prompt'}" style="padding:6px 12px">Prompt with a blank</button>
      </div>
      <input type="text" id="fb-custom" maxlength="120" placeholder="${kind === 'prompt' ? "Dad's secret hobby is ____." : 'Aunt Linda\'s karaoke voice'}" value="${esc(ctx.drafts['fb-custom'] || '')}">
      <div class="row" style="gap:6px" role="group" aria-label="Level of your card">${DECK_LEVELS.map((l) => `<button type="button" class="chip" data-action="fb-level" data-level="${l.id}" aria-pressed="${l.id === level}" style="padding:6px 12px">${l.name}</button>`).join('')}</div>
      <button class="btn small" data-action="fb-add">Add card</button>
      ${custom.length ? `<p class="small muted">Family cards added: ${nAnswers} answer${nAnswers === 1 ? '' : 's'}, ${nPrompts} prompt${nPrompts === 1 ? '' : 's'}. They're shuffled in when they fit the card level.</p>` : '<p class="small muted">Inside jokes welcome. Use ____ for the blank in a prompt.</p>'}
    </div>`;
}

/* ---------- Host: deal, collect, reveal ---------- */

function buildDecks(room) {
  const max = rankOf(room.settings?.deck || 'family');
  const fits = (c) => rankOf(c.level) <= max;
  const custom = Object.entries(room.custom || {}).filter(([, c]) => fits(c));
  const answers = shuffle([
    ...ANSWERS.filter(fits).map((c) => ({ id: c.id, text: c.text })),
    ...custom.filter(([, c]) => c.kind !== 'prompt').map(([id, c]) => ({ id: `x-${id}`, text: c.text, by: c.by })),
  ]);
  // Family-written prompts come up early, mixed in with the deck.
  const fam = shuffle(custom.filter(([, c]) => c.kind === 'prompt').map(([id, c]) => ({ id: `x-${id}`, text: c.text, level: c.level, by: c.by })));
  const deck = shuffle(PROMPTS.filter(fits).map((c) => ({ id: c.id, text: c.text, level: c.level })));
  const prompts = [];
  while (fam.length || deck.length) {
    if (fam.length) prompts.push(fam.shift());
    if (deck.length) prompts.push(deck.shift());
    if (deck.length) prompts.push(deck.shift());
  }
  return { answers, prompts };
}

export async function start(ctx) {
  const { db, room, code } = ctx;
  const { answers, prompts } = buildDecks(room);
  const order = playersOf(room).map(([uid]) => uid);
  const hands = {};
  const dealt = {};
  for (const uid of order) { hands[uid] = { cards: answers.splice(0, HAND) }; dealt[uid] = true; }
  const prompt = prompts.shift();
  const judge = order.includes(room.host) ? room.host : order.find((u) => u !== JOSH);
  await set(ref(db, `private/${code}`), { hands, deck: { answers, prompts } });
  await update(ref(db, `rooms/${code}`), {
    status: 'play', scores: Object.fromEntries(order.map((u) => [u, 0])), dealt,
    round: { n: 1, rid: newRid(1), judge, prompt }, done: null, pick: null, history: null,
  });
  for (const uid of order) set(ref(db, `rooms/${code}/players/${uid}/writeIns`), null).catch(() => {});
}

const busy = new Set();
async function once(key, fn) {
  if (busy.has(key)) return;
  busy.add(key);
  try { await fn(); } catch (e) { console.error(e); busy.delete(key); }
}

export function hostTick(ctx) {
  const { room } = ctx;
  if (!room.round || room.status === 'lobby') return;
  // Anyone who joined mid-game gets a hand.
  const late = playersOf(room).map(([u]) => u).filter((u) => !room.dealt?.[u]);
  if (late.length) once(`deal-${late.join(',')}`, () => dealLate(ctx, late));

  const r = room.round;
  if (room.status === 'play' && joshOn(room) && r.judge !== JOSH && !room.done?.[JOSH] && room.dealt?.[JOSH]) {
    once(`josh-${r.rid}`, () => joshPlays(ctx, r.rid));
  }
  // Wait for everyone still seated, even if their phone dropped for a moment.
  // Only the host can choose to go on without away players (Show cards now).
  const { missing, plays } = playState(room);
  if (room.status === 'play' && !missing.length && plays >= 1) {
    once(`judge-${r.rid}`, () => toJudging(ctx));
  }
  if (room.status === 'judge' && room.pick) {
    once(`reveal-${r.rid}`, () => toReveal(ctx));
  }
}

// Josh takes a few seconds to "think", then plays a random card from his hand.
async function joshPlays(ctx, rid) {
  const { db, code } = ctx;
  await new Promise((res) => setTimeout(res, 2500 + Math.random() * 4000));
  // Check the round is still the same one (the host may have changed the prompt).
  const [roomSnap, handSnap] = await Promise.all([get(ref(db, `rooms/${code}`)), get(ref(db, `private/${code}/hands/${JOSH}`))]);
  const now = roomSnap.val() || {};
  if (now.status !== 'play' || now.round?.rid !== rid || now.done?.[JOSH]) return;
  const cards = handSnap.val()?.cards || [];
  if (!cards.length) return;
  const card = cards[Math.floor(Math.random() * cards.length)];
  await set(ref(db, `private/${code}/plays/${JOSH}`), { rid, text: card.text, cardId: card.id });
  await set(ref(db, `rooms/${code}/done/${JOSH}`), true);
}

async function dealLate(ctx, uids) {
  const { db, code } = ctx;
  const deckRef = ref(db, `private/${code}/deck/answers`);
  const answers = (await get(deckRef)).val() || [];
  const changes = {};
  for (const uid of uids) {
    changes[`private/${code}/hands/${uid}`] = { cards: answers.splice(0, HAND) };
    changes[`rooms/${code}/dealt/${uid}`] = true;
    changes[`rooms/${code}/scores/${uid}`] = ctx.room.scores?.[uid] || 0;
  }
  changes[`private/${code}/deck/answers`] = answers;
  await update(ref(db), changes);
}

async function toJudging(ctx) {
  const { db, room, code } = ctx;
  const snap = await get(ref(db, `private/${code}/plays`));
  const plays = Object.entries(snap.val() || {}).filter(([u, p]) => p.rid === room.round.rid && u !== room.round.judge && p.text?.trim());
  if (!plays.length) throw new Error('no plays');
  const cards = shuffle(plays).map(([uid, p], i) => ({ id: `c${i}`, text: p.text.trim(), uid }));
  await set(ref(db, `private/${code}/key`), { rid: room.round.rid, map: Object.fromEntries(cards.map((c) => [c.id, c.uid])) });
  await update(ref(db, `rooms/${code}`), {
    status: 'judge', pick: null,
    'round/cards': cards.map(({ id, text }) => ({ id, text })),
  });
}

async function toReveal(ctx) {
  const { db, room, code } = ctx;
  const r = room.round;
  const [keySnap, playSnap, deckSnap] = await Promise.all([
    get(ref(db, `private/${code}/key`)), get(ref(db, `private/${code}/plays`)), get(ref(db, `private/${code}/deck/answers`)),
  ]);
  const key = keySnap.val();
  if (!key || key.rid !== r.rid) throw new Error('no key');
  const winner = key.map[room.pick];
  const card = (r.cards || []).find((c) => c.id === room.pick);
  if (!winner || !card) throw new Error('bad pick');

  // Take played cards out of hands and draw replacements.
  const answers = deckSnap.val() || [];
  const changes = {};
  for (const [uid, p] of Object.entries(playSnap.val() || {})) {
    if (p.rid !== r.rid || !p.cardId) continue;
    const hs = await get(ref(db, `private/${code}/hands/${uid}`));
    const cards = (hs.val()?.cards || []).filter((c) => c.id !== p.cardId);
    while (cards.length < HAND && answers.length) cards.push(answers.shift());
    changes[`private/${code}/hands/${uid}`] = { cards };
  }
  changes[`private/${code}/deck/answers`] = answers;
  await update(ref(db), changes);

  const p = playerOf(room, winner) || {};
  const scores = { ...(room.scores || {}), [winner]: (room.scores?.[winner] || 0) + 1 };
  await update(ref(db, `rooms/${code}`), {
    status: 'reveal', scores,
    'round/winner': { cardId: room.pick, uid: winner, text: card.text },
    'round/authors': key.map,
    [`history/${r.n}`]: { prompt: r.prompt.text, text: card.text, uid: winner, name: p.name || 'Someone', color: p.color || 'white', judge: nameOf(room, r.judge) },
  });
}

async function nextRound(ctx) {
  const { db, room, code } = ctx;
  const target = room.settings?.target || defaultSettings.target;
  if (Object.values(room.scores || {}).some((s) => s >= target)) {
    await update(ref(db, `rooms/${code}`), { status: 'over' });
    return;
  }
  const deckRef = ref(db, `private/${code}/deck/prompts`);
  const prompts = (await get(deckRef)).val() || [];
  if (!prompts.length) { await update(ref(db, `rooms/${code}`), { status: 'over' }); return; }
  const prompt = prompts.shift();
  await set(deckRef, prompts);
  // Next judge: the next player still here, in seat order.
  const order = playersOf(room).filter(([u, pl]) => pl.online && u !== JOSH).map(([u]) => u);
  const all = playersOf(room).map(([u]) => u);
  let i = all.indexOf(room.round.judge);
  let judge = order[0];
  for (let k = 1; k <= all.length; k++) { const u = all[(i + k) % all.length]; if (order.includes(u)) { judge = u; break; } }
  const n = room.round.n + 1;
  await update(ref(db, `rooms/${code}`), { status: 'play', done: null, pick: null, round: { n, rid: newRid(n), judge, prompt } });
}

async function skipPrompt(ctx) {
  const { db, room, code } = ctx;
  const deckRef = ref(db, `private/${code}/deck/prompts`);
  const prompts = (await get(deckRef)).val() || [];
  if (!prompts.length) { ctx.toast('No more prompt cards at this level.'); return; }
  const prompt = prompts.shift();
  await set(deckRef, prompts);
  await update(ref(db, `rooms/${code}`), { done: null, round: { ...room.round, rid: newRid(room.round.n), prompt, cards: null } });
}

/* ---------- Player actions ---------- */

export function onEnter(id, ctx) {
  if (id === 'fb-custom') handle('fb-add', null, ctx);
  if (id === 'fb-write') handle('fb-play', null, ctx);
}

export async function handle(act, el, ctx) {
  const { db, room, code, uid } = ctx;
  switch (act) {
    case 'fb-target': await update(ref(db, `rooms/${code}/settings`), { target: Number(el.dataset.n) }); break;
    case 'fb-josh': await update(ref(db, `rooms/${code}/settings`), { josh: el.dataset.on === '1' }); break;
    case 'fb-kind': ctx.ui.fbKind = el.dataset.kind; ctx.render(); break;
    case 'fb-level': ctx.ui.fbLevel = el.dataset.level; ctx.render(); break;
    case 'fb-add': {
      const kind = ctx.ui.fbKind || 'answer';
      let text = (ctx.drafts['fb-custom'] || '').trim().replace(/_{2,}/g, '____');
      if (text.length < 3) { ctx.toast('Type your card first.'); return; }
      if (kind === 'prompt' && !text.includes('____')) text = `${text.replace(/[.?!]$/, '')}: ____.`;
      await set(push(ref(db, `rooms/${code}/custom`)), { text: text.slice(0, 140), kind, level: ctx.ui.fbLevel || 'family', by: uid });
      ctx.drafts['fb-custom'] = '';
      ctx.toast(kind === 'prompt' ? 'Prompt added.' : 'Answer card added.');
      break;
    }
    case 'fb-select': ctx.ui.fbSel = { rid: room.round.rid, id: el.dataset.card }; ctx.ui.fbWriting = false; ctx.render(); break;
    case 'fb-write-open': ctx.ui.fbWriting = true; ctx.ui.fbSel = null; ctx.render(); break;
    case 'fb-play': {
      const rid = room.round.rid;
      let play;
      if (ctx.ui.fbWriting) {
        const text = (ctx.drafts['fb-write'] || '').trim().slice(0, 120);
        if (!text) { ctx.toast('Write your answer first.'); return; }
        const used = room.players?.[uid]?.writeIns || 0;
        if (used >= WRITE_INS) { ctx.toast('No write-ins left this game.'); return; }
        play = { rid, text, cardId: null };
        await set(ref(db, `rooms/${code}/players/${uid}/writeIns`), used + 1);
        ctx.drafts['fb-write'] = '';
      } else {
        const sel = ctx.ui.fbSel?.rid === rid ? ctx.ui.fbSel.id : null;
        const card = (hand.cards || []).find((c) => c.id === sel);
        if (!card) { ctx.toast('Tap a card first.'); return; }
        play = { rid, text: card.text, cardId: card.id };
      }
      ctx.ui.fbPlayed = { rid, text: play.text };
      await set(ref(db, `private/${code}/plays/${uid}`), play);
      await set(ref(db, `rooms/${code}/done/${uid}`), true);
      ctx.ui.fbWriting = false;
      break;
    }
    case 'fb-judge-select': ctx.ui.fbPick = { rid: room.round.rid, id: el.dataset.card }; ctx.render(); break;
    case 'fb-judge-confirm': {
      const id = ctx.ui.fbPick?.rid === room.round.rid ? ctx.ui.fbPick.id : null;
      if (!id) { ctx.toast('Tap your favorite first.'); return; }
      if (room.status !== 'judge') return;
      await set(ref(db, `rooms/${code}/pick`), id);
      break;
    }
    case 'fb-force': {
      const { missing, away, plays } = playState(room);
      if (room.status !== 'play' || !plays || away.length !== missing.length) { ctx.toast('Still waiting on players who are here.'); return; }
      busy.delete(`judge-${room.round.rid}`);
      once(`judge-${room.round.rid}`, () => toJudging(ctx));
      break;
    }
    case 'fb-skip': skipPrompt(ctx); break;
    case 'fb-next': nextRound(ctx); break;
    case 'fb-end': if (confirm('End the game now and show the final scores?')) await update(ref(db, `rooms/${code}`), { status: 'over' }); break;
    case 'fb-again':
      await remove(ref(db, `private/${code}`));
      await update(ref(db, `rooms/${code}`), { status: 'lobby', round: null, done: null, pick: null, dealt: null });
      break;
    default: break;
  }
}

/* ---------- Screens ---------- */

function header(ctx, sub) {
  const { room } = ctx;
  const deck = room.settings?.deck || 'family';
  const target = room.settings?.target || defaultSettings.target;
  return `<div class="row" style="justify-content:space-between;margin-bottom:12px">
    <div><p class="small muted">${esc(room.name)} · Fill the Blank</p><p style="font-weight:800">${sub || `Round ${room.round?.n || 1} · first to ${target}`}</p></div>
    <div class="row" style="gap:8px"><span class="badge ${deck}">${levelById(deck).name}</span><span class="badge">Code ${esc(ctx.code)}</span></div>
  </div>`;
}

function promptCard(text, answer, small = false) {
  return `<div class="fb-prompt${small ? ' small' : ''}"><p>${filled(text, answer)}</p></div>`;
}

function judgeLine(ctx) {
  const { room, uid } = ctx;
  const j = playerOf(room, room.round.judge);
  if (room.round.judge === uid) return '<p class="fb-judge-tag">You\'re the judge this round</p>';
  if (!room.players?.[room.round.judge]) return `<p class="fb-judge-tag">The judge left · ${esc(nameOf(room, room.host))} picks this round</p>`;
  return `<p class="fb-judge-tag">${j ? token(j.color, 22) : ''} ${esc(nameOf(room, room.round.judge))} is the judge</p>`;
}

function waitingOn(ctx) {
  const { room } = ctx;
  const done = room.done || {};
  const list = playersOf(room).filter(([u]) => u !== room.round.judge);
  return `<div class="row" style="gap:8px" aria-label="Who has played">${list.map(([u, p]) => `
    <span class="chip" style="${done[u] ? 'background:var(--mint-soft)' : 'border-style:dashed;opacity:.75'}">${token(p.color, 26)}${esc(p.name)}${done[u] ? ' ✓' : (p.online === false ? ' · away' : '')}<span class="sr-only">${done[u] ? ' has played' : ' is still choosing'}</span></span>`).join('')}</div>`;
}

// Who still has to play this round, and how many have played.
function playState(room) {
  const r = room.round;
  const done = room.done || {};
  const seated = playersOf(room).filter(([u]) => u !== r.judge);
  const missing = seated.filter(([u]) => !done[u]);
  return { missing, away: missing.filter(([, p]) => p.online === false), plays: seated.length - missing.length };
}

function hostTools(ctx, extra = '') {
  if (!ctx.isHost) return '';
  return extra ? `<div class="row" style="justify-content:center;gap:8px;margin-top:6px">${extra}</div>` : '';
}

function playScreen(ctx) {
  const { room, uid } = ctx;
  const r = room.round;
  const isJudge = r.judge === uid;
  const cards = watchHand(ctx);
  const played = room.done?.[uid];
  const { missing, away, plays } = playState(room);
  // Going on early is only offered when everyone left to play is away.
  const canForce = plays >= 1 && missing.length && away.length === missing.length;
  const tools = hostTools(ctx, `${canForce ? `<button class="btn small" data-action="fb-force">Go on without ${esc(away.map(([, p]) => p.name).join(' & '))}</button>` : ''}<button class="btn small" data-action="fb-skip">New prompt</button>`);

  if (isJudge || played) {
    const mine = ctx.ui.fbPlayed?.rid === r.rid ? ctx.ui.fbPlayed.text : '';
    return `${header(ctx)}
    <main class="card stack pop" style="max-width:720px;margin:0 auto">
      ${judgeLine(ctx)}
      ${promptCard(r.prompt.text, played ? mine : '')}
      <p class="muted center">${isJudge ? 'Sit back. When everyone has played, you pick your favorite.' : 'Card played. Waiting for the others…'}</p>
      ${waitingOn(ctx)}
      ${tools}
    </main>`;
  }

  const sel = ctx.ui.fbSel?.rid === r.rid ? ctx.ui.fbSel.id : null;
  const selCard = (cards || []).find((c) => c.id === sel);
  const left = WRITE_INS - (room.players?.[uid]?.writeIns || 0);
  const writing = ctx.ui.fbWriting;
  const preview = writing ? (ctx.drafts['fb-write'] || '') : selCard?.text;
  return `${header(ctx)}
  <main class="card stack pop" style="max-width:860px;margin:0 auto">
    ${judgeLine(ctx)}
    ${promptCard(r.prompt.text, preview)}
    ${cards === null ? '<p class="muted center">Dealing your cards…</p>' : `
    <p class="small muted">Your hand: tap a card to try it in the blank.</p>
    <div class="fb-hand" role="group" aria-label="Your cards">${cards.map((c) => `
      <button type="button" class="fb-card" data-action="fb-select" data-card="${esc(c.id)}" aria-pressed="${c.id === sel}">${esc(c.text)}</button>`).join('')}
      ${left > 0 ? `<button type="button" class="fb-card write" data-action="fb-write-open" aria-pressed="${!!writing}">Write your own<span class="small">${left} left this game</span></button>` : ''}
    </div>`}
    ${writing ? `<label class="field">Your answer<input type="text" id="fb-write" maxlength="120" placeholder="Something only this family would get" value="${esc(ctx.drafts['fb-write'] || '')}"></label>` : ''}
    <button class="btn primary block" data-action="fb-play" ${selCard || writing ? '' : 'disabled'}>${selCard || writing ? 'Play this card' : 'Pick a card'}</button>
    ${waitingOn(ctx)}
    ${tools}
  </main>`;
}

function judgeScreen(ctx) {
  const { room, uid } = ctx;
  const r = room.round;
  const isJudge = r.judge === uid;
  const judgeAway = !room.players?.[r.judge] || room.players[r.judge].online === false;
  const canPick = isJudge || (ctx.isHost && judgeAway);
  const sel = ctx.ui.fbPick?.rid === r.rid ? ctx.ui.fbPick.id : null;
  const cards = r.cards || [];
  return `${header(ctx)}
  <main class="card stack pop" style="max-width:860px;margin:0 auto">
    ${judgeLine(ctx)}
    ${promptCard(r.prompt.text, cards.find((c) => c.id === sel)?.text || '')}
    <p class="muted">${canPick ? (isJudge ? 'Read them out loud, then tap your favorite.' : (room.players?.[r.judge] ? `${esc(nameOf(room, r.judge))} is away, so you can pick for them.` : 'The judge left, so you pick this round.')) : `${esc(nameOf(room, r.judge))} is choosing a favorite…`}</p>
    <div class="fb-hand played">${cards.map((c) => canPick
      ? `<button type="button" class="fb-card" data-action="fb-judge-select" data-card="${c.id}" aria-pressed="${c.id === sel}">${esc(c.text)}</button>`
      : `<div class="fb-card">${esc(c.text)}</div>`).join('')}</div>
    ${canPick ? `<button class="btn primary block" data-action="fb-judge-confirm" ${sel ? '' : 'disabled'}>${sel ? 'This one wins' : 'Tap your favorite'}</button>` : ''}
    ${hostTools(ctx)}
  </main>`;
}

function scoreboard(room, highlight) {
  const rows = playersOf(room).map(([u, p]) => ({ u, p, s: room.scores?.[u] || 0 })).sort((a, b) => b.s - a.s);
  const top = rows[0]?.s;
  return `<div class="scoreboard">${rows.map((r) => `<div class="score-row ${r.s === top && top > 0 ? 'first' : ''}">${token(r.p.color, 32)}<span class="grow">${esc(r.p.name)}</span>${r.u === highlight ? '<span class="plus">+1</span>' : ''}<span class="pts">${r.s}</span></div>`).join('')}</div>`;
}

function revealScreen(ctx) {
  const { room } = ctx;
  const r = room.round;
  const w = r.winner || {};
  const wp = playerOf(room, w.uid) || { name: 'Someone', color: 'white' };
  const target = room.settings?.target || defaultSettings.target;
  const over = Object.values(room.scores || {}).some((s) => s >= target);
  return `${header(ctx)}
  <div class="grid-2">
    <main class="card stack pop">
      <p class="small muted" style="font-weight:700">${esc(nameOf(room, r.judge))} picked</p>
      ${promptCard(r.prompt.text, w.text)}
      <div class="row">${token(wp.color, 40)}<div><p style="font-weight:800;font-size:20px">${esc(wp.name)} wins the round</p></div></div>
      <details><summary class="small" style="cursor:pointer;min-height:44px;display:flex;align-items:center">See who played what</summary>
        <ul class="fb-authors">${(r.cards || []).map((c) => { const p = playerOf(room, r.authors?.[c.id]) || { name: 'Someone', color: 'white' }; return `<li>${token(p.color, 22)}<span><strong>${esc(p.name)}:</strong> ${esc(c.text)}</span></li>`; }).join('')}</ul>
      </details>
    </main>
    <section class="card stack pop">
      <h2>Scores</h2>
      ${scoreboard(room, w.uid)}
      <p class="small muted">First to ${target} wins.</p>
      ${ctx.isHost ? `<button class="btn primary block" data-action="fb-next">${over ? 'See final scores' : 'Next round'}</button>`
        : `<p class="banner center">${esc(nameOf(room, room.host))} starts the next round.</p>`}
    </section>
  </div>`;
}

function overScreen(ctx) {
  const { room } = ctx;
  const rows = playersOf(room).map(([u, p]) => ({ u, p, s: room.scores?.[u] || 0 })).sort((a, b) => b.s - a.s);
  const top = rows[0]?.s ?? 0;
  const winners = rows.filter((r) => r.s === top);
  const hist = Object.values(room.history || {});
  return `${header(ctx, 'Game over')}
  <div class="grid-2">
    <section class="card stack pop center">
      <div class="row" style="justify-content:center">${winners.map((w) => token(w.p.color, 72, w.p.name)).join('')}</div>
      <h1>${winners.map((w) => esc(w.p.name)).join(' and ')} ${winners.length > 1 ? 'win' : 'wins'}!</h1>
      ${scoreboard(room)}
      ${ctx.isHost ? '<button class="btn primary block" data-action="fb-again">Play again</button>' : `<p class="banner">${esc(nameOf(room, room.host))} can start another game.</p>`}
      <a class="linkish" href="#/">Back to the hub</a>
    </section>
    <section class="card stack pop">
      <h2>Best of the night</h2>
      ${hist.length ? `<div class="stack" style="gap:10px">${hist.map((h) => `
        <div>${promptCard(h.prompt, h.text, true)}<p class="small muted" style="margin-top:4px">${token(h.color, 18)} ${esc(h.name)} won, picked by ${esc(h.judge)}</p></div>`).join('')}</div>`
        : '<p class="muted">No rounds were finished.</p>'}
    </section>
  </div>`;
}

export function render(ctx) {
  const s = ctx.room.status;
  if (s === 'play') return playScreen(ctx);
  if (s === 'judge') return judgeScreen(ctx);
  if (s === 'reveal') return revealScreen(ctx);
  if (s === 'over') return overScreen(ctx);
  return '<p class="card">Loading…</p>';
}
