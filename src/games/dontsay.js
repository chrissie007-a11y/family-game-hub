// Don't Say It. Two teams take timed turns. The clue giver's phone shows a
// word and the words they can't say. Their team shouts guesses. The other
// team sees the same card and can hit the buzzer if a banned word slips out.
// Got it = +1 for the giving team. Buzz = +1 for the other team. Skip = 0.
//
// The deck order lives in rooms/<code>/deck (word ids), with the cards' words
// next to it in rooms/<code>/deckText, so every phone shows what the host dealt
// even if its own copy of the word packs is older. The giver's phone runs
// the turn (rooms/<code>/turn, writable by the giver and the host). Buzzers
// write rooms/<code>/buzz/<uid>. The host's phone assigns teams, scores each
// finished turn and hands the game to the next giver, who taps Start.

import { ref, update, set, get, remove, push, onValue } from 'firebase/database';
import { WORDS, WORD_PACKS, looseKey } from './dontsay-words.js';
import { token, levelById, DECK_LEVELS } from '../data.js';
import { esc, shuffle } from '../ui.js';
import { freshen } from '../update.js';

export const defaultSettings = { deck: 'family', seconds: 60, rounds: 2, packs: ['default'] };
const ROUND_CHOICES = [1, 2, 3, 4];
// Older tables may still have 6 or 8 saved from when a round was one turn per team.
const roundsSetting = (room) => Math.min(Math.max(...ROUND_CHOICES), room.settings?.rounds || defaultSettings.rounds);

// Which word packs this table plays with (always at least one).
export function packsOf(room) {
  const raw = room.settings?.packs;
  const list = (Array.isArray(raw) ? raw : raw ? Object.values(raw) : defaultSettings.packs).filter((id) => WORD_PACKS.some((p) => p.id === id));
  const extras = list.filter((id) => id !== 'default').slice(0, 10);
  const capped = [...(list.includes('default') ? ['default'] : []), ...extras];
  return capped.length ? capped : ['default'];
}
export const TEAMS = { A: { name: 'Team Teal', cls: 'team-a' }, B: { name: 'Team Amber', cls: 'team-b' } };
const other = (t) => (t === 'A' ? 'B' : 'A');

const playersOf = (room) => Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const nameOf = (room, uid) => room.players?.[uid]?.name || 'Someone';
const membersOf = (room, team) => playersOf(room).filter(([u]) => room.teams?.[u] === team).map(([u]) => u);

// "Word|banned|banned…" back into a card.
function cardFromText(id, text) {
  const [word, ...banned] = String(text || '').split('|').map((s) => s.trim());
  return word ? { id, word, banned: banned.filter(Boolean) } : null;
}
// Built-in words by id, plus the family's own (custom/<id> → "x-<id>").
const BY_ID = new Map(WORDS.map((w) => [w.id, w]));
function cardById(room, id) {
  if (!id) return null;
  if (id.startsWith('x-')) {
    return cardFromText(id, room.custom?.[id.slice(2)]?.text);
  }
  return BY_ID.get(id) || null;
}

/* ---------- Server clock (so every phone shows the same timer) ---------- */

let offset = 0;
let offsetWatched = false;
function now(db) {
  if (!offsetWatched) { offsetWatched = true; onValue(ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; }); }
  return Date.now() + offset;
}

let ticker = null;
function keepTicking(ctx, on) {
  if (on && !ticker) ticker = setInterval(() => ctx.render(), 500);
  if (!on && ticker) { clearInterval(ticker); ticker = null; }
}

/* ---------- Lobby ---------- */

function teamColumn(ctx, team) {
  const { room } = ctx;
  const ids = membersOf(room, team);
  const mineHere = room.teams?.[ctx.uid] === team;
  return `<div class="ds-team ${TEAMS[team].cls}">
    <p class="ds-team-name">${TEAMS[team].name}</p>
    ${mineHere ? '<p class="small muted">You\'re here</p>' : `<button type="button" class="btn ghost small" data-action="ds-join" data-team="${team}" aria-label="Join ${TEAMS[team].name}">Join</button>`}
    ${ids.length ? ids.map((u) => {
      const p = room.players[u];
      return ctx.isHost
        ? `<button type="button" class="chip" data-action="ds-swap" data-uid="${u}" aria-label="Move ${esc(p.name)} to the other team">${token(p.color, 24)}${esc(p.name)}</button>`
        : `<span class="chip">${token(p.color, 24)}${esc(p.name)}</span>`;
    }).join('') : '<p class="small muted">Nobody yet</p>'}
  </div>`;
}

