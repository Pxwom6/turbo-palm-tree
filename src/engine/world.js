// World: one match's deterministic simulation. No DOM, no rendering — the
// renderer and audio read `world.events` after each step.

import { C, blankInput } from './constants.js';
import { Fighter } from './fighter.js';
import { finalizeStage, updateStage } from './stage.js';
import { RNG } from '../core/rng.js';

const D2R = Math.PI / 180;
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

// Distance from point (cx, cy) to segment (ax, ay)-(bx, by).
function segDist(ax, ay, bx, by, cx, cy) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((cx - ax) * dx + (cy - ay) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(cx - (ax + dx * t), cy - (ay + dy * t));
}

export class Projectile {
  constructor(world, owner, name, def, o) {
    this.world = world; this.owner = owner ? owner.id : -1; this.team = owner ? owner.team : -1;
    this.char = owner ? owner.char.id : null; this.pal = owner ? owner.pal : 0;
    this.name = name; this.def = def;
    this.x = o.x; this.y = o.y; this.vx = o.vx || 0; this.vy = o.vy || 0;
    this.facing = o.facing || (this.vx < 0 ? -1 : 1);
    this.age = 0; this.life = def.life || 120;
    this.r = def.r || 4; this.hp = def.hp === undefined ? 1 : def.hp;
    this.data = { ...(def.data || {}), ...(o.data || {}) };
    this.dead = false; this.grounded = false;
    this.hitMemo = new Map();
    this.af = 0; this.anim = def.anim || null; // sprite frame clock
    this.dmgMult = owner ? owner.dmgRatio : 1;
  }
  get ownerFighter() { return this.world.fighters[this.owner] || null; }
  kill() { this.dead = true; }
}

export class World {
  // opts: { stage (stage def), players: [{char, palette, team, cpu, name, slot}],
  //         rules: { stocks, time (seconds, 0 = none), hazards }, seed }
  constructor(opts) {
    this.rng = new RNG(opts.seed || 12345);
    this.rules = { stocks: 3, time: 0, hazards: true, ...(opts.rules || {}) };
    this.stage = finalizeStage(opts.stage);
    this.frame = 0;
    this.startDelay = opts.startDelay === undefined ? 0 : opts.startDelay; // countdown frames (inputs ignored)
    this.events = [];
    this.projectiles = [];
    this.hazards = [];         // transient hazard hitboxes emitted by stages
    this.over = false; this.winner = -1; this.winTeam = -1; this.overT = 0;
    this.training = !!opts.training;
    this.stageData = {};
    this.fighters = opts.players.map((p, i) => {
      const sp = this.stage.spawns[i % this.stage.spawns.length];
      const f = new Fighter(this, i, { ...p, stocks: this.rules.stocks, x: sp[0], y: sp[1], facing: sp[0] > 0 ? -1 : 1 });
      return f;
    });
    // Drop fighters onto their spawn platforms.
    for (const f of this.fighters) {
      for (const p of this.stage.platforms) {
        if (f.x >= p.x && f.x <= p.x + p.w && Math.abs(p.y - f.y) < 2) { f.ground = p; break; }
      }
    }
    if (this.stage.def.init) this.stage.def.init(this);
  }

  emit(e) { this.events.push(e); }

  // Spawn a projectile defined by the owner's character (or a raw def object).
  spawn(owner, name, o) {
    const def = typeof name === 'object' ? name : (owner && owner.char.projectiles[name]);
    if (!def) return null;
    const p = new Projectile(this, owner, typeof name === 'object' ? (name.name || 'obj') : name, def, o);
    this.projectiles.push(p);
    if (def.onSpawn) def.onSpawn(p, this);
    return p;
  }

  // Stage hazards: a one-frame hitbox that hits everyone.
  // h = { x, y, r, dmg, angle, bkb, kbg, element, dir }
  hazard(h) { this.hazards.push(h); }

