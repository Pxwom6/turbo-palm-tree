// Fighter: the per-character state machine and physics.
//
// WORLD SPACE: x → right, y → DOWN. A fighter's (x, y) is the centre of its
// feet. Authoring data (hitboxes, shoot offsets, `vel`) is in POSE SPACE:
// forward / up relative to the fighter and its facing.

import { C, blankInput } from './constants.js';
import { jointsAt, animDur } from '../gfx/rig.js';

const BUTTONS = ['attack', 'special', 'strong', 'jump', 'shield', 'grab', 'taunt'];
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

// States in which the fighter may start a new action.
const ACTIONABLE_GROUND = new Set(['idle', 'walk', 'run', 'crouch', 'skid']);

export class Fighter {
  constructor(world, id, opts) {
    this.world = world;
    this.id = id;
    this.char = opts.char;
    this.statMods = opts.statMods || null; // per-match stat overrides (arcade giant, handicaps)
    this.stats = { ...opts.char.stats, ...(this.statMods || {}) };
    this.pal = opts.palette || 0;
    this.team = opts.team === undefined ? id : opts.team;
    this.name = opts.name || `P${id + 1}`;
    this.cpu = opts.cpu || 0;         // 0 = human, 1..9 = CPU level
    this.slot = opts.slot === undefined ? id : opts.slot; // player colour slot
    this.stocks = opts.stocks === undefined ? 3 : opts.stocks;
    this.dmgRatio = opts.dmgRatio || 1;     // handicap: damage dealt multiplier
    this.scale = 1;
    this.tally = { kos: 0, falls: 0, sds: 0, dealt: 0, taken: 0, maxCombo: 0 };
    this.inp = blankInput(); this.prevInp = blankInput();
    this.buf = { attack: 0, special: 0, strong: 0, jump: 0, shield: 0, grab: 0, taunt: 0 };
    this.data = {};                   // free-form per-character storage
    this.reset(opts.x || 0, opts.y || 0, opts.facing || 1);
    this.state = 'entrance'; this.setAnim('entrance');
  }

  reset(x, y, facing) {
    this.stats = { ...this.char.stats, ...(this.statMods || {}) };
    this.data = {};
    this.invisible = false;
    this.x = x; this.y = y; this.px = x; this.py = y;
    this.vx = 0; this.vy = 0; this.kbx = 0; this.kby = 0;
    this.facing = facing;
    this.ground = null;
    this.state = 'air'; this.sf = 0;
    this.anim = 'fall'; this.af = 0; this.animRate = 1;
    this.pct = 0;
    this.move = null; this.mf = 0; this.charge = 0; this.chargeMult = 1; this.hitMemo = new Map();
    this.hbPrev = new Map();
    this.hitlag = 0; this.hitstun = 0; this.invuln = 0; this.intang = 0; this.armor = 0;
    this.launchK = 0;
    this.jumpsUsed = 0; this.wallJumps = 0; this.fastfall = false; this.airDodged = false;
    this.shieldHp = C.SHIELD_MAX; this.shieldStun = 0; this.shieldT = 0;
    this.grabbing = null; this.grabbedBy = null; this.grabT = 0; this.pummelCd = 0;
    this.ledge = null; this.ledgeCd = 0; this.ledgeGrabs = 0;
    this.status = {};
    this.lastHitBy = -1; this.lastHitT = 9999;
    this.combo = 0; this.comboT = 0;
    this.dropT = 0; this.downHeld = 0; this.wallDir = 0; this.landLag = 0;
    this.djumpT = 0; this.flash = 0; this.shake = 0; this.dead = false; this.respawnT = 0;
    this.heldX = 0; this.speedMul = 1; this.usedMoves = {};
    if (this.char.onSpawn) this.char.onSpawn(this, this.world);
  }

  // ---------------------------------------------------------------- helpers
  get grounded() { return !!this.ground; }
  get stickX() { return this.inp.x; }
  get stickY() { return this.inp.y; }
  get fwd() { return this.inp.x * this.facing; }       // +1 = holding forward
  get up() { return this.inp.y < -0.5; }
  get down() { return this.inp.y > 0.5; }
  get actionable() {
    return this.grounded ? ACTIONABLE_GROUND.has(this.state) : this.state === 'air';
  }
  get alive() { return !this.dead && this.stocks > 0; }
  // Can this fighter be hit / grabbed right now?
  get tangible() {
    return !this.dead && this.state !== 'respawn' && this.invuln <= 0 && this.intang <= 0;
  }
  held(btn) { return !!this.inp[btn]; }
  pressed(btn) { return this.inp[btn] && !this.prevInp[btn]; }
  consume(btn) { if (this.buf[btn] > 0) { this.buf[btn] = 0; return true; } return false; }

