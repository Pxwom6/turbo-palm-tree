// Engine tuning constants. Speeds are px/frame, times are frames (60 per second).
export const C = {
  FPS: 60,
  BUFFER: 6,            // input buffer window
  KB_DECAY: 0.09,       // knockback speed lost per frame
  HITSTUN_MULT: 4.6,    // hitstun frames per unit of knockback
  HITSTUN_BASE: 3,
  TUMBLE_K: 2.7,        // knockback at/above this launches into tumble
  DI_MAX: 13,           // max degrees the victim can bend a launch angle
  HITLAG_BASE: 3,
  HITLAG_PER_DMG: 0.42,
  HITLAG_MAX: 16,
  SHIELD_MAX: 55,
  SHIELD_DRAIN: 0.13,
  SHIELD_REGEN: 0.07,
  SHIELD_OFF_LAG: 7,
  PARRY_WINDOW: 4,
  DIZZY_TIME: 170,
  ROLL_T: 24, ROLL_INV: [4, 15],
  SPOT_T: 22, SPOT_INV: [3, 16],
  AIRDODGE_T: 26, AIRDODGE_INV: [3, 19],
  AIRDODGE_LAND_LAG: 10,
  LEDGE_INV: 22,
  LEDGE_MAX_HANG: 300,
  LEDGE_COOLDOWN: 26,
  GRAB_HOLD: 55,
  RESPAWN_DELAY: 70,
  RESPAWN_INV: 130,
  RESPAWN_HOVER: 200,
  DROP_HOLD: 7,         // frames holding down before dropping through a platform
  COMBO_RESET: 50,
};

// Elements drive hit spark colour, sound and screen flavour.
export const ELEMENTS = ['normal', 'slash', 'fire', 'ice', 'elec', 'dark', 'light', 'plant', 'water', 'wind', 'stone'];

export function blankInput() {
  return { x: 0, y: 0, attack: false, special: false, strong: false, jump: false, shield: false, grab: false, taunt: false };
}
