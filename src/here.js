// Who's on the site right now. Each phone with the site open keeps one small
// entry, which the database deletes by itself when that phone disconnects.
//
// The entries sit in a reserved "room" nobody can open: rooms/OIOI/players/<uid>.
// (Real codes never use O or I.) The existing database rules already let people
// write only their own seat in a room, which is exactly what this needs, so no
// rules had to change.

import { ref, get, set, remove, onValue, onDisconnect, serverTimestamp } from 'firebase/database';

export const HERE = 'OIOI';
const HIDE = 'hub.here.hide';
const STALE = 12 * 3600 * 1000;
const at = (uid) => `rooms/${HERE}/players/${uid}`;

let db, uid, online = false, mine = null, last = '', people = [], onChange = null;
export const hiding = () => { try { return localStorage.getItem(HIDE) === '1'; } catch { return false; } };
export const whoIsHere = () => people;

// profile: { name, color } or null. place: { game, status, code, name }, or null
// when not at a table. A private or closed table is never named.
export function iAmHere(ctx) {
  ({ db, uid } = ctx);
  if ('online' in ctx) { if (ctx.online && !online) last = ''; online = ctx.online; }
  const { profile, place } = ctx;
  mine = profile?.name ? { name: String(profile.name).slice(0, 24), color: profile.color, ...(place ? { game: place.game, playing: place.status !== 'lobby' && place.status !== 'over', ...(place.open ? { code: place.code, table: place.name || '' } : {}) } : {}) } : null;
  sync();
}
async function sync() {
  if (!db || !uid || !online) return;
  const want = mine && !hiding() ? JSON.stringify(mine) : 'none';
  if (want === last) return;
  last = want;
  const r = ref(db, at(uid));
  try {
    if (want === 'none') { await onDisconnect(r).cancel(); await remove(r); return; }
    await onDisconnect(r).remove();
    const write = () => set(r, { ...JSON.parse(want), online: true, joinedAt: serverTimestamp() });
    try { await write(); } catch (e) {
      // The very first visitor ever makes the reserved room.
      if ((await get(ref(db, `rooms/${HERE}/host`))).exists()) throw e;
      await set(ref(db, `rooms/${HERE}`), { host: uid, createdAt: Date.now() });
      await write();
    }
  } catch (e) { console.warn('here', e); last = ''; }
}

export function watchHere(ctx, cb) {
  onChange = cb;
  ({ db, uid } = ctx);
  let was = '';
  onValue(ref(db, `rooms/${HERE}/players`), (snap) => {
    const v = snap.val() || {};
    // Another tab of mine closed and took the entry with it: put it back.
    if (!v[uid] && last && last !== 'none') { last = ''; sync(); }
    people = Object.entries(v).filter(([, p]) => p?.name && Date.now() - (p.joinedAt || 0) < STALE)
      .map(([id, p]) => ({ id, ...p })).sort((a, b) => (b.id === uid) - (a.id === uid) || String(a.name).localeCompare(String(b.name)));
    const now = JSON.stringify(people);
    if (now !== was) { was = now; onChange(); }
  }, (e) => console.warn('here', e));
}
export function setHiding(v) {
  try { localStorage.setItem(HIDE, v ? '1' : ''); } catch { /* storage off */ }
  sync();
}
