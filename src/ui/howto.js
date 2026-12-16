// HOW TO PLAY: controls, rules, attacks, defence and a page per fighter.

import {
  UI, VW, VH, drawText, panel, backdrop, header, footer, hintKeys, drawFighter, drawPortrait,
  drawWrapped, wrapIdx, clamp, textWidth,
} from './widgets.js';
import { DEFAULT_KEYS, keyName } from '../core/input.js';
import { MOVELISTS } from '../chars/movelists.js';
import { logical } from './app.js';

const SECTIONS = ['CONTROLS', 'THE BASICS', 'ATTACKING', 'DEFENDING', 'FIGHTERS'];

const BASICS = [
  ['DAMAGE', 'Every hit raises your damage %. The higher it climbs, the further you fly.'],
  ['KNOCK-OUTS', 'Get launched past the edge of the screen and you lose a stock. Last fighter standing wins.'],
  ['RECOVERING', 'Knocked off the stage? Use your jumps and UP+SPECIAL to get back. Grab the ledge to hang on safely.'],
  ['LEDGES', 'From the ledge: UP or JUMP to climb, ATTACK to climb with a swipe, SHIELD to roll in, DOWN to let go.'],
  ['INFLUENCE', 'While flying, hold a direction to bend your launch angle and survive longer.'],
  ['PLATFORMS', 'Thin platforms can be jumped through from below. Hold DOWN on one to drop through.'],
];
const ATTACKS = [
  ['ATTACK', 'Jab. Press again to continue the combo.'],
  ['DIRECTION+ATTACK', 'Tilts: quick pokes forward, up and down. Running + ATTACK is a dash attack.'],
  ['STRONG / RIGHT STICK', 'Strong attacks in any direction. Hold the button to charge for more power.'],
  ['ATTACK IN THE AIR', 'Aerials: neutral, forward, back, up and down. Some spike foes downward!'],
  ['SPECIAL', 'Four specials per fighter (neutral, side, up, down). Each fighter also has a unique mechanic.'],
  ['GRAB', 'Grab through shields, then press a direction to throw. ATTACK to pummel.'],
  ['TAUNT', 'Show off. No gameplay effect... usually.'],
];
const DEFENCE = [
  ['SHIELD', 'Hold SHIELD to block. It shrinks as it takes hits; break it and you are stunned.'],
  ['PERFECT SHIELD', 'Raise your shield right as a hit lands to parry it and stun the attacker.'],
  ['ROLL / DODGE', 'Shield + LEFT/RIGHT rolls, shield + DOWN spot-dodges. Both are briefly invincible.'],
  ['AIR DODGE', 'SHIELD in the air dodges once per airtime. Hold a direction to dash that way.'],
  ['FAST FALL', 'Tap DOWN while falling to drop faster.'],
  ['TECH', 'Grabs beat shields, attacks beat grabs, shields beat attacks.'],
];

