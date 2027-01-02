// What the TV shows for each game. Every scene is worked out from the public
// table (rooms/<code>) alone. Rule for new scenes: if one player isn't meant to
// see it yet, it must not be here. (Don't Say It keeps its words in the public
// table, so its scene only ever shows words that are already finished.)

import qrcode from 'qrcode-generator';
import { token, gameById, colorById, levelById } from '../data.js';
import { esc, brandMark, gameArt } from '../ui.js';
import { tableStatus } from '../tables.js';
import { SUITS, face, back, suitIcon } from '../games/lastcard.js';
import { ROLES, MOVES, glyph } from '../games/heist.js';
import { standings as bingoStandings, feed as bingoFeed, label as bingoLabel } from '../games/bingo.js';
import { PROMPTS as LOOK_PROMPTS, model } from '../games/outfitduel-cards.js';
import { icon as pieceIcon, label as pieceLabel, SEC } from '../games/dockside-catalog.js';
import { TILES, PAWNS, KIND_NAME, rotPoint, unkey } from '../games/landtiles.js';
import { DEFS_SVG, tileUse, tileCard, pawn } from '../games/landart.js';
import { themeOf } from '../games/passhand-themes.js';
import { scoreCabinet, KIND_ORDER, ROUNDS } from '../games/passhand-cards.js';
import { card as snagCard, finalRows, sheetOf } from '../games/passhand.js';
import { JOSH, josh } from '../games/fillblank.js';
import * as golf from '../games/golf.js';

/* ---------- Shared pieces ---------- */

const site = () => (location.hostname === 'localhost' ? 'myboardroom.party' : location.host);
const joinLink = (code) => new URL(code ? `../#/r/${code}` : '../', location.href.split('#')[0]).href;
const qrs = new Map();
function qr(text, size) {
  if (!qrs.has(text)) {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    qrs.set(text, `viewBox="-3 -3 ${n + 6} ${n + 6}"><rect x="-3" y="-3" width="${n + 6}" height="${n + 6}" rx="2" fill="#fff"/><path d="${d}" fill="#15161c"/>`);
  }
  return `<svg class="t-qr" width="${size}" height="${size}" role="img" aria-label="Scan to join" shape-rendering="crispEdges" ${qrs.get(text)}</svg>`;
}

