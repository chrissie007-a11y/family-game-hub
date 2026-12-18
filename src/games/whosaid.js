// Who Said That? Everyone answers a question in secret, the answers are
// shown without names, and everyone guesses who wrote each one.
//
// Answers and guesses go to private/<code>/..., which only the host's phone
// can read. The host's phone shuffles the answers, publishes them without
// names, scores the guesses and reveals who said what.

import { ref, update, set, get, remove, push } from 'firebase/database';
import { QUESTIONS } from './whosaid-questions.js';
import { colorById, token, levelById, DECK_LEVELS } from '../data.js';
import { esc, shuffle } from '../ui.js';

export const defaultSettings = { deck: 'family', rounds: 5 };
const SPARES = 15; // extra questions kept for the host's Skip button

const rankOf = (level) => levelById(level).rank;
const playersOf = (room) => Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const nameOf = (room, uid) => room.players?.[uid]?.name || 'Someone';

function chip(room, uid, extra = '') {
  const p = room.players?.[uid] || { name: 'Someone who left', color: 'white' };
  return `<span class="chip" ${extra}>${token(p.color, 28)}${esc(p.name)}</span>`;
}

const ownKey = (code, rid) => `whosaid.${code}.${rid}`;
const myAnswer = (ctx) => localStorage.getItem(ownKey(ctx.code, ctx.room.round?.rid)) || '';

/* ---------- Lobby panel ---------- */

export function lobbyPanel(ctx) {
  const { room, isHost } = ctx;
  const rounds = room.settings?.rounds || defaultSettings.rounds;
  const custom = Object.values(room.custom || {});
  const writeLevel = ctx.ui.customLevel || 'family';
  return `
    <h2>Who Said That?</h2>
    <p class="muted">A question pops up. Everyone answers on their phone in secret. Then guess who wrote each answer. You score for every right guess, and for every person who guessed wrong about yours.</p>
    ${isHost ? `<div class="stack" style="gap:8px"><strong>Questions</strong>
      <div class="row">${[3, 5, 8, 12].map((n) => `<button type="button" class="chip" data-action="ws-rounds" data-n="${n}" aria-pressed="${n === rounds}" style="padding:6px 16px">${n}</button>`).join('')}</div></div>`
      : `<p><strong>${rounds} questions</strong></p>`}
    <div class="stack" style="gap:8px">
      <strong>Add a family question</strong>
      <input type="text" id="ws-custom" maxlength="140" placeholder="What did Grandpa really do in 1987?" value="${esc(ctx.drafts['ws-custom'] || '')}">
      <div class="row" style="gap:6px" role="group" aria-label="Level of your question">${DECK_LEVELS.map((l) => `<button type="button" class="chip" data-action="ws-custom-level" data-level="${l.id}" aria-pressed="${l.id === writeLevel}" style="padding:6px 12px">${l.name}</button>`).join('')}</div>
      <button class="btn small" data-action="ws-add-custom">Add question</button>
      ${custom.length ? `<p class="small muted">${custom.length} family question${custom.length === 1 ? '' : 's'} added. They come up first if they fit the card level.</p>` : ''}
    </div>`;
}

/* ---------- Host: start, advance, score ---------- */

export async function start(ctx) {
  const { db, room, code } = ctx;
  const level = room.settings?.deck || 'family';
  const rounds = room.settings?.rounds || defaultSettings.rounds;
  const max = rankOf(level);
  const custom = shuffle(Object.values(room.custom || {}).filter((q) => rankOf(q.level) <= max).map((q) => ({ text: q.text, level: q.level, by: q.by })));
  const built = shuffle(QUESTIONS.filter((q) => rankOf(q.level) <= max).map((q) => ({ text: q.text, level: q.level })));
  // Mix: up to half the game from family-written questions, the rest from the deck.
  const fromCustom = custom.slice(0, Math.ceil(rounds / 2));
  const plan = shuffle([...fromCustom, ...built.slice(0, rounds - fromCustom.length)]).concat(built.slice(rounds - fromCustom.length, rounds - fromCustom.length + SPARES));
  const scores = Object.fromEntries(playersOf(room).map(([uid]) => [uid, 0]));
  await remove(ref(db, `private/${code}`));
  await update(ref(db, `rooms/${code}`), {
    status: 'answer', plan, scores, history: null, done: null,
    round: { n: 1, qi: 0, rid: `1-0-${Date.now().toString(36)}`, question: plan[0] },
  });
}

