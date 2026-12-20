// Cozy Isles in My BoardRoom. The island itself is its own page (cozy/),
// the same game that used to run in Claude, with its own lobby, house rules,
// skins, stickers and dice tower. This module is the doorway: a My BoardRoom
// table for it, and a button that takes everyone at the table to its island.
// The island's saved game lives at cozy/<table code> in the database.

import { ref, update } from 'firebase/database';
import { esc } from '../ui.js';

export const noCardLevel = true;
export const defaultSettings = {};

export const islandLink = (code) => `./cozy/?t=${encodeURIComponent(code)}`;

const goButton = (code, label = 'Go to the island') =>
  `<a class="btn go block big" href="${islandLink(code)}">${label}</a>`;

export function lobbyPanel(ctx) {
  return `
    <h2>Cozy Isles</h2>
    <p class="muted">Gather wood, brick, wool, grain and ore, build little houses and towns, trade with each other, and race to the most points. 2 to 6 players.</p>
    <p class="muted">The island has its own lobby with your house rules, skins and colors. Everyone here can go now and take a seat; the island's host starts the game there.</p>
    ${goButton(ctx.code)}`;
}

// The hub's Start button just sends everyone to the island.
export async function start(ctx) {
  await update(ref(ctx.db, `rooms/${ctx.code}`), { status: 'play' });
}

export async function handle(act, el, ctx) {
  if (act === 'cozy-lobby') await update(ref(ctx.db, `rooms/${ctx.code}`), { status: 'lobby' });
}

export function render(ctx) {
  const { room, code } = ctx;
  // Take everyone straight there once the host starts, one time per table.
  if (room.status === 'play' && !ctx.ui.cozyWent?.[code]) {
    ctx.ui.cozyWent = { ...(ctx.ui.cozyWent || {}), [code]: true };
    setTimeout(() => { if (location.hash.includes(code)) location.assign(islandLink(code)); }, 600);
  }
  return `<section class="card stack pop center" style="max-width:560px;margin:0 auto">
    <p class="small muted">${esc(room.name)} · Cozy Isles</p>
    <h1>The island is open</h1>
    <p class="muted">Cozy Isles plays on its own page. Your seat, cards and the board are all there.</p>
    ${goButton(code, 'Go to the island')}
    ${ctx.isHost ? '<button class="linkish" data-action="cozy-lobby">Back to the waiting room</button>' : ''}
    <a class="linkish" href="#/">Back to the hub</a>
  </section>`;
}
