// CPU opponents. Each CPU reads the world and produces the same input struct a
// human would. Move ranges are derived automatically from hitbox data, so new
// characters work without bespoke AI; `move.ai` hints refine special usage:
//   ai: { type: 'projectile'|'rush'|'counter'|'recovery'|'trap'|'buff'|'grab'|'attack',
//         range: [minDist, maxDist], air: true, recovery: 'side' }

import { blankInput, C } from './constants.js';
import { jointsAt } from '../gfx/rig.js';
import { RNG } from '../core/rng.js';

const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const GROUND_SLOTS = ['jab', 'ftilt', 'utilt', 'dtilt', 'fstrong', 'ustrong', 'dstrong', 'nspecial', 'sspecial', 'uspecial', 'dspecial'];
const AIR_SLOTS = ['nair', 'fair', 'bair', 'uair', 'dair', 'nspecial', 'sspecial', 'dspecial'];

const moveInfoCache = new WeakMap();
function safeCanUse(m, f, w) { try { return !!m.canUse(f, w); } catch (e) { return false; } }

// Reach box (pose space, forward/up from the feet) of every move.
function analyse(ch) {
  let info = moveInfoCache.get(ch);
  if (info) return info;
  info = {};
  for (const [name, m] of Object.entries(ch.moves)) {
    const anim = ch.anims[m.anim];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, start = Infinity, dmg = 0, kb100 = 0, ang = 45;
    for (const hb of m.hitboxes || []) {
      if (hb.wind) continue;
      start = Math.min(start, hb.start);
      const d = typeof hb.dmg === 'function' ? 10 : hb.dmg || 0;
      if (d >= dmg) { dmg = d; ang = hb.angle === 'auto' ? 40 : hb.angle === undefined ? 45 : hb.angle; }
      kb100 = Math.max(kb100, hb.fixed !== undefined ? hb.fixed : (hb.bkb || 0) + (hb.kbg || 0));
      for (let f = hb.start; f <= hb.end; f += 2) {
        const j = anim ? jointsAt(ch.rig, anim, f) : { chest: [0, 18] };
        const p = ch.hitboxPos(hb, j);
        minX = Math.min(minX, p[0] - hb.r); maxX = Math.max(maxX, p[0] + hb.r);
        minY = Math.min(minY, p[1] - hb.r); maxY = Math.max(maxY, p[1] + hb.r);
      }
    }
    if (m.grab) {
      const g = m.grab; start = Math.min(start, g.start);
      minX = Math.min(minX, g.x - g.r); maxX = Math.max(maxX, g.x + g.r); minY = Math.min(minY, g.y - g.r); maxY = Math.max(maxY, g.y + g.r);
    }
    const hint = m.ai || {};
    const has = minX !== Infinity;
    info[name] = {
      name, has, minX, maxX, minY, maxY, start: start === Infinity ? 8 : start, total: m.total || 30,
      dmg, kb100, ang, type: hint.type || (m.grab ? 'grab' : has ? 'attack' : 'none'),
      range: hint.range || null, air: hint.air, hint, charge: !!m.charge, limit: m.limit || 0,
    };
  }
  moveInfoCache.set(ch, info);
  return info;
}

export class CPU {
  constructor(fighter, level = 4, seed = 99) {
    this.f = fighter;
    this.level = clamp(level, 1, 9);
    this.rng = new RNG(seed + fighter.id * 7919);
    this.info = analyse(fighter.char);
    this.queue = [];
    this.wait = 0;
    this.holdDir = 0;
    this.mode = 'neutral';
    this.modeT = 0;
    this.shieldT = 0;
    this.ledgeT = 0;
    this.respawnT = 0;
    this.throwT = 0;
    const L = this.level;
    this.reaction = Math.round(26 - L * 2.6);             // frames between decisions
    this.aggro = 0.25 + L * 0.08;                         // chance to press an opening
    this.defend = L <= 2 ? 0.03 : 0.05 + L * 0.085;       // chance to answer an incoming attack
    this.sloppy = Math.max(0, 0.34 - L * 0.04);           // chance to do something pointless
    this.margin = 10 - L * 0.9;                           // aim error tolerance (px)
  }

