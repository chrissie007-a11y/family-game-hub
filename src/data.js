// Shared hub data: deck levels and the games shelf. Player looks live in looks.js.

export { COLORS, PATTERNS, ICONS, SYMBOL_PATHS, colorById, colorKey, withPart, freeLook, lookFill, lookIcon, lookBall, lookPicker, token } from './looks.js';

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
    id: 'cozy', name: 'Cozy Isles', ready: true,
    blurb: 'Build roads and towns on a cute island, trade with each other, and play with your house rules.',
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
  { id: 'wordgrid', name: 'Word Grid', ready: true, blurb: 'Everyone races the same grid of letters. Chain touching tiles into words, and hunt for the ones nobody else finds.', meta: '1 to 10 players · 3 min a round', art: 'grid', grad: 'linear-gradient(135deg, #2b2f40 0%, #171a24 55%, #0d0f16 100%)' },
  { id: 'land', name: 'Lay of the Land', ready: true, blurb: 'Draw a countryside tile, fit it to the map, and claim towns, roads, abbeys and meadows with your pawns.', meta: '2 to 6 players · 40 min', art: 'tiles', grad: 'linear-gradient(135deg, #7fa860 0%, #4d7a3c 50%, #2b4a26 100%)' },
  { id: 'golf', name: 'Mini Golf', ready: true, blurb: 'Putt through windmills, cannons and whirlpools in 3D. Everyone plays at once, and no two games have the same holes.', meta: '1 to 8 players · 9 or 18 holes', art: 'golf', grad: 'linear-gradient(135deg, #4fb869 0%, #1f7d4c 50%, #0c3f2d 100%)' },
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
  golf:       ['party'],
  bingo:      ['shift'],
  rushhour:   ['shift'],
  outfitduel: ['shift', 'party'],
};
export const gameCats = (id) => GAME_CATEGORIES[id] || [];