  // A one-frame burst owned by a fighter (explosions, shockwaves). Hits the
  // owner's opponents only (unless hb.hitsOwner). Same fields as a hitbox,
  // plus world-space x, y. Launch direction defaults to 'away' from the centre.
  burst(owner, hb) {
    this.hazards.push({ dir: 'away', ...hb, owner: owner ? owner.id : -1, team: owner ? owner.team : -1, burst: true });
  }

  step(inputs) {
    this.events.length = 0;
    this.frame++;
    const active = this.frame > this.startDelay && !this.over;
    updateStage(this.stage, this.frame);
    if (active && this.rules.hazards && this.stage.def.update) this.stage.def.update(this, this.frame - this.startDelay);

    for (let i = 0; i < this.fighters.length; i++) {
      const f = this.fighters[i];
      f.readInput(active ? (inputs && inputs[i]) || blankInput() : blankInput());
    }
    for (const f of this.fighters) f.update();
    this.updateProjectiles();
    this.resolveHits();
    this.resolveGrabs();
    this.hazards.length = 0;
    this.checkBlast();
    if (active) this.checkEnd();
    if (this.over) this.overT++;
  }

  // ------------------------------------------------------------ projectiles
  updateProjectiles() {
    const st = this.stage;
    for (const p of this.projectiles) {
      if (p.dead) continue;
      const d = p.def;
      p.age++; p.af++;
      if (d.onFrame) d.onFrame(p, this);
      if (p.dead) continue;
      if (d.gravity) p.vy += d.gravity;
      if (d.maxFall && p.vy > d.maxFall) p.vy = d.maxFall;
      const px = p.x, py = p.y;
      if (p.grounded && p.plat) { p.x += p.plat.dx; p.y += p.plat.dy; }
      p.x += p.vx; p.y += p.vy;
      // Terrain
      const mode = d.collide === undefined ? 'die' : d.collide;
      if (mode !== 'none') {
        for (const pl of st.platforms) {
          const inX = p.x >= pl.x && p.x <= pl.x + pl.w;
          // Landing on top surfaces
          if (inX && p.vy >= 0 && py <= pl.y - pl.dy + 0.5 && p.y + p.r * 0.5 >= pl.y && (pl.type === 'solid' || d.landOnPass !== false)) {
            if (pl.type === 'pass' && py + p.r * 0.5 > pl.y + 2) continue;
            if (d.onGround && d.onGround(p, this, pl) !== false) { /* handled */ }
            else if (mode === 'bounce') { p.y = pl.y - p.r * 0.5; p.vy = -Math.abs(p.vy) * (d.bounce === undefined ? 0.6 : d.bounce); }
            else if (mode === 'stick' || mode === 'slide') { p.y = pl.y - (mode === 'stick' ? 0 : p.r * 0.5); p.vy = 0; if (mode === 'stick') p.vx = 0; p.grounded = true; p.plat = pl; }
            else p.dead = true;
            break;
          }
          // Solid bodies (walls / undersides)
          if (pl.type === 'solid' && p.x > pl.x && p.x < pl.x + pl.w && p.y > pl.y + 1 && p.y < pl.y + pl.h) {
            if (d.onWall && d.onWall(p, this, pl) !== false) { /* handled */ }
            else if (mode === 'bounce') { p.x = px; p.vx = -p.vx * (d.bounce === undefined ? 0.6 : d.bounce); }
            else if (mode === 'slide') { p.x = px; p.vx = -p.vx; p.facing = -p.facing; }
            else p.dead = true;
            break;
          }
        }
        if (p.grounded && p.plat && (p.x < p.plat.x || p.x > p.plat.x + p.plat.w)) { p.grounded = false; p.plat = null; }
      }
      if (p.dead) { if (d.onDeath) d.onDeath(p, this, 'terrain'); continue; }
      if (p.age >= p.life) { p.dead = true; if (d.onExpire) d.onExpire(p, this); if (d.onDeath) d.onDeath(p, this, 'expire'); continue; }
      const b = st.blast;
      if (p.x < b.l - 60 || p.x > b.r + 60 || p.y < b.t - 200 || p.y > b.b + 60) p.dead = true;
    }
    if (this.projectiles.some((p) => p.dead)) this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  // ------------------------------------------------------------------- hits
  resolveHits() {
    const fs = this.fighters;
    // Collect all melee hitboxes first so trades work.
    const boxes = [];
    for (const a of fs) {
      if (a.dead || a.hitlag > 0) continue;
      for (const b of a.activeHitboxes()) boxes.push({ a, ...b });
    }
    const hits = [];
    for (const bx of boxes) {
      const { a, hb } = bx;
      for (const t of fs) {
        if (t === a || t.dead || (t.team === a.team && !hb.hitsAllies)) continue;
        if (!this.canHit(a.hitMemo, t, hb, a.mf)) continue;
        if (hb.ground === false && t.ground) continue;
        if (hb.air === false && !t.ground) continue;
        if (!t.tangible && !hb.wind) continue;
        if (t.grabbedBy === a) continue;
        if (this.overlaps(bx, t)) hits.push({ a, t, bx });
      }
      // Melee vs projectiles: destroy or reflect.
      for (const p of this.projectiles) {
        if (p.dead || p.team === a.team) continue;
        if (segDist(bx.px, bx.py, bx.x, bx.y, p.x, p.y) > bx.r + p.r) continue;
        if (hb.reflect && p.def.reflectable !== false) {
          p.owner = a.id; p.team = a.team; p.vx = -p.vx * 1.25; p.vy = -p.vy * 0.5; p.facing = -p.facing;
          p.age = 0; p.hitMemo = new Map(); p.dmgMult = (p.dmgMult || 1) * 1.3;
          this.emit({ type: 'fx', name: 'parry', x: p.x, y: p.y, dir: a.facing });
          this.emit({ type: 'sfx', name: 'parry', x: p.x });
        } else if (p.def.hp !== Infinity && p.def.destructible !== false && (typeof hb.dmg === 'function' ? 99 : hb.dmg) >= (p.def.minBreak || 0)) {
          // One swing (one move instance) damages a given projectile once.
          if (a.hitMemo.has(p)) continue;
          a.hitMemo.set(p, a.mf);
          p.hp -= 1;
          if (p.hp <= 0) {
            p.dead = true;
            if (p.def.onDeath) p.def.onDeath(p, this, 'hit', a);
            this.emit({ type: 'fx', name: 'spark', x: p.x, y: p.y, dir: 1 });
          }
        }
      }
    }
    for (const h of hits) {
      if (h.t.dead) continue;
      if (!this.canHit(h.a.hitMemo, h.t, h.bx.hb, h.a.mf)) continue;
      this.markHit(h.a.hitMemo, h.t, h.bx.hb, h.a.mf);
      this.applyHit(h.a, h.t, h.bx.hb, h.bx);
    }
    // Projectiles vs fighters
    for (const p of this.projectiles) {
      if (p.dead || !p.def.hit) continue;
      const hb = typeof p.def.hit === 'function' ? p.def.hit(p) : p.def.hit;
      if (!hb) continue;
      if (p.def.armTime && p.age < p.def.armTime) continue;
      for (const t of fs) {
        if (t.dead || !t.tangible) continue;
        if (t.team === p.team && !(p.def.hitsOwner && p.age > (p.def.ownerSafe || 30))) continue;
        if (!this.canHit(p.hitMemo, t, hb, p.age)) continue;
        if (hb.ground === false && t.ground) continue;
        if (hb.air === false && !t.ground) continue;
        if (!this.overlaps({ x: p.x, y: p.y, px: p.x - p.vx, py: p.y - p.vy, r: hb.r || p.r }, t)) continue;
        this.markHit(p.hitMemo, t, hb, p.age);
        const res = this.applyHit(p.ownerFighter, t, hb, { x: p.x, y: p.y }, p);
        if (p.def.onHit) p.def.onHit(p, t, this, res);
        if (!p.def.pierce && !p.dead) { p.dead = true; if (p.def.onDeath) p.def.onDeath(p, this, 'hit'); }
        if (p.dead) break;
      }
    }
    // Stage hazards
    for (const hz of this.hazards) {
      for (const t of fs) {
        if (t.dead || !t.tangible) continue;
        if (hz.memo && hz.memo.has(t.id)) continue;
        if (hz.burst && t.team === hz.team && !hz.hitsOwner) continue;
        if (!this.overlaps({ x: hz.x, y: hz.y, px: hz.x, py: hz.y, r: hz.r }, t)) continue;
        if (hz.memo) hz.memo.add(t.id);
        if (hz.burst) {
          const o = this.fighters[hz.owner] || null;
          const res = this.applyHit(o, t, hz, { x: hz.x, y: hz.y }, { dmgMult: o ? o.dmgRatio : 1, facing: o ? o.facing : 1, vx: 0 });
          if (hz.onHit) hz.onHit(o, t, res, this);
        } else this.applyHit(null, t, hz, { x: hz.x, y: hz.y });
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  canHit(memo, t, hb, now) {
    const key = t.id * 100 + (hb.group || 0);
    const last = memo.get(key);
    if (last === undefined) return true;
    return hb.rehit ? now - last >= hb.rehit : false;
  }
  markHit(memo, t, hb, now) { memo.set(t.id * 100 + (hb.group || 0), now); }

  overlaps(bx, t) {
    // Shield bubbles catch everything in front of the body.
    if (t.state === 'shield') {
      const c = t.center();
      if (segDist(bx.px, bx.py, bx.x, bx.y, c[0], c[1]) <= bx.r + t.stats.shieldR * (0.55 + 0.45 * t.shieldHp / C.SHIELD_MAX)) return true;
    }
    for (const h of t.hurtboxes()) {
      if (segDist(bx.px, bx.py, bx.x, bx.y, h.x, h.y) <= bx.r + h.r) return true;
    }
    return false;
  }

  // Apply a hit. `a` may be null (stage hazard). `at` = {x, y} contact point.
  // Returns 'hit' | 'shield' | 'parry' | 'armor' | 'counter'.
  applyHit(a, t, hb, at, proj = null) {
    const charge = !proj && a && a.move && a.state === 'attack' ? a.chargeMult : 1;
    const ratio = proj ? (proj.dmgMult || 1) : (a ? a.dmgRatio : 1);
    const baseDmg = typeof hb.dmg === 'function' ? hb.dmg(a, t) : (hb.dmg || 0);
    let dmg = baseDmg * charge * ratio;
    const el = hb.element || 'normal';
    const cx = at ? at.x : t.x, cy = at ? at.y : t.y - t.stats.h * 0.5;
    const tc = t.center();
    const hx = (cx + tc[0]) / 2, hy = (cy + tc[1]) / 2;

    // Wind boxes just push.
    if (hb.wind) {
      const d = hb.dir === 'away' ? (sign(t.x - cx) || 1) : hb.dir === 'toward' ? -(sign(t.x - cx) || 1) : (proj ? (sign(proj.vx) || proj.facing) : a ? a.facing : 1);
      // Shielding fighters are pushed sideways only (an updraft must not pop a shield).
      t.vx += hb.wind[0] * d; if (hb.wind[1] && t.state !== 'shield') { t.vy -= hb.wind[1]; if (t.vy < 0) t.leaveGround(); }
      return 'wind';
    }

    // Counter stances
    if (t.move && t.move.counter && t.state === 'attack' && !hb.isThrow) {
      const cw = t.move.counter;
      if (t.mf >= cw.start && t.mf <= cw.end && (!proj || cw.projectiles !== false)) {
        t.counterDmg = Math.max(cw.min || 0, dmg * (cw.mult || 1.3));
        t.hitlag = 8; if (a && !proj) a.hitlag = 12;
        t.intang = 20;
        if (a && !proj) t.facing = a.x >= t.x ? 1 : -1;
        this.emit({ type: 'fx', name: 'parry', x: hx, y: hy, dir: t.facing });
        this.emit({ type: 'sfx', name: 'parry', x: t.x });
        const mv = cw.move; t.move = null; t.startMove(mv);
        return 'counter';
      }
    }

    // Shields
    if (t.state === 'shield' && !hb.isThrow && !hb.unblockable) {
      const dir = a ? sign(t.x - a.x) || 1 : 1;
      if (t.shieldT <= C.PARRY_WINDOW && t.shieldStun <= 0) {
        t.hitlag = 3; if (a && !proj) a.hitlag = Math.max(a.hitlag, 14);
        this.emit({ type: 'fx', name: 'parry', x: hx, y: hy, dir });
        this.emit({ type: 'sfx', name: 'parry', x: t.x });
        return 'parry';
      }
      t.shieldHp -= dmg + (hb.shieldDmg || 0);
      const lag = Math.min(C.HITLAG_MAX, Math.floor(C.HITLAG_BASE + dmg * C.HITLAG_PER_DMG * 0.7));
      t.hitlag = lag; if (a && !proj) a.hitlag = lag;
      t.shieldStun = Math.floor(dmg * 0.7 + 3);
      t.vx += dir * Math.min(4, 0.6 + dmg * 0.12);
      if (a && !proj && a.ground) a.vx -= dir * Math.min(2, dmg * 0.06);
      this.emit({ type: 'fx', name: 'shieldHit', x: hx, y: hy, dir });
      this.emit({ type: 'sfx', name: 'shieldHit', x: t.x });
      if (t.shieldHp <= 0) t.shieldBreak();
      if (a && a.move && a.move.onShield) a.move.onShield(a, t, hb, this);
      return 'shield';
    }

    // Damage
    t.pct += dmg; t.tally.taken += dmg;
    if (a) {
      a.tally.dealt += dmg;
      t.lastHitBy = a.id; t.lastHitT = 0;
      if (a !== t) { a.combo = a.comboT > 0 ? a.combo + 1 : 1; a.comboT = C.COMBO_RESET + 30; a.tally.maxCombo = Math.max(a.tally.maxCombo, a.combo); }
    }
    t.flash = 5;

    // Knockback strength
    const wmul = hb.weightless ? 1 : 200 / (t.stats.weight + 100);
    let K = hb.fixed !== undefined ? hb.fixed : (hb.bkb || 0) + (hb.kbg || 0) * (t.pct / 100) * wmul;
    if (hb.fixed === undefined) K *= (0.55 + 0.45 * wmul) * (1 + (charge - 1) * 0.5);
    if (this.training && this.trainingKbOff) K = Math.min(K, 0);

    const lagMul = hb.hitlag === undefined ? 1 : hb.hitlag;
    let lag = Math.min(C.HITLAG_MAX, Math.floor((C.HITLAG_BASE + dmg * C.HITLAG_PER_DMG) * lagMul * (el === 'elec' ? 1.4 : 1)));
    if (baseDmg === 0 && !hb.bkb && hb.fixed === undefined) lag = 0;

    const fxSize = K >= 7 ? 2 : K >= 3.6 ? 1 : 0;
    this.emit({ type: 'fx', name: 'hit', x: hx, y: hy, dir: a ? a.facing : 1, size: fxSize, element: el });
    this.emit({ type: 'sfx', name: hb.sfx || hitSound(el, fxSize), x: t.x });
    if (fxSize === 2) this.emit({ type: 'shake', amt: Math.min(9, 2 + K * 0.6) });
    else if (fxSize === 1) this.emit({ type: 'shake', amt: 1.5 });

    // Armour: damage without flinching.
    const flinchless = hb.noFlinch || (t.armor > 0 && (t.armor >= 999 || K < t.armor));
    if (flinchless) {
      t.hitlag = Math.floor(lag * 0.6); if (a && !proj) a.hitlag = Math.max(a.hitlag, lag);
      if (hb.effect) t.applyEffect(hb.effect.type, hb.effect.dur, a);
      if (a && !proj && a.move && a.move.onHit) a.move.onHit(a, t, hb, this);
      return 'armor';
    }

    // Launch direction
    let dir;
    if (hb.dir === 'away') dir = sign(tc[0] - cx) || (a ? a.facing : 1);
    else if (hb.dir === 'toward') dir = -(sign(tc[0] - cx) || (a ? a.facing : 1));
    else if (hb.dir === 'left') dir = -1;
    else if (hb.dir === 'right') dir = 1;
    else dir = proj ? (sign(proj.vx) || proj.facing) : a ? a.facing : (sign(tc[0] - cx) || 1);
    let ang = hb.angle === undefined ? 45 : hb.angle;
    if (ang === 'auto') ang = t.ground ? (K < 3.2 ? 0 : 38) : 42;
    // Directional influence: the victim's stick bends the angle.
    if (K >= C.TUMBLE_K && hb.fixed === undefined) {
      const ix = t.inp.x * dir, iy = -t.inp.y;
      const m = Math.hypot(ix, iy);
      if (m > 0.4) {
        const a0 = ang * D2R;
        const perp = (-Math.sin(a0) * ix + Math.cos(a0) * iy) / m;
        ang += perp * C.DI_MAX;
      }
    }
    let kx = Math.cos(ang * D2R) * K * dir, ky = -Math.sin(ang * D2R) * K;

    t.interrupt();
    if (t.grabbedBy) { const g = t.grabbedBy; t.grabbedBy = null; if (g.grabbing === t) { g.grabbing = null; if (g.state === 'grabhold') g.setState('idle'); } }
    if (t.state === 'frozen') this.emit({ type: 'fx', name: 'iceBreak', x: t.x, y: t.y - t.stats.h * 0.5, dir: 1 });
    t.animRate = 1;

    // Grounded victims: weak or downward hits keep them on the floor.
    if (t.ground) {
      if (ky > 0) {
        if (K >= 4.2) ky = -ky * 0.8; // spike into the ground → bounce up
        else ky = 0;
      }
      if (K < C.TUMBLE_K && ky > -1.6) ky = 0;
    }
    t.kbx = kx; t.kby = ky; t.vx = 0; t.vy = 0;
    t.launchK = K;
    t.hitstun = K <= 0 ? 0 : Math.max(hb.stun || 0, Math.floor(C.HITSTUN_BASE + K * C.HITSTUN_MULT));
    t.hitlag = lag;
    if (a && !proj && !hb.isThrow) a.hitlag = Math.max(a.hitlag, hb.selfLag === undefined ? lag : hb.selfLag);
    if (K > 0 || hb.stun) {
      t.setState('hitstun');
      t.hurtAnim = (t.rngHurt = !t.rngHurt) ? 'hurt' : 'hurt2';
      t.anim = '';
      if (ky < 0) { t.leaveGround(); }
    } else if (t.state === 'attack' || t.state === 'frozen' || t.state === 'rooted' || t.state === 'grabbed' || t.state === 'throw' || t.state === 'grabhold' || t.state === 'ledge' || t.state === 'ledgeup') {
      t.setState(t.ground ? 'idle' : 'air');
    }
    t.fastfall = false;
    if (hb.effect) t.applyEffect(hb.effect.type, hb.effect.dur, a);
    if (a && !proj && a.move && a.move.onHit && !hb.isThrow) a.move.onHit(a, t, hb, this);
    if (t.char.onHurt) t.char.onHurt(t, a, hb, this);
    return 'hit';
  }

  // ------------------------------------------------------------------ grabs
  resolveGrabs() {
    for (const a of this.fighters) {
      const m = a.move;
      if (!m || !m.grab || a.state !== 'attack' || a.dead || a.grabbing) continue;
      const g = m.grab;
      if (a.mf < g.start || a.mf > g.end) continue;
      const gx = a.x + a.facing * g.x * a.scale, gy = a.y - g.y * a.scale;
      let best = null, bd = Infinity;
      for (const t of this.fighters) {
        if (t === a || t.dead || t.team === a.team || !t.tangible || t.grabbedBy || t.grabbing === a) continue;
        if (t.state === 'ledge' || t.state === 'ledgeup' || t.state === 'respawn') continue;
        if (g.ground === true && !t.ground) continue;
        let hit = false;
        for (const h of t.hurtboxes()) if (Math.hypot(h.x - gx, h.y - gy) <= g.r * a.scale + h.r) { hit = true; break; }
        if (!hit) continue;
        const d = Math.abs(t.x - a.x);
        if (d < bd) { bd = d; best = t; }
      }
      if (!best) continue;
      const t = best;
      t.interrupt();
      t.grabbedBy = a; a.grabbing = t;
      t.setState('grabbed'); t.anim = ''; t.setAnim('grabbed'); t.animRate = 1;
      t.hitstun = 0; t.kbx = t.kby = t.vx = t.vy = 0; t.leaveGround();
      a.grabT = C.GRAB_HOLD + Math.min(40, t.pct * 0.25);
      a.sfx('grab');
      if (m.onGrab) m.onGrab(a, t, this);
      else { a.move = null; a.animRate = 1; a.setState('grabhold'); a.anim = ''; a.setAnim('grabhold'); a.holdTarget(t); }
    }
  }

  // --------------------------------------------------------------- KO logic
  checkBlast() {
    const b = this.stage.blast;
    for (const f of this.fighters) {
      if (f.dead || f.state === 'respawn') continue;
      let side = null;
      if (f.x < b.l) side = 'l'; else if (f.x > b.r) side = 'r';
      else if (f.y > b.b) side = 'b';
      else if (f.y - f.stats.h < b.t && (f.state === 'hitstun' || f.y < b.t - 120)) side = 't';
      if (side) {
        if (this.training) { f.tally.falls++; this.emit({ type: 'ko', id: f.id, x: f.x, y: f.y, side, by: -1, slot: f.slot }); this.emit({ type: 'sfx', name: 'ko', x: f.x }); const sp = this.stage.respawn; const st = f.stocks; f.interrupt(); f.reset(sp[0], sp[1], 1); f.stocks = st; f.invuln = 60; continue; }
        f.die(side);
      }
    }
  }
  onKO(f, killer) { /* hook for modes */ }

  checkEnd() {
    const alive = this.fighters.filter((f) => f.stocks > 0);
    const teams = new Set(alive.map((f) => f.team));
    if (this.fighters.length > 1 && teams.size <= 1 && !this.training) {
      this.finish(alive.length ? alive[0] : null);
      return;
    }
    if (this.fighters.length === 1 && alive.length === 0) { this.finish(null); return; }
    if (this.rules.time > 0 && this.frame - this.startDelay >= this.rules.time * 60) {
      // Time up: most stocks, then lowest damage.
      const rank = [...alive].sort((p, q) => (q.stocks - p.stocks) || (p.pct - q.pct));
      this.timeUp = true;
      this.finish(rank[0] || null);
    }
  }
  finish(winner) {
    this.over = true;
    this.winner = winner ? winner.id : -1;
    this.winTeam = winner ? winner.team : -1;
    this.emit({ type: 'game', winner: this.winner });
    this.emit({ type: 'sfx', name: 'game' });
  }
  timeLeft() {
    if (!this.rules.time) return -1;
    return Math.max(0, this.rules.time * 60 - Math.max(0, this.frame - this.startDelay));
  }
}

function hitSound(el, size) {
  if (el === 'fire') return 'hitFire';
  if (el === 'elec') return 'hitElec';
  if (el === 'ice') return 'hitIce';
  if (el === 'slash') return size >= 2 ? 'hitSlashL' : 'hitSlash';
  return size >= 2 ? 'hitL' : size === 1 ? 'hitM' : 'hitS';
}
