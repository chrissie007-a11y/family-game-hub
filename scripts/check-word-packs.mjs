// Checks Don't Say It word packs before they go live.
// Run: node scripts/check-word-packs.mjs   (exit code 1 = something to fix)
import { PACKS } from '../src/games/words/packs/index.js';
import { WORDS, WORD_PACKS, looseKey } from '../src/games/dontsay-words.js';
import { readdirSync } from 'node:fs';

const problems = [];
const warn = [];
const ids = new Set(['default']);
const names = new Set(['default']);
const defaultKeys = new Set(WORDS.filter((w) => w.pack === 'default').map((w) => looseKey(w.word)));
const files = readdirSync(new URL('../src/games/words/packs/', import.meta.url)).filter((f) => f.endsWith('.js') && f !== 'index.js');
if (files.length !== PACKS.length) problems.push(`packs folder has ${files.length} pack files but index.js lists ${PACKS.length}`);

for (const p of PACKS) {
  const where = `pack "${p?.id}"`;
  if (!p || !/^[a-z0-9-]{2,30}$/.test(p.id || '')) { problems.push(`${where}: id must be lowercase letters, digits or dashes`); continue; }
  if (ids.has(p.id)) problems.push(`${where}: id used twice`);
  ids.add(p.id);
  if (!p.name || p.name.length > 24) problems.push(`${where}: name missing or longer than 24 characters`);
  if (names.has(String(p.name).toLowerCase())) problems.push(`${where}: name used twice`);
  names.add(String(p.name).toLowerCase());
  if (!p.blurb || p.blurb.length > 80) problems.push(`${where}: blurb missing or longer than 80 characters`);
  if (!['family', 'grownups', 'afterdark'].includes(p.level)) problems.push(`${where}: level must be family, grownups or afterdark`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.added || '')) problems.push(`${where}: added must be a YYYY-MM-DD date`);
  const lines = String(p.words || '').trim().split('\n');
  const keys = new Set();
  let n = 0;
  lines.forEach((line, i) => {
    const parts = line.split('|').map((x) => x.trim());
    const at = `${where} line ${i + 1} (${parts[0]})`;
    if (parts.length !== 5 || parts.some((x) => !x)) { problems.push(`${at}: needs Word|banned|banned|banned|banned`); return; }
    const [word, ...banned] = parts;
    const k = looseKey(word);
    if (keys.has(k)) problems.push(`${at}: word appears twice in this pack`);
    keys.add(k);
    if (word.length > 30) problems.push(`${at}: word longer than 30 characters`);
    const lw = word.toLowerCase();
    for (const b of banned) {
      const lb = b.toLowerCase();
      if (lb === lw) problems.push(`${at}: banned word is the word itself`);
      if (b.length > 24) problems.push(`${at}: banned word "${b}" is too long`);
    }
    if (new Set(banned.map((b) => b.toLowerCase())).size !== 4) problems.push(`${at}: banned words repeat`);
    if (defaultKeys.has(k)) warn.push(`${at}: also in the Default pack (allowed; dealt once when both are on)`);
    n += 1;
  });
  if (n < 40) problems.push(`${where}: only ${n} words (at least 40)`);
  const overlap = [...keys].filter((k) => defaultKeys.has(k)).length;
  if (overlap > Math.floor(n * 0.15)) problems.push(`${where}: ${overlap} of ${n} words are already in the Default pack (at most 15%); swap some for new words`);
}

const listed = WORD_PACKS.map((p) => `${p.name} (${p.count})`).join(', ');
console.log(`Packs: ${listed}`);
if (warn.length) console.log(`Notes:\n- ${warn.join('\n- ')}`);
if (problems.length) { console.error(`Problems:\n- ${problems.join('\n- ')}`); process.exit(1); }
console.log('All word packs look good.');