  push(inp, n = 1) { for (let i = 0; i < n; i++) this.queue.push({ ...blankInput(), ...inp }); }

  think(world) {
    const f = this.f;
    if (f.dead || world.over) return blankInput();
    if (this.queue.length) return this.queue.shift();
    const out = blankInput();
    const st = world.stage;
    const tgt = this.pickTarget(world);

    // --- special states -------------------------------------------------
    if (f.state === 'respawn') {
      if (++this.respawnT > 40 + this.rng.int(0, 50)) { this.respawnT = 0; out.x = sign(-f.x) || 1; }
      return out;
    }
    if (f.state === 'grabbed' || f.state === 'frozen' || f.state === 'dizzy' || f.state === 'rooted' || f.state === 'entrance') return out;
    if (f.state === 'grabhold') {
      if (++this.throwT < 12 + (9 - this.level) * 3) { if (this.rng.chance(0.25)) out.attack = true; return out; }
      this.throwT = 0;
      const t = f.grabbing;
      const distR = st.blast.r - f.x, distL = f.x - st.blast.l;
      const toward = distR < distL ? 1 : -1;       // nearer blast zone
      if (t && t.pct > 90) out.x = toward;
      else if (this.rng.chance(0.4)) out.y = -1;
      else if (this.rng.chance(0.5)) out.y = 1;
      else out.x = toward;
      this.push(out, 2);
      return this.queue.shift();
    }
    if (f.state === 'ledge') {
      if (++this.ledgeT < 14 + this.rng.int(0, 30) + (9 - this.level) * 3) return out;
      this.ledgeT = 0;
      const r = this.rng.next();
      if (r < 0.5) out.x = f.facing;
      else if (r < 0.8) out.jump = true;
      else out.shield = true;
      this.push(out, 2);
      return this.queue.shift();
    }
    if (f.state === 'hitstun') {
      // DI: away from the nearest side blast zone and upward when launched sideways.
      const b = st.blast;
      const nearSide = (f.x - b.l) < (b.r - f.x) ? -1 : 1;
      out.x = -nearSide;
      if (Math.abs(f.kbx) > Math.abs(f.kby)) out.y = -1;
      return out;
    }

    // --- recovery -------------------------------------------------------
    const rec = this.recover(world, out);
    if (rec) return rec;

    if (!tgt) return out;

    // Finish a held shield
    if (f.state === 'shield') {
      if (this.shieldT-- > 0 && f.shieldHp > 12) { out.shield = true; return out; }
      // out of shield: grab or roll sometimes
      if (this.rng.chance(0.3 + this.level * 0.03) && Math.abs(tgt.x - f.x) < 30) { out.shield = true; out.attack = true; this.push(out, 2); return this.queue.shift(); }
      return out;
    }
    if (!f.actionable) {
      // Charging a strong attack: release logic is handled by the queue.
      return out;
    }

    // --- defence ----------------------------------------------------------
    const threat = this.threat(world);
    if (threat && this.rng.chance(this.defend)) {
      if (f.ground) {
        const counter = this.findType('counter');
        const r = this.rng.next();
        if (counter && r < 0.2) return this.useMove(counter, sign(threat.x - f.x) || 1);
        if (r < 0.62) { this.shieldT = 10 + this.rng.int(0, 14); this.push({ shield: true }, 3); return this.queue.shift(); }
        if (r < 0.8) { this.push({ shield: true }, 2); this.push({ shield: true, y: 1 }, 2); return this.queue.shift(); }
        const away = sign(f.x - threat.x) || 1;
        this.push({ shield: true }, 2); this.push({ shield: true, x: this.rng.chance(0.5) ? away : -away }, 2);
        return this.queue.shift();
      } else if (!f.airDodged && this.rng.chance(0.5)) {
        this.push({ shield: true, x: sign(f.x - threat.x) }, 2); return this.queue.shift();
      }
    }

    // --- decision pacing --------------------------------------------------
    if (this.wait > 0) { this.wait--; return this.moveToward(world, tgt, out); }
    this.wait = this.reaction + this.rng.int(0, 4);

    if (this.rng.chance(this.sloppy)) {
      // Low-level CPUs dither.
      const r = this.rng.next();
      if (r < 0.4) { this.push({}, 10 + this.rng.int(0, 20)); }
      else if (r < 0.7) { this.push({ x: this.rng.chance(0.5) ? 1 : -1 }, 10); }
      else if (f.ground) { this.push({ jump: true }, 2); }
      return this.queue.length ? this.queue.shift() : out;
    }

    // --- triggers: specials that want to be pressed right now ---------------
    // ai.trigger(f, world) → true (detonate a mark, recall something, ...).
    for (const k of ['dspecial', 'nspecial', 'sspecial']) {
      const inf = this.info[k];
      if (!inf || !inf.hint.trigger) continue;
      let go = false;
      try { go = !!inf.hint.trigger(f, world); } catch (e) { go = false; }
      if (go && this.rng.chance(0.5)) return this.useMove(k, sign(tgt.x - f.x) || f.facing);
    }

    // --- set-up moves (ai: { type: 'buff' }) -------------------------------
    // Used when the opponent is far enough away to be safe. A move can say when
    // it is worth using with ai.want(f, world); otherwise it is used sparingly.
    if (f.ground && Math.abs(tgt.x - f.x) > 110) {
      for (const k of ['dspecial', 'nspecial', 'sspecial']) {
        const inf = this.info[k], mv = f.char.moves[k];
        if (!inf || inf.type !== 'buff' || !mv) continue;
        if (mv.canUse && !safeCanUse(mv, f, world)) continue;
        let want = 0.12;
        if (inf.hint.want) { try { want = inf.hint.want(f, world) ? 0.6 : 0; } catch (e) { want = 0; } }
        if (this.rng.chance(want)) return this.useMove(k, sign(tgt.x - f.x) || f.facing);
      }
    }

    // --- offence ----------------------------------------------------------
    const pick = this.chooseAttack(world, tgt);
    if (pick && this.rng.chance(this.aggro + (pick.ko ? 0.3 : 0))) return this.useMove(pick.name, pick.dir, pick);

    return this.moveToward(world, tgt, out);
  }

