// Cozy Isles on My BoardRoom.
//
// Cozy Isles was built as a Claude artifact. It talks to the outside world
// through window.claude.use('db' | 'user' | 'room'), and nothing else. This
// file supplies those three with Firebase, so the game file itself stays
// exactly as it was in Claude (cozy/index.html is a copy of it).
//
// Each My BoardRoom table gets its own island. The table code comes from the
// address: cozy/?t=ABCD. Everything for that island lives under cozy/<code>:
//   c/<collection>/<id> = { j: the document as JSON text, at: time }
//     (stored as text so empty lists and nested arrays come back exactly)
//   ev/<topic>/<tab>   = the latest live ping from each open tab
// The game asks for documents by its own names (tables/main and
// tables/main/seats/<id>); a collection's "/" becomes "|" in the key.

import { ref, set, get, remove, onValue, onDisconnect, serverTimestamp } from 'firebase/database';
import { db, signIn } from './firebase.js';

const params = new URLSearchParams(location.search);
const code = (params.get('t') || location.hash.replace(/^#\/?/, '') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
const tab = 't' + Math.random().toString(36).slice(2, 10);
const base = `cozy/${code}`;

const split = (path) => {
  const parts = String(path).split('/').filter(Boolean);
  const id = parts.pop();
  return { coll: parts.join('|') || '_', id };
};
const docRef = (path) => { const { coll, id } = split(path); return ref(db, `${base}/c/${coll}/${id}`); };
const collRef = (path) => ref(db, `${base}/c/${String(path).split('/').filter(Boolean).join('|')}`);
const parse = (v) => { try { return v && typeof v.j === 'string' ? JSON.parse(v.j) : null; } catch { return null; } };
const docSnap = (id, v) => { const data = parse(v); return { id, exists: data != null, data: () => data }; };

function makeDoc(path) {
  const r = docRef(path);
  return {
    async set(data) { await set(r, { j: JSON.stringify(data ?? null), at: serverTimestamp() }); },
    async delete() { await remove(r); },
    async get() { const s = await get(r); return docSnap(split(path).id, s.val()); },
    onSnapshot(cb, err) {
      return onValue(r, (s) => cb(docSnap(split(path).id, s.val())), (e) => err && err(e));
    },
  };
}
function makeCollection(path) {
  const r = collRef(path);
  const snap = (v) => {
    const docs = Object.entries(v || {}).map(([id, x]) => docSnap(id, x)).filter((d) => d.exists);
    return { docs, size: docs.length, empty: !docs.length, forEach: (f) => docs.forEach(f) };
  };
  return {
    async get() { return snap((await get(r)).val()); },
    onSnapshot(cb, err) { return onValue(r, (s) => cb(snap(s.val())), (e) => err && err(e)); },
  };
}

// Live pings (who just moved, stickers, seat changes). Each tab keeps its
// latest message per topic; listeners hear about changes after they start.
function makeRoom() {
  const handlers = {};
  const watching = {};
  const counts = {};
  function watch(topic) {
    if (watching[topic]) return;
    watching[topic] = true;
    const seen = {};
    let first = true;
    onValue(ref(db, `${base}/ev/${topic}`), (s) => {
      const all = s.val() || {};
      for (const [from, m] of Object.entries(all)) {
        const n = m?.n || 0;
        if (first || (seen[from] || 0) >= n) { seen[from] = Math.max(seen[from] || 0, n); continue; }
        seen[from] = n;
        let data = null;
        try { data = JSON.parse(m.d); } catch { /* keep null */ }
        for (const cb of handlers[topic] || []) { try { cb({ data, sameTab: from === tab, from }); } catch (e) { console.error(e); } }
      }
      first = false;
    });
  }
  return {
    on(topic, cb) { (handlers[topic] ||= []).push(cb); watch(topic); return () => { handlers[topic] = handlers[topic].filter((x) => x !== cb); }; },
    async emit(topic, data) {
      counts[topic] = (counts[topic] || 0) + 1;
      const r = ref(db, `${base}/ev/${topic}/${tab}`);
      if (counts[topic] === 1) onDisconnect(r).remove().catch(() => {});
      await set(r, { d: JSON.stringify(data ?? null), n: counts[topic], at: serverTimestamp() });
    },
  };
}

// Fill in the name and color from the My BoardRoom profile, so nobody types
// them twice. The game's code is sealed in a block, so this fills the name box
// and taps the color the way a person would, once, when the join form appears.
const COLOR_MAP = { plaid: 'pink' };
function prefill() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem('hub.profile') || 'null'); } catch { /* fine */ }
  if (!p?.name) return;
  let named = false;
  let colored = false;
  const tryFill = () => {
    const nm = document.getElementById('nm');
    if (nm && !named) {
      named = true;
      if (!nm.value) {
        nm.value = String(p.name).slice(0, 16);
        nm.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    const want = COLOR_MAP[p.color] || p.color;
    const btn = !colored && document.querySelector(`#lbJoin [data-a="col"][data-x="${want}"]`);
    if (btn) {
      colored = true;
      if (!btn.disabled && btn.getAttribute('aria-pressed') !== 'true') btn.click();
    }
    if (named && colored) obs.disconnect();
  };
  const obs = new MutationObserver(tryFill);
  obs.observe(document.body, { childList: true, subtree: true });
  tryFill();
}

let resolveReady;
const ready = new Promise((r) => { resolveReady = r; });
async function boot() {
  if (!code) { resolveReady(null); return; }
  const user = await signIn();
  // Only people seated at the My BoardRoom table can play its island (the
  // database rules say the same). Anyone else is sent to the table to join.
  const seated = (await get(ref(db, `rooms/${code}/players/${user.uid}`))).exists();
  if (!seated) {
    const room = (await get(ref(db, `rooms/${code}/game`))).val();
    if (room) { location.replace(`../#/r/${code}`); return; }
    resolveReady(null); // no such table: the game's own offline preview
    return;
  }
  prefill();
  resolveReady({
    db: { doc: makeDoc, collection: makeCollection },
    user: { id: async () => user.uid },
    room: makeRoom(),
  });
}
boot().catch((e) => { console.error('Cozy Isles could not connect', e); resolveReady(null); });

// The stub in cozy/index.html waits on this.
window.__cozyBridge = { use: async (name) => (await ready)?.[name] ?? null, code };
if (window.__cozyBridgeWaiting) window.__cozyBridgeWaiting(window.__cozyBridge);