const busy = new Set();
async function once(key, fn) {
  if (busy.has(key)) return;
  busy.add(key);
  try { await fn(); } catch (e) { console.error(e); busy.delete(key); }
}

export function hostTick(ctx) {
  const { room } = ctx;
  if (!room.round) return;
  const online = playersOf(room).filter(([, p]) => p.online).map(([uid]) => uid);
  const done = room.done || {};
  const allDone = online.length > 0 && online.every((uid) => done[uid]);
  if (room.status === 'answer' && allDone && Object.keys(done).length >= 2) {
    once(`guess-${room.round.rid}`, () => toGuessing(ctx));
  }
  if (room.status === 'guess' && allDone) {
    once(`score-${room.round.rid}`, () => toReveal(ctx));
  }
}

async function toGuessing(ctx) {
  const { db, room, code } = ctx;
  const snap = await get(ref(db, `private/${code}/answers`));
  const answers = Object.entries(snap.val() || {}).filter(([, a]) => a.rid === room.round.rid && a.text?.trim());
  if (answers.length < 2) { ctx.toast('Need at least 2 answers to play this question.'); throw new Error('few answers'); }
  const cards = shuffle(answers).map(([uid, a], i) => ({ id: `c${i}`, text: a.text.trim(), uid }));
  await set(ref(db, `private/${code}/key`), { rid: room.round.rid, map: Object.fromEntries(cards.map((c) => [c.id, c.uid])) });
  await update(ref(db, `rooms/${code}`), {
    status: 'guess',
    'round/cards': cards.map(({ id, text }) => ({ id, text })),
    'round/authors': Object.fromEntries(cards.map((c) => [c.uid, true])),
    done: null,
  });
}

async function toReveal(ctx) {
  const { db, room, code } = ctx;
  const [keySnap, guessSnap] = await Promise.all([get(ref(db, `private/${code}/key`)), get(ref(db, `private/${code}/guesses`))]);
  const key = keySnap.val();
  if (!key || key.rid !== room.round.rid) throw new Error('no key');
  const map = key.map;
  const points = {};
  const add = (uid, field) => { points[uid] = points[uid] || { right: 0, stumped: 0 }; points[uid][field]++; };
  const correct = {};
  for (const [guesser, g] of Object.entries(guessSnap.val() || {})) {
    if (g.rid !== room.round.rid) continue;
    for (const [cardId, picked] of Object.entries(g.picks || {})) {
      const author = map[cardId];
      if (!author || author === guesser) continue;
      if (picked === author) { add(guesser, 'right'); (correct[cardId] = correct[cardId] || {})[guesser] = true; }
      else add(author, 'stumped');
    }
  }
  const scores = { ...(room.scores || {}) };
  for (const [uid, p] of Object.entries(points)) scores[uid] = (scores[uid] || 0) + p.right + p.stumped;
  const items = (room.round.cards || []).map((c) => {
    const p = room.players?.[map[c.id]] || {};
    return { text: c.text, uid: map[c.id], name: p.name || 'Someone', color: p.color || 'white' };
  });
  await update(ref(db, `rooms/${code}`), {
    status: 'reveal',
    'round/reveal': map,
    'round/points': points,
    'round/correct': correct,
    scores,
    [`history/${room.round.n}`]: { question: room.round.question.text, items },
    done: null,
  });
}

async function nextQuestion(ctx, skip = false) {
  const { db, room, code } = ctx;
  const rounds = room.settings?.rounds || defaultSettings.rounds;
  const plan = room.plan || [];
  const r = room.round;
  if (!skip && r.n >= rounds) {
    await update(ref(db, `rooms/${code}`), { status: 'over' });
    return;
  }
  // Next unused question in the plan.
  const qi = r.qi + 1;
  if (qi >= plan.length) { ctx.toast('Out of questions at this card level.'); return; }
  const n = skip ? r.n : r.n + 1;
  await update(ref(db, `rooms/${code}`), {
    status: 'answer', done: null,
    round: { n, qi, rid: `${n}-${qi}-${Date.now().toString(36)}`, question: plan[qi] },
  });
}

/* ---------- Player actions ---------- */

