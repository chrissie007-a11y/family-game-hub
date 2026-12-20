// Lay of the Land: the tile art. One <symbol> per tile type, drawn north-up in
// a 100 x 100 box, then placed and turned with <use>. Soft countryside colors:
// sage meadows, sandstone towns with terracotta roofs, pale gravel roads.

import { TILES } from './landtiles.js';
import { colorById, SYMBOL_PATHS } from '../data.js';

const WALL = '#7a5636';

function townShape(d, r) {
  return `<path d="${d}" transform="rotate(${r * 90} 50 50)" fill="url(#lt-roofs)" stroke="${WALL}" stroke-width="3" stroke-linejoin="round"/>`;
}

function road(d) {
  return `<path d="${d}" fill="none" stroke="#b9a47c" stroke-width="13" stroke-linecap="butt"/>
    <path d="${d}" fill="none" stroke="#f1e6cc" stroke-width="9" stroke-linecap="butt"/>
    <path d="${d}" fill="none" stroke="#d8c7a0" stroke-width="1.2" stroke-dasharray="3 5"/>`;
}

const village = `<g transform="translate(50 50)">
  <rect x="-9" y="-6" width="18" height="13" rx="1.5" fill="#f4ead3" stroke="${WALL}" stroke-width="1.6"/>
  <path d="M-11 -5 L0 -14 L11 -5Z" fill="#c4673f" stroke="${WALL}" stroke-width="1.6" stroke-linejoin="round"/>
  <rect x="-2.5" y="1" width="5" height="6" fill="${WALL}"/></g>`;

const abbey = `<g transform="translate(50 50)">
  <ellipse cx="0" cy="15" rx="22" ry="5" fill="rgba(40,60,30,.18)"/>
  <rect x="-16" y="-4" width="26" height="18" rx="1.5" fill="#f4ead3" stroke="${WALL}" stroke-width="1.8"/>
  <path d="M-19 -3 L-3 -15 L13 -3Z" fill="#7d8fa8" stroke="${WALL}" stroke-width="1.8" stroke-linejoin="round"/>
  <rect x="8" y="-16" width="10" height="30" rx="1" fill="#efe2c4" stroke="${WALL}" stroke-width="1.8"/>
  <path d="M6.5 -15 L13 -25 L19.5 -15Z" fill="#7d8fa8" stroke="${WALL}" stroke-width="1.8" stroke-linejoin="round"/>
  <circle cx="13" cy="-8" r="2.2" fill="${WALL}"/>
  <path d="M-7 14v-7a3 3 0 0 1 6 0v7" fill="${WALL}"/></g>`;

const shield = ([x, y]) => `<g transform="translate(${x} ${y})">
  <path d="M-6.5 -7h13v6.5c0 4.6-3.1 7.4-6.5 9-3.4-1.6-6.5-4.4-6.5-9z" fill="#2c4f8f" stroke="#f4ead3" stroke-width="1.6"/>
  <path d="M0 -3.6l1.3 2.6 2.8.4-2 2 .5 2.8L0 2.9l-2.6 1.3.5-2.8-2-2 2.8-.4z" fill="#f2d27a"/></g>`;

function tileBody(id) {
  const t = TILES[id];
  return `<rect width="100" height="100" fill="url(#lt-grass)"/>
    ${(t.roads || []).map(road).join('')}
    ${t.village ? village : ''}
    ${(t.towns || []).map(([d, r]) => townShape(d, r)).join('')}
    ${t.abbey ? abbey : ''}
    ${t.shield ? shield(t.shield) : ''}
    <rect x=".5" y=".5" width="99" height="99" fill="none" stroke="rgba(40,50,25,.16)" stroke-width="1"/>`;
}

// Shared patterns and one symbol per tile type. Put once inside an <svg>.
export const DEFS = `<defs>
  <pattern id="lt-grass" width="20" height="20" patternUnits="userSpaceOnUse">
    <rect width="20" height="20" fill="#a7c487"/>
    <path d="M3 6l1-3M5 6l-.5-3M13 15l1-3M15 15l-.5-3" stroke="#8fb06f" stroke-width="1" stroke-linecap="round"/>
    <circle cx="16" cy="5" r=".9" fill="#c3d9a6"/><circle cx="7" cy="16" r=".9" fill="#c3d9a6"/>
  </pattern>
  <pattern id="lt-roofs" width="22" height="20" patternUnits="userSpaceOnUse">
    <rect width="22" height="20" fill="#e9d3a8"/>
    <rect x="2" y="6" width="8" height="5" fill="#f6ead0" stroke="#b08a5c" stroke-width=".6"/><path d="M1 6.4 L6 1.8 L11 6.4Z" fill="#c4673f"/>
    <rect x="13" y="16" width="7" height="4" fill="#f6ead0" stroke="#b08a5c" stroke-width=".6"/><path d="M12 16.4 L16.5 12.2 L21 16.4Z" fill="#a9533a"/>
  </pattern>
  ${Object.keys(TILES).map((id) => `<symbol id="lt-${id}" viewBox="0 0 100 100">${tileBody(id)}</symbol>`).join('')}
</defs>`;

export const tileUse = (id, x, y, r, extra = '') =>
  `<use href="#lt-${id}" x="${x * 100}" y="${y * 100}" width="100" height="100" transform="rotate(${r * 90} ${x * 100 + 50} ${y * 100 + 50})" ${extra}/>`;

// A pawn in the player's color, with their symbol so colors aren't the only cue.
export function pawn(colorId, cx, cy, size = 26, extra = '') {
  const c = colorById(colorId);
  const sym = SYMBOL_PATHS[c.symbol] || '';
  const s = size / 26;
  const plaid = c.symbol === 'plaid' ? '<path d="M-6 2h12M-6 7h12M-3 -1v12M3 -1v12" stroke="#fff" stroke-width="1.2" opacity=".7"/>' : '';
  return `<g class="lt-pawn" transform="translate(${cx} ${cy}) scale(${s})" ${extra}>
    <ellipse cx="0" cy="12" rx="11" ry="3" fill="rgba(0,0,0,.22)"/>
    <path d="M0 -13a5.2 5.2 0 0 1 3.4 9.1c3.9 1.2 7.6 4.5 8.4 9.8L12.6 12H-12.6l.8-6.1c.8-5.3 4.5-8.6 8.4-9.8A5.2 5.2 0 0 1 0-13z" fill="${c.hex}" stroke="#1d1a16" stroke-width="1.6" stroke-linejoin="round"/>
    ${plaid}
    ${sym ? `<svg x="-5" y="0.5" width="10" height="10" viewBox="0 0 24 24" fill="${c.ink}" style="--tok:${c.hex}">${sym}</svg>` : ''}
  </g>`;
}

// A single tile on its own (for the "your tile" preview).
export const tileCard = (id, r = 0, size = 96) =>
  `<svg class="lt-tilecard" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="Tile"><use href="#lt-${id}" width="100" height="100" transform="rotate(${r * 90} 50 50)"/></svg>`;

// The patterns and symbols, once per page. Every board and tile card uses them.
export const DEFS_SVG = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">${DEFS}</svg>`;
