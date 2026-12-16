// Input: keyboards (two layouts) and gamepads → per-device game input and
// edge-triggered menu input.

import { blankInput } from '../engine/constants.js';
import { TouchPad } from './touch.js';

export const ACTIONS = ['left', 'right', 'up', 'down', 'attack', 'special', 'strong', 'jump', 'shield', 'grab', 'taunt'];

export const DEFAULT_KEYS = {
  kb1: {
    left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
    attack: ['KeyJ', 'KeyF'], special: ['KeyK', 'KeyG'], strong: ['KeyL', 'KeyH'],
    jump: ['Space'], shield: ['ShiftLeft', 'KeyT'], grab: ['KeyU', 'KeyY'], taunt: ['Digit1'],
  },
  kb2: {
    left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
    attack: ['Numpad1', 'Comma'], special: ['Numpad2', 'Period'], strong: ['Numpad3', 'Slash'],
    jump: ['Numpad0', 'ShiftRight'], shield: ['Numpad4', 'KeyM'], grab: ['Numpad5', 'KeyN'], taunt: ['Numpad9'],
  },
};

export const DEVICE_NAMES = { touch: 'TOUCH', kb1: 'KEYS WASD', kb2: 'KEYS ARROWS', pad0: 'GAMEPAD 1', pad1: 'GAMEPAD 2', pad2: 'GAMEPAD 3', pad3: 'GAMEPAD 4' };

// Pretty names for key codes in menus.
export function keyName(code) {
  if (!code) return '-';
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'NUM ').replace(/^Arrow/, '')
    .replace('ShiftLeft', 'L-SHIFT').replace('ShiftRight', 'R-SHIFT').replace('ControlLeft', 'L-CTRL').replace('ControlRight', 'R-CTRL')
    .replace('Comma', ',').replace('Period', '.').replace('Slash', '/').replace('Semicolon', ';').toUpperCase();
}

const MENU_KEYS = ['up', 'down', 'left', 'right', 'ok', 'back', 'start', 'alt', 'alt2'];
const blankMenu = () => ({ up: false, down: false, left: false, right: false, ok: false, back: false, start: false, alt: false, alt2: false });

class Device {
  constructor(id) {
    this.id = id;
    this.game = blankInput();
    this.raw = blankMenu();     // held menu-ish state
    this.menu = blankMenu();    // edge + auto-repeat
    this.rep = {};
    this.connected = id.startsWith('kb');
    this.any = false;           // any button pressed this frame (edge)
    this.prevAny = false;
  }
  setRaw(raw) {
    let any = false;
    for (const k of MENU_KEYS) {
      const held = !!raw[k];
      const was = !!this.raw[k];
      let fire = held && !was;
      if (k === 'up' || k === 'down' || k === 'left' || k === 'right') {
        // auto-repeat for navigation
        if (held) {
          this.rep[k] = (this.rep[k] || 0) + 1;
          if (this.rep[k] > 22 && (this.rep[k] - 22) % 6 === 0) fire = true;
        } else this.rep[k] = 0;
      }
      this.menu[k] = fire;
      if (held && !was && (k === 'ok' || k === 'start' || k === 'back' || k === 'alt' || k === 'alt2')) any = true;
      this.raw[k] = held;
    }
    this.any = any;
  }
}