  setAnim(name, rate = 1) {
    if (!this.char.anims[name]) name = 'idle';
    if (this.anim !== name) { this.anim = name; this.af = 0; }
    this.animRate = rate;
  }
  setState(s) { this.state = s; this.sf = 0; }
  joints() { return jointsAt(this.char.rig, this.char.anims[this.anim] || this.char.anims.idle, this.af); }
  // World position of a named joint.
  jointPos(name) {
    const j = this.joints()[name] || [0, this.stats.h / 2];
    return [this.x + this.facing * j[0] * this.scale, this.y - j[1] * this.scale];
  }
  center() { return [this.x, this.y - this.stats.h * 0.5 * this.scale]; }
  // Pose-space velocity helpers (forward / up).
  setVel(fwd, up) {
    if (fwd !== null && fwd !== undefined) this.vx = fwd * this.facing;
    if (up !== null && up !== undefined) { this.vy = -up; if (up > 0) this.leaveGround(); }
  }
  addVel(fwd, up) { this.vx += (fwd || 0) * this.facing; if (up) { this.vy -= up; if (this.vy < 0) this.leaveGround(); } }
  leaveGround() {
    if (this.ground) { this.ground = null; }
  }
  opponents() { return this.world.fighters.filter((f) => f !== this && f.alive && f.team !== this.team); }
  nearestOpponent() {
    let best = null, bd = Infinity;
    for (const f of this.world.fighters) {
      if (f === this || !f.alive || f.team === this.team) continue;
      const d = Math.hypot(f.x - this.x, f.y - this.y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  sfx(name, vol = 1) { this.world.emit({ type: 'sfx', name, x: this.x, vol }); }
  // Spawn a visual effect. Positions are pose space offsets unless opts.world.
  fx(name, opts = {}) {
    const x = opts.world ? opts.x : this.x + this.facing * (opts.x || 0);
    const y = opts.world ? opts.y : this.y - (opts.y || 0);
    this.world.emit({ type: 'fx', name, x, y, dir: opts.dir === undefined ? this.facing : opts.dir, owner: this.id, pal: this.pal, char: this.char.id, ...opts.extra });
  }
  // Fire one of this character's projectiles. x/y = pose offset, vx/vy = forward/up speed.
  shoot(name, opts = {}) {
    return this.world.spawn(this, name, {
      x: this.x + this.facing * (opts.x || 0),
      y: this.y - (opts.y === undefined ? this.stats.h * 0.5 : opts.y),
      vx: this.facing * (opts.vx || 0),
      vy: -(opts.vy || 0),
      facing: opts.facing || this.facing,
      data: opts.data,
    });
  }
  heal(n) { this.pct = Math.max(0, this.pct - n); this.world.emit({ type: 'fx', name: 'heal', x: this.x, y: this.y - this.stats.h * 0.6, dir: 1 }); }
  applyEffect(type, dur, source) {
    if (!this.alive) return;
    if (type === 'freeze') {
      if (this.state === 'frozen') return;
      this.interrupt();
      this.setState('frozen'); this.freezeT = Math.min(170, Math.round(dur + this.pct * 0.3));
      this.sfx('freeze');
      return;
    }
    if (type === 'root') {
      if (!this.grounded) return;
      this.interrupt(); this.setState('rooted'); this.rootT = dur; this.vx = 0; this.kbx = 0; this.kby = 0;
      return;
    }
    this.status[type] = { t: dur, src: source ? source.id : -1 };
  }

  // ------------------------------------------------------------------ input
  readInput(inp) {
    this.prevInp = this.inp;
    this.inp = inp || blankInput();
    for (const b of BUTTONS) {
      if (this.inp[b] && !this.prevInp[b]) this.buf[b] = C.BUFFER;
      else if (this.buf[b] > 0) this.buf[b]--;
    }
    this.downHeld = this.down ? this.downHeld + 1 : 0;
    this.heldX = Math.abs(this.inp.x) > 0.3 && sign(this.inp.x) === sign(this.prevInp.x) ? this.heldX + 1 : 0;
  }

  // ----------------------------------------------------------------- update
  update() {
    const w = this.world;
    this.px = this.x; this.py = this.y;
    this.wallDir = 0;
    if (this.flash > 0) this.flash--;
    if (this.dead) { this.updateDead(); return; }
    if (this.hitlag > 0) { this.hitlag--; this.shake = this.hitstun > 0 ? this.hitlag : 0; return; }
    this.shake = 0;
    this.sf++;
    this.lastHitT++;
    if (this.invuln > 0) this.invuln--;
    if (this.intang > 0) this.intang--;
    if (this.ledgeCd > 0) this.ledgeCd--;
    if (this.pummelCd > 0) this.pummelCd--;
    if (this.comboT > 0 && --this.comboT === 0) this.combo = 0;
    if (this.state !== 'shield' && this.shieldHp < C.SHIELD_MAX) this.shieldHp = Math.min(C.SHIELD_MAX, this.shieldHp + C.SHIELD_REGEN);
    this.updateStatus();
    if (this.char.onUpdate) this.char.onUpdate(this, w);

    const fn = this['st_' + this.state];
    if (fn) fn.call(this);
    if (this.dead) return;
    if (this.state !== 'grabbed' && this.state !== 'ledge' && this.state !== 'respawn') this.physics();
    this.af += this.animRate;
  }

  updateStatus() {
    const s = this.status;
    this.speedMul = 1;
    for (const k in s) {
      const e = s[k];
      e.t--;
      if (k === 'burn' && e.t % 30 === 0) this.dot(1, e.src, 'flame');
      if (k === 'poison' && e.t % 40 === 0) this.dot(1, e.src, 'poison');
      if (k === 'slow') this.speedMul = 0.6;
      if (e.t <= 0) delete s[k];
    }
  }
  dot(n, src, fxName) {
    this.pct += n; this.tally.taken += n;
    const a = this.world.fighters[src];
    if (a && a !== this) { a.tally.dealt += n; this.lastHitBy = a.id; this.lastHitT = 0; }
    this.world.emit({ type: 'fx', name: fxName, x: this.x, y: this.y - this.stats.h * 0.6, dir: 1 });
  }

  // Cancel whatever the fighter is doing (called when hit / grabbed).
  interrupt() {
    if (this.move) {
      if (this.move.onInterrupt) this.move.onInterrupt(this, this.world);
      this.move = null;
    }
    this.armor = 0;
    if (this.grabbing) { const t = this.grabbing; this.grabbing = null; if (t.grabbedBy === this) t.releaseFromGrab(); }
    if (this.ledge) { this.ledge.user = null; this.ledge = null; }
    this.fastfall = false;
  }
  releaseFromGrab() {
    this.grabbedBy = null;
    if (this.state === 'grabbed') { this.setState(this.ground ? 'idle' : 'air'); this.vy = -2; this.leaveGround(); }
  }

  // ----------------------------------------------------------- ground states
  groundFriction(mult = 1) {
    const f = this.stats.friction * (this.ground ? this.ground.friction : 1) * mult;
    this.vx = approach(this.vx, 0, f);
  }

  st_entrance() {
    this.setAnim('entrance');
    if (this.sf >= animDur(this.char.anims.entrance) || this.world.frame > this.world.startDelay) { this.setState(this.ground ? 'idle' : 'air'); }
  }

  st_idle() {
    this.setAnim('idle');
    this.groundFriction();
    if (!this.ground) { this.setState('air'); return; }
    if (this.groundActions()) return;
    if (this.down) { this.setState('crouch'); return; }
    if (Math.abs(this.inp.x) > 0.25) {
      this.facing = sign(this.inp.x);
      this.setState(Math.abs(this.inp.x) >= 0.8 ? 'run' : 'walk');
    }
  }

  st_walk() {
    this.setAnim('walk', 0.8 + Math.abs(this.vx) * 0.4);
    if (this.groundActions()) return;
    const ax = this.inp.x;
    if (Math.abs(ax) <= 0.25) { this.setState('idle'); return; }
    if (this.down) { this.setState('crouch'); return; }
    this.facing = sign(ax);
    if (Math.abs(ax) >= 0.8) { this.setState('run'); return; }
    this.vx = approach(this.vx, ax * this.stats.walkSpeed * this.speedMul, this.stats.groundAccel);
  }

  st_run() {
    this.setAnim('run');
    if (this.groundActions()) return;
    const ax = this.inp.x;
    if (this.down) { this.setState('crouch'); return; }
    if (Math.abs(ax) < 0.8) {
      if (Math.abs(ax) > 0.25 && sign(ax) === this.facing) { this.setState('walk'); return; }
      this.setState(Math.abs(this.vx) > this.stats.runSpeed * 0.6 ? 'skid' : 'idle');
      return;
    }
    if (sign(ax) !== this.facing) {
      if (Math.abs(this.vx) > this.stats.runSpeed * 0.5) { this.facing = sign(ax); this.setState('skid'); this.turning = true; return; }
      this.facing = sign(ax);
    }
    const grip = this.ground ? Math.min(1, this.ground.friction + 0.35) : 1;
    this.vx = approach(this.vx, this.facing * this.stats.runSpeed * this.speedMul, this.stats.groundAccel * grip);
    if (this.sf % 9 === 1) this.world.emit({ type: 'fx', name: 'dust', x: this.x - this.facing * 4, y: this.y, dir: -this.facing });
    if (this.sf === 1) this.sfx('dash', 0.5);
  }

  st_skid() {
    this.setAnim('skid');
    this.groundFriction(1.3);
    if (this.sf === 1) this.world.emit({ type: 'fx', name: 'dust', x: this.x, y: this.y, dir: sign(this.vx) || 1 });
    if (this.groundActions()) { this.turning = false; return; }
    if (this.sf >= 10 || Math.abs(this.vx) < 0.2) {
      const t = this.turning; this.turning = false;
      this.setState(t && Math.abs(this.inp.x) >= 0.8 ? 'run' : 'idle');
    }
  }

  st_crouch() {
    this.setAnim('crouch');
    if (this.af > animDur(this.char.anims.crouch)) this.af = animDur(this.char.anims.crouch);
    this.groundFriction();
    if (this.groundActions()) return;
    // Hold down on a thin platform to drop through it.
    if (this.ground && this.ground.type === 'pass' && this.downHeld >= C.DROP_HOLD) {
      this.dropT = 14; this.ground = null; this.y += 2; this.vy = 1; this.setState('air');
      return;
    }
    if (!this.down) this.setState('idle');
  }

  st_jumpsquat() {
    this.setAnim('jumpsquat');
    this.groundFriction(0.5);
    if (this.sf >= this.stats.jumpSquat) {
      const full = this.held('jump') || this.jumpHeldByStick();
      this.vy = -(full ? this.stats.jumpSpeed : this.stats.hopSpeed);
      this.vx = clamp(this.vx, -this.stats.airSpeed * 1.25, this.stats.airSpeed * 1.25);
      if (Math.abs(this.inp.x) > 0.3) this.vx = approach(this.vx, this.inp.x * this.stats.airSpeed, this.stats.airSpeed * 0.5);
      this.leaveGround();
      this.jumpsUsed = 1;
      this.setState('air');
      this.sfx('jump');
      this.world.emit({ type: 'fx', name: 'dustLand', x: this.x, y: this.y, dir: 1 });
    }
  }
  jumpHeldByStick() { return false; }

  st_land() {
    if (this.anim !== 'land') this.setAnim('land');
    this.groundFriction();
    if (!this.ground) { this.setState('air'); return; }
    if (this.sf >= this.landLag) { this.setState('idle'); this.st_idle(); }
  }

  st_taunt() {
    this.setAnim('taunt'); this.groundFriction();
    if (this.sf >= animDur(this.char.anims.taunt)) this.setState('idle');
    else if (this.sf > 20 && (this.buf.attack || this.buf.jump || this.buf.special || this.buf.shield)) this.setState('idle');
  }

  // Shared ground action checks. Returns true if a new state began.
  groundActions() {
    if (!this.ground) return false;
    if (this.buf.grab || (this.held('shield') && this.buf.attack)) {
      this.buf.grab = 0; this.buf.attack = 0; this.faceStick(); this.startMove('grab'); return true;
    }
    if (this.buf.special) { this.buf.special = 0; this.startSpecial(); return true; }
    if (this.buf.strong) {
      this.buf.strong = 0;
      if (this.up) this.startMove('ustrong');
      else if (this.down) this.startMove('dstrong');
      else { this.faceStick(); this.startMove('fstrong'); }
      return true;
    }
    if (this.buf.attack) {
      this.buf.attack = 0;
      if (this.up) this.startMove('utilt');
      else if (this.down) this.startMove('dtilt');
      else if (this.state === 'run' && this.sf > 5 && Math.abs(this.vx) > this.stats.runSpeed * 0.6) this.startMove('dash');
      else if (Math.abs(this.inp.x) > 0.4) { this.faceStick(); this.startMove('ftilt'); }
      else this.startMove('jab');
      return true;
    }
    if (this.buf.jump) { this.buf.jump = 0; this.setState('jumpsquat'); return true; }
    if (this.held('shield') && this.shieldHp > 4) { this.buf.shield = 0; this.setState('shield'); this.shieldT = 0; return true; }
    if (this.buf.taunt && this.state === 'idle') { this.buf.taunt = 0; this.setState('taunt'); return true; }
    return false;
  }
  faceStick() { if (Math.abs(this.inp.x) > 0.3) this.facing = sign(this.inp.x); }

  startSpecial() {
    let name;
    if (this.up) name = 'uspecial';
    else if (this.down) name = 'dspecial';
    else if (Math.abs(this.inp.x) > 0.4) { this.facing = sign(this.inp.x); name = 'sspecial'; }
    else name = 'nspecial';
    this.startMove(name);
  }

  // --------------------------------------------------------------- air state
  airDrift(mult = 1) {
    const ax = this.inp.x;
    const max = this.stats.airSpeed * this.speedMul;
    if (Math.abs(ax) > 0.25) {
      // Never slow a fighter that is already moving faster than drift speed in that direction.
      if (!(sign(this.vx) === sign(ax) && Math.abs(this.vx) > max)) this.vx = approach(this.vx, ax * max, this.stats.airAccel * mult);
      else this.vx = approach(this.vx, ax * max, this.stats.airFriction);
    } else this.vx = approach(this.vx, 0, this.stats.airFriction);
  }
  gravity(mult = 1) {
    const max = this.fastfall ? this.stats.fastFallSpeed : this.stats.fallSpeed;
    if (this.vy < max) this.vy = Math.min(max, this.vy + this.stats.gravity * mult);
    else if (this.vy > max) this.vy = Math.max(max, this.vy - 0.6);
  }
  checkFastfall() {
    if (!this.fastfall && this.down && !(this.prevInp.y > 0.5) && this.vy > -1) {
      this.fastfall = true; this.vy = Math.max(this.vy, this.stats.fastFallSpeed);
      this.world.emit({ type: 'fx', name: 'spark', x: this.x, y: this.y - this.stats.h * 0.4, dir: 1 });
    }
  }

  st_air() {
    if (this.ground) { this.setState('idle'); return; }
    if (this.djumpT > 0) { this.djumpT--; this.setAnim('djump'); }
    else this.setAnim(this.vy < 0.5 ? 'jump' : 'fall');
    this.airDrift();
    this.gravity();
    this.checkFastfall();
    if (this.airActions()) return;
    this.tryLedge();
  }

  airActions() {
    if (this.buf.special) { this.buf.special = 0; this.startSpecial(); return true; }
    if (this.buf.attack || this.buf.strong) {
      this.buf.attack = 0; this.buf.strong = 0;
      let name = 'nair';
      if (this.up) name = 'uair';
      else if (this.down) name = 'dair';
      else if (this.fwd > 0.4) name = 'fair';
      else if (this.fwd < -0.4) name = 'bair';
      this.startMove(name);
      return true;
    }
    if (this.buf.jump) {
      if (this.stats.wallJump && this.touchWall && this.wallJumps < 3) {
        this.buf.jump = 0; this.wallJumps++;
        this.vy = -this.stats.jumpSpeed * 0.92; this.vx = -this.touchWall * this.stats.airSpeed * 1.3;
        this.facing = -this.touchWall; this.fastfall = false; this.djumpT = 0;
        this.sfx('jump'); this.world.emit({ type: 'fx', name: 'dust', x: this.x + this.touchWall * this.stats.w, y: this.y - 10, dir: -this.touchWall });
        return false;
      }
      if (this.jumpsUsed < this.stats.jumps) {
        this.buf.jump = 0;
        this.jumpsUsed = Math.max(1, this.jumpsUsed) + 1;
        this.vy = -this.stats.djumpSpeed;
        if (Math.abs(this.inp.x) > 0.3) this.vx = this.inp.x * this.stats.airSpeed * 0.85;
        this.fastfall = false;
        this.djumpT = this.stats.jumps > 2 ? 10 : 18; this.anim = ''; this.setAnim('djump');
        this.sfx('djump');
        this.world.emit({ type: 'fx', name: 'jumpRing', x: this.x, y: this.y, dir: 1 });
        return false;
      }
    }
    if (this.buf.shield && !this.airDodged) {
      this.buf.shield = 0; this.airDodged = true;
      this.setState('airdodge');
      const ix = this.inp.x, iy = this.inp.y, m = Math.hypot(ix, iy);
      if (m > 0.3) { this.vx = (ix / m) * this.stats.airDodgeSpeed; this.vy = (iy / m) * this.stats.airDodgeSpeed; }
      else { this.vx *= 0.3; this.vy = -0.6; }
      this.fastfall = false;
      this.sfx('dodge');
      return true;
    }
    return false;
  }

  st_airdodge() {
    this.setAnim('airdodge');
    if (this.sf === C.AIRDODGE_INV[0]) this.intang = C.AIRDODGE_INV[1] - C.AIRDODGE_INV[0];
    if (this.sf < 16) { this.vx *= 0.93; this.vy *= 0.93; }
    else { this.gravity(); this.airDrift(0.5); }
    if (this.sf >= C.AIRDODGE_T) this.setState('air');
  }

  st_helpless() {
    this.setAnim('helpless');
    this.airDrift(0.7); this.gravity(); this.checkFastfall();
    this.tryLedge();
  }

  // ------------------------------------------------------------- shield etc.
  st_shield() {
    this.setAnim('shield');
    if (this.af > animDur(this.char.anims.shield)) this.af = animDur(this.char.anims.shield);
    this.groundFriction(1.5);
    this.shieldT++;
    if (!this.ground) { this.setState('air'); return; }
    if (this.shieldStun > 0) { this.shieldStun--; return; }
    this.shieldHp -= C.SHIELD_DRAIN;
    if (this.shieldHp <= 0) { this.shieldBreak(); return; }
    if (this.buf.attack || this.buf.grab) { this.buf.attack = 0; this.buf.grab = 0; this.faceStick(); this.startMove('grab'); return; }
    if (this.buf.jump) { this.buf.jump = 0; this.setState('jumpsquat'); return; }
    const tapX = Math.abs(this.inp.x) > 0.7 && Math.abs(this.prevInp.x) <= 0.7;
    if (tapX) {
      this.rollDir = sign(this.inp.x);
      this.setState('roll'); this.sfx('dodge'); return;
    }
    if (this.down && !(this.prevInp.y > 0.5)) { this.setState('spotdodge'); this.sfx('dodge'); return; }
    if (!this.held('shield')) { this.setState('shieldoff'); }
  }
  st_shieldoff() {
    this.setAnim('shield'); this.af = Math.max(0, animDur(this.char.anims.shield) - this.sf);
    this.groundFriction();
    if (this.sf >= C.SHIELD_OFF_LAG) this.setState('idle');
  }
  shieldBreak() {
    this.shieldHp = C.SHIELD_MAX * 0.35;
    this.interrupt();
    this.vy = -6.5; this.vx = 0; this.leaveGround();
    this.setState('dizzyfall');
    this.sfx('shieldBreak');
    this.world.emit({ type: 'fx', name: 'shieldBreak', x: this.x, y: this.y - this.stats.h * 0.5, dir: 1 });
    this.world.emit({ type: 'shake', amt: 6 });
  }
  st_dizzyfall() {
    this.setAnim('tumble'); this.gravity();
    if (this.ground) { this.setState('dizzy'); }
  }
  st_dizzy() {
    this.setAnim('dizzy'); this.groundFriction();
    if (!this.ground) { this.gravity(); }
    if (this.sf >= C.DIZZY_TIME) this.setState(this.ground ? 'idle' : 'air');
  }
  st_roll() {
    this.setAnim('roll');
    const rollFwd = this.rollDir === this.facing;
    this.animRate = rollFwd ? 1 : -1;
    if (this.sf === 1 && !rollFwd) this.af = animDur(this.char.anims.roll) - 1;
    if (this.sf === C.ROLL_INV[0]) this.intang = C.ROLL_INV[1] - C.ROLL_INV[0];
    this.vx = this.sf < 18 ? this.rollDir * this.stats.rollSpeed : approach(this.vx, 0, 0.6);
    if (!this.ground) { this.animRate = 1; this.setState('air'); return; }
    if (this.sf >= C.ROLL_T) {
      this.animRate = 1; this.vx = 0;
      const o = this.nearestOpponent();
      if (o) this.facing = o.x >= this.x ? 1 : -1;
      this.setState('idle');
    }
  }
  st_spotdodge() {
    this.setAnim('spotdodge'); this.groundFriction(2);
    if (this.sf === C.SPOT_INV[0]) this.intang = C.SPOT_INV[1] - C.SPOT_INV[0];
    if (this.sf >= C.SPOT_T) this.setState('idle');
  }

  // ------------------------------------------------------------------ moves
  startMove(name, opts = {}) {
    let m = this.char.moves[name];
    if (!m) { m = this.char.moves.jab; if (!m) return false; }
    const slot = name; // the slot that was pressed (variants below may rename the move)
    // Optional airborne / grounded variants of a move.
    if (!this.ground && m.air && this.char.moves[m.air]) { name = m.air; m = this.char.moves[name]; }
    else if (this.ground && m.grounded && this.char.moves[m.grounded]) { name = m.grounded; m = this.char.moves[name]; }
    if (m.canUse && !m.canUse(this, this.world)) {
      if (m.fallback) return this.startMove(m.fallback, opts);
      return false;
    }
    // Per-airtime usage limits (e.g. recovery specials).
    if (m.limit && !this.ground) {
      if ((this.usedMoves[name] || 0) >= m.limit) {
        if (m.fallback) return this.startMove(m.fallback, opts);
        return false;
      }
      this.usedMoves[name] = (this.usedMoves[name] || 0) + 1;
      if (slot !== name) this.usedMoves[slot] = Math.max(this.usedMoves[slot] || 0, this.usedMoves[name]);
    }
    this.move = m; this.mf = 0; this.charge = 0; this.chargeMult = 1;
    this.hitMemo = new Map(); this.hbPrev = new Map();
    this.moveAir = !this.ground;
    this.moveData = {};
    this.setState('attack');
    this.anim = ''; this.setAnim(m.anim || 'idle'); this.af = 0; this.animRate = 0;
    this.fastfall = this.fastfall && this.moveAir && !this.isSpecial(m);
    this.djumpT = 0;
    if (m.onStart) m.onStart(this, this.world);
    this.runMoveFrame();
    return true;
  }
  endMove() {
    const m = this.move;
    this.move = null; this.armor = 0; this.animRate = 1;
    if (m && m.onEnd) m.onEnd(this, this.world);
    if (this.state !== 'attack') return;
    if (this.ground) { this.setState('idle'); }
    else if (m && m.helpless) { this.setState('helpless'); }
    else { this.setState('air'); }
  }
  isSpecial(m) { return !!m.special || (m.name && m.name.endsWith('special')); }

  runMoveFrame() {
    const m = this.move, f = this.mf, w = this.world;
    // Windows
    this.armor = 0;
    if (m.armor) for (const a of m.armor) if (f >= a.start && f <= a.end) this.armor = a.heavy || 999;
    if (m.invuln) for (const a of m.invuln) if (f === a.start) this.intang = Math.max(this.intang, a.end - a.start + 1);
    if (m.vel) for (const v of m.vel) {
      if (v.f === f || (v.from !== undefined && f >= v.from && f <= v.to)) {
        if (v.vx !== undefined) this.vx = v.vx * this.facing;
        if (v.vy !== undefined) { this.vy = -v.vy; if (v.vy > 0) this.leaveGround(); }
        if (v.addVx) this.vx += v.addVx * this.facing;
        if (v.stop) { this.vx = 0; this.vy = 0; }
      }
    }
    if (m.sfx && m.sfx[f]) this.sfx(m.sfx[f]);
    if (m.events && m.events[f]) m.events[f](this, w);
    if (m.onFrame) m.onFrame(this, w, f);
  }

  st_attack() {
    const m = this.move;
    if (!m) { this.setState(this.ground ? 'idle' : 'air'); return; }
    // Charging strong attacks: hold the pose while the button is held.
    if (m.charge && this.mf === m.charge.frame && this.charge < (m.charge.max || 60) &&
        (this.held('strong') || (this.cpuCharge > 0))) {
      this.charge++;
      if (this.cpuCharge > 0) this.cpuCharge--;
      this.chargeMult = 1 + (m.charge.mult === undefined ? 0.4 : m.charge.mult) * (this.charge / (m.charge.max || 60));
      if (this.charge % 8 === 1) { this.flash = 3; this.world.emit({ type: 'fx', name: 'charge', x: this.x, y: this.y - this.stats.h * 0.5, dir: 1 }); }
      if (this.charge === 1) this.sfx('charge');
      this.groundFriction();
      if (!this.ground) this.gravity();
      this.af = this.mf;
      return;
    }
    this.mf++;
    this.af = this.mf;
    if (this.mf >= (m.total || 30)) { this.endMove(); return; }
    // Physics while attacking
    if (this.ground) {
      if (!m.keepSpeed) this.groundFriction(m.friction === undefined ? 1 : m.friction);
    } else {
      const g = m.gravity === undefined ? 1 : (typeof m.gravity === 'function' ? m.gravity(this.mf, this) : m.gravity);
      if (g) this.gravity(g);
      if (!m.noDrift) this.airDrift(m.drift === undefined ? (this.isSpecial(m) ? 0.5 : 1) : m.drift);
      if (!this.isSpecial(m)) this.checkFastfall();
    }
    this.runMoveFrame();
    if (this.state !== 'attack' || this.move !== m) return;
    // Cancels: jab chains and other "press again" follow-ups.
    if (m.next && this.mf >= m.next.from && (this.buf[m.next.btn || 'attack'])) {
      this.buf[m.next.btn || 'attack'] = 0;
      const mv = m.next.move;
      this.move = null; this.startMove(mv);
      return;
    }
    const iasa = (this.moveData && this.moveData.iasa) || m.iasa;
    if (iasa && this.mf >= iasa) {
      if (this.ground ? this.groundActions() : this.airActions()) return;
    }
    if (m.ledgeSnap && !this.ground && this.mf >= (m.ledgeSnap === true ? 0 : m.ledgeSnap)) this.tryLedge(true);
  }

  // Currently active hitboxes in world space.
  activeHitboxes() {
    const m = this.move;
    if (!m || !m.hitboxes.length || this.state !== 'attack') return [];
    const out = [];
    let j = null;
    for (const hb of m.hitboxes) {
      if (this.mf < hb.start || this.mf > hb.end) continue;
      if (hb.minCharge && this.charge < hb.minCharge) continue;
      if (!j) j = this.joints();
      const p = this.char.hitboxPos(hb, j);
      const x = this.x + this.facing * p[0] * this.scale, y = this.y - p[1] * this.scale;
      const prev = this.hbPrev.get(hb.id);
      out.push({ hb, x, y, r: hb.r * this.scale, px: prev && prev.f === this.mf - 1 ? prev.x : x, py: prev && prev.f === this.mf - 1 ? prev.y : y });
      this.hbPrev.set(hb.id, { x, y, f: this.mf });
    }
    return out;
  }
  hurtboxes() {
    const j = this.joints();
    const hs = this.char.hurtboxesAt(j);
    for (const h of hs) { h.x = this.x + this.facing * h.x * this.scale; h.y = this.y - h.y * this.scale; h.r *= this.scale; }
    return hs;
  }

  // ---------------------------------------------------------------- hitstun
  st_hitstun() {
    if (this.ground) {
      this.setAnim(this.hurtAnim || 'hurt');
      this.kbx = approach(this.kbx, 0, 0.22 * this.ground.friction);
    } else {
      this.setAnim(this.launchK >= C.TUMBLE_K ? 'tumble' : 'hurt');
      // While still rising from a launch, gravity is weak so vertical KOs are possible.
      this.gravity(this.kby < -1 ? 0.3 : 1);
      // A little drift so victims can influence long launches.
      if (Math.abs(this.inp.x) > 0.3) this.vx = approach(this.vx, this.inp.x * this.stats.airSpeed * 0.5, this.stats.airAccel * 0.5);
    }
    if (this.launchK >= 5 && this.sf % 3 === 0 && !this.ground) {
      this.world.emit({ type: 'fx', name: 'trail', x: this.x, y: this.y - this.stats.h * 0.5, dir: 1, slot: this.slot });
    }
    this.hitstun--;
    if (this.hitstun <= 0) {
      this.kbx *= 0.85; this.kby *= 0.85;
      this.setState(this.ground ? 'idle' : 'air');
    }
  }
  st_frozen() {
    this.setAnim('hurt'); this.animRate = 0;
    if (this.ground) this.vx = approach(this.vx, 0, 0.03); else this.gravity();
    if (--this.freezeT <= 0) {
      this.animRate = 1; this.setState(this.ground ? 'idle' : 'air');
      this.world.emit({ type: 'fx', name: 'iceBreak', x: this.x, y: this.y - this.stats.h * 0.5, dir: 1 });
    }
  }
  st_rooted() {
    this.setAnim('hurt2'); this.animRate = 0; this.vx = 0;
    if (!this.ground) { this.animRate = 1; this.setState('air'); return; }
    if (--this.rootT <= 0) { this.animRate = 1; this.setState('idle'); }
  }

  // ------------------------------------------------------------------ grabs
  st_grabhold() {
    this.setAnim('grabhold'); this.groundFriction(2);
    const t = this.grabbing;
    if (!t || t.grabbedBy !== this || !this.ground) { this.grabbing = null; this.setState(this.ground ? 'idle' : 'air'); return; }
    this.holdTarget(t);
    this.grabT--;
    const tapX = Math.abs(this.inp.x) > 0.6 && Math.abs(this.prevInp.x) <= 0.6;
    const tapUp = this.up && !(this.prevInp.y < -0.5);
    const tapDown = this.down && !(this.prevInp.y > 0.5);
    let thr = null;
    if (tapX) thr = sign(this.inp.x) === this.facing ? 'fthrow' : 'bthrow';
    else if (tapUp) thr = 'uthrow';
    else if (tapDown) thr = 'dthrow';
    else if (this.grabT <= 0) thr = 'fthrow';
    if (thr) { this.startThrow(thr); return; }
    if (this.buf.attack && this.pummelCd <= 0) {
      this.buf.attack = 0; this.pummelCd = 14;
      t.pct += 1.5; t.tally.taken += 1.5; this.tally.dealt += 1.5; t.flash = 4; t.lastHitBy = this.id; t.lastHitT = 0;
      this.sfx('hitS'); this.world.emit({ type: 'fx', name: 'hit', x: t.x, y: t.y - t.stats.h * 0.6, dir: this.facing, size: 0, element: 'normal' });
    }
  }
  holdTarget(t) {
    const h = this.jointPos('handF');
    t.x = h[0] + this.facing * (t.stats.w * 0.6);
    t.y = Math.min(this.y, h[1] + t.stats.h * 0.55);
    t.facing = -this.facing; t.vx = 0; t.vy = 0; t.kbx = 0; t.kby = 0; t.ground = null;
  }
  startThrow(name) {
    const m = this.char.moves[name];
    this.move = m; this.mf = 0; this.hitMemo = new Map(); this.hbPrev = new Map(); this.moveData = {};
    this.charge = 0; this.chargeMult = 1; this.moveAir = false;
    this.setState('throw');
    this.anim = ''; this.setAnim(m.anim); this.animRate = 0;
    if (m.onStart) m.onStart(this, this.world);
  }
  st_throw() {
    const m = this.move, t = this.grabbing;
    if (!m) { this.setState('idle'); return; }
    this.mf++; this.af = this.mf;
    this.groundFriction(2);
    if (m.vel || m.events || m.onFrame || m.sfx) this.runMoveFrame();
    if (this.state !== 'throw') return;
    if (t && t.grabbedBy === this) {
      if (this.mf < m.throw.release) this.holdTarget(t);
      else {
        this.grabbing = null; t.grabbedBy = null;
        const c = t.center();
        this.world.applyHit(this, t, {
          dmg: m.throw.dmg, angle: m.throw.angle, bkb: m.throw.bkb, kbg: m.throw.kbg,
          element: m.throw.element || 'normal', effect: m.throw.effect, isThrow: true, hitlag: 0.6,
        }, { x: c[0], y: c[1] });
        this.sfx('throw');
        if (m.throw.onRelease) m.throw.onRelease(this, t, this.world);
      }
    }
    if (this.mf >= m.total) { this.move = null; this.animRate = 1; if (this.grabbing) { const g = this.grabbing; this.grabbing = null; if (g.grabbedBy === this) g.releaseFromGrab(); } this.setState(this.ground ? 'idle' : 'air'); }
  }
  st_grabbed() {
    this.setAnim('grabbed');
    const g = this.grabbedBy;
    if (!g || g.grabbing !== this || g.dead) { this.releaseFromGrab(); }
  }

  // ----------------------------------------------------------------- ledges
  tryLedge(force = false) {
    if (this.ledgeCd > 0 || this.ground) return false;
    if (!force && (this.vy < -1 || this.down)) return false;
    const st = this.world.stage, reach = this.stats.ledgeReach;
    for (const l of st.ledges) {
      if (l.user && l.user !== this && l.user.state === 'ledge') continue;
      // Fighter must be on the outside of the ledge.
      const out = (this.x - l.x) * l.side;
      if (out < -3 || out > reach[0] + this.stats.w) continue;
      const dy = this.y - l.y; // feet below ledge = positive
      if (dy < 4 || dy > reach[1] + 10) continue;
      this.grabLedge(l);
      return true;
    }
    return false;
  }
  grabLedge(l) {
    if (this.move) { const m = this.move; this.move = null; if (m.onEnd) m.onEnd(this, this.world); }
    this.ledge = l; l.user = this;
    this.facing = -l.side;
    this.vx = 0; this.vy = 0; this.kbx = 0; this.kby = 0; this.fastfall = false;
    this.setState('ledge'); this.anim = ''; this.setAnim('ledge');
    this.jumpsUsed = 1; this.airDodged = false; this.wallJumps = 0; this.usedMoves = {};
    this.armor = 0; this.animRate = 1;
    this.invuln = Math.max(this.invuln, Math.max(0, C.LEDGE_INV - this.ledgeGrabs * 8));
    this.ledgeGrabs++;
    this.snapToLedge();
    this.sfx('ledge');
  }
  snapToLedge() {
    const l = this.ledge;
    const j = jointsAt(this.char.rig, this.char.anims.ledge, 0).handF;
    this.x = l.x + l.side * Math.max(2, j[0] * 0.5 + this.stats.w * 0.5);
    this.y = l.y + j[1] - 2;
  }
  leaveLedge() {
    if (this.ledge) { this.ledge.user = null; this.ledge = null; }
    this.ledgeCd = C.LEDGE_COOLDOWN;
  }
  st_ledge() {
    const l = this.ledge;
    if (!l) { this.setState('air'); return; }
    this.setAnim('ledge');
    this.snapToLedge();
    if (this.sf < 8) return;
    const toward = this.inp.x * this.facing;
    if (this.buf.jump) {
      this.buf.jump = 0; this.leaveLedge();
      this.vy = -this.stats.jumpSpeed; this.vx = this.facing * 1.2; this.setState('air'); this.sfx('jump');
      return;
    }
    if (toward > 0.5 || this.up || this.buf.attack || this.buf.shield) {
      const rollIn = this.buf.shield > 0;
      this.buf.attack = 0; this.buf.shield = 0;
      this.climbTo = [l.x - l.side * (rollIn ? 34 : 12), l.y, l.plat];
      this.setState('ledgeup'); this.anim = ''; this.setAnim('ledgeup');
      this.intang = 20;
      return;
    }
    if (toward < -0.5 || (this.down && !(this.prevInp.y > 0.5)) || this.sf > C.LEDGE_MAX_HANG) {
      this.leaveLedge(); this.setState('air'); this.vy = 0.5;
      if (toward < -0.5) this.vx = -this.facing * 1.2;
    }
  }
  st_ledgeup() {
    this.setAnim('ledgeup');
    const [tx, ty, plat] = this.climbTo;
    if (this.sf < 12) { if (this.ledge) this.snapToLedge(); }
    else if (this.sf === 12) {
      this.leaveLedge(); this.ledgeCd = 0;
      this.x = this.facing > 0 ? plat.x + 6 : plat.x + plat.w - 6; this.y = plat.y; this.ground = plat;
      this.vx = 0; this.vy = 0;
    } else {
      this.x = approach(this.x, tx, 3);
    }
    if (this.sf >= 24) { this.ledgeGrabs = 0; this.setState('idle'); }
  }

  // ---------------------------------------------------------- death/respawn
  die(side) {
    const w = this.world;
    this.interrupt();
    if (this.grabbedBy) { const g = this.grabbedBy; this.grabbedBy = null; if (g.grabbing === this) g.grabbing = null; }
    this.dead = true; this.stocks--; this.tally.falls++;
    const killer = this.lastHitT < 480 ? w.fighters[this.lastHitBy] : null;
    if (killer && killer !== this) killer.tally.kos++; else this.tally.sds++;
    w.emit({ type: 'ko', id: this.id, x: this.x, y: this.y, side, by: killer ? killer.id : -1, slot: this.slot });
    w.emit({ type: 'sfx', name: 'ko', x: this.x });
    w.emit({ type: 'shake', amt: 10 });
    this.respawnT = C.RESPAWN_DELAY;
    this.state = 'dead'; this.status = {};
    this.vx = this.vy = this.kbx = this.kby = 0;
    if (this.char.onDie) this.char.onDie(this, w, killer);
    w.onKO(this, killer);
  }
  updateDead() {
    if (this.stocks <= 0 || this.world.over) return;
    if (--this.respawnT > 0) return;
    const st = this.world.stage;
    const stocks = this.stocks, tally = this.tally, data = this.data;
    const slotX = st.respawn[0] + (this.id - (this.world.fighters.length - 1) / 2) * 40;
    this.reset(slotX, st.respawn[1], slotX > 0 ? -1 : 1);
    this.stocks = stocks; this.tally = tally;
    this.dead = false;
    this.setState('respawn'); this.setAnim('idle');
    this.invuln = C.RESPAWN_INV + C.RESPAWN_HOVER;
    this.sfx('respawn');
    this.world.emit({ type: 'fx', name: 'respawn', x: this.x, y: this.y, dir: 1 });
  }
  st_respawn() {
    this.setAnim('idle');
    const i = this.inp;
    const acted = Math.abs(i.x) > 0.5 || Math.abs(i.y) > 0.5 || i.attack || i.special || i.jump || i.strong || i.shield;
    if ((this.sf > 20 && acted) || this.sf > C.RESPAWN_HOVER) {
      this.invuln = C.RESPAWN_INV;
      this.setState('air'); this.jumpsUsed = 1;
    }
  }

  // ---------------------------------------------------------------- physics
  // Should the fighter stop at platform edges in its current state?
  holdsEdge() {
    if (this.state === 'attack') return !(this.move && this.move.edgeSlide);
    return this.state === 'shield' || this.state === 'shieldoff' || this.state === 'grabhold' || this.state === 'throw' ||
      this.state === 'spotdodge' || this.state === 'roll' || this.state === 'crouch' || this.state === 'land' ||
      this.state === 'dizzy' || this.state === 'rooted' || this.state === 'taunt' || this.state === 'jumpsquat' ||
      this.state === 'skid' || this.state === 'entrance' || this.state === 'ledgeup';
  }

  physics() {
    const st = this.world.stage;
    // Knockback decay
    const km = Math.hypot(this.kbx, this.kby);
    if (km > 0) {
      const nk = Math.max(0, km - C.KB_DECAY);
      this.kbx *= nk / km; this.kby *= nk / km;
    }
    if (this.dropT > 0) this.dropT--;
    let dx = this.vx + this.kbx, dy = this.vy + this.kby;
    this.touchWall = 0;

    if (this.ground) {
      const g = this.ground;
      this.x += g.dx; this.y = g.y;
      if (dy < -0.01) { this.ground = null; }
      else {
        this.vy = 0; this.kby = Math.min(0, this.kby);
        this.x += dx;
        this.collideWalls(st);
        if (this.x < g.x || this.x > g.x + g.w) {
          if (this.holdsEdge()) {
            this.x = clamp(this.x, g.x, g.x + g.w);
            this.vx = 0;
          } else {
            this.ground = null;
            if (this.state === 'hitstun') { /* keep flying */ }
            else if (this.state !== 'attack' && this.state !== 'frozen' && this.state !== 'dizzy') { this.setState('air'); this.jumpsUsed = Math.max(1, this.jumpsUsed); }
            else if (this.state === 'attack') { this.moveAir = true; this.jumpsUsed = Math.max(1, this.jumpsUsed); }
          }
        }
        return;
      }
    }

    // Airborne: sub-step so fast launches cannot tunnel through platforms.
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4));
    dx /= n; dy /= n;
    for (let i = 0; i < n; i++) {
      this.x += dx;
      this.collideWalls(st);
      const prevY = this.y;
      this.y += dy;
      if (dy > 0) {
        if (this.collideFloor(st, prevY)) break;
      } else if (dy < 0) {
        this.collideCeiling(st, prevY);
      }
    }
  }

  collideWalls(st) {
    const w = this.stats.w * this.scale, h = this.stats.h * this.scale;
    for (const p of st.platforms) {
      if (p.type !== 'solid' || p === this.ground) continue;
      if (this.x + w <= p.x || this.x - w >= p.x + p.w) continue;
      if (this.y <= p.y + 2 || this.y - h >= p.y + p.h) continue;
      // Push out through the nearer side (based on where we came from).
      const fromLeft = this.px < p.x + p.w / 2;
      const dir = fromLeft ? 1 : -1; // wall is to our right when coming from the left
      this.x = fromLeft ? p.x - w : p.x + p.w + w;
      this.touchWall = dir; this.wallDir = dir;
      if (this.state === 'hitstun' && Math.abs(this.kbx) > 2.5) {
        this.kbx = -this.kbx * 0.75;
        this.world.emit({ type: 'fx', name: 'dustLand', x: this.x + dir * w, y: this.y - h / 2, dir: -dir });
        this.world.emit({ type: 'sfx', name: 'land', x: this.x });
      } else {
        if (sign(this.vx) === dir) this.vx = 0;
        if (sign(this.kbx) === dir) this.kbx = 0;
      }
    }
  }

  collideFloor(st, prevY) {
    for (const p of st.platforms) {
      if (p.type === 'pass' && (this.dropT > 0 || (this.state === 'hitstun' && false))) continue;
      if (this.x < p.x || this.x > p.x + p.w) continue;
      const prevTop = p.y - p.dy;
      if (prevY <= prevTop + 1.01 && this.y >= p.y) {
        // Holding down passes through thin platforms while airborne.
        if (p.type === 'pass' && this.down && (this.state === 'air' || this.state === 'helpless') && this.downHeld > 2) continue;
        this.y = p.y;
        this.land(p);
        return true;
      }
    }
    return false;
  }

  collideCeiling(st, prevY) {
    const w = this.stats.w * this.scale - 2, h = this.stats.h * this.scale;
    for (const p of st.platforms) {
      if (p.type !== 'solid') continue;
      if (this.x + w <= p.x || this.x - w >= p.x + p.w) continue;
      const bottom = p.y + p.h;
      if (prevY - h >= bottom - 0.01 && this.y - h < bottom) {
        this.y = bottom + h;
        if (this.state === 'hitstun' && this.kby < -2.5) {
          this.kby = -this.kby * 0.75;
          this.world.emit({ type: 'fx', name: 'dustLand', x: this.x, y: this.y - h, dir: 1 });
        } else { this.vy = Math.max(0, this.vy); this.kby = Math.max(0, this.kby); }
      }
    }
  }

  land(p) {
    const w = this.world;
    const speed = this.vy + this.kby;
    this.ground = p;
    this.jumpsUsed = 0; this.wallJumps = 0; this.airDodged = false; this.fastfall = false; this.usedMoves = {};
    this.ledgeGrabs = 0; this.djumpT = 0;
    const s = this.state;
    if (s === 'hitstun') {
      if (this.launchK >= C.TUMBLE_K && speed > 3.4) {
        // Hard landing: bounce.
        this.ground = null;
        this.kby = -Math.abs(speed) * 0.55; this.vy = 0; this.kbx *= 0.8;
        this.y = p.y - 1;
        w.emit({ type: 'fx', name: 'dustLand', x: this.x, y: p.y, dir: 1 });
        w.emit({ type: 'sfx', name: 'land', x: this.x });
        w.emit({ type: 'shake', amt: 2 });
        this.launchK *= 0.7;
        return;
      }
      this.vy = 0; this.kby = 0;
      return;
    }
    this.vy = 0; this.kby = 0;
    if (s === 'frozen' || s === 'dizzyfall' || s === 'dizzy' || s === 'grabbed') return;
    if (s === 'attack' && this.move) {
      const m = this.move;
      if (!this.moveAir) return;
      this.moveAir = false;
      if (m.onLand && m.onLand(this, w) === true) return;
      if (this.state !== 'attack' || this.move !== m) return;
      if (this.isSpecial(m) && m.landLag === undefined) return; // specials carry on by default
      let lag = m.landLag === undefined ? 8 : m.landLag;
      if (m.autocancel && (this.mf < m.autocancel[0] || this.mf > m.autocancel[1])) lag = this.stats.landLag;
      this.move = null; this.armor = 0; this.animRate = 1;
      if (m.onEnd) m.onEnd(this, w);
      this.landLag = lag; this.setState('land'); this.anim = ''; this.setAnim('land');
    } else if (s === 'airdodge') {
      this.intang = 0; this.landLag = C.AIRDODGE_LAND_LAG; this.setState('land'); this.anim = ''; this.setAnim('land');
    } else if (s === 'helpless') {
      this.landLag = 10; this.setState('land'); this.anim = ''; this.setAnim('land');
    } else if (s === 'air') {
      this.landLag = speed > 5.5 ? this.stats.landLag + 2 : this.stats.landLag;
      this.setState('land'); this.anim = ''; this.setAnim('land');
    }
    if (speed > 2) {
      w.emit({ type: 'fx', name: 'dustLand', x: this.x, y: p.y, dir: 1 });
      w.emit({ type: 'sfx', name: 'land', x: this.x, vol: Math.min(1, speed / 6) });
    }
  }
}