  pickTarget(world) {
    const f = this.f;
    let best = null, bs = Infinity;
    for (const o of world.fighters) {
      if (o === f || !o.alive || o.dead || o.team === f.team) continue;
      const d = Math.hypot(o.x - f.x, o.y - f.y) - (o.state === 'respawn' ? -300 : 0);
      if (d < bs) { bs = d; best = o; }
    }
    return best;
  }

  findType(type) {
    for (const k of ['nspecial', 'sspecial', 'dspecial', 'uspecial']) if (this.info[k] && this.info[k].type === type) return k;
    return null;
  }

  // Is someone about to hit me?
  threat(world) {
    const f = this.f;
    for (const o of world.fighters) {
      if (o === f || o.dead || o.team === f.team) continue;
      if (o.state === 'attack' && o.move) {
        const inf = analyse(o.char)[o.move.name];
        if (!inf || !inf.has) continue;
        if (o.mf > inf.start + 6) continue;
        const rx = (f.x - o.x) * o.facing, ry = (o.y - (f.y - f.stats.h / 2));
        if (rx > inf.minX - 16 && rx < inf.maxX + 22 && ry > inf.minY - 22 && ry < inf.maxY + 22) return o;
      }
    }
    for (const p of world.projectiles) {
      if (p.team === f.team || !p.def.hit) continue;
      const dx = f.x - p.x, dy = (f.y - f.stats.h / 2) - p.y;
      if (Math.abs(dy) < 26 && Math.abs(dx) < 60 && sign(dx) === sign(p.vx) && Math.abs(p.vx) > 0.5) return p;
    }
    return null;
  }