export class Input {
  constructor(settings) {
    this.settings = settings;
    this.keys = new Set();
    this.latch = new Set();         // keys pressed since the last poll (so a quick tap is never missed)
    this.devices = {};
    for (const id of ['kb1', 'kb2', 'pad0', 'pad1', 'pad2', 'pad3', 'touch']) this.devices[id] = new Device(id);
    this.devices.touch.connected = false;
    this.touch = new TouchPad();
    this.lastKey = null;          // most recent keydown code (for rebinding)
    this.capture = null;          // callback(code) for rebinding
    this.anyPressed = false;
    this.escape = false; this.prevEscape = false; this.enter = false; this.prevEnter = false;
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (this.capture) { const cb = this.capture; this.capture = null; cb(e.code); e.preventDefault(); return; }
        this.keys.add(e.code); this.latch.add(e.code); this.lastKey = e.code;
        if (e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Numpad') || e.code === 'Slash' || e.code === 'Backspace') e.preventDefault();
      });
      window.addEventListener('keyup', (e) => this.keys.delete(e.code));
      window.addEventListener('blur', () => { this.keys.clear(); this.latch.clear(); });
    }
  }

  bindings(id) { return (this.settings.keys && this.settings.keys[id]) || DEFAULT_KEYS[id]; }
  isDown(c) { return this.keys.has(c) || this.latch.has(c); }
  down(list) { for (const c of list || []) if (this.isDown(c)) return true; return false; }

  // Simulate keys (tests / touch).
  press(code) { this.keys.add(code); this.latch.add(code); }
  release(code) { this.keys.delete(code); }

  poll() {
    let anyPressed = false;
    for (const id of ['kb1', 'kb2']) {
      const b = this.bindings(id), d = this.devices[id];
      const g = blankInput();
      const l = this.down(b.left), r = this.down(b.right), u = this.down(b.up), dn = this.down(b.down);
      g.x = (r ? 1 : 0) - (l ? 1 : 0); g.y = (dn ? 1 : 0) - (u ? 1 : 0);
      for (const a of ['attack', 'special', 'strong', 'jump', 'shield', 'grab', 'taunt']) g[a] = this.down(b[a]);
      if (this.settings.tapJump && this.settings.tapJump[id] && u) g.jump = true;
      d.game = g;
      d.setRaw({
        up: u, down: dn, left: l, right: r,
        ok: g.attack || g.jump || (id === 'kb1' && this.isDown('Enter')) || (id === 'kb2' && this.isDown('NumpadEnter')),
        back: g.special || (id === 'kb1' && (this.isDown('Escape') || this.isDown('Backspace'))),
        start: id === 'kb1' ? this.isDown('Enter') : this.isDown('NumpadEnter'),
        alt: g.strong, alt2: g.shield,
      });
      anyPressed = anyPressed || d.any;
    }
    // getGamepads() throws in frames where the gamepad permission is denied.
    let pads = [];
    if (!this.noPads) { try { pads = (typeof navigator !== 'undefined' && navigator.getGamepads) ? navigator.getGamepads() || [] : []; } catch (e) { this.noPads = true; pads = []; } }
    for (let i = 0; i < 4; i++) {
      const d = this.devices['pad' + i], p = pads[i];
      if (!p || !p.connected) { d.connected = false; d.game = blankInput(); d.setRaw({}); continue; }
      d.connected = true;
      const B = (n) => !!(p.buttons[n] && (p.buttons[n].pressed || p.buttons[n].value > 0.4));
      const dz = (v) => (Math.abs(v) < 0.28 ? 0 : v);
      const g = blankInput();
      let x = dz(p.axes[0] || 0), y = dz(p.axes[1] || 0);
      if (B(14)) x = -1; if (B(15)) x = 1; if (B(12)) y = -1; if (B(13)) y = 1;
      g.x = Math.abs(x) > 0.75 ? Math.sign(x) : x; g.y = Math.abs(y) > 0.75 ? Math.sign(y) : y;
      g.attack = B(0); g.special = B(1); g.jump = B(2) || B(3);
      g.shield = B(5) || B(6); g.grab = B(4) || B(7); g.taunt = B(8);
      // Right stick: strong attack in that direction.
      const rx = dz(p.axes[2] || 0), ry = dz(p.axes[3] || 0);
      if (Math.hypot(rx, ry) > 0.6) {
        g.strong = true;
        if (Math.abs(rx) > Math.abs(ry)) { g.x = Math.sign(rx); g.y = 0; } else { g.y = Math.sign(ry); g.x = 0; }
      }
      d.game = g;
      d.setRaw({ up: y < -0.5, down: y > 0.5, left: x < -0.5, right: x > 0.5, ok: B(0), back: B(1), start: B(9), alt: B(2), alt2: B(3) });
      anyPressed = anyPressed || d.any;
    }
    // On-screen touch controls
    const t = this.touch, td = this.devices.touch;
    if (t && t.active) {
      td.connected = true;
      const s = t.state, g = blankInput();
      g.x = s.x; g.y = s.y;
      for (const a of ['attack', 'special', 'strong', 'jump', 'shield', 'grab']) g[a] = s[a];
      td.game = g;
      td.setRaw({ up: s.y < -0.5, down: s.y > 0.5, left: s.x < -0.5, right: s.x > 0.5, ok: s.attack || s.jump, back: s.special, start: s.start, alt: s.strong, alt2: s.shield });
      anyPressed = anyPressed || td.any;
    }
    this.anyPressed = anyPressed;
    this.prevEscape = this.escape; this.escape = this.isDown('Escape');
    this.latch.clear();
  }

  // Merged menu input from every device (or a subset).
  menu(ids) {
    const out = blankMenu();
    for (const id of ids || Object.keys(this.devices)) {
      const m = this.devices[id].menu;
      for (const k of MENU_KEYS) out[k] = out[k] || m[k];
    }
    return out;
  }
  connectedDevices() { return Object.values(this.devices).filter((d) => d.connected).map((d) => d.id); }
  game(id) { return this.devices[id] ? this.devices[id].game : blankInput(); }
}
