// Which tables belong in Open tables. Shared by the hub and the TV.

// Tables older than this are never listed.
export const LOBBY_MAX_AGE = 8 * 60 * 60 * 1000;
// Once everyone has stepped away, a table stays listed this long, so family can
// still find it. (awayAt is set by the database when the host's phone goes away.)
export const AWAY_GRACE = 30 * 60 * 1000;

export const isAway = (l) => (l.online ?? 1) <= 0;
export const isListed = (l, now = Date.now()) => now - (l.createdAt || 0) < LOBBY_MAX_AGE
  && (!isAway(l) || now - (l.awayAt || 0) < AWAY_GRACE);
export const tableStatus = (l) => (isAway(l) ? 'host stepped away' : l.status === 'lobby' ? 'waiting to start' : 'playing now');