  // Off-stage survival. Returns an input if recovering, else null.
  recover(world, out) {
    const f = this.f, st = world.stage;
    if (f.ground) return null;
    // Is there ground below?
    let below = false;
    for (const p of st.platforms) {
      if (f.x >= p.x - 4 && f.x <= p.x + p.w + 4 && p.y >= f.y - 2) { below = true; break; }
    }
    if (below) return null;
    // Aim for the nearest ledge (or platform edge).
    let best = null, bd = Infinity;
    for (const l of st.ledges) {
      const d = Math.abs(l.x - f.x) + Math.abs(l.y - f.y) * 0.5;
      if (d < bd) { bd = d; best = l; }
    }
    if (!best) {
      for (const p of st.platforms) {
        const ex = f.x < p.x ? p.x : p.x + p.w;
        const d = Math.abs(ex - f.x) + Math.abs(p.y - f.y) * 0.5;
        if (d < bd) { bd = d; best = { x: ex, y: p.y, side: f.x < p.x ? -1 : 1 }; }
      }
    }
    if (!best) return null;
    const dir = sign(best.x - f.x) || 1;
    const dy = f.y - best.y;                        // positive = below the ledge
    // Above the ledge: aim just inside the stage. Below it: aim just outside,
    // so the fighter rises past the lip instead of drifting under the floor.
    const aimX = dy > 6 ? best.x + best.side * 5 : best.x - best.side * 14;
    out.x = sign(aimX - f.x) || dir;
    const dist = Math.abs(best.x - f.x);
    // Keep steering upward through a direction-steered up special.
    if (f.state === 'attack' && f.move && f.move.name === 'uspecial' && dy > 0) out.y = -1;
    if (f.state !== 'air' && f.state !== 'helpless') return out;
    if (f.state === 'helpless') return out;
    const upInf = this.info.uspecial, sideInf = this.info.sspecial;
    const sideRec = sideInf && sideInf.hint.recovery === 'side' && !(f.usedMoves.sspecial >= (sideInf.limit || 99));
    const upOk = !(f.usedMoves.uspecial >= ((upInf && upInf.limit) || 99));
    if (f.vy > 0.5 || dy > 10) {
      // Use the side special first when far away horizontally.
      if (sideRec && dist > 90 && dy < 40 && dy > -60 && this.rng.chance(0.3)) {
        this.push({ x: dir, special: true }, 2); return this.queue.shift();
      }
      if (f.jumpsUsed < f.stats.jumps && (dy > -10 || f.vy > 2.5)) {
        if (f.vy > 1 || dy > 30) { out.jump = !f.prevInp.jump; return out; }
      } else if (upOk && dy > -20 && (dy > 20 || f.vy > 3 || f.jumpsUsed >= f.stats.jumps)) {
        if (dy > 12 || f.y > best.y - 10) { this.push({ x: dir, y: -1, special: true }, 2); return this.queue.shift(); }
      }
    }
    return out;
  }

