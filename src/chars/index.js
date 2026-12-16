// Roster registry. Characters load lazily and independently so one broken
// file never takes the rest of the game down.
import { finalizeCharacter } from '../engine/chardef.js';

export const ROSTER_IDS = [
  'brann', 'mossback', 'vesper', 'rivet', 'sable', 'marrow',
  'pip', 'thistle', 'zeph', 'lumen', 'oso', 'dusty',
];

const loaders = {
  brann: () => import('./brann.js'),
  mossback: () => import('./mossback.js'),
  vesper: () => import('./vesper.js'),
  rivet: () => import('./rivet.js'),
  sable: () => import('./sable.js'),
  marrow: () => import('./marrow.js'),
  pip: () => import('./pip.js'),
  thistle: () => import('./thistle.js'),
  zeph: () => import('./zeph.js'),
  lumen: () => import('./lumen.js'),
  oso: () => import('./oso.js'),
  dusty: () => import('./dusty.js'),
};

const loaded = new Map();

export async function loadRoster(ids = ROSTER_IDS) {
  const out = [];
  await Promise.all(ids.map(async (id) => {
    if (loaded.has(id)) return;
    try {
      const mod = await loaders[id]();
      if (mod.default && mod.default.rig) loaded.set(id, finalizeCharacter(mod.default));
    } catch (e) {
      console.warn('[roster] could not load', id, e && e.message);
    }
  }));
  for (const id of ROSTER_IDS) if (loaded.has(id) && ids.includes(id)) out.push(loaded.get(id));
  return out;
}

export function getCharacter(id) { return loaded.get(id); }
export function allCharacters() { return ROSTER_IDS.filter((id) => loaded.has(id)).map((id) => loaded.get(id)); }
