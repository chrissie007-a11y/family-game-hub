// Shared hub data: player colors, symbols, deck levels, the games shelf.

// Same color-blind friendly colors and symbols as Cozy Isles.
export const COLORS = [
  { id: 'blue',   name: 'Blue',   hex: '#3b6fd8', ink: '#ffffff', symbol: 'star' },
  { id: 'orange', name: 'Orange', hex: '#f08a24', ink: '#ffffff', symbol: 'dot' },
  { id: 'sky',    name: 'Teal',   hex: '#159a92', ink: '#ffffff', symbol: 'kitten' }, // id kept as 'sky' so saved profiles still work
  { id: 'red',    name: 'Red',    hex: '#d9433b', ink: '#ffffff', symbol: 'triangle' },
  { id: 'yellow', name: 'Yellow', hex: '#f4cf3a', ink: '#4a3a00', symbol: 'flower' },
  { id: 'plaid',  name: 'Plaid',  hex: '#b56bb8', ink: '#ffffff', symbol: 'plaid' },
  { id: 'green',  name: 'Green',  hex: '#3aa655', ink: '#ffffff', symbol: 'leaf' },
  { id: 'purple', name: 'Purple', hex: '#7a4fc9', ink: '#ffffff', symbol: 'moon' },
  { id: 'white',  name: 'White',  hex: '#fbfaf6', ink: '#2f8f4e', symbol: 'helmet' },
  { id: 'black',  name: 'Black',  hex: '#2b2b2e', ink: '#ffffff', symbol: 'skull' },
];

export const colorById = (id) => COLORS.find((c) => c.id === id) || COLORS[0];

export const SYMBOL_PATHS = {
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  dot: '<circle cx="12" cy="12" r="5.5"/>',
  diamond: '<path d="M12 3l7 9-7 9-7-9z"/>',
  kitten: '<path d="M4.5 3.5L9.2 8h5.6l4.7-4.5V13c0 4-3.4 7.5-7.5 7.5S4.5 17 4.5 13z"/><circle cx="9.3" cy="12.6" r="1.35" style="fill:var(--tok)"/><circle cx="14.7" cy="12.6" r="1.35" style="fill:var(--tok)"/><path d="M11 15.4h2l-1 1.1z" style="fill:var(--tok)"/>',
  triangle: '<path d="M12 4l8.5 15h-17z"/>',
  flower: '<circle cx="12" cy="7" r="3.3"/><circle cx="17" cy="11" r="3.3"/><circle cx="15" cy="17" r="3.3"/><circle cx="9" cy="17" r="3.3"/><circle cx="7" cy="11" r="3.3"/><circle cx="12" cy="12.5" r="2.4" opacity=".55"/>',
  plaid: '',
  leaf: '<path d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14zm0 0l7-7"/>',
  moon: '<path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.6A7 7 0 0 1 15.5 3.5z"/>',
  helmet: '<path d="M4.6 8.4C4.6 4.6 8 1.8 12 1.8s7.4 2.8 7.4 6.6C17.6 7.3 15 6.7 12 6.7s-5.6.6-7.4 1.7z"/><path d="M5.8 11.2c0-2.6 2.8-3.6 6.2-3.6s6.2 1 6.2 3.6v6.9L15.4 22h-2.1v-6.8h-2.6V22H8.6l-2.8-3.9z"/><path d="M7.6 11.6h8.8l-.6 2.3H8.2z" style="fill:var(--tok)"/><path d="M8 6.6l-1.6-2.8M10 6.1L9.3 2.6M12 6V2.2M14 6.1l.7-3.5M16 6.6l1.6-2.8" style="fill:none;stroke:var(--tok);stroke-width:.7"/>',
  plus: '<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"/>',
  skull: '<path d="M12 3c-4.7 0-8 3.2-8 7.4 0 2.5 1.2 4.3 3 5.4V19h2.5v-2h1.5v2h2v-2h1.5v2H17v-3.2c1.8-1.1 3-2.9 3-5.4C20 6.2 16.7 3 12 3zM8.7 13.2a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8zm6.6 0a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8z"/>',
};