  // Pick the best attack that would connect right now.
  chooseAttack(world, t) {
    const f = this.f, info = this.info;
    const slots = f.ground ? GROUND_SLOTS : AIR_SLOTS;
    const dxw = t.x - f.x;
    const dirTo = sign(dxw) || f.facing;
    const tc = t.center();
    let best = null, bs = -Infinity;
    const shielded = t.state === 'shield';
    const helplessT = t.state === 'dizzy' || t.state === 'frozen' || t.state === 'rooted' || (t.state === 'land' && t.landLag > 6);
    const st = world.stage;
    const edgeDist = f.ground ? Math.min(f.x - f.ground.x, f.ground.x + f.ground.w - f.x) : 999;

    const consider = (name, score, dir, extra = {}) => {
      score += this.rng.range(-3, 3) * (1.6 - this.level * 0.12);
      if (score > bs) { bs = score; best = { name, dir, ...extra }; }
    };

    for (const name of slots) {
      const m = info[name];
      if (!m || m.type === 'none' || m.type === 'recovery' || m.type === 'counter' || m.type === 'buff') continue;
      if (m.limit && !f.ground && (f.usedMoves[name] || 0) >= m.limit) continue;
      const mv = f.char.moves[name];
      if (mv && mv.canUse && !safeCanUse(mv, f, world)) continue;
      if (m.hint.want) { let ok = false; try { ok = !!m.hint.want(f, world); } catch (e) { ok = false; } if (!ok) continue; }
      if (!f.ground && name.endsWith('special') && !m.air && m.type !== 'attack') continue;
      const lead = Math.min(m.start, 14);
      // Predicted relative position of the target when the move becomes active.
      const px = (t.x + (t.vx + t.kbx) * lead) - (f.x + (f.ground ? 0 : f.vx * lead));
      const py = (f.y + (f.ground ? 0 : f.vy * lead)) - (tc[1] + (t.ground ? 0 : (t.vy + t.kby) * lead));
      const dist = Math.abs(px);
      if (m.type === 'projectile' || m.type === 'trap') {
        const [r0, r1] = m.range || [60, 220];
        if (dist >= r0 && dist <= r1 && Math.abs(py - 18) < 34 && f.ground) consider(name, 6 + (m.type === 'trap' ? -1 : 0), dirTo);
        continue;
      }
      if (m.type === 'rush') {
        const [r0, r1] = m.range || [30, 100];
        // Don't rush off the stage.
        const room = f.ground ? (dirTo > 0 ? f.ground.x + f.ground.w - f.x : f.x - f.ground.x) : 0;
        if (dist >= r0 && dist <= r1 && Math.abs(py - 18) < 26 && f.ground && room > r1 * 0.8) consider(name, 9 + m.dmg * 0.3, dirTo);
        continue;
      }
      if (!m.has) continue;
      // Can the fighter turn to use this move?
      const turnable = f.ground && (name === 'ftilt' || name === 'fstrong' || name === 'sspecial' || name === 'jab' || name === 'nspecial');
      let rx = px * f.facing, dir = f.facing;
      if (turnable && sign(px) !== 0 && sign(px) !== f.facing) { rx = -rx; dir = -f.facing; }
      const tw = t.stats.w + 2 - this.margin * 0.3, th = t.stats.h / 2;
      if (rx < m.minX - tw || rx > m.maxX + tw || py < m.minY - th || py > m.maxY + th) continue;
      let score = m.dmg * 1.0 - m.start * 0.35;
      // KO check
      const wmul = 200 / (t.stats.weight + 100);
      const K = (m.kb100 > 0 ? (m.kb100 - 0) : 0);
      const est = this.estimateK(f.char.moves[name], t);
      const ko = est > 8.2 || (est > 6.8 && Math.min(t.x - st.blast.l, st.blast.r - t.x) < 190);
      if (ko) score += 22;
      void wmul; void K;
      if (m.type === 'grab') { score = shielded ? 30 : (name.endsWith('special') ? 9 : 5); if (!t.ground) continue; }
      else if (shielded) score -= 6;
      if (helplessT && m.charge) score += 16;
      if (name === 'jab') score += 1.5;
      if (m.ang > 240 && m.ang < 300) { // spikes only matter off-stage
        const off = t.x < st.platforms[0].x || t.x > st.platforms[0].x + st.platforms[0].w;
        score += off && !t.ground ? 14 : -4;
      }
      if (name === 'dstrong' || name === 'ustrong' || name === 'fstrong') score -= 2;
      consider(name, score, dir, { ko, charge: helplessT && m.charge ? 30 + this.rng.int(0, 25) : 0 });
    }
    // Grab as a mix-up
    const g = info.grab;
    if (f.ground && g && t.ground) {
      const px = (t.x - f.x), rx = Math.abs(px);
      if (rx < g.maxX + t.stats.w - 2 && Math.abs(t.y - f.y) < 14) {
        consider('grab', shielded ? 30 : 4, sign(px) || f.facing);
      }
    }
    void edgeDist;
    return best;
  }

  estimateK(move, t) {
    let k = 0;
    for (const hb of move.hitboxes || []) {
      if (hb.fixed !== undefined) continue;
      const d = typeof hb.dmg === 'function' ? 10 : hb.dmg || 0;
      const wmul = 200 / (t.stats.weight + 100);
      const v = ((hb.bkb || 0) + (hb.kbg || 0) * ((t.pct + d) / 100) * wmul) * (0.55 + 0.45 * wmul);
      if (v > k) k = v;
    }
    return k;
  }