export function onEnter(id, ctx) {
  if (id === 'ws-answer') handle('ws-submit', null, ctx);
  if (id === 'ws-custom') handle('ws-add-custom', null, ctx);
}

export async function handle(act, el, ctx) {
  const { db, room, code, uid } = ctx;
  switch (act) {
    case 'ws-rounds': await update(ref(db, `rooms/${code}/settings`), { rounds: Number(el.dataset.n) }); break;
    case 'ws-custom-level': ctx.ui.customLevel = el.dataset.level; ctx.render(); break;
    case 'ws-add-custom': {
      const text = (ctx.drafts['ws-custom'] || '').trim();
      if (text.length < 3) { ctx.toast('Type a question first.'); return; }
      await set(push(ref(db, `rooms/${code}/custom`)), { text: text.slice(0, 140), level: ctx.ui.customLevel || 'family', by: uid });
      ctx.drafts['ws-custom'] = '';
      ctx.toast('Question added.');
      break;
    }
    case 'ws-submit': {
      const text = (ctx.drafts['ws-answer'] || '').trim().slice(0, 200);
      if (!text) { ctx.toast('Type an answer first.'); return; }
      const rid = room.round.rid;
      localStorage.setItem(ownKey(code, rid), text);
      await set(ref(db, `private/${code}/answers/${uid}`), { rid, text });
      await set(ref(db, `rooms/${code}/done/${uid}`), true);
      ctx.drafts['ws-answer'] = '';
      ctx.ui.editing = false;
      break;
    }
    case 'ws-edit':
      ctx.drafts['ws-answer'] = myAnswer(ctx);
      ctx.ui.editing = true;
      ctx.render();
      break;
    case 'ws-pick': {
      const picks = (ctx.ui.picks?.rid === room.round.rid ? ctx.ui.picks : { rid: room.round.rid, map: {} });
      picks.map[el.dataset.card] = el.dataset.uid;
      ctx.ui.picks = picks;
      ctx.render();
      break;
    }
    case 'ws-guess': {
      const picks = ctx.ui.picks?.rid === room.round.rid ? ctx.ui.picks.map : {};
      await set(ref(db, `private/${code}/guesses/${uid}`), { rid: room.round.rid, picks });
      await set(ref(db, `rooms/${code}/done/${uid}`), true);
      break;
    }
    case 'ws-force': {
      // Host moves on without waiting for everyone.
      const key = room.status === 'answer' ? `guess-${room.round.rid}` : `score-${room.round.rid}`;
      busy.delete(key);
      once(key, () => (room.status === 'answer' ? toGuessing(ctx) : toReveal(ctx)));
      break;
    }
    case 'ws-skip': nextQuestion(ctx, true); break;
    case 'ws-next': nextQuestion(ctx); break;
    case 'ws-again':
      await remove(ref(db, `private/${code}`));
      await update(ref(db, `rooms/${code}`), { status: 'lobby', round: null, plan: null, done: null });
      break;
    case 'ws-copy-memory': {
      const text = memoryText(room);
      try { await navigator.clipboard.writeText(text); ctx.toast('Memory book copied.'); }
      catch { prompt('Copy the memory book:', text); }
      break;
    }
    default: break;
  }
}

/* ---------- Screens ---------- */

function header(ctx, sub) {
  const { room } = ctx;
  const rounds = room.settings?.rounds || defaultSettings.rounds;
  const deck = room.settings?.deck || 'family';
  return `<div class="row" style="justify-content:space-between;margin-bottom:12px">
    <div><p class="small muted">${esc(room.name)} · Who Said That?</p><p style="font-weight:800">${sub || `Question ${room.round?.n || 1} of ${rounds}`}</p></div>
    <div class="row" style="gap:8px"><span class="badge ${deck}">${levelById(deck).name}</span><span class="badge">Code ${esc(ctx.code)}</span></div>
  </div>`;
}

function waitingOn(ctx) {
  const { room } = ctx;
  const done = room.done || {};
  const list = playersOf(room).filter(([, p]) => p.online);
  return `<div class="row" style="gap:8px" aria-label="Who is done">${list.map(([uid, p]) => `
    <span class="chip" style="${done[uid] ? 'background:var(--mint-soft)' : 'border-style:dashed;opacity:.75'}">${token(p.color, 26)}${esc(p.name)}${done[uid] ? ' ✓' : ''}<span class="sr-only">${done[uid] ? ' is done' : ' is still going'}</span></span>`).join('')}</div>`;
}