// A round token with the player's color and symbol (or plaid pattern).
export function token(colorId, size = 36, label = '') {
  const c = colorById(colorId);
  const sym = SYMBOL_PATHS[c.symbol] || '';
  const aria = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<span class="token token-${c.id}" style="--tok:${c.hex};--ink:${c.ink};width:${size}px;height:${size}px" ${aria}>${
    sym ? `<svg viewBox="0 0 24 24" fill="currentColor" stroke="none">${sym}</svg>` : ''
  }</span>`;
}

export const DECK_LEVELS = [
  { id: 'family',   rank: 1, name: 'Family',    blurb: 'Kid-safe. Fine for everyone at the table.' },
  { id: 'grownups', rank: 2, name: 'Grown-ups', blurb: 'Cheeky cards for adults. Nothing explicit.' },
  { id: 'afterdark',rank: 3, name: 'After Dark', blurb: 'Anything goes. Adults only.' },
];
export const levelById = (id) => DECK_LEVELS.find((l) => l.id === id) || DECK_LEVELS[0];

export const GAMES = [
  {
    id: 'fillblank', name: 'Fill the Blank', ready: true,
    blurb: 'A rotating judge reads a card with a blank. Play your funniest answer.',
    meta: '3 to 10 players · 20 min', art: 'cards', grad: 'linear-gradient(135deg, #2a2d3a 0%, #15161c 60%, #0b0c10 100%)',
  },
  {
    id: 'cozy', name: 'Cozy Isles', ready: true, external: 'https://claude.ai/artifact/U7jLXig2hjdvCECdr7tuiG',
    blurb: 'Build roads and towns on a cute island. Plays in Claude for now.',
    meta: '2 to 6 players · 60 min', art: 'island', grad: 'linear-gradient(135deg, #3fd0c2 0%, #12a39a 45%, #0b6f74 100%)',
  },
  {
    id: 'lastcard', name: 'Last Card', ready: true,
    blurb: 'Match the suit or the number, play Skips and Wilds, and be first to empty your hand.',
    meta: '2 to 10 players · 15 min', art: 'suits', grad: 'linear-gradient(135deg, #7a2a8c 0%, #3d1450 50%, #160a20 100%)',
  },
  {
    id: 'bingo', name: 'Customer Bingo', ready: true,
    blurb: 'A bingo card for a whole shift on the shop floor. Tap a square when a customer does it. First line wins.',
    meta: '2 to 12 players · one shift', art: 'bingo', grad: 'linear-gradient(135deg, #2a4a82 0%, #14284b 55%, #0c1a33 100%)',
  },
  {
    id: 'outfitduel', name: 'Outfit Duel', ready: true,
    blurb: 'Build a look from your hand of clothing cards for a styling prompt. Everyone votes for the best fit.',
    meta: '2 to 10 players · 2 min a round', art: 'shirt', grad: 'linear-gradient(135deg, #2b4a85 0%, #14284b 55%, #0c1830 100%)',
  },
  { id: 'lighthouse', name: 'Lighthouse Night', ready: false, blurb: 'Team up to guide boats home through a storm.', meta: 'Coming soon', art: 'lighthouse', grad: 'linear-gradient(135deg, #e8a93a, #a4600f)' },
  { id: 'heist', name: 'The Heist', ready: true, blurb: 'Claim a specialist, take the loot, and call out the liars. A quick bluffing game.', meta: '2 to 8 players · 15 min', art: 'vault', grad: 'linear-gradient(135deg, #1f5a5e 0%, #10313a 55%, #081a1f 100%)' },
  { id: 'dontsay', name: "Don't Say It", ready: true, blurb: 'Get your team to guess the word without saying the banned ones. Over 2,000 words.', meta: '4 to 12 players · 20 min', art: 'buzzer', grad: 'linear-gradient(135deg, #ef7a5a, #a8392a)' },
  { id: 'rushhour', name: 'Rush Hour', ready: true, blurb: 'A two-minute team rush on a busy clothing-store floor. Pull the right piece, color and size before customers walk out.', meta: '2 to 8 players · 2 min', art: 'hanger', grad: 'linear-gradient(135deg, #1f3a6b 0%, #14284b 55%, #0b1830 100%)' },
  { id: 'wordgrid', name: 'Word Grid', ready: true, blurb: 'Everyone races the same grid of letters. Chain touching tiles into words; the ones nobody else found score.', meta: '1 to 10 players · 3 min a round', art: 'grid', grad: 'linear-gradient(135deg, #2b2f40 0%, #171a24 55%, #0d0f16 100%)' },
  { id: 'land', name: 'Lay of the Land', ready: true, blurb: 'Draw a countryside tile, fit it to the map, and claim towns, roads, abbeys and meadows with your pawns.', meta: '2 to 6 players · 40 min', art: 'tiles', grad: 'linear-gradient(135deg, #7fa860 0%, #4d7a3c 50%, #2b4a26 100%)' },
  { id: 'passhand', name: 'Spin & Snag', ready: true, blurb: 'A little table spins treats, clothes or treasure around to you. Snag one, pass the rest, and build the best combos.', meta: '2 to 10 players · 25 min', art: 'spin', grad: 'linear-gradient(135deg, #ec7aa2 0%, #a8407a 55%, #5a1d4a 100%)' },
];
export const gameById = (id) => GAMES.find((g) => g.id === id);

// Shelves on the Games page. Each game can sit on more than one shelf.
// A new game adds itself by adding a line to GAME_CATEGORIES below.
export const CATEGORIES = [
  { id: 'card',  name: 'Card Games' },
  { id: 'party', name: 'Party Games' },
  { id: 'board', name: 'Board Games' },
  { id: 'word',  name: 'Word Games' },
  { id: 'shift', name: 'On Shift' },
];
export const GAME_CATEGORIES = {
  lastcard:   ['card'],
  passhand:   ['card'],
  heist:      ['card'],
  fillblank:  ['party'],
  dontsay:    ['party', 'word'],
  wordgrid:   ['word'],
  cozy:       ['board'],
  land:       ['board'],
  bingo:      ['shift'],
  rushhour:   ['shift'],
  outfitduel: ['shift', 'party'],
};
export const gameCats = (id) => GAME_CATEGORIES[id] || [];
