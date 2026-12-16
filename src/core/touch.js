// On-screen controls for touch devices: a floating stick on the left half and
// six buttons on the right. Feeds the 'touch' input device. Only created when
// the page is first touched, so desktop players never see it.

const BUTTONS = [
  { id: 'attack', label: 'A', x: 0.80, y: 0.70, r: 0.060, color: '#ff4d5a' },
  { id: 'special', label: 'B', x: 0.92, y: 0.58, r: 0.060, color: '#4d9bff' },
  { id: 'jump', label: 'J', x: 0.92, y: 0.82, r: 0.060, color: '#4ee07a' },
  { id: 'strong', label: 'S', x: 0.68, y: 0.80, r: 0.050, color: '#ffd23f' },
  { id: 'shield', label: 'SH', x: 0.80, y: 0.46, r: 0.048, color: '#c58bff' },
  { id: 'grab', label: 'G', x: 0.68, y: 0.58, r: 0.044, color: '#7fe3ff' },
];

export class TouchPad {
  constructor() {
    this.state = { x: 0, y: 0, attack: false, special: false, strong: false, jump: false, shield: false, grab: false, taunt: false, start: false };
    this.active = false;
    this.stick = null; // { id, ox, oy }
    this.btnTouch = new Map(); // touch id -> button id
    this.root = null;
    if (typeof window === 'undefined') return;
    const first = () => { window.removeEventListener('touchstart', first); this.build(); };
    window.addEventListener('touchstart', first, { passive: true });
  }
  build() {
    this.active = true;
    const root = document.createElement('div');
    root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:10;touch-action:none;user-select:none;-webkit-user-select:none;';
    const zone = document.createElement('div'); // left stick zone
    zone.style.cssText = 'position:absolute;left:0;top:25%;width:45%;height:75%;pointer-events:auto;touch-action:none;';
    root.appendChild(zone);
    this.knob = document.createElement('div');
    this.knob.style.cssText = 'position:absolute;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;border:3px solid rgba(255,255,255,.5);background:rgba(20,20,40,.35);display:none;';
    this.nub = document.createElement('div');
    this.nub.style.cssText = 'position:absolute;left:16px;top:16px;width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,.6);';
    this.knob.appendChild(this.nub); root.appendChild(this.knob);
    this.btnEls = {};
    for (const b of BUTTONS) {
      const el = document.createElement('div');
      el.textContent = b.label;
      el.style.cssText = `position:absolute;left:calc(${b.x * 100}% - ${b.r * 100}vmin);top:calc(${b.y * 100}% - ${b.r * 100}vmin);width:${b.r * 200}vmin;height:${b.r * 200}vmin;border-radius:50%;border:3px solid ${b.color};color:#fff;font:bold ${b.r * 70}vmin monospace;display:flex;align-items:center;justify-content:center;background:rgba(16,16,26,.45);pointer-events:auto;touch-action:none;opacity:.8;`;
      root.appendChild(el); this.btnEls[b.id] = el;
      el.addEventListener('touchstart', (e) => { e.preventDefault(); for (const t of e.changedTouches) this.btnTouch.set(t.identifier, b.id); this.sync(); }, { passive: false });
      el.addEventListener('touchend', (e) => { e.preventDefault(); for (const t of e.changedTouches) this.btnTouch.delete(t.identifier); this.sync(); }, { passive: false });
      el.addEventListener('touchcancel', (e) => { for (const t of e.changedTouches) this.btnTouch.delete(t.identifier); this.sync(); });
    }
    const pause = document.createElement('div');
    pause.textContent = 'II';
    pause.style.cssText = 'position:absolute;right:10px;top:10px;width:40px;height:30px;border-radius:6px;border:2px solid rgba(255,255,255,.6);color:#fff;font:bold 16px monospace;display:flex;align-items:center;justify-content:center;background:rgba(16,16,26,.45);pointer-events:auto;';
    pause.addEventListener('touchstart', (e) => { e.preventDefault(); this.state.start = true; }, { passive: false });
    pause.addEventListener('touchend', (e) => { e.preventDefault(); this.state.start = false; }, { passive: false });
    root.appendChild(pause);
    zone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      this.stick = { id: t.identifier, ox: t.clientX, oy: t.clientY };
      this.knob.style.display = 'block'; this.knob.style.left = t.clientX + 'px'; this.knob.style.top = t.clientY + 'px';
      this.moveStick(t.clientX, t.clientY);
    }, { passive: false });
    const move = (e) => { for (const t of e.changedTouches) if (this.stick && t.identifier === this.stick.id) this.moveStick(t.clientX, t.clientY); };
    const end = (e) => { for (const t of e.changedTouches) if (this.stick && t.identifier === this.stick.id) { this.stick = null; this.state.x = 0; this.state.y = 0; this.knob.style.display = 'none'; } };
    zone.addEventListener('touchmove', (e) => { e.preventDefault(); move(e); }, { passive: false });
    zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);
    document.body.appendChild(root);
    this.root = root;
  }
  moveStick(x, y) {
    const R = 40;
    let dx = x - this.stick.ox, dy = y - this.stick.oy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    this.nub.style.left = 16 + dx * 0.6 + 'px'; this.nub.style.top = 16 + dy * 0.6 + 'px';
    const nx = dx / R, ny = dy / R;
    this.state.x = Math.abs(nx) < 0.25 ? 0 : Math.abs(nx) > 0.8 ? Math.sign(nx) : nx;
    this.state.y = Math.abs(ny) < 0.3 ? 0 : Math.abs(ny) > 0.8 ? Math.sign(ny) : ny;
  }
  sync() {
    const held = new Set(this.btnTouch.values());
    for (const b of BUTTONS) {
      this.state[b.id] = held.has(b.id);
      this.btnEls[b.id].style.background = held.has(b.id) ? b.color : 'rgba(16,16,26,.45)';
    }
  }
  // Hide during menus (the canvas handles taps there), show during fights.
  setVisible(v) { if (this.root) this.root.style.display = v ? 'block' : 'none'; }
}