function hostBar(ctx, extra = '') {
  if (!ctx.isHost) return '';
  return `<div class="row" style="justify-content:center;gap:8px;margin-top:6px">${extra}</div>`;
}

function answerScreen(ctx) {
  const { room, uid } = ctx;
  const q = room.round.question;
  const done = room.done?.[uid] && !ctx.ui.editing;
  const answered = Object.keys(room.done || {}).length;
  return `${header(ctx)}
  <main class="card stack pop" style="max-width:720px;margin:0 auto">
    <p class="question">${esc(q.text)}</p>
    ${q.by ? `<p class="small muted">Written by ${esc(room.players?.[q.by]?.name || 'the family')}</p>` : ''}
    ${done ? `
      <div class="answer-card mine"><p class="small muted">Your secret answer</p><p class="text">${esc(myAnswer(ctx))}</p></div>
      <button class="linkish" data-action="ws-edit">Change my answer</button>
      <p class="muted">Waiting for everyone to answer…</p>`
    : `
      <label class="field">Your answer (nobody sees who wrote it)
        <textarea id="ws-answer" maxlength="200" placeholder="Type something only you would say…">${esc(ctx.drafts['ws-answer'] || '')}</textarea>
      </label>
      <button class="btn primary block" data-action="ws-submit">Lock it in</button>`}
    ${waitingOn(ctx)}
    ${hostBar(ctx, `${answered >= 2 ? '<button class="btn small" data-action="ws-force">Show answers now</button>' : ''}<button class="btn small" data-action="ws-skip">Skip this question</button>`)}
  </main>`;
}

function guessScreen(ctx) {
  const { room, uid } = ctx;
  const mine = myAnswer(ctx).trim();
  const authors = Object.keys(room.round.authors || {}).filter((a) => a !== uid);
  const picks = ctx.ui.picks?.rid === room.round.rid ? ctx.ui.picks.map : {};
  const cards = room.round.cards || [];
  let mineMarked = false;
  const rows = cards.map((c) => {
    const isMine = !mineMarked && mine && c.text === mine;
    if (isMine) mineMarked = true;
    return { ...c, isMine };
  });
  const toGuess = rows.filter((c) => !c.isMine);
  const allPicked = toGuess.every((c) => picks[c.id]);
  const done = room.done?.[uid];
  if (done) {
    return `${header(ctx)}<main class="card stack pop center" style="max-width:720px;margin:0 auto">
      <p class="question">${esc(room.round.question.text)}</p>
      <p class="muted">Guesses locked in. Waiting for the others…</p>${waitingOn(ctx)}
      ${hostBar(ctx, '<button class="btn small" data-action="ws-force">Reveal now</button>')}</main>`;
  }
  return `${header(ctx)}
  <main class="card stack pop" style="max-width:720px;margin:0 auto">
    <p class="question">${esc(room.round.question.text)}</p>
    <p class="muted">Who said each one? Tap a name under each answer.</p>
    ${rows.map((c) => c.isMine ? `
      <div class="answer-card mine"><p class="small muted">Yours</p><p class="text">${esc(c.text)}</p></div>` : `
      <div class="answer-card">
        <p class="text">${esc(c.text)}</p>
        <div class="who-picks" role="group" aria-label="Who said it">${authors.map((a) => `
          <button type="button" class="chip" data-action="ws-pick" data-card="${c.id}" data-uid="${a}" aria-pressed="${picks[c.id] === a}">${token(room.players?.[a]?.color || 'white', 26)}${esc(room.players?.[a]?.name || 'Someone')}</button>`).join('')}
        </div>
      </div>`).join('')}
    <button class="btn primary block" data-action="ws-guess" ${allPicked ? '' : 'disabled'}>${allPicked ? 'Lock in my guesses' : `Pick a name for ${toGuess.filter((c) => !picks[c.id]).length} more`}</button>
    ${waitingOn(ctx)}
    ${hostBar(ctx, '<button class="btn small" data-action="ws-force">Reveal now</button>')}
  </main>`;
}

