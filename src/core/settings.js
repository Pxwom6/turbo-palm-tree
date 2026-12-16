// Persistent settings and records (localStorage, with an in-memory fallback).
const KEY = 'skybreak.v1';
const DEFAULTS = {
  music: 0.6, sfx: 0.8, shake: true, hitboxes: false,
  keys: null, tapJump: { kb1: false, kb2: false },
  rules: { stocks: 3, time: 0, hazards: true },
  cpuLevel: 4,
  records: {},      // arcade clears, per character
  stats: {},        // matches played per character
};

function store() {
  try { const s = window.localStorage; s.getItem(KEY); return s; } catch (e) { return null; }
}

export function loadSettings() {
  const s = store();
  let saved = {};
  if (s) { try { saved = JSON.parse(s.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; } }
  return { ...structuredClone(DEFAULTS), ...saved, rules: { ...DEFAULTS.rules, ...(saved.rules || {}) }, tapJump: { ...DEFAULTS.tapJump, ...(saved.tapJump || {}) } };
}

export function saveSettings(settings) {
  const s = store();
  if (!s) return;
  try { s.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* storage unavailable */ }
}