export class HowToScene {
  constructor(app) {
    this.app = app; this.t = 0; this.sec = 0; this.page = 0;
    this.roster = app.game.roster;
  }
  enter(game) { game.audio.music('menu'); }
  update(game) {
    this.t++;
    const m = game.input.menu();
    if (m.up) { this.sec = wrapIdx(this.sec - 1, SECTIONS.length); this.page = 0; this.t = 0; game.audio.sfx('move'); }
    if (m.down) { this.sec = wrapIdx(this.sec + 1, SECTIONS.length); this.page = 0; this.t = 0; game.audio.sfx('move'); }
    if (SECTIONS[this.sec] === 'FIGHTERS') {
      const n = this.roster.length;
      if (m.left || game.clicked(150, 300, 30, 20)) { this.page = wrapIdx(this.page - 1, n); this.t = 0; game.audio.sfx('move'); }
      if (m.right || m.ok || game.clicked(600, 300, 30, 20)) { this.page = wrapIdx(this.page + 1, n); this.t = 0; game.audio.sfx('move'); }
    }
    SECTIONS.forEach((s, i) => { if (game.clicked(12, 40 + i * 24, 124, 20)) { this.sec = i; this.page = 0; this.t = 0; game.audio.sfx('move'); } });
    if (m.back || (game.input.escape && !game.input.prevEscape) || game.clicked(4, 2, 60, 20)) { game.audio.sfx('back'); this.app.go('menu', { sel: 'howto' }); }
  }
  draw(game) {
    const ctx = logical(game);
    backdrop(ctx, this.t + this.sec * 100);
    header(ctx, 'HOW TO PLAY', SECTIONS[this.sec]);
    drawText(ctx, '\x01', 70, 9, { color: UI.dim });
    SECTIONS.forEach((s, i) => {
      const sel = i === this.sec;
      panel(ctx, 12, 40 + i * 24, 124, 18, { border: sel ? UI.gold : UI.line, fill: sel ? '#2a2a46' : UI.panel, shadow: false });
      drawText(ctx, s, 20, 45 + i * 24, { color: sel ? UI.gold : UI.soft });
    });
    const x = 150, y = 34, w = 478, h = 290;
    panel(ctx, x, y, w, h, {});
    const sec = SECTIONS[this.sec];
    if (sec === 'CONTROLS') this.drawControls(ctx, game, x, y, w);
    else if (sec === 'THE BASICS') this.drawList(ctx, BASICS, x, y, w);
    else if (sec === 'ATTACKING') this.drawList(ctx, ATTACKS, x, y, w);
    else if (sec === 'DEFENDING') this.drawList(ctx, DEFENCE, x, y, w);
    else this.drawFighterPage(ctx, game, x, y, w, h);
    const hk = hintKeys(game, this.app.lastDevice);
    footer(ctx, sec === 'FIGHTERS' ? [['\x03\x04', 'SECTION'], ['\x01\x02', 'FIGHTER'], [hk.back, 'BACK']] : [['\x03\x04', 'SECTION'], [hk.back, 'BACK']]);
  }
  drawList(ctx, rows, x, y, w) {
    let yy = y + 12;
    for (const [k, v] of rows) {
      drawText(ctx, k, x + 12, yy, { color: UI.gold });
      yy += 11;
      yy += drawWrapped(ctx, v, x + 22, yy, w - 40, { color: UI.soft, lh: 10 }) + 9;
    }
  }
  drawControls(ctx, game, x, y, w) {
    const s = game.settings;
    const k1 = (s.keys && s.keys.kb1) || DEFAULT_KEYS.kb1, k2 = (s.keys && s.keys.kb2) || DEFAULT_KEYS.kb2;
    const pad = { move: 'L-STICK / D-PAD', attack: 'A', special: 'B', strong: 'R-STICK', jump: 'X / Y', shield: 'RB / LT', grab: 'LB / RT', taunt: 'SELECT', pause: 'START' };
    const cols = [x + 12, x + 130, x + 250, x + 370];
    drawText(ctx, 'ACTION', cols[0], y + 12, { color: UI.dim });
    drawText(ctx, 'KEYS WASD', cols[1], y + 12, { color: '#ff4d5a' });
    drawText(ctx, 'KEYS ARROWS', cols[2], y + 12, { color: '#4d9bff' });
    drawText(ctx, 'GAMEPAD', cols[3], y + 12, { color: '#4ee07a' });
    const keys = (b, a) => (b[a] || []).map(keyName).join(' / ');
    const rows = [
      ['MOVE', [b => [b.up, b.left, b.down, b.right].map((l) => keyName(l[0])).join(' '), 'move']],
      ['ATTACK', 'attack'], ['SPECIAL', 'special'], ['STRONG', 'strong'], ['JUMP', 'jump'],
      ['SHIELD / DODGE', 'shield'], ['GRAB', 'grab'], ['TAUNT', 'taunt'], ['PAUSE', null],
    ];
    rows.forEach(([label, a], i) => {
      const yy = y + 30 + i * 18;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0)'; ctx.fillRect(x + 6, yy - 4, w - 12, 16);
      drawText(ctx, label, cols[0], yy, { color: '#ffffff' });
      if (Array.isArray(a)) {
        drawText(ctx, a[0](k1), cols[1], yy, { color: UI.soft }); drawText(ctx, a[0](k2), cols[2], yy, { color: UI.soft }); drawText(ctx, pad.move, cols[3], yy, { color: UI.soft });
      } else if (a) {
        drawText(ctx, keys(k1, a), cols[1], yy, { color: UI.soft }); drawText(ctx, keys(k2, a), cols[2], yy, { color: UI.soft }); drawText(ctx, pad[a], cols[3], yy, { color: UI.soft });
      } else {
        drawText(ctx, 'ENTER / ESC', cols[1], yy, { color: UI.soft }); drawText(ctx, 'NUM ENTER', cols[2], yy, { color: UI.soft }); drawText(ctx, pad.pause, cols[3], yy, { color: UI.soft });
      }
    });
    drawWrapped(ctx, 'Two players can share one keyboard. Up to four gamepads are supported; press A on a pad at character select to join. Keys can be changed in OPTIONS.', x + 12, y + 206, w - 24, { color: UI.dim, lh: 10 });
    drawWrapped(ctx, 'Menus also work with the mouse.', x + 12, y + 238, w - 24, { color: UI.dim });
  }
  drawFighterPage(ctx, game, x, y, w, h) {
    const ch = this.roster[this.page];
    if (!ch) return;
    const ml = MOVELISTS[ch.id] || {};
    drawPortrait(ctx, ch, 0, x + 12, y + 12, 48);
    drawText(ctx, ch.name.toUpperCase(), x + 70, y + 14, { scale: 2, color: '#ffffff', shadow: '#0b0b14' });
    drawText(ctx, (ch.title || '').toUpperCase(), x + 70, y + 34, { color: UI.gold });
    drawText(ctx, (this.page + 1) + ' / ' + this.roster.length, x + w - 10, y + 12, { align: 'right', color: UI.dim });
    let yy = y + 50;
    drawWrapped(ctx, ml.style || ch.blurb || '', x + 70, yy, w - 200, { color: UI.soft });
    // stat bars
    const st = ch.stats;
    const bars = [
      ['WEIGHT', clamp((st.weight - 70) / 65, 0.05, 1)],
      ['SPEED', clamp((st.runSpeed - 1.8) / 1.9, 0.05, 1)],
      ['AIR', clamp((st.airSpeed - 1.4) / 1.3, 0.05, 1)],
      ['JUMPS', clamp((st.jumps - 1) / 4, 0.05, 1)],
    ];
    bars.forEach(([k, v], i) => {
      const bx = x + 12, by = y + 88 + i * 11;
      drawText(ctx, k, bx, by, { color: UI.dim });
      ctx.fillStyle = '#10101a'; ctx.fillRect(bx + 44, by + 1, 62, 5);
      ctx.fillStyle = UI.gold; ctx.fillRect(bx + 44, by + 1, Math.round(62 * v), 5);
    });
    // specials
    yy = y + 138;
    if (ml.mechanic) {
      drawText(ctx, 'UNIQUE MECHANIC', x + 12, yy, { color: '#7fe3ff' }); yy += 11;
      yy += drawWrapped(ctx, ml.mechanic, x + 22, yy, w - 170, { color: UI.soft, lh: 10 }) + 5;
    }
    for (const [input, name, desc] of ml.specials || []) {
      drawText(ctx, input, x + 12, yy, { color: UI.dim });
      drawText(ctx, name.toUpperCase(), x + 100, yy, { color: UI.gold });
      yy += 10;
      yy += drawWrapped(ctx, desc, x + 100, yy, w - 250, { color: UI.soft, lh: 10 }) + 3;
    }
    // animated fighter
    const anims = ['idle', 'taunt', 'fstrong', 'nspecial', 'uspecial', 'win'];
    const anim = anims[Math.floor(this.t / 90) % anims.length];
    ctx.fillStyle = '#10101c'; ctx.fillRect(x + w - 140, y + 230, 128, 2);
    drawFighter(ctx, ch, 0, ch.anims[anim] ? anim : 'idle', this.t % 90, x + w - 76, y + 230, 2);
    drawText(ctx, '\x01', x + 6, y + h - 22, { color: UI.gold }); drawText(ctx, '\x02', x + w - 12, y + h - 22, { color: UI.gold });
  }
}
