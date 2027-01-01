// The host can remove a player from the table. Their name is kept at
// rooms/<code>/kicked/<uid>, so their phone doesn't walk straight back in, and
// so the host can let them back. Only the host can write there.

import { ref, get, update, onDisconnect } from 'firebase/database';

export const isKicked = (room, uid) => !!room?.kicked?.[uid];

export async function eject(db, code, room, uid) {
  const name = room.players?.[uid]?.name || 'Player';
  if (!room.players?.[uid] || uid === room.host) return false;
  if (!confirm(`Remove ${name} from the table? They can't come back unless you let them.`)) return false;
  if (room.game === 'cozy') {
    // Give up their island seats too. The island then plays on without them.
    const at = `cozy/${code}/c/tables|main|seats`;
    const seats = (await get(ref(db, at))).val() || {};
    const gone = Object.entries(seats).filter(([id, v]) => {
      try { return id === uid || JSON.parse(v.j).owner === uid; } catch { return id === uid; }
    });
    if (gone.length) await update(ref(db, at), Object.fromEntries(gone.map(([id]) => [id, null])));
  }
  await update(ref(db, `rooms/${code}`), { [`kicked/${uid}`]: name, [`players/${uid}`]: null });
  return true;
}
export const letBack = (db, code, uid) => update(ref(db, `rooms/${code}/kicked`), { [uid]: null });

// The host's phone: if someone removed turns up again (an older copy of the
// site doesn't know better), take them off and close the table to new players.
export function keepOut(db, code, room) {
  const back = Object.keys(room.kicked || {}).filter((id) => room.players?.[id] && id !== room.host);
  if (!back.length) return;
  update(ref(db, `rooms/${code}`), { 'settings/locked': true, ...Object.fromEntries(back.map((id) => [`players/${id}`, null])) }).catch(() => {});
}
// The removed player's phone: stop reporting whether they're online.
export const stepOut = (db, code, uid) => onDisconnect(ref(db, `rooms/${code}/players/${uid}/online`)).cancel().catch(() => {});