function scoreboard(room, gained = {}) {
  const rows = playersOf(room).map(([uid, p]) => ({ uid, p, s: room.scores?.[uid] || 0 })).sort((a, b) => b.s - a.s);
  const top = rows[0]?.s;
  return `<div class="scoreboard">${rows.map((r) => {
    const g = gained[r.uid];
    const plus = g ? g.right + g.stumped : 0;
    return `<div class="score-row ${r.s === top && top > 0 ? 'first' : ''}">${token(r.p.color, 32)}<span class="grow">${esc(r.p.name)}</span>${plus ? `<span class="plus">+${plus}</span>` : ''}<span class="pts">${r.s}</span></div>`;
  }).join('')}</div>`;
}

function revealScreen(ctx) {
  const { room } = ctx;
  const rounds = room.settings?.rounds || defaultSettings.rounds;
  const map = room.round.reveal || {};
  const correct = room.round.correct || {};
  const last = room.round.n >= rounds;
  return `${header(ctx)}
  <div class="grid-2">
    <main class="card stack pop">
      <p class="question">${esc(room.round.question.text)}</p>
      ${(room.round.cards || []).map((c) => {
        const who = Object.keys(correct[c.id] || {});
        return `<div class="answer-card ${who.length ? 'right' : ''}">
          <p class="text">${esc(c.text)}</p>
          <div class="row" style="gap:8px">${chip(room, map[c.id])}</div>
          <p class="small muted">${who.length ? `Guessed by ${who.map((u) => esc(nameOf(room, u))).join(', ')}` : 'Nobody guessed it!'}</p>
        </div>`;
      }).join('')}
    </main>
    <section class="card stack pop">
      <h2>Scores</h2>
      ${scoreboard(room, room.round.points || {})}
      <p class="small muted">1 point per right guess, plus 1 for each person who guessed wrong about yours.</p>
      ${ctx.isHost ? `<button class="btn go block" data-action="ws-next">${last ? 'See final scores' : 'Next question'}</button>`
        : `<p class="banner center">${esc(nameOf(room, room.host))} will start the next question.</p>`}
    </section>
  </div>`;
}

function memoryText(room) {
  const date = new Date(room.createdAt || Date.now()).toLocaleDateString();
  const lines = [`${room.name}, Who Said That?, ${date}`, ''];
  for (const h of Object.values(room.history || {})) {
    lines.push(h.question);
    for (const it of h.items || []) lines.push(`  ${it.name}: ${it.text}`);
    lines.push('');
  }
  return lines.join('\n');
}

function overScreen(ctx) {
  const { room } = ctx;
  const rows = playersOf(room).map(([uid, p]) => ({ uid, p, s: room.scores?.[uid] || 0 })).sort((a, b) => b.s - a.s);
  const top = rows[0]?.s ?? 0;
  const winners = rows.filter((r) => r.s === top);
  return `${header(ctx, 'Game over')}
  <div class="grid-2">
    <section class="card stack pop center">
      <div class="row" style="justify-content:center">${winners.map((w) => token(w.p.color, 72, w.p.name)).join('')}</div>
      <h1>${winners.map((w) => esc(w.p.name)).join(' and ')} ${winners.length > 1 ? 'win' : 'wins'}!</h1>
      ${scoreboard(room)}
      ${ctx.isHost ? '<button class="btn go block" data-action="ws-again">Play again</button>' : `<p class="banner">${esc(nameOf(room, room.host))} can start another game.</p>`}
      <a class="linkish" href="#/">Back to the hub</a>
    </section>
    <section class="card stack pop">
      <h2>Family memory book</h2>
      <div class="memory">${Object.values(room.history || {}).map((h) => `
        <div><h3>${esc(h.question)}</h3><ul>${(h.items || []).map((it) => `<li>${token(it.color, 24)}<span><strong>${esc(it.name)}:</strong> ${esc(it.text)}</span></li>`).join('')}</ul></div>`).join('')}
      </div>
      <button class="btn small" data-action="ws-copy-memory">Copy the memory book</button>
    </section>
  </div>`;
}

export function render(ctx) {
  const s = ctx.room.status;
  if (s === 'answer') return answerScreen(ctx);
  if (s === 'guess') return guessScreen(ctx);
  if (s === 'reveal') return revealScreen(ctx);
  if (s === 'over') return overScreen(ctx);
  return '<p class="card">Loading…</p>';
}
