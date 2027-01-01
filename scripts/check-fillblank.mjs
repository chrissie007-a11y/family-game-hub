// Checks the Fill the Blank cards: node scripts/check-fillblank.mjs
// Finds repeated or near-repeated cards, missing blanks and overlong cards, then
// plays back-to-back games to see when a prompt first comes around again.
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
const { PROMPTS, ANSWERS } = await import('../src/games/fillblank-cards.js');
const { record, mySeen, freshFirst } = await import('../src/games/fillblank-seen.js');
const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
let bad = 0;
const fail = (m) => { bad++; console.log('PROBLEM', m); };
for (const [name, cards] of Object.entries({ PROMPTS, ANSWERS })) {
  const seen = new Map();
  const ids = new Set();
  for (const c of cards) {
    const k = c.text.toLowerCase().replace(/^(a|an|the|my) /, '').replace(/[^a-z0-9_]/g, '');
    if (seen.has(k)) fail(`same card twice: ${c.text} / ${seen.get(k)}`);
    seen.set(k, c.text);
    if (ids.has(c.id)) fail(`id twice: ${c.id}`);
    ids.add(c.id);
    if (c.text.length > 120) fail(`too long: ${c.text}`);
    if (name === 'PROMPTS' && c.text.split('____').length !== 2) fail(`needs one blank: ${c.text}`);
  }
  console.log(name, Object.fromEntries(['family', 'grownups', 'afterdark'].map((l) => [l, cards.filter((c) => c.level === l).length])));
}
const HANDS = 120, ROUNDS = 20;
const shown = { p: new Map(), a: new Map() };
const first = {};
for (let g = 1; g <= 20; g++) {
  const pick = (k, all, n) => freshFirst(k, shuffle(all.filter((c) => !c.kids)), [mySeen()]).slice(0, n);
  const p = pick('p', PROMPTS, ROUNDS), a = pick('a', ANSWERS, HANDS);
  for (const [k, l] of [['p', p], ['a', a]]) for (const c of l) { if (shown[k].has(c.id)) first[k] ??= `game ${g}, last seen game ${shown[k].get(c.id)}`; shown[k].set(c.id, g); }
  p.forEach((c) => record(`g${g}`, { prompt: c.id, hand: a }));
}
console.log(`After Dark, ${ROUNDS} rounds and ${HANDS} answer cards a game. First repeat prompt: ${first.p}. First repeat answer: ${first.a}.`, 'Shared list is', mySeen().length, 'characters.');
process.exit(bad ? 1 : 0);
