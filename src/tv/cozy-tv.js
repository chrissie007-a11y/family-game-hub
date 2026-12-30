// Cozy Isles on the TV. The island page draws itself, in its watch-only mode
// (cozy/?t=CODE&tv=1). See the end of src/cozy-bridge.js for how it is fed.
export function cozyTV(host) {
  const f = document.createElement('iframe');
  f.className = 't-cozy';
  f.title = 'The island';
  f.tabIndex = -1;
  let on = false;
  return {
    update({ room, code }) {
      if (on || !Object.values(room.done || {}).some((d) => d?.isle)) return;
      on = true;
      f.src = `../cozy/?t=${encodeURIComponent(code)}&tv=1`;
      host.appendChild(f);
    },
    destroy() { f.remove(); },
  };
}
