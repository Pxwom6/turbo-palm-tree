// Shared animation library.
//
// baseAnims(rig) builds the movement/state animations every fighter needs,
// scaled to that fighter's proportions. Characters override any of them (and
// add their attack animations) in their own `anims` table.
//
// See rig.js for the pose format. Remember: keys CARRY FORWARD from the
// previous key, and the first key starts from rig.stand.

import { prepRig } from './rig.js';

export function baseAnims(rig) {
  const R = prepRig(rig);
  const st = R.stand;
  const L = R.legF.len[0] + R.legF.len[1];
  const stride = Math.max(3, Math.round(L * 0.42));
  const runStride = Math.max(4, Math.round(L * 0.62));
  const lift = Math.max(2, Math.round(L * 0.22));
  const fx = (st.legF && st.legF.to) ? st.legF.to[0] : Math.round(L * 0.25);
  const bx = (st.legB && st.legB.to) ? st.legB.to[0] : -Math.round(L * 0.25);
  const sLean = st.lean || 0;
  const sHip = st.hip || [0, 0];
  const aF = Array.isArray(st.armF) ? st.armF : [30, 60];
  const aB = Array.isArray(st.armB) ? st.armB : [-20, 70];
  const crouchY = -Math.round(L * 0.38);
  const feet = { legF: { to: [fx, 0] }, legB: { to: [bx, 0] } };

  return {
    idle: {
      loop: true, dur: 64, step: 8, keys: [
        { t: 0 },
        { t: 32, ease: 'io', hip: [sHip[0], sHip[1] - 1], armF: [aF[0] + 3, aF[1] + 4], armB: [aB[0] - 2, aB[1] + 4], head: [0, 0] },
        { t: 64, ease: 'io', hip: sHip, armF: aF, armB: aB },
      ],
    },
    walk: {
      loop: true, dur: 40, step: 5, keys: [
        { t: 0, lean: sLean + 3, legF: { to: [stride, 0] }, legB: { to: [-stride, 0] }, armF: [-25, 35], armB: [30, 40], hip: [0, sHip[1] - 1] },
        { t: 10, legF: { to: [0, 0] }, legB: { to: [0, lift] }, armF: [0, 30], armB: [5, 35], hip: [0, sHip[1]] },
        { t: 20, legF: { to: [-stride, 0] }, legB: { to: [stride, 0] }, armF: [30, 40], armB: [-25, 35], hip: [0, sHip[1] - 1] },
        { t: 30, legF: { to: [0, lift] }, legB: { to: [0, 0] }, armF: [5, 35], armB: [0, 30], hip: [0, sHip[1]] },
      ],
    },
    run: {
      loop: true, dur: 24, step: 3, keys: [
        { t: 0, lean: sLean + 16, legF: { to: [runStride, 1] }, legB: { to: [-runStride, lift] }, armF: [-55, 80], armB: [50, 85], hip: [1, sHip[1] - 2] },
        { t: 6, legF: { to: [0, 0] }, legB: { to: [-2, lift + 3] }, armF: [-10, 80], armB: [10, 85], hip: [1, sHip[1]] },
        { t: 12, legF: { to: [-runStride, lift] }, legB: { to: [runStride, 1] }, armF: [50, 85], armB: [-55, 80], hip: [1, sHip[1] - 2] },
        { t: 18, legF: { to: [-2, lift + 3] }, legB: { to: [0, 0] }, armF: [10, 85], armB: [-10, 80], hip: [1, sHip[1]] },
      ],
    },
    // Quick pivot/skid when reversing a run.
    skid: {
      dur: 10, keys: [
        { t: 0, lean: -14, hip: [-2, -2], legF: { to: [stride + 2, 0] }, legB: { to: [-2, 0] }, armF: [60, 30], armB: [40, 40] },
        { t: 10, ease: 'out', lean: -6, hip: [-1, -1] },
      ],
    },
    crouch: {
      dur: 6, keys: [
        { t: 0, ...feet },
        { t: 6, ease: 'out', hip: [0, crouchY], lean: sLean + 14, armF: [40, 95], armB: [10, 100], head: [1, -1] },
      ],
    },
    jumpsquat: {
      dur: 4, keys: [
        { t: 0, ...feet },
        { t: 4, ease: 'out', hip: [0, Math.round(crouchY * 0.7)], lean: sLean + 10, armF: [-30, 40], armB: [-45, 40] },
      ],
    },
    jump: {
      loop: true, dur: 16, step: 8, keys: [
        { t: 0, hip: [0, 1], lean: sLean + 4, legF: [55, -95], legB: [-5, -55], armF: [150, 20], armB: [-60, 50] },
        { t: 8, legF: [50, -90], legB: [-8, -50], armF: [145, 22] },
        { t: 16, legF: [55, -95], legB: [-5, -55], armF: [150, 20] },
      ],
    },
    fall: {
      loop: true, dur: 16, step: 8, keys: [
        { t: 0, hip: [0, 1], lean: sLean - 2, legF: [25, -35], legB: [-20, -25], armF: [125, 30], armB: [-110, -30] },
        { t: 8, legF: [22, -30], legB: [-23, -30], armF: [132, 28], armB: [-118, -28] },
        { t: 16, legF: [25, -35], legB: [-20, -25], armF: [125, 30], armB: [-110, -30] },
      ],
    },
    // Double jump: a tight forward flip.
    djump: {
      dur: 20, keys: [
        { t: 0, hip: [0, 1], lean: sLean + 10, legF: [80, -120], legB: [60, -110], armF: [60, 90], armB: [40, 90], rot: 0 },
        { t: 16, rot: 360 },
        { t: 20, rot: 360, legF: [55, -95], legB: [-5, -55], armF: [150, 20], armB: [-60, 50] },
      ],
    },
    land: {
      dur: 8, keys: [
        { t: 0, hip: [0, Math.round(crouchY * 0.8)], lean: sLean + 12, ...feet, armF: [-30, 30], armB: [-50, 30], sx: 1.08, sy: 0.92 },
        { t: 8, ease: 'out', hip: sHip, lean: sLean, armF: aF, armB: aB, sx: 1, sy: 1 },
      ],
    },
    hurt: {
      dur: 12, keys: [
        { t: 0, headFrame: 'hurt', lean: -22, hip: [-2, -1], head: [-1, 0], armF: [70, 40], armB: [-80, -30], legF: { to: [fx + 1, 0] }, legB: { to: [bx - 2, 0] } },
        { t: 12, ease: 'out', lean: -12, hip: [-1, -1] },
      ],
    },
    hurt2: {
      dur: 12, keys: [
        { t: 0, headFrame: 'hurt', lean: 24, hip: [1, -3], head: [1, -1], armF: [10, 20], armB: [-30, 20], ...feet },
        { t: 12, ease: 'out', lean: 14, hip: [0, -2] },
      ],
    },
    // Launched through the air: reeling backward spin.
    tumble: {
      loop: true, dur: 36, step: 3, keys: [
        { t: 0, headFrame: 'hurt', hip: [0, 1], lean: -10, legF: [50, -60], legB: [-30, -40], armF: [140, 20], armB: [-130, -20], rot: 0 },
        { t: 36, rot: -360 },
      ],
    },
    shield: {
      dur: 4, keys: [
        { t: 0, ...feet },
        { t: 4, ease: 'out', hip: [0, Math.round(crouchY * 0.45)], lean: sLean + 6, armF: [75, 100], armB: [55, 110], head: [0, -1] },
      ],
    },
    roll: {
      dur: 24, keys: [
        { t: 0, hip: [0, crouchY], lean: 20, legF: [85, -125], legB: [70, -120], armF: [60, 100], armB: [50, 100], rot: 0, pivot: [0, Math.round(R.hipH * 0.7)] },
        { t: 18, rot: 360 },
        { t: 24, rot: 360, hip: [0, Math.round(crouchY * 0.5)], ...feet, lean: sLean + 8 },
      ],
    },
    spotdodge: {
      dur: 22, keys: [
        { t: 0, ...feet },
        { t: 4, ease: 'out', lean: -26, hip: [-3, -2], armF: [-40, 30], armB: [-70, 20], head: [-1, 0] },
        { t: 16, lean: -24 },
        { t: 22, ease: 'io', lean: sLean, hip: sHip, armF: aF, armB: aB, head: [0, 0] },
      ],
    },
    airdodge: {
      dur: 26, keys: [
        { t: 0, hip: [0, 1], lean: 18, legF: [75, -110], legB: [55, -100], armF: [70, 110], armB: [50, 110] },
        { t: 20, lean: 22 },
        { t: 26, ease: 'out', lean: sLean, legF: [25, -35], legB: [-20, -25], armF: [125, 30], armB: [-110, -30] },
      ],
    },
    // Hanging from a ledge. The engine aligns the handF joint with the ledge corner.
    ledge: {
      loop: true, dur: 48, step: 12, keys: [
        { t: 0, lean: 4, hip: [0, 0], armF: [172, 6], armB: [166, 8], legF: [14, -22], legB: [-6, -14], head: [0, -1] },
        { t: 24, ease: 'io', legF: [8, -16], legB: [-12, -10] },
        { t: 48, ease: 'io', legF: [14, -22], legB: [-6, -14] },
      ],
    },
    // First half: pulling up from the hang. Second half: rising on the stage.
    ledgeup: {
      dur: 24, keys: [
        { t: 0, lean: 4, armF: [172, 6], armB: [166, 8], legF: [14, -22], legB: [-6, -14] },
        { t: 11, ease: 'in', lean: 20, armF: [120, 60], armB: [110, 60], legF: [70, -100], legB: [30, -60] },
        { t: 12, ease: 'step', hip: [0, crouchY], lean: 24, ...feet, armF: [20, 40], armB: [0, 40] },
        { t: 24, ease: 'out', hip: sHip, lean: sLean, armF: aF, armB: aB },
      ],
    },
    grab: {
      dur: 30, keys: [
        { t: 0, ...feet },
        { t: 6, ease: 'in', lean: sLean + 16, hip: [2, -2], armF: [92, 6], armB: [80, 12], legF: { to: [fx + 3, 0] } },
        { t: 10, lean: sLean + 18 },
        { t: 30, ease: 'io', lean: sLean, hip: sHip, armF: aF, armB: aB, ...feet },
      ],
    },
    grabhold: {
      loop: true, dur: 24, step: 12, keys: [
        { t: 0, lean: sLean + 8, hip: [1, -1], armF: [88, 8], armB: [76, 14], ...feet },
        { t: 12, armF: [86, 10], armB: [74, 16] },
        { t: 24, armF: [88, 8], armB: [76, 14] },
      ],
    },
    grabbed: {
      loop: true, dur: 16, step: 8, keys: [
        { t: 0, headFrame: 'hurt', lean: -10, hip: [0, 1], armF: [30, 20], armB: [-40, 10], legF: [18, -30], legB: [-12, -22] },
        { t: 8, legF: [10, -20], legB: [-18, -30] },
        { t: 16, legF: [18, -30], legB: [-12, -22] },
      ],
    },
    throwf: {
      dur: 28, keys: [
        { t: 0, lean: sLean - 10, hip: [-2, -1], armF: [70, 60], armB: [60, 60], ...feet },
        { t: 8, ease: 'in', lean: sLean + 26, hip: [3, -2], armF: [100, 4], armB: [90, 8], legF: { to: [fx + 4, 0] } },
        { t: 16, lean: sLean + 22 },
        { t: 28, ease: 'io', lean: sLean, hip: sHip, armF: aF, armB: aB, ...feet },
      ],
    },
    throwb: {
      dur: 30, keys: [
        { t: 0, lean: sLean + 10, hip: [1, -1], armF: [88, 8], armB: [76, 14], ...feet },
        { t: 10, ease: 'in', lean: -30, hip: [-3, -2], armF: [200, 10], armB: [190, 10] },
        { t: 18, lean: -26 },
        { t: 30, ease: 'io', lean: sLean, hip: sHip, armF: aF, armB: aB },
      ],
    },
    throwu: {
      dur: 28, keys: [
        { t: 0, lean: sLean + 8, hip: [0, -4], armF: [70, 40], armB: [60, 40], ...feet },
        { t: 8, ease: 'in', lean: -4, hip: [0, 1], armF: [176, 4], armB: [170, 6] },
        { t: 16, lean: -4 },
        { t: 28, ease: 'io', lean: sLean, hip: sHip, armF: aF, armB: aB },
      ],
    },
    throwd: {
      dur: 28, keys: [
        { t: 0, lean: -6, hip: [0, 1], armF: [150, 20], armB: [140, 20], ...feet },
        { t: 8, ease: 'in', lean: sLean + 34, hip: [2, crouchY], armF: [40, 10], armB: [30, 12] },
        { t: 16, lean: sLean + 30 },
        { t: 28, ease: 'io', lean: sLean, hip: sHip, armF: aF, armB: aB },
      ],
    },
    helpless: {
      loop: true, dur: 16, step: 8, keys: [
        { t: 0, headFrame: 'hurt', hip: [0, 1], lean: 8, legF: [15, -20], legB: [-15, -20], armF: [150, -20], armB: [-150, 20] },
        { t: 8, armF: [158, -24], armB: [-158, 24] },
        { t: 16, armF: [150, -20], armB: [-150, 20] },
      ],
    },
    dizzy: {
      loop: true, dur: 48, step: 6, keys: [
        { t: 0, headFrame: 'hurt', lean: -12, hip: [-1, -3], armF: [10, 10], armB: [-10, 10], head: [-1, -1], ...feet },
        { t: 24, ease: 'io', lean: 14, hip: [1, -3], head: [1, -1] },
        { t: 48, ease: 'io', lean: -12, hip: [-1, -3], head: [-1, -1] },
      ],
    },
    win: {
      loop: true, dur: 40, step: 5, keys: [
        { t: 0, headFrame: 'atk', lean: -4, armF: [165, 15], armB: [-30, 60], hip: [0, 0], ...feet },
        { t: 20, ease: 'io', armF: [178, 5], hip: [0, 1] },
        { t: 40, ease: 'io', armF: [165, 15], hip: [0, 0] },
      ],
    },
    lose: {
      loop: true, dur: 36, step: 6, keys: [
        { t: 0, lean: 6, armF: [70, 70], armB: [55, 80], head: [0, -1], ...feet },
        { t: 18, ease: 'io', armF: [62, 92], armB: [48, 100] },
        { t: 36, ease: 'io', armF: [70, 70], armB: [55, 80] },
      ],
    },
    taunt: {
      dur: 60, keys: [
        { t: 0, ...feet },
        { t: 10, ease: 'out', headFrame: 'atk', lean: -6, armF: [170, 10], armB: [-40, 80] },
        { t: 44, armF: [176, 4] },
        { t: 60, ease: 'io', headFrame: 'idle', lean: sLean, armF: aF, armB: aB },
      ],
    },
    entrance: {
      dur: 40, keys: [
        { t: 0, hip: [0, crouchY], lean: 20, ...feet, armF: [-20, 30], armB: [-40, 30], sx: 1.1, sy: 0.9 },
        { t: 14, ease: 'out', sx: 1, sy: 1 },
        { t: 40, ease: 'io', hip: sHip, lean: sLean, armF: aF, armB: aB },
      ],
    },
  };
}

// The animation names the engine expects every fighter to have.
export const BASE_ANIM_NAMES = [
  'idle', 'walk', 'run', 'skid', 'crouch', 'jumpsquat', 'jump', 'fall', 'djump', 'land',
  'hurt', 'hurt2', 'tumble', 'shield', 'roll', 'spotdodge', 'airdodge', 'ledge', 'ledgeup',
  'grab', 'grabhold', 'grabbed', 'throwf', 'throwb', 'throwu', 'throwd', 'helpless', 'dizzy',
  'win', 'lose', 'taunt', 'entrance',
];