  // Turn a chosen move into button presses.
  useMove(name, dir, extra = {}) {
    const f = this.f;
    const inp = blankInput();
    const btn = name === 'grab' ? 'grab' : name.endsWith('special') ? 'special' : name.endsWith('strong') ? 'strong' : 'attack';
    inp[btn] = true;
    switch (name) {
      case 'jab': case 'nair': case 'nspecial': break;
      case 'ftilt': case 'fstrong': case 'sspecial': inp.x = dir || f.facing; break;
      case 'fair': inp.x = f.facing; break;
      case 'bair': inp.x = -f.facing; break;
      case 'utilt': case 'ustrong': case 'uair': case 'uspecial': inp.y = -1; break;
      case 'dtilt': case 'dstrong': case 'dair': case 'dspecial': inp.y = 1; break;
      case 'grab': inp.x = 0; break;
    }
    // Turn around first when a neutral ground move needs it.
    if (f.ground && (name === 'jab' || name === 'nspecial' || name === 'grab' || name === 'utilt' || name === 'dtilt') && dir && dir !== f.facing) {
      this.push({ x: dir * 0.5 }, 2);
    }
    this.push(inp, 2);
    if (extra.charge) this.push({ strong: true, x: inp.x, y: inp.y }, extra.charge);
    // Jab follow-ups
    if (name === 'jab' && f.char.moves.jab.next) { this.push({}, 7); this.push({ attack: true }, 2); }
    return this.queue.shift();
  }

  // Approach / spacing / platform navigation.
  moveToward(world, t, out) {
    const f = this.f, st = world.stage;
    const dx = t.x - f.x, dy = t.y - f.y; // dy < 0 → target above
    const dist = Math.abs(dx);
    const dir = sign(dx) || 1;
    const tOff = !this.overGround(st, t.x, t.y);

    if (f.ground) {
      const g = f.ground;
      // Target is off-stage: hold the edge instead of chasing off a cliff.
      if (tOff) {
        const edge = dx > 0 ? g.x + g.w - 14 : g.x + 14;
        if (Math.abs(edge - f.x) > 8) out.x = sign(edge - f.x);
        else if (this.level >= 6 && this.rng.chance(0.03) && dist < 110 && dy > -40) { this.push({ jump: true, x: dir }, 3); return this.queue.shift(); }
        return out;
      }
      // Respect respawn invulnerability: back off.
      if (t.invuln > 30 && dist < 90) { out.x = -dir; out.x = this.safeDir(g, f, out.x); return out; }
      // Keep a preferred spacing rather than hugging.
      const want = 20 + (9 - this.level) * 2;
      if (dist > want + 8) out.x = dir;
      else if (dist < want - 12 && this.level > 3 && this.rng.chance(0.3)) out.x = -dir * 0.5;
      out.x = this.safeDir(g, f, out.x);
      // Vertical navigation
      if (dy < -34 && dist < 90 && this.rng.chance(0.25)) { this.push({ jump: true, x: out.x }, 6); return this.queue.shift(); }
      if (dy > 30 && g.type === 'pass' && dist < 80) { this.push({ y: 1 }, C.DROP_HOLD + 2); return this.queue.shift(); }
      // Occasional approach options
      if (dist > 50 && dist < 130 && this.rng.chance(0.012 * this.level)) { this.push({ jump: true, x: dir }, 2); this.push({ x: dir }, 4); return this.queue.shift(); }
      return out;
    }
    // Airborne: drift toward the target but stay over the stage.
    out.x = dir;
    if (!this.overGround(st, f.x + dir * 26, f.y) && !tOff) out.x = sign(-f.x) || 1;
    if (tOff && !this.overGround(st, f.x + dir * 40, f.y) && this.level < 6) out.x = sign(-f.x) || 1;
    if (dy < -40 && f.vy > 0 && f.jumpsUsed < f.stats.jumps && this.rng.chance(0.1) && this.overGround(st, f.x, f.y)) out.jump = true;
    if (dy > 40 && f.vy > 0 && this.rng.chance(0.05) && this.overGround(st, f.x, f.y)) out.y = 1;
    return out;
  }

  // Avoid walking off platforms unless there is ground just beyond.
  safeDir(g, f, x) {
    if (!x) return x;
    const ahead = f.x + sign(x) * 14;
    if (ahead < g.x + 4 || ahead > g.x + g.w - 4) {
      if (g.type === 'pass') return x;        // stepping off thin platforms is fine
      return 0;
    }
    return x;
  }

  overGround(st, x, y) {
    for (const p of st.platforms) if (x >= p.x && x <= p.x + p.w && p.y >= y - 4) return true;
    return false;
  }
}
