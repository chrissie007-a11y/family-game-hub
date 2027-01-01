// Cozy Isles in My BoardRoom. The island is its own page (cozy/): the game
// that used to run in Claude, with src/cozy-bridge.js underneath. It has the
// only lobby: the island's seats, colors, look and house rules, with this
// table's room code, share link, Open/Private and Close on top.
// The hub table just sends everyone there. The game is saved at cozy/<code>.

import { esc } from '../ui.js';

export const noCardLevel = true;
export const defaultSettings = {};

// The build stamp makes a new address after each update, so a phone never opens
// an older saved copy of the island.
/* global __BUILD__ */
const stamp = typeof __BUILD__ === 'undefined' ? '' : __BUILD__;
export const islandLink = (code) => `./cozy/?t=${encodeURIComponent(code)}${stamp ? `&v=${stamp}` : ''}`;

// Not used (the island has the lobby), but the hub expects a start.
export async function start() {}

const sent = new Set();
export function takeover(ctx) {
  const { room, code } = ctx;
  // Straight to the island, replacing this page so Back doesn't bounce here.
  if (!sent.has(code)) {
    sent.add(code);
    setTimeout(() => { if (location.hash.includes(code)) location.replace(islandLink(code)); }, 50);
  }
  return `<section class="card stack pop center" style="max-width:560px;margin:0 auto">
    <p class="small muted">${esc(room.name)} · Cozy Isles</p>
    <h1>Opening the island…</h1>
    <a class="btn go block big" href="${islandLink(code)}">Go to the island</a>
    <button class="linkish" data-action="leave">Leave this table</button>
  </section>`;
}

export function render(ctx) { return takeover(ctx); }
