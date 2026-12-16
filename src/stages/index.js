// Stage registry (lazy, fault-tolerant like the roster).
export const STAGE_IDS = [
  'plaza', 'forge', 'canopy', 'wreck', 'frostbite', 'rooftops',
  'clockwork', 'lanterns', 'gulch', 'temple', 'cavern', 'deck',
];

const loaders = {
  plaza: () => import('./plaza.js'),
  forge: () => import('./forge.js'),
  canopy: () => import('./canopy.js'),
  wreck: () => import('./wreck.js'),
  frostbite: () => import('./frostbite.js'),
  rooftops: () => import('./rooftops.js'),
  clockwork: () => import('./clockwork.js'),
  lanterns: () => import('./lanterns.js'),
  gulch: () => import('./gulch.js'),
  temple: () => import('./temple.js'),
  cavern: () => import('./cavern.js'),
  deck: () => import('./deck.js'),
};

const loaded = new Map();

export async function loadStages(ids = STAGE_IDS) {
  await Promise.all(ids.map(async (id) => {
    if (loaded.has(id)) return;
    try {
      const mod = await loaders[id]();
      if (mod.default && mod.default.platforms) loaded.set(id, mod.default);
    } catch (e) {
      console.warn('[stages] could not load', id, e && e.message);
    }
  }));
  return STAGE_IDS.filter((id) => loaded.has(id) && ids.includes(id)).map((id) => loaded.get(id));
}
export function getStage(id) { return loaded.get(id); }
export function allStages() { return STAGE_IDS.filter((id) => loaded.has(id)).map((id) => loaded.get(id)); }