const seatsOf = (room) => Object.entries(room.players || {}).filter(([, p]) => p?.name).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const personOf = (room, u) => (u === JOSH ? josh(room) : room.players?.[u]) || { name: 'Someone', color: 'white' };
const nameOf = (room, u) => esc(personOf(room, u).name);
const list = (names) => (names.length < 2 ? names[0] || '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const clock = (end, low = 10, cls = '') => `<b class="t-clock ${cls}" data-end="${end}" data-fmt="clock" data-low="${low}"></b>`;
const secs = (end, low = 5, cls = '') => `<b class="t-clock ${cls}" data-end="${end}" data-low="${low}"></b>`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function top(ctx, sub = '') {
  const g = gameById(ctx.room.game);
  const locked = ctx.room.settings?.locked;
  return `<header class="t-top"><span class="t-brand">${brandMark}</span>
    <span class="t-title">${esc(g?.name || '')}</span><span class="t-sub">${sub}</span>
    <span class="t-join">${locked ? esc(ctx.room.name) : `Join at <b>${esc(site())}</b><i>${esc(ctx.code)}</i>`}</span></header>`;
}

// The list of players down the right side. rows: { u, p, big, sub, on, off, tag }
function rail(title, rows) {
  return `<aside class="t-rail" style="--n:${Math.max(4, rows.length)}"><h2>${title}</h2><ul>${rows.map((r) => `
    <li class="${r.on ? 'on' : ''}${r.off ? ' off' : ''}">${token(r.p.color, 64)}<span class="t-who"><b>${esc(r.p.name)}</b>${r.sub ? `<small>${r.sub}</small>` : ''}</span>
      ${r.tag ? `<em>${r.tag}</em>` : ''}${r.big !== undefined ? `<strong>${r.big}</strong>` : ''}</li>`).join('')}</ul></aside>`;
}
const ranked = (room, scores, sub = () => '') => seatsOf(room).map(([u, p]) => ({ u, p, big: scores?.[u] || 0, sub: sub(u, p), off: p.online === false })).sort((a, b) => b.big - a.big);

const split = (ctx, sub, main, side, cls = '') => `<div class="t-screen g-${ctx.room.game} ${cls}">${top(ctx, sub)}<main class="t-main">${main}</main>${side}</div>`;

function ready(room, done, list_ = seatsOf(room)) {
  return `<ul class="t-ready">${list_.map(([u, p]) => `<li class="${done[u] ? 'done' : ''}">${token(p.color, 76)}<span>${esc(p.name)}</span></li>`).join('')}</ul>`;
}

/* ---------- Before a game ---------- */

export const waitingFor = (text) => `<div class="t-screen t-center"><span class="t-bigmark">${brandMark}</span><p class="t-big">${esc(text)}</p></div>`;
export const missing = (code) => `<div class="t-screen t-center"><h1>Table ${esc(code)} isn't open</h1><p class="t-big">Check the code on the host's phone.</p>
  <div class="t-btns"><button data-nav="code">Try another code</button><button data-nav="home">See open tables</button></div></div>`;

export function home(tables) {
  const show = tables.slice(0, 6);
  return `<div class="t-screen t-home">
    <section class="t-hello"><p class="t-wordmark">${brandMark}<span>My Board<i>Room</i></span></p>
      <h1>Game night,<br><i>on the big screen.</i></h1>
      <div class="t-scan">${qr(joinLink(), 236)}<p>Start a table on your phone at <b>${esc(site())}</b>, then open it here.<br>Your phone stays your controller.</p></div>
    </section>
    <section class="t-tables"><h2>${show.length ? 'Open tables' : 'No open tables yet'}</h2>
      ${show.length ? `<div class="t-list">${show.map((l, i) => { const g = gameById(l.game); return `<button data-nav="open:${esc(l.code)}" ${i ? '' : 'data-first'} style="--grad:${g.grad}"><span class="t-art">${gameArt[g.art] || ''}</span>
        <span class="t-who"><b>${esc(l.name)}</b><small>${esc(g.name)} · ${plural(l.count || 1, 'player')} · ${tableStatus(l)}</small></span></button>`; }).join('')}</div>`
      : '<p class="t-note">When someone starts one, it shows up here by itself. Private tables don\'t appear, so type their code.</p>'}
      <button class="t-code-btn" data-nav="code">Type a table code</button>
    </section></div>`;
}

export function codeScreen(typed) {
  const keys = [...'ABCDEFGHJKMNPQRSTUVWXYZ'];
  return `<div class="t-screen t-center"><h1>Type the table code</h1><p class="t-note">It's the 4 letters on the host's phone.</p>
    <div class="t-slots">${[0, 1, 2, 3].map((i) => `<span class="${i === typed.length ? 'at' : ''}">${esc(typed[i] || '')}</span>`).join('')}</div>
    <div class="t-keys">${keys.map((k, i) => `<button data-nav="key:${k}" ${i ? '' : 'data-first'}>${k}</button>`).join('')}<button class="wide" data-nav="del" aria-label="Delete the last letter">Delete</button></div></div>`;
}

export function lobby(ctx) {
  const { room, code } = ctx;
  const g = gameById(room.game);
  const seats = seatsOf(room);
  const locked = room.settings?.locked;
  return `<div class="t-screen t-lobby" style="--grad:${g?.grad || '#15161c'}">
    <section class="t-invite"><span class="t-art">${gameArt[g?.art] || ''}</span><p class="t-kicker">${esc(room.name)}</p><h1>${esc(g?.name || '')}</h1>
      ${locked ? '<p class="t-big">Everyone is here. The table is closed to new players.</p>' : `<div class="t-scan">${qr(joinLink(code), 330)}<div><p>Scan to join, or go to<br><b>${esc(site())}</b> and type</p><p class="t-code">${esc(code)}</p></div></div>`}
    </section>
    <section class="t-seats"><h2>At the table</h2><ul class="${seats.length > 6 ? 'many' : ''}">${seats.map(([u, p]) => `<li data-in="seat-${u}" class="${p.online === false ? 'off' : ''}">${token(p.color, seats.length > 6 ? 104 : 136)}<b>${esc(p.name)}</b><small>${u === room.host ? 'Host' : p.online === false ? 'Away' : '&nbsp;'}</small></li>`).join('')}</ul>
      <p class="t-note">${nameOf(room, room.host)} starts the game from their phone.</p></section></div>`;
}

/* ---------- Game over, the same for every game ---------- */

function podium(ctx, rows, { unit = '', winners, note = '', extra = '' } = {}) {
  const best = rows[0]?.big ?? 0;
  const won = winners || rows.filter((r) => r.big === best && best > 0);
  const { room } = ctx;
  return `<div class="t-screen t-over g-${room.game}">${top(ctx, esc(room.name))}<div class="t-podium${extra ? ' wide' : ''}">
    <section><div class="t-champs">${won.slice(0, 4).map((w) => `<span data-in="win-${w.u}">${token(w.p.color, extra ? 120 : won.length > 2 ? 170 : 250)}</span>`).join('')}</div>
      <h1>${won.length ? `${list(won.map((w) => esc(w.p.name)))} ${won.length > 1 ? 'win' : 'wins'}!` : 'Game over'}</h1>
      ${extra}<p class="t-note">${note || `${nameOf(room, room.host)} can start another game.`}</p></section>
    ${extra ? '' : rail(`Final ${unit || 'scores'}`, rows.map((r) => ({ ...r, on: won.some((w) => w.u === r.u) })))}</div></div>`;
}

/* ---------- Fill the Blank ---------- */

function filled(prompt, answer) {
  const a = answer ? `<i>${esc(answer.replace(/\.$/, ''))}</i>` : '<i class="gap">&nbsp;</i>';
  const t = esc(prompt);
  // Keep a period or comma on the same line as the blank it follows.
  return t.includes('____') ? t.replace(/____([^\s\w]*)/, (_, end) => (answer ? a + end : `<span class="hold">${a}${end}</span>`)) : `${t} ${a}`;
}
const sized = (n, steps) => steps.find(([max]) => n <= max)?.[1] ?? steps[steps.length - 1][1];

function fillblank(ctx) {
  const { room } = ctx;
  const r = room.round;
  if (!r) return waitingFor('Shuffling the cards…');
  const people = [...seatsOf(room), ...(room.scores?.[JOSH] !== undefined ? [[JOSH, josh(room)]] : [])];
  const target = room.settings?.target || 7;
  const rows = people.map(([u, p]) => ({ u, p, big: room.scores?.[u] || 0, off: p.online === false, sub: u === r.judge ? 'Judge' : '', on: room.status === 'reveal' && u === r.winner?.uid, tag: room.status === 'reveal' && u === r.winner?.uid ? '+1' : '' })).sort((a, b) => b.big - a.big);
  if (room.status === 'over') return podium(ctx, rows.map((x) => ({ ...x, sub: '', tag: '', on: false })));
  const side = rail(`First to ${target}`, rows);
  const text = r.prompt?.text || '';
  const prompt = (answer, small) => `<div class="fb-tv-prompt${small ? ' mini' : ''}" style="font-size:${sized(text.length + (answer || '').length, small ? [[60, 58], [110, 48], [999, 40]] : [[50, 92], [90, 76], [140, 62], [999, 50]])}px"><p>${filled(text, answer)}</p></div>`;
  const sub = `Round ${r.n}`;
  if (room.status === 'judge') {
    const cards = r.cards || [];
    return split(ctx, sub, `${prompt('', true)}<p class="t-say">${nameOf(room, r.judge)} is picking a favorite</p>
      <div class="fb-tv-cards n${Math.min(10, cards.length)}">${cards.map((c, i) => `<div data-in="${r.rid}-${c.id}" style="--i:${i};font-size:${sized(c.text.length, [[24, 40], [50, 34], [999, 27]])}px">${esc(c.text)}</div>`).join('')}</div>`, side);
  }
  if (room.status === 'reveal') {
    const w = personOf(room, r.winner?.uid);
    return split(ctx, sub, `<div data-in="won-${r.rid}">${prompt(r.winner?.text)}</div><p class="t-winner">${token(w.color, 110)}<span>${esc(w.name)} wins the round</span></p>`, side);
  }
  return split(ctx, sub, `${prompt()}<p class="t-say">${nameOf(room, r.judge)} is the judge. Everyone else, play a card.</p>${ready(room, room.done || {}, people.filter(([u]) => u !== r.judge))}`, side);
}

/* ---------- Don't Say It ---------- */

const TEAM = { A: { name: 'Team Teal', cls: 'teal' }, B: { name: 'Team Amber', cls: 'amber' } };
function dontsay(ctx) {
  const { room } = ctx;
  const members = (t) => seatsOf(room).filter(([u]) => room.teams?.[u] === t);
  const score = (t) => room.scores?.[t] || 0;
  const turn = room.turn;
  const panel = (t) => `<section class="ds-tv-team ${TEAM[t].cls} ${turn?.team === t && room.status !== 'over' ? 'on' : ''}"><h2>${TEAM[t].name}</h2><strong>${score(t)}</strong>
    <ul>${members(t).map(([u, p]) => `<li class="${u === turn?.giver && room.status !== 'over' ? 'giver' : ''}">${token(p.color, 52)}${esc(p.name)}</li>`).join('')}</ul></section>`;
  let mid;
  let sub = turn?.round ? `Round ${turn.round} of ${Math.min(4, room.settings?.rounds || 2)}` : '';
  const chips = (words) => `<ul class="ds-tv-words">${words.map((w) => `<li class="${w.r}">${esc(w.w)}</li>`).join('')}</ul>`;
  if (room.status === 'over') {
    const [a, b] = [score('A'), score('B')];
    sub = 'Final score';
    mid = `<h1 class="t-huge">${a === b ? "It's a tie!" : `${TEAM[a > b ? 'A' : 'B'].name} wins!`}</h1><p class="t-note">${nameOf(room, room.host)} can start another game.</p>`;
  } else if (!turn) mid = '<h1>Shuffling the words…</h1>';
  else if (turn.phase === 'live') {
    const res = Object.values(turn.results || {});
    const last = res[res.length - 1];
    mid = `${secs(turn.endsAt, 10, 'giant')}<h1>${nameOf(room, turn.giver)} is giving clues</h1><p class="t-say">${TEAM[turn.team].name}, shout it out!</p>
      ${last?.r === 'buzz' ? `<p class="ds-tv-buzz" data-in="buzz-${turn.t}-${res.length}">Buzzed! They said a banned word</p>` : ''}${chips(res.slice(-8))}`;
  } else {
    const h = room.history?.[turn.t - 1];
    mid = `<p class="t-kicker">Up next</p><div class="ds-tv-next" data-in="next-${turn.t}">${token(personOf(room, turn.giver).color, 210)}<h1>${nameOf(room, turn.giver)}</h1></div><p class="t-say">gives clues for ${TEAM[turn.team].name}. Tap Start when everyone's ready.</p>
      ${h ? `<p class="t-note">Last turn: ${esc(h.giver)} got ${h.got}${h.buzzed ? `, ${h.buzzed} buzzed` : ''}</p>${chips(Object.values(h.words || {}).slice(0, 12))}` : ''}`;
  }
  return `<div class="t-screen g-dontsay">${top(ctx, sub)}<div class="ds-tv">${panel('A')}<main>${mid}</main>${panel('B')}</div></div>`;
}

/* ---------- Last Card ---------- */

function lastcard(ctx) {
  const { room } = ctx;
  const h = room.hand;
  const target = room.settings?.target || 1;
  const wins = ranked(room, room.wins, () => 'hands won');
  if (room.status === 'over') return podium(ctx, wins.map((w) => ({ ...w, sub: '' })), { unit: 'hands won' });
  if (!h) return waitingFor('Dealing the cards…');
  const sub = target > 1 ? `Hand ${h.n}, first to ${target}` : 'Empty your hand to win';
  if (room.status === 'between') {
    const w = personOf(room, h.winner);
    return split(ctx, sub, `<div class="t-champs"><span data-in="hand-${h.rid}">${token(w.color, 260)}</span></div><h1 class="t-huge">${esc(w.name)} went out!</h1><p class="t-note">${nameOf(room, room.host)} deals the next hand.</p>`, rail('Hands won', wins.map((x) => ({ ...x, sub: '' }))));
  }
  const order = (h.order || []).filter((u) => room.players?.[u]);
  const suit = SUITS.find((s) => s.id === h.color);
  const rows = order.map((u) => { const n = h.counts?.[u] ?? 0; return { u, p: room.players[u], big: n, on: h.turn === u, off: room.players[u].online === false, sub: h.called?.[u] && n <= 2 ? 'Last card!' : h.exposed === u ? 'Forgot to call it!' : n === 1 ? 'card' : 'cards' }; });
  const log = (h.log || []).slice(-3).reverse();
  return split(ctx, sub, `<div class="lc-tv"><div class="lc-tv-pile">${back()}<small>${h.pile} left</small></div>
      <div class="lc-tv-top" data-in="${h.top.id}">${face(h.top)}</div>
      <div class="lc-tv-suit lc-now ${suit?.id}">${suitIcon(h.color)}<span>${suit?.name || ''}</span></div></div>
    <p class="t-turn">${token(personOf(room, h.turn).color, 84)}<span>${nameOf(room, h.turn)}'s turn${h.pending > 0 ? `<b> · owes ${h.pending}</b>` : ''}</span></p>
    <ul class="t-log">${log.map((l) => `<li>${esc(l.text)}</li>`).join('')}</ul>`, rail(`Playing ${h.dir > 0 ? '↓' : '↑'}`, rows));
}

/* ---------- The Heist ---------- */

function heist(ctx) {
  const { room } = ctx;
  const target = room.settings?.target || 10;
  const loot = (u) => room.loot?.[u] || { pocket: 0, stash: 0 };
  const h = room.h || {};
  const over = room.status === 'over';
  const rows = seatsOf(room).filter(([u]) => room.dealt?.[u]).map(([u, p]) => ({ u, p, big: loot(u).stash || 0, sub: `${loot(u).pocket || 0} in pocket`, on: !over && h.turn === u, off: p.online === false }));
  if (over) { const s = [...rows].sort((a, b) => b.big - a.big); return podium(ctx, s, { unit: 'stashes', winners: s.filter((r) => Object.values(room.winners || {}).includes(r.u)) }); }
  const log = [...(room.log || [])].reverse();
  const M = MOVES[h.move?.kind];
  const who = nameOf(room, h.turn);
  const vs = h.move?.target ? nameOf(room, h.move.target) : '';
  let mid;
  const claim = (role, title, line) => `<div class="hs-tv-claim role-${role}" data-in="${h.pk}"><span>${glyph(role, 230)}</span><div><p class="t-kicker">${ROLES[role].name}</p><h1>${title}</h1><p class="t-say">${line}</p></div>${h.deadline ? secs(h.deadline, 5, 'big') : ''}</div>`;
  if (h.phase === 'claim' && M?.role) mid = claim(M.role, `${who} says they have the ${ROLES[M.role].name}`, `${esc(M.name)}${vs ? `, aimed at ${vs}` : ''}. Believe it? Call the bluff on your phone.`);
  else if (h.phase === 'block' && M?.blockedBy) mid = claim(M.role, `${esc(M.name)}, aimed at ${vs}`, `${vs} can claim the ${ROLES[M.blockedBy].name} to block it.`);
  else if (h.phase === 'blockclaim' && h.block) mid = claim(h.block.role, `${nameOf(room, h.block.by)} says they have the ${ROLES[h.block.role].name}`, 'Blocked, unless someone calls the bluff.');
  else mid = `<div class="hs-tv-claim plain" data-in="${h.pk}">${token(personOf(room, h.turn).color, 200)}<div><p class="t-kicker">Next job</p><h1>${who} is planning a move</h1></div></div>`;
  return split(ctx, `First to stash ${target}`, `<p class="hs-tv-vault">Vault <b>${room.vault ?? 0}</b></p>${mid}
    <ul class="t-log big">${log.slice(0, 4).map((l) => `<li class="k-${l.k}">${esc(l.t)}</li>`).join('')}</ul>`, rail('In the stash', rows));
}

/* ---------- Customer Bingo ---------- */

function bingo(ctx) {
  const { room } = ctx;
  if (!room.bingo) return waitingFor('Dealing the cards…');
  const { rows } = bingoStandings(room);
  const by = Object.fromEntries(rows.map((r) => [r.uid, r]));
  const side = rows.map((r) => ({ u: r.uid, p: r.p, big: r.score, sub: `${plural(r.count, 'square')} · ${plural(r.lines.length, 'line')}`, off: r.p.online === false, tag: r.first ? '1st' : '' }));
  if (room.status === 'over') return podium(ctx, side);
  const news = bingoFeed(room, by).slice(0, rows.length > 3 ? 3 : 5);
  return split(ctx, 'One card, one shift', `<div class="cb-tv ${rows.length > 6 ? 'many' : ''}">${rows.map((r) => { const win = new Set(r.lines.flat()); return `<figure><div>${Array.from({ length: 25 }, (_, i) => `<i class="${win.has(i) ? 'win' : i in r.marks ? 'on' : ''}"></i>`).join('')}</div><figcaption>${token(r.p.color, 44)}${esc(r.p.name)}</figcaption></figure>`; }).join('')}</div>
    <ul class="t-log big">${news.map((f) => `<li>${f.line ? `<b>${esc(f.p.name)} ${f.first ? 'called the first Bingo!' : 'got a line!'}</b>` : `<b>${esc(f.p.name)}</b> saw “${esc(String(bingoLabel(f.sq)).replace(/[“”]/g, ''))}”`}</li>`).join('') || '<li>Nothing yet. The first square anyone taps shows up here.</li>'}</ul>`, rail('Points', side));
}

/* ---------- Outfit Duel ---------- */

function outfitduel(ctx) {
  const { room } = ctx;
  const rows = ranked(room, room.scores);
  if (room.status === 'over') return podium(ctx, rows);
  const r = room.round;
  if (!r) return waitingFor('Steaming the clothes…');
  const [text, vibe] = LOOK_PROMPTS[r.prompt] || ['', []];
  const sex = r.sex === 'w' ? 'w' : 'm';
  const head = (small) => `<div class="od-tv-prompt${small ? ' mini' : ''}"><p class="t-kicker">${sex === 'w' ? "Women's look" : "Men's look"}</p><h1>${esc(text)}</h1><p>${vibe.map((v) => `<b>${v}</b>`).join('')}</p></div>`;
  const sub = `Round ${r.n} of ${room.settings?.rounds || 3}${r.last ? ', double points' : ''}`;
  const looks = r.looks || [];
  const walk = (l, cap, i) => `<figure data-in="${r.rid}-${room.status}-${l.id}" style="--i:${i}">${model(l.cards, l.tone, { sex, final: true, tuck: !!l.tuck })}<figcaption>${cap}</figcaption></figure>`;
  if (room.status === 'vote') {
    const n = Object.keys(room.done || {}).length;
    return `<div class="t-screen g-outfitduel full">${top(ctx, sub)}<main class="t-main">${head(true)}<div class="od-tv n${Math.min(10, looks.length)}">${looks.map((l, i) => walk(l, `Look ${String.fromCharCode(65 + i)}`, i)).join('')}</div>
      <p class="t-say">Vote on your phone. ${n ? `${plural(n, 'vote')} in.` : 'Names are hidden.'}</p></main></div>`;
  }
  if (room.status === 'reveal') {
    const res = r.results || [];
    return `<div class="t-screen g-outfitduel full">${top(ctx, sub)}<main class="t-main">${head(true)}<div class="od-tv n${Math.min(10, res.length)}">${res.map((x, i) => { const p = personOf(room, x.uid); return walk(looks.find((l) => l.id === x.id) || { id: x.id, cards: [] }, `${token(p.color, 44)}${esc(p.name)} <b>+${x.total}</b>`, i); }).join('')}</div>
      <ul class="od-tv-totals">${rows.map((x) => `<li>${token(x.p.color, 44)}${esc(x.p.name)} <b>${x.big}</b></li>`).join('')}</ul></main></div>`;
  }
  return split(ctx, sub, `${head()}${clock(r.deadline, 10, 'giant')}<p class="t-say">Build your look on your phone.</p>${ready(room, room.done || {})}`, rail('Points', rows));
}

/* ---------- Rush Hour ---------- */

const money = (n) => `$${Math.round(n || 0).toLocaleString('en-US')}`;
function rushhour(ctx) {
  const { room, now, at } = ctx;
  const rh = room.rh;
  if (!rh) return waitingFor('Opening the store…');
  const goals = rh.goals || [1, 2, 3];
  const stars = goals.filter((g) => (rh.sales || 0) >= g).length;
  const starRow = `<span class="rh-tv-stars">${goals.map((g, i) => `<i class="${i < stars ? 'on' : ''}">★<small>${money(g)}</small></i>`).join('')}</span>`;
  const team = seatsOf(room).map(([u, p]) => ({ u, p, big: rh.stats?.[u]?.pulls || 0, off: p.online === false, sub: (rh.racks?.[u] || []).map((s) => SEC[s]?.name).join(', ') }));
  if (room.status === 'over') {
    return `<div class="t-screen g-rushhour t-over">${top(ctx, 'Closing time')}<div class="t-podium"><section><p class="t-kicker">The team sold</p><h1 class="t-huge">${money(rh.sales)}</h1>${starRow}
      <p class="t-say">${plural(rh.served || 0, 'customer')} served, ${rh.lost || 0} walked out, ${money(rh.tips)} in tips</p></section>${rail('Pieces pulled', [...team].sort((a, b) => b.big - a.big).map((t) => ({ ...t, sub: '' })))}</div></div>`;
  }
  if (now() < rh.startAt) { at(rh.startAt); return `<div class="t-screen t-center g-rushhour"><p class="t-kicker">Doors open in</p>${secs(rh.startAt, 0, 'giant')}<p class="t-big">Read the tickets out loud!</p></div>`; }
  const tickets = Object.values(rh.tickets || {}).filter((c) => c && !c.gone).sort((a, b) => a.id - b.id);
  return split(ctx, `${starRow}`, `<div class="rh-tv-bar"><strong>${money(rh.sales)}</strong>${rh.last ? `<span class="${rh.last.kind}" data-in="ev-${rh.last.at}">${esc(rh.last.text)}</span>` : '<span></span>'}${clock(rh.endsAt, 30, 'big')}</div>
    <div class="rh-tv">${tickets.map((c) => `<article data-in="tk-${c.id}"><h2>${esc(c.name)}<small>${esc(c.quip)}</small></h2><ul>${(c.items || []).map((x) => `<li class="${x.done ? 'done' : ''}">${pieceIcon(x.item, x.color)}<span>${esc(pieceLabel(x))}</span>${x.size ? `<b>${esc(x.size)}</b>` : ''}</li>`).join('')}</ul>
      <div class="rh-tv-wait"><i data-from="${c.born}" data-to="${c.born + c.patience}"></i></div></article>`).join('') || '<p class="t-big">All caught up. Here comes the next one…</p>'}</div>`, rail('On the floor', team));
}

/* ---------- Word Grid ---------- */

function wordgrid(ctx) {
  const { room, now, at } = ctx;
  const wg = room.wg;
  const rows = ranked(room, wg?.totals);
  if (room.status === 'over') return podium(ctx, rows);
  if (!wg?.board) return waitingFor('Shaking the letters…');
  const sub = `Round ${wg.n}`;
  const grid = (cls) => `<div class="wg-tv ${cls}" style="--n:${wg.size}">${wg.board.map((t, i) => `<span data-in="wg-${wg.n}-${i}" class="${t.length > 1 ? 'two' : ''}" style="--i:${i}">${esc(t)}</span>`).join('')}</div>`;
  if (wg.phase === 'scored') {
    const res = seatsOf(room).map(([u, p]) => ({ u, p, r: wg.res?.[u] || { w: '', p: 0 } })).sort((a, b) => b.r.p - a.r.p);
    const room_ = res.length > 6 ? 8 : res.length > 3 ? 12 : 20;
    return split(ctx, `${sub} results`, `<div class="wg-tv-res ${res.length > 3 ? 'two' : ''}">${res.map(({ u, p, r }) => { const words = r.w ? r.w.split(' ').map((s) => s.split(':')) : []; return `<section data-in="wr-${wg.n}-${u}"><h2>${token(p.color, 58)}<span>${esc(p.name)}</span><b>+${r.p}</b></h2>
      <ul>${words.slice(0, room_).map(([w, pts, s]) => `<li class="${pts === '0' ? 'dup' : s ? 'shared' : ''}">${esc(w.toUpperCase())}</li>`).join('')}${words.length > room_ ? `<li class="more">${words.length - room_} more</li>` : ''}</ul></section>`; }).join('')}</div>
      ${wg.best?.length ? `<p class="t-say">Nobody found: ${wg.best.slice(0, 5).map((w) => esc(w.toUpperCase())).join(', ')}</p>` : ''}`, rail('Total score', rows.map((x) => ({ ...x, tag: wg.res?.[x.u]?.p ? `+${wg.res[x.u].p}` : '' }))));
  }
  if (now() < wg.startsAt) { at(wg.startsAt); return `<div class="t-screen t-center g-wordgrid"><p class="t-kicker">${sub}</p>${secs(wg.startsAt, 0, 'giant')}<p class="t-big">Words of ${wg.min} letters or more. Find the ones nobody else will.</p></div>`; }
  at(wg.endsAt);
  const done = now() >= wg.endsAt;
  return split(ctx, sub, `<div class="wg-tv-play">${grid('')}<div>${done ? '<h1 class="t-huge">Time!</h1><p class="t-say">Adding up everyone\'s words…</p>' : `${clock(wg.endsAt, 15, 'giant')}<p class="t-say">Words of ${wg.min} letters or more.<br>Find the ones nobody else will.</p>`}</div></div>`, rail('Total score', rows));
}

/* ---------- Lay of the Land ---------- */

function land(ctx) {
  const { room } = ctx;
  const g = room.g;
  if (!g) return waitingFor('Unrolling the map…');
  const over = room.status === 'over';
  const kinds = (u) => Object.entries(g.kinds?.[u] || {}).filter(([, n]) => n).map(([k, n]) => `${KIND_NAME[k]} ${n}`).join(' · ');
  const order = (g.order || []).filter((u) => room.players?.[u]);
  let rows = order.map((u) => ({ u, p: room.players[u], big: g.score?.[u] || 0, sub: over ? kinds(u) : `${g.pawns?.[u] ?? 0} of ${PAWNS} pawns left`, on: !over && g.turn === u, off: room.players[u].online === false }));
  if (over) { rows.sort((a, b) => b.big - a.big); const best = rows[0]?.big; rows = rows.map((r) => ({ ...r, on: r.big === best })); }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, tiles = '', pawns = '';
  for (const [k, t] of Object.entries(g.board || {})) {
    const [x, y] = unkey(k);
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
    tiles += `<g ${g.last?.key === k ? `data-in="lt-${k}" class="lt-tv-new"` : ''}>${tileUse(t.t, x, y, t.r || 0)}</g>`;
    for (const [fi, u] of Object.entries(t.m || {})) {
      if (!u) continue;
      const a = rotPoint(TILES[t.t].feats[fi].a, t.r || 0);
      pawns += pawn(room.players?.[u]?.color || 'white', x * 100 + a[0], y * 100 + a[1] - 4, 34, TILES[t.t].feats[fi].k === 'meadow' ? 'data-lying="1"' : '');
    }
  }
  let last = '';
  if (g.last?.key && !over) { const [x, y] = unkey(g.last.key); last = `<rect x="${x * 100 + 2}" y="${y * 100 + 2}" width="96" height="96" rx="4" fill="none" stroke="${colorById(personOf(room, g.last.uid).color).hex}" stroke-width="5"/>`; }
  // Never closer than 6 tiles across, so the first few don't fill the screen.
  const pad = 0.35, w = Math.max(6, x1 - x0 + pad * 2), hh = Math.max(3.6, y1 - y0 + pad * 2), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const log = (g.log || []).slice(-2).reverse();
  const win = rows.filter((r) => r.on);
  return split(ctx, over ? 'Final map' : `${plural(g.left || 0, 'tile')} left`, `${DEFS_SVG}<div class="lt-tv"><svg viewBox="${(cx - w / 2) * 100} ${(cy - hh / 2) * 100} ${w * 100} ${hh * 100}" role="img" aria-label="The map">${tiles}${last}${pawns}</svg></div>
    <div class="lt-tv-foot">${over ? `<div class="t-champs">${win.map((r) => token(r.p.color, 100)).join('')}</div><h1>${list(win.map((r) => esc(r.p.name)))} ${win.length > 1 ? 'win' : 'wins'}!</h1>`
      : `${g.tile ? `<span class="lt-tv-tile" data-in="tile-${g.seq}">${tileCard(g.tile, 0, 130)}</span>` : ''}<p class="t-turn">${token(personOf(room, g.turn).color, 76)}<span>${nameOf(room, g.turn)} is placing this tile</span></p><ul class="t-log">${log.map((l) => `<li>${esc(l.text)}</li>`).join('')}</ul>`}</div>`, rail('Points', rows));
}

/* ---------- Spin & Snag ---------- */

function passhand(ctx) {
  const { room } = ctx;
  const T = themeOf(room);
  const r = room.round;
  const total = Object.keys(room.totals || {}).filter((u) => room.players?.[u]).map((u) => ({ u, p: personOf(room, u), big: room.totals[u] || 0 })).sort((a, b) => b.big - a.big);
  if (room.status === 'over') {
    // Ties go to the player with more crowns, like on the phones.
    const tied = total.filter((x) => x.big === total[0]?.big), most = Math.max(0, ...tied.map((x) => room.crowns?.[x.u] || 0));
    const rows = finalRows(room).filter((x) => room.players?.[x.u]);
    const extra = sheetOf(room, ROUNDS) ? `<table class="ph-tv-final ${rows.length > 6 ? 'many' : ''}"><thead><tr><th>Player</th>${rows[0].rounds.map((_, i) => `<th>Round ${i + 1}</th>`).join('')}<th>${esc(T.cols.crowns)} bonus</th><th>Total</th></tr></thead>
      <tbody>${rows.map((x) => `<tr class="${x.s === rows[0].s ? 'on' : ''}"><th><span>${token(personOf(room, x.u).color, rows.length > 6 ? 36 : 52)}${nameOf(room, x.u)}</span></th>${x.rounds.map((v) => `<td>${v ?? '–'}</td>`).join('')}<td>${x.bonus ? `+${x.bonus}` : 0}</td><td><b>${x.s}</b></td></tr>`).join('')}</tbody></table>` : '';
    return podium(ctx, total, { extra, winners: tied.length > 1 ? tied.filter((x) => (room.crowns?.[x.u] || 0) === most) : tied });
  }
  if (!r) return waitingFor('Setting the table…');
  const scored = room.status === 'scored';
  const seats = r.seats || [];
  const cab = (cards) => [...cards].sort((a, b) => KIND_ORDER.indexOf(a.k) - KIND_ORDER.indexOf(b.k)).map((c) => `<span data-in="sn-${r.n}-${c.id}">${snagCard(T, c, { size: 'mini' })}</span>`).join('');
  return split(ctx, `${esc(T.name)} · Round ${r.n} of ${ROUNDS}`, `<p class="t-say">${scored ? `Round ${r.n} is scored` : `Snag ${r.turn} of ${r.size - 1}. Leftovers spin ${r.dir === 1 ? 'left' : 'right'}.`}</p>
    <div class="ph-tv ${seats.length > 6 ? 'many' : ''}">${seats.map((u) => { const cards = Object.values(room.tableau?.[u] || {}), s = scoreCabinet(cards), p = personOf(room, u); return `<section class="${room.done?.[u] ? 'done' : ''}"><h2>${token(p.color, 54)}<span>${esc(p.name)}</span>${scored ? '' : `<small>${room.done?.[u] ? 'Snagged' : p.online === false ? 'Away' : 'Choosing'}</small>`}<b>${scored ? `+${room.breakdown?.[u]?.total ?? s.total}` : s.total}</b></h2><div>${cab(cards) || '<p>Nothing yet</p>'}</div></section>`; }).join('')}</div>`, rail('Total score', total));
}

/* ---------- Mini Golf (the course itself is in golf-tv.js) ---------- */

function minigolf(ctx) {
  const { room } = ctx;
  const g = room.golf;
  if (!g) return waitingFor('Setting up the course…');
  const holes = golf.holesOf(g);
  if (room.status === 'over') {
    const rows = golf.standings(room, holes.length).map((x) => ({ u: x.uid, p: x.p, big: x.total, sub: golf.toPar(x.to) }));
    return podium(ctx, rows, { unit: 'strokes', winners: rows.filter((r) => r.big === rows[0].big) });
  }
  const hole = holes[g.n], between = g.phase === 'score';
  const rows = golf.standings(room, g.n + (between ? 1 : 0)).map((x) => {
    const s = golf.scoresOf(room, x.uid)[g.n], d = room.done?.[x.uid], k = d?.g === room.gameAt && d.n === g.n ? d.k : 0;
    return { u: x.uid, p: x.p, big: golf.toPar(x.to), sub: s != null ? golf.nameFor(s, hole.par) : between ? 'Missed it' : k ? plural(k, 'stroke') : 'On the tee', on: s != null && !between, off: x.p.online === false };
  });
  return `<div class="t-screen g-golf">${top(ctx, `Hole ${g.n + 1} of ${holes.length}`)}<main class="t-main"><p class="gf-tv-hole" data-in="hole-${room.gameAt}-${g.n}"><b>${esc(hole.name)}</b><span>Par ${hole.par}</span></p>
    ${between ? `<p class="gf-tv-next">${g.n + 1 >= holes.length ? 'Final scores' : 'Next hole'} in ${secs(g.t + 7000, 0)}</p>` : ''}</main>${rail('To par', rows)}</div>`;
}

/* ---------- Cozy Isles (the island draws itself, see cozy-tv.js) ---------- */

function cozy(ctx) {
  const { room } = ctx;
  if (room.status === 'over' && !Object.values(room.done || {}).some((d) => d?.isle)) return podium(ctx, []);
  if (!Object.values(room.done || {}).some((d) => d?.isle)) return `<div class="t-screen t-center">${top(ctx, esc(room.name))}<h1>Sailing to the island…</h1><p class="t-big">The map appears here after the next move.</p></div>`;
  return `<div class="t-screen g-cozy">${top(ctx, esc(room.name))}</div>`;
}

const SCENES = { fillblank, dontsay, lastcard, heist, bingo, outfitduel, rushhour, wordgrid, land, passhand, golf: minigolf, cozy };
export function table(ctx) {
  const scene = SCENES[ctx.room.game];
  return scene ? scene(ctx) : waitingFor(`${gameById(ctx.room.game)?.name || 'This game'} plays on your phones for now.`);
}