export function lobbyPanel(ctx) {
  const { room, isHost } = ctx;
  const secs = room.settings?.seconds || defaultSettings.seconds;
  const rounds = roundsSetting(room);
  const level = ctx.ui.dsLevel || 'family';
  const mine = Object.values(room.custom || {}).length;
  return `
    <h2>Don't Say It</h2>
    <p class="muted">Two teams. On your turn, get your team to guess as many words as you can before the timer runs out, without saying the banned words. The other team watches your card and buzzes if you slip.</p>
    <div class="stack" style="gap:8px"><strong>Teams</strong>
      <div class="ds-teams">${teamColumn(ctx, 'A')}${teamColumn(ctx, 'B')}</div>
      ${isHost ? `<div class="row"><button type="button" class="btn ghost small" data-action="ds-shuffle">Shuffle teams</button></div>
      <p class="small muted">Everyone can pick a team. As host, you can also tap a name to move them, or shuffle.</p>` : '<p class="small muted">Pick a team, or leave it to the host.</p>'}
    </div>
    ${packPicker(ctx)}
    ${isHost ? `
    <div class="stack" style="gap:8px"><strong>Seconds per turn</strong>
      <div class="row">${[45, 60, 90].map((n) => `<button type="button" class="chip" data-action="ds-seconds" data-n="${n}" aria-pressed="${n === secs}" style="padding:6px 16px">${n}</button>`).join('')}</div></div>
    <div class="stack" style="gap:8px"><strong>Rounds</strong> <span class="small muted">Each round, everyone gives clues once.</span>
      <div class="row">${ROUND_CHOICES.map((n) => `<button type="button" class="chip" data-action="ds-rounds" data-n="${n}" aria-pressed="${n === rounds}" style="padding:6px 16px">${n}</button>`).join('')}</div></div>`
    : `<p><strong>${rounds} rounds, ${secs} seconds a turn.</strong></p>`}
    <div class="stack" style="gap:8px">
      <strong>Add a family word</strong>
      <input type="text" id="ds-word" maxlength="40" placeholder="Word, like Uncle Ray's boat" value="${esc(ctx.drafts['ds-word'] || '')}">
      <input type="text" id="ds-banned" maxlength="100" placeholder="Words you can't say, separated by commas" value="${esc(ctx.drafts['ds-banned'] || '')}">
      <div class="row" style="gap:6px" role="group" aria-label="Level of your word">${DECK_LEVELS.map((l) => `<button type="button" class="chip" data-action="ds-level" data-level="${l.id}" aria-pressed="${l.id === level}" style="padding:6px 12px">${l.name}</button>`).join('')}</div>
      <button class="btn small" data-action="ds-add">Add word</button>
      ${mine ? `<p class="small muted">${mine} family word${mine === 1 ? '' : 's'} added. They're shuffled in when they fit the card level.</p>` : ''}
    </div>`;
}

// Word packs: Default (the original deck) plus themed packs. The host turns
// any mix on; everyone else sees which are on.
const NEW_DAYS = 3;
export const MAX_PACKS = 10; // add-on packs on at once (Default doesn't count)
function packPicker(ctx) {
  const { room, isHost } = ctx;
  const on = new Set(packsOf(room));
  const fresh = (p) => p.added && Date.now() - Date.parse(`${p.added}T12:00:00`) < NEW_DAYS * 86400000;
  const label = (p) => `${esc(p.name)} <span class="small muted">${p.count.toLocaleString()}</span>${fresh(p) ? ' <span class="badge live">New</span>' : ''}`;
  if (!isHost) {
    const names = WORD_PACKS.filter((p) => on.has(p.id)).map((p) => esc(p.name));
    return `<p><strong>Word packs:</strong> ${names.join(', ')}</p>`;
  }
  const extras = [...on].filter((id) => id !== 'default').length;
  return `<div class="stack" style="gap:8px"><strong>Word packs</strong> <span class="small muted">Optional extras to shuffle in with the Default deck, up to ${MAX_PACKS} at a time${WORD_PACKS.length > 1 ? ` (${extras} of ${MAX_PACKS} on)` : ''}.</span>
    <div class="row" style="gap:6px;flex-wrap:wrap" role="group" aria-label="Word packs">${[...WORD_PACKS].sort((a, b) => (a.id === 'default' ? -1 : b.id === 'default' ? 1 : (b.added || '').localeCompare(a.added || ''))).map((p) => `<button type="button" class="chip" data-action="ds-pack" data-pack="${esc(p.id)}" aria-pressed="${on.has(p.id)}" title="${esc(p.blurb)}" style="padding:6px 12px">${label(p)}</button>`).join('')}</div></div>`;
}

/* ---------- Host ---------- */

function balanceTeams(room) {
  const changes = {};
  const teams = { ...(room.teams || {}) };
  for (const [u] of playersOf(room)) {
    if (teams[u]) continue;
    const a = Object.values(teams).filter((t) => t === 'A').length;
    const b = Object.values(teams).filter((t) => t === 'B').length;
    teams[u] = a <= b ? 'A' : 'B';
    changes[u] = teams[u];
  }
  return changes;
}

// Words this phone has already seen, so the next deck it deals puts fresh
// words first. Every phone at the table records each finished turn, so
// whoever hosts next time knows what the group has had.
const SEEN_KEY = 'boardroom-ds-seen';
function loadSeen() {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { return new Set(); }
}
function saveSeen(set) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...set])); } catch { /* storage full or off */ }
}
const recorded = new Set();
function recordSeen(room, code) {
  const fresh = [];
  for (const [t, h] of Object.entries(room.history || {})) {
    const key = `${code}-${room.createdAt || ''}-${room.gameAt || ''}-${t}`;
    if (recorded.has(key)) continue;
    recorded.add(key);
    for (const w of h.words || []) if (w.id && !w.id.startsWith('x-')) fresh.push(w.id);
  }
  if (!fresh.length) return;
  const seen = loadSeen();
  fresh.forEach((id) => seen.add(id));
  saveSeen(seen);
}

function buildDeck(room) {
  const max = levelById(room.settings?.deck || 'family').rank;
  const fits = (lvl) => levelById(lvl).rank <= max;
  const custom = Object.entries(room.custom || {}).filter(([, c]) => fits(c.level)).map(([id]) => `x-${id}`);
  const packs = new Set(packsOf(room));
  const keys = new Set();
  const all = WORDS.filter((w) => packs.has(w.pack) && fits(w.level)).filter((w) => {
    // The same word in two packs that are both on is dealt once.
    const k = looseKey(w.word);
    if (keys.has(k)) return false;
    keys.add(k);
    return true;
  }).map((w) => w.id);
  let seen = loadSeen();
  let unseen = all.filter((id) => !seen.has(id));
  // Nearly through these packs: start a fresh cycle (only these words).
  if (unseen.length < Math.min(150, Math.ceil(all.length / 3))) { all.forEach((id) => seen.delete(id)); saveSeen(seen); unseen = all; }
  const built = [...shuffle(unseen), ...shuffle(all.filter((id) => seen.has(id)))];
  // Family words spread through the first part of the deck.
  const deck = [...built];
  shuffle(custom).forEach((id, i) => deck.splice(Math.min(deck.length, i * 3 + Math.floor(Math.random() * 3)), 0, id));
  // Stored as one comma-joined string: a game never gets near 600 cards, and
  // one text value is far lighter for the database than a long list.
  return deck.slice(0, 600).join(',');
}

// Each team takes turns in a fixed order (the order people joined). The next
// giver is whoever on that team has given the fewest turns so far, so nobody
// is skipped when someone's phone sleeps for a moment: an away player is
// passed over only while away, and goes next once they're back.
function turnsGiven(room, team) {
  const counts = {};
  const byName = {};
  Object.entries(room.players || {}).forEach(([u, p]) => { if (p?.name) byName[p.name] = u; });
  Object.values(room.history || {}).forEach((h) => {
    if (!h || h.team !== team) return;
    const u = h.uid || byName[h.giver];
    if (u) counts[u] = (counts[u] || 0) + 1;
  });
  return counts;
}
function giverFor(room, t) {
  const team = t % 2 === 0 ? 'A' : 'B';
  const ids = membersOf(room, team);
  if (!ids.length) return { team, giver: null };
  const online = ids.filter((u) => room.players[u]?.online !== false);
  const pool = online.length ? online : ids;
  const counts = turnsGiven(room, team);
  const fewest = Math.min(...pool.map((u) => counts[u] || 0));
  return { team, giver: pool.find((u) => (counts[u] || 0) === fewest) };
}

export async function start(ctx) {
  const { db, room, code } = ctx;
  const teams = { ...(room.teams || {}), ...balanceTeams(room) };
  const r = { ...room, teams };
  if (!membersOf(r, 'A').length || !membersOf(r, 'B').length) { ctx.toast('Each team needs at least one player.'); return; }
  const { team, giver } = giverFor(r, 0);
  const deck = buildDeck(room);
  const deckText = deck.split(',').map((id) => { const c = cardById(room, id); return c ? [c.word, ...c.banned].join('|').replace(/\n/g, ' ') : ''; }).join('\n');
  await update(ref(db, `rooms/${code}`), {
    status: 'play', gameAt: Date.now(), teams, deck, deckText, pos: 0, scores: { A: 0, B: 0 }, history: null, buzz: null,
    turn: { t: 0, round: 1, inRound: 0, team, giver, phase: 'ready', idx: 0, results: null },
  });
}

const busy = new Set();
async function once(key, fn) {
  if (busy.has(key)) return;
  busy.add(key);
  try { await fn(); } catch (e) { console.error(e); busy.delete(key); }
}

export function hostTick(ctx) {
  const { room, db, code } = ctx;
  const add = balanceTeams(room);
  if (Object.keys(add).length) once(`teams-${Object.keys(add).join()}`, () => update(ref(db, `rooms/${code}/teams`), add));
  const turn = room.turn;
  if (room.status !== 'play' || !turn) return;
  if (turn.phase === 'done') once(`score-${room.gameAt}-${turn.t}`, () => scoreTurn(ctx));
  // Giver's phone went quiet after the timer ran out: end the turn for them.
  if (turn.phase === 'live' && now(db) > (turn.endsAt || 0) + 4000) once(`end-${room.gameAt}-${turn.t}`, () => update(ref(db, `rooms/${code}/turn`), { phase: 'done' }));
  // The giver left before starting: pick the next player on that team.
  if (turn.phase === 'ready' && turn.giver && !room.players?.[turn.giver]) {
    const { giver } = giverFor(room, turn.t);
    if (giver) once(`regiver-${room.gameAt}-${turn.t}-${giver}`, () => update(ref(db, `rooms/${code}/turn`), { giver }));
  }
}

async function scoreTurn(ctx) {
  const { db, room, code } = ctx;
  const turn = room.turn;
  const results = Object.values(turn.results || {});
  const got = results.filter((x) => x.r === 'got').length;
  const buzzed = results.filter((x) => x.r === 'buzz').length;
  const scores = { A: room.scores?.A || 0, B: room.scores?.B || 0 };
  scores[turn.team] += got;
  scores[other(turn.team)] += buzzed;
  const p = room.players?.[turn.giver] || {};
  const entry = { team: turn.team, uid: turn.giver, giver: p.name || 'Someone', color: p.color || 'white', got, buzzed, words: results };
  // Straight on to the next giver, or to the final scores after the last turn.
  const next = upNext({ ...room, history: { ...(room.history || {}), [turn.t]: entry } });
  await update(ref(db, `rooms/${code}`), {
    scores, buzz: null,
    pos: (room.pos || 0) + (turn.idx || 0) + 1,
    [`history/${turn.t}`]: entry,
    ...(next ? { status: 'play', turn: next } : { status: 'over' }),
  });
}

// A round = everyone gives clues once. Teams alternate, so a round is
// 2 x (size of the bigger team) turns; on a smaller team, players take an
// extra turn (fewest turns first) so both teams get the same number of turns.
// Games started before rounds worked this way keep one turn per team a round.
const turnsPerRound = (room) => 2 * Math.max(1, membersOf(room, 'A').length, membersOf(room, 'B').length);
const roundOf = (turn) => turn?.round ?? Math.floor((turn?.t ?? 0) / 2) + 1;
function nextSlot(room) {
  const turn = room.turn;
  const t = (turn?.t ?? -1) + 1;
  if (!turn?.round) return t >= (room.settings?.rounds || defaultSettings.rounds) * 2 ? null : { t };
  const rounds = roundsSetting(room);
  let round = turn.round;
  let inRound = (turn.inRound ?? 0) + 1;
  if (inRound >= turnsPerRound(room)) { round += 1; inRound = 0; }
  return round > rounds ? null : { t, round, inRound };
}

function upNext(room) {
  const slot = nextSlot(room);
  return slot && { ...slot, ...giverFor(room, slot.t), phase: 'ready', idx: 0, results: null };
}

// Only for a table left on the old "between turns" screen.
async function nextTurn(ctx) {
  const { db, room, code } = ctx;
  const next = upNext(room);
  await update(ref(db, `rooms/${code}`), next ? { status: 'play', buzz: null, turn: next } : { status: 'over' });
}

/* ---------- Actions ---------- */

export function onEnter(id, ctx) {
  if (id === 'ds-word' || id === 'ds-banned') handle('ds-add', null, ctx);
}

let deckCache = { src: null, ids: [] };
function deckIds(room) {
  const src = room.deck || '';
  if (deckCache.src !== src) deckCache = { src, ids: Array.isArray(src) ? src : String(src).split(',').filter(Boolean) };
  return deckCache.ids;
}
let textCache = { src: null, lines: [] };
function deckCard(room, i) {
  const ids = deckIds(room);
  const at = ((room.pos || 0) + i) % Math.max(1, ids.length);
  const src = room.deckText || '';
  if (textCache.src !== src) textCache = { src, lines: src.split('\n') };
  return cardFromText(ids[at], textCache.lines[at]) || cardById(room, ids[at]);
}

export async function handle(act, el, ctx) {
  const { db, room, code, uid } = ctx;
  const turn = room.turn;
  switch (act) {
    case 'ds-seconds': await update(ref(db, `rooms/${code}/settings`), { seconds: Number(el.dataset.n) }); break;
    case 'ds-rounds': await update(ref(db, `rooms/${code}/settings`), { rounds: Number(el.dataset.n) }); break;
    case 'ds-level': ctx.ui.dsLevel = el.dataset.level; ctx.render(); break;
    case 'ds-pack': {
      const on = new Set(packsOf(room));
      const id = el.dataset.pack;
      if (on.has(id)) { if (on.size === 1) { ctx.toast('Keep at least one word pack on.'); return; } on.delete(id); }
      else {
        if (id !== 'default' && [...on].filter((x) => x !== 'default').length >= MAX_PACKS) { ctx.toast(`Up to ${MAX_PACKS} word packs at a time. Turn one off first.`); return; }
        on.add(id);
      }
      await update(ref(db, `rooms/${code}/settings`), { packs: WORD_PACKS.map((p) => p.id).filter((x) => on.has(x)) });
      break;
    }
    case 'ds-join': await set(ref(db, `rooms/${code}/teams/${uid}`), el.dataset.team); break;
    case 'ds-shuffle': {
      const ids = playersOf(room).map(([u]) => u).sort(() => Math.random() - 0.5);
      const teams = {};
      ids.forEach((u, i) => { teams[u] = i % 2 === 0 ? 'A' : 'B'; });
      await set(ref(db, `rooms/${code}/teams`), teams);
      break;
    }
    case 'ds-swap': await set(ref(db, `rooms/${code}/teams/${el.dataset.uid}`), other(room.teams?.[el.dataset.uid] || 'B')); break;
    case 'ds-add': {
      const word = (ctx.drafts['ds-word'] || '').trim().replace(/\|/g, '');
      const banned = (ctx.drafts['ds-banned'] || '').split(/[,\n]/).map((s) => s.trim().replace(/\|/g, '')).filter(Boolean).slice(0, 5);
      if (!word) { ctx.toast('Type a word first.'); return; }
      if (banned.length < 2) { ctx.toast('Add at least 2 banned words, separated by commas.'); return; }
      await set(push(ref(db, `rooms/${code}/custom`)), { text: [word, ...banned].join('|').slice(0, 140), kind: 'word', level: ctx.ui.dsLevel || 'family', by: uid });
      ctx.drafts['ds-word'] = ''; ctx.drafts['ds-banned'] = '';
      ctx.toast('Word added.');
      break;
    }
    case 'ds-go': {
      // The screen changes by itself, so ignore a tap meant for the last one.
      if (turn.phase !== 'ready' || Date.now() - (ctx.ui.dsReadyAt || 0) < 700) return;
      const secs = room.settings?.seconds || defaultSettings.seconds;
      const t0 = now(db);
      await update(ref(db, `rooms/${code}/turn`), { phase: 'live', startedAt: t0, endsAt: t0 + secs * 1000, idx: 0 });
      break;
    }
    case 'ds-got': case 'ds-skip': {
      if (turn.phase !== 'live') return;
      // One press = one card, even if a press is somehow reported twice.
      const key = `${turn.t}-${turn.idx}`;
      if (ctx.ui.dsMarkKey === key) return;
      ctx.ui.dsMarkKey = key;
      const card = deckCard(room, turn.idx);
      try {
        await update(ref(db, `rooms/${code}/turn`), { [`results/${turn.idx}`]: { w: card?.word || '?', id: card?.id || '', r: act === 'ds-got' ? 'got' : 'skip' }, idx: turn.idx + 1 });
      } catch (e) { ctx.ui.dsMarkKey = ''; ctx.toast('That didn\'t go through. Tap again.'); }
      break;
    }
    case 'ds-buzz': {
      if (turn.phase !== 'live') return;
      // One buzz per card from this phone, and a short cool-down so a second
      // tap that lands after the card has changed doesn't buzz the next word.
      const key = `${turn.t}-${turn.idx}`;
      if (buzzLocked(ctx, key)) return;
      ctx.ui.dsBuzzKey = key;
      ctx.render();
      try { await set(ref(db, `rooms/${code}/buzz/${uid}`), turn.idx); } catch (e) {
        ctx.ui.dsBuzzKey = ''; ctx.render();
        ctx.toast('That buzz didn\'t go through. Try again.');
      }
      break;
    }
    case 'ds-end-turn': if (turn.phase === 'live') await update(ref(db, `rooms/${code}/turn`), { phase: 'done' }); break;
    case 'ds-refresh': freshen(); break;
    case 'ds-next': nextTurn(ctx); break;
    case 'ds-again':
      await update(ref(db, `rooms/${code}`), { status: 'lobby', turn: null, deck: null, deckText: null, pos: null, buzz: null });
      break;
    default: break;
  }
}

const BUZZ_COOLDOWN = 1200; // ms after the new card shows before the same phone can buzz again

// Buzzer phones: remember when each card first appeared here. After you buzz,
// the button stays off until the next card has been on screen a moment, so a
// second tap made while waiting can't buzz the next word by accident.
function seeCard(ctx, key) {
  if (ctx.ui.dsSeenKey !== key) { ctx.ui.dsSeenKey = key; ctx.ui.dsSeenAt = Date.now(); }
}
function buzzLocked(ctx, key) {
  if (ctx.ui.dsBuzzKey === key) return 'sent';
  const iBuzzedLast = ctx.ui.dsBuzzKey && ctx.ui.dsBuzzKey !== key && ctx.ui.dsBuzzKey.split('-')[0] === key.split('-')[0]
    && Number(ctx.ui.dsBuzzKey.split('-')[1]) === Number(key.split('-')[1]) - 1;
  if (iBuzzedLast && Date.now() - (ctx.ui.dsSeenAt || 0) < BUZZ_COOLDOWN) return 'cooling';
  return '';
}

// The giver's phone applies buzzes and ends the turn when time runs out.
let lastBuzzKey = '';
function giverDuties(ctx) {
  const { db, room, code } = ctx;
  const turn = room.turn;
  if (turn.phase !== 'live') return;
  const buzzAt = Object.values(room.buzz || {}).find((i) => i === turn.idx);
  const key = `${room.gameAt}-${turn.t}-${turn.idx}`;
  if (buzzAt !== undefined && lastBuzzKey !== key) {
    lastBuzzKey = key;
    ctx.ui.dsFlashUntil = Date.now() + 1500; // tell the giver why the card changed
    const card = deckCard(room, turn.idx);
    update(ref(db, `rooms/${code}/turn`), { [`results/${turn.idx}`]: { w: card?.word || '?', id: card?.id || '', r: 'buzz' }, idx: turn.idx + 1 }).catch(() => {});
  }
  if (now(db) >= turn.endsAt) once(`timeup-${room.gameAt}-${turn.t}`, () => update(ref(db, `rooms/${code}/turn`), { phase: 'done' }));
}

/* ---------- Screens ---------- */

function header(ctx, sub) {
  const { room } = ctx;
  const deck = room.settings?.deck || 'family';
  const rounds = room.turn?.round ? roundsSetting(room) : (room.settings?.rounds || defaultSettings.rounds);
  return `<div class="row" style="justify-content:space-between;margin-bottom:12px">
    <div><p class="small muted">${esc(room.name)} · Don't Say It</p><p style="font-weight:800">${sub || `Round ${Math.min(roundOf(room.turn), rounds)} of ${rounds}`}</p></div>
    <div class="row" style="gap:8px"><span class="badge ${deck}">${levelById(deck).name}</span><span class="badge">Code ${esc(ctx.code)}</span></div>
  </div>`;
}

function scoreStrip(room, active) {
  return `<div class="ds-scores">${['A', 'B'].map((t) => `
    <div class="ds-score ${TEAMS[t].cls} ${active === t ? 'active' : ''}"><span>${TEAMS[t].name}</span><strong>${room.scores?.[t] || 0}</strong></div>`).join('')}</div>`;
}

function wordCard(card) {
  if (!card) return '<div class="ds-card"><p class="ds-word">This phone is behind</p><p>It can\'t show this word. Refresh to catch up; you\'ll keep your seat.</p><button type="button" class="btn block" data-action="ds-refresh">Refresh</button></div>';
  return `<div class="ds-card">
    <p class="ds-word">${esc(card.word)}</p>
    <p class="ds-dont">Don't say</p>
    <ul class="ds-banned">${card.banned.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
  </div>`;
}

function playScreen(ctx) {
  const { room, uid, db } = ctx;
  const turn = room.turn;
  const myTeam = room.teams?.[uid];
  const isGiver = turn.giver === uid;
  const giverName = esc(nameOf(room, turn.giver));
  const teamName = TEAMS[turn.team].name;
  const results = Object.values(turn.results || {});
  const got = results.filter((x) => x.r === 'got').length;
  const buzzed = results.filter((x) => x.r === 'buzz').length;

  if (turn.phase === 'ready') {
    keepTicking(ctx, false);
    const readyKey = `${room.gameAt}-${turn.t}`;
    if (ctx.ui.dsReadyKey !== readyKey) { ctx.ui.dsReadyKey = readyKey; ctx.ui.dsReadyAt = Date.now(); }
    const last = room.history?.[turn.t - 1];
    return `${header(ctx)}${scoreStrip(room, turn.team)}
    ${last ? '<div class="grid-2">' : ''}
    <main class="card stack pop center" ${last ? '' : 'style="max-width:640px;margin:0 auto"'}>
      <p class="eyebrow-ink">${teamName} is up</p>
      <h1>${isGiver ? "You're giving clues" : `${giverName} is giving clues`}</h1>
      <p class="muted">${isGiver ? 'Hold your phone so your team can\'t see it. Tap Start when everyone\'s ready.'
        : myTeam === turn.team ? 'Get ready to shout out guesses!' : 'You\'ll see the card too. Hit the buzzer if they say a banned word.'}</p>
      ${isGiver || (ctx.isHost && !room.players?.[turn.giver]?.online) ? '<button class="btn primary block big" data-action="ds-go">Start the timer</button>' : `<p class="banner">${giverName} taps Start when ready.</p>`}
    </main>
    ${last ? `<section class="card stack">${turnRecap(last)}</section></div>` : ''}`;
  }

  // Live turn
  const left = Math.max(0, Math.ceil(((turn.endsAt || 0) - now(db)) / 1000));
  keepTicking(ctx, true);
  if (isGiver) setTimeout(() => giverDuties(ctx), 0);
  const card = deckCard(room, turn.idx);
  const timer = `<div class="ds-timer ${left <= 10 ? 'low' : ''}" role="timer" aria-live="off">${left}</div>`;
  const tally = `<p class="small muted center">${got} got${buzzed ? ` · ${buzzed} buzzed` : ''}</p>`;
  if (isGiver) {
    return `${header(ctx)}${scoreStrip(room, turn.team)}
    <main class="card stack center" style="max-width:640px;margin:0 auto">
      ${timer}
      ${Date.now() < (ctx.ui.dsFlashUntil || 0) ? '<p class="ds-buzz-flash" role="status">Buzzed! New word</p>' : ''}
      ${wordCard(card)}
      <div class="ds-actions">
        <button class="btn block big" data-action="ds-skip" data-fast>Skip</button>
        <button class="btn primary block big" data-action="ds-got" data-fast>Got it!</button>
      </div>
      ${tally}
    </main>`;
  }
  if (myTeam === turn.team) {
    return `${header(ctx)}${scoreStrip(room, turn.team)}
    <main class="card stack center" style="max-width:640px;margin:0 auto">
      ${timer}
      <h1>Guess!</h1>
      <p class="muted">${giverName} is giving clues. Shout out your answers.</p>
      ${tally}
      ${ctx.isHost ? '<button class="btn small" data-action="ds-end-turn">End this turn</button>' : ''}
    </main>`;
  }
  const buzzKey = `${turn.t}-${turn.idx}`;
  seeCard(ctx, buzzKey);
  return `${header(ctx)}${scoreStrip(room, turn.team)}
  <main class="card stack center" style="max-width:640px;margin:0 auto">
    ${timer}
    <p class="muted">${giverName} is giving clues to ${teamName}. Watch for banned words.</p>
    ${wordCard(card)}
    ${{
      sent: '<button class="btn block big ds-buzz" disabled>Buzzed! Next word coming…</button>',
      cooling: '<button class="btn block big ds-buzz" disabled>New word, watch for it…</button>',
    }[buzzLocked(ctx, buzzKey)] || '<button class="btn block big ds-buzz" data-action="ds-buzz" data-fast>Buzz! They said it</button>'}
    ${tally}
    ${ctx.isHost ? '<button class="btn small" data-action="ds-end-turn">End this turn</button>' : ''}
  </main>`;
}

// What happened in a finished turn: the score and every word.
function turnRecap(h) {
  return `<h2>${esc(h.giver)} got ${h.got} for ${TEAMS[h.team].name}</h2>
    ${h.buzzed ? `<p class="muted">${h.buzzed} buzzed, so ${TEAMS[other(h.team)].name} gets ${h.buzzed}.</p>` : ''}
    <ul class="ds-results">${Object.values(h.words || {}).map((w) => `<li class="${w.r}"><span>${esc(w.w)}</span><em>${w.r === 'got' ? 'Got it' : w.r === 'buzz' ? 'Buzzed' : 'Skipped'}</em></li>`).join('') || '<li><span>No words this turn</span></li>'}</ul>`;
}

function betweenScreen(ctx) {
  keepTicking(ctx, false);
  const { room } = ctx;
  const h = room.history?.[room.turn.t] || { words: [] };
  const slot = nextSlot(room);
  const last = !slot;
  const next = last ? null : giverFor(room, slot.t);
  return `${header(ctx)}${scoreStrip(room)}
  <div class="grid-2">
    <main class="card stack pop">
      ${turnRecap({ team: room.turn.team, ...h })}
    </main>
    <section class="card stack pop">
      <h2>${last ? 'That was the last turn' : 'Up next'}</h2>
      ${next ? `<p>${TEAMS[next.team].name}, with <strong>${esc(nameOf(room, next.giver))}</strong> giving clues.</p>` : ''}
      ${ctx.isHost ? `<button class="btn primary block" data-action="ds-next">${last ? 'See final scores' : 'Next turn'}</button>`
        : `<p class="banner center">${esc(nameOf(room, room.host))} starts the next turn.</p>`}
    </section>
  </div>`;
}

function overScreen(ctx) {
  keepTicking(ctx, false);
  const { room } = ctx;
  const a = room.scores?.A || 0; const b = room.scores?.B || 0;
  const win = a === b ? null : a > b ? 'A' : 'B';
  const roster = (t) => membersOf(room, t).map((u) => `<span class="chip">${token(room.players[u].color, 22)}${esc(room.players[u].name)}</span>`).join('');
  const best = Object.values(room.history || {}).sort((x, y) => y.got - x.got)[0];
  return `${header(ctx, 'Game over')}
  <div class="grid-2">
    <section class="card stack pop center">
      <h1>${win ? `${TEAMS[win].name} wins!` : "It's a tie!"}</h1>
      ${scoreStrip(room, win)}
      ${win ? `<div class="row" style="justify-content:center;gap:6px">${roster(win)}</div>` : ''}
      ${best ? `<p class="muted">Best turn: ${esc(best.giver)} with ${best.got}.</p>` : ''}
      ${ctx.isHost ? '<button class="btn primary block" data-action="ds-again">Play again</button>' : `<p class="banner">${esc(nameOf(room, room.host))} can start another game.</p>`}
      <a class="linkish" href="#/">Back to the hub</a>
    </section>
    <section class="card stack pop">
      ${room.history?.[room.turn?.t] ? `${turnRecap(room.history[room.turn.t])}<hr style="width:100%;border:0;border-top:1px solid var(--hair)">` : ''}
      <h2>Every turn</h2>
      <ul class="ds-results">${Object.values(room.history || {}).map((h) => `<li><span>${token(h.color, 20)} ${esc(h.giver)} · ${TEAMS[h.team].name}</span><em>${h.got} got${h.buzzed ? `, ${h.buzzed} buzzed` : ''}</em></li>`).join('')}</ul>
    </section>
  </div>`;
}

export function render(ctx) {
  const s = ctx.room.status;
  if (s === 'between' || s === 'over' || ctx.room.turn?.phase === 'ready') recordSeen(ctx.room, ctx.code);
  if (s === 'play') return playScreen(ctx);
  if (s === 'between') return betweenScreen(ctx);
  if (s === 'over') return overScreen(ctx);
  return '<p class="card">Loading…</p>';
}
