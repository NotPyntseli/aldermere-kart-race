// The race itself: driving, bumps, items, computer racers, laps. No graphics and no network in here.
import { clamp, angDiff, rng } from './util.js';
import { mod, WATER } from './track.js';
import { stats, botStats, cleanGear, PLAIN } from './build.js';

export const CLASSES = [{ name: 'Donkey', top: 22, skill: .9 }, { name: 'Horse', top: 26, skill: .96 }, { name: 'Stallion', top: 30.5, skill: 1 }];
// speed, acceleration, handling, weight: 1 is average
export const RACERS = [
  { id: 'osric', name: 'Osric', role: 'Gate guard', cart: 'wagon', color: 0x9b2d2f, st: [1.01, .97, .98, 1.15] },
  { id: 'ysolde', name: 'Ysolde', role: 'Cloth merchant', cart: 'chariot', color: 0x74406b, st: [1, 1.03, 1.02, .95] },
  { id: 'rolf', name: 'Rolf', role: 'Tavern keeper', cart: 'barrel', color: 0x35557d, st: [1.025, .9, .93, 1.35] },
  { id: 'hilda', name: 'Hilda', role: 'Blacksmith', cart: 'wagon', color: 0xd06a28, st: [1.015, .95, .96, 1.25] },
  { id: 'anselm', name: 'Father Anselm', role: 'Priest', cart: 'tub', color: 0xe6d9b8, st: [1, 1, 1, 1] },
  { id: 'perrin', name: 'Perrin', role: 'Minstrel', cart: 'chariot', color: 0x2f8f5b, st: [.99, 1.06, 1.05, .85] },
  { id: 'wat', name: 'Old Wat', role: 'Town elder', cart: 'tub', color: 0x8a8f55, st: [.995, 1.02, 1.03, .9] },
  { id: 'tib', name: 'Tib', role: 'The baker’s child', cart: 'barrel', color: 0xe0b04a, st: [.98, 1.12, 1.08, .7] },
];
export const ITEMS = { ale: 'Strong ale', cabbage: 'Cabbage', goose: 'Angry goose', grease: 'Lard', shield: 'Shield', bell: 'Church bell' };
const ODDS = [ // by place, leader first
  { grease: 5, cabbage: 3, shield: 2.5, ale: .6 }, { grease: 2, cabbage: 3, shield: 2, ale: 2, goose: 2 },
  { ale: 4, goose: 3.5, cabbage: 2, shield: 1.2, ale3: 1 }, { ale3: 4, goose: 2, bell: 2.2, ale: 1 },
];
export const LV1 = .8, LV2 = 1.8, TINY = 3.6, GRAV = 27, R = .95;
const START = -4.2; // the clock starts here and the race at 0

export function newKart(i, ch, bot, track) {
  const s = -5 - i * 3.1, d = i % 2 ? 2.6 : -2.6, p = track.at(s, d), yaw = Math.atan2(p.tx, p.tz);
  return { i, ch, bot, x: p.x, y: p.y, z: p.z, dir: yaw, yaw, v: 0, vy: 0, kx: 0, kz: 0, st: 0, s: mod(s, track.len), d, prog: s, air: 0, drift: 0, charge: 0, boost: 0, spin: 0, small: 0, shield: 0, inv: 0, out: 0, wrong: 0,
    item: '', num: 0, roll: 0, trick: 0, rev: 0, wasD: false, wasI: false, fin: 0, lap: 0, hop: 0, grass: false, held: 0, ai: { off: (i % 4 - 1.5) * 1.7, t: 2 + i * .7, r: rng(i * 77 + 5), stuck: 0 } };
}

export class Race {
  // cfg: { id, cls, laps, lv, even, grid: [{ pid, ch, name, gear }] }. mine: indices of the karts this computer drives (its bots included).
  constructor(track, cfg, mine, on = {}) {
    this.track = track; this.cfg = cfg; this.cls = CLASSES[cfg.cls]; this.laps = cfg.laps; this.on = on; this.t = START;
    this.karts = cfg.grid.map((g, i) => Object.assign(newKart(i, g.ch, !g.pid, track), { name: g.name, gear: cfg.even ? PLAIN : cleanGear(g.gear) }));
    this.karts.forEach((k, i) => { k.S = cfg.even || cfg.grid[i].pid ? stats(k.ch, k.gear) : botStats(k.ch, k.gear, cfg.lv || 0); }); this.setMine(mine);
    this.ents = new Map(); this.box = track.boxes.map(() => 0); this.events = []; this.eid = 0; this.order = this.karts.slice(); this.rnd = Math.random;
  }
  setMine(mine) { this.mine = new Set(mine); }
  emit(type, ...a) { const e = [++this.eid, type, ...a]; this.events.push(e); if (this.events.length > 14) this.events.shift(); this.apply(e); }
  // Events reach every computer once: things thrown, hits, the bell.
  apply([id, type, ...a]) {
    if (type === 'throw') { const [kind, by, x, y, z, dir, s, t, target] = a, key = by + ':' + id; const e = { key, kind, by, x, y, z, dir, s, t0: t, target, vy: kind === 'grease' ? 3 : 0, age: 0 }; this.ents.set(key, e); const late = clamp(this.t - t, 0, .5); if (kind !== 'grease') for (let q = 0; q < late; q += .02) this.moveEnt(e, .02); this.on.throw?.(e); }
    else if (type === 'hit') { const e = this.ents.get(a[0]); this.ents.delete(a[0]); this.on.hit?.(this.karts[a[1]], e, a[2]); }
    else if (type === 'gone') { this.ents.delete(a[0]); }
    else if (type === 'bell') { const by = this.karts[a[0]]; this.on.bell?.(by); for (const k of this.karts) if (this.mine.has(k.i) && k !== by && k.prog > by.prog && !k.fin && k.out <= 0) { if (k.shield > 0) k.shield = 0; else { k.small = TINY; k.drift = 0; this.spin(k, .7); k.item = ''; k.num = 0; } } }
  }
  push(k, t) { k.boost = Math.max(k.boost, t * k.S.boost); }
  spin(k, t = 1.25) { t *= k.S.grip; k.spin = t; k.boost = 0; k.drift = 0; k.charge = 0; k.inv = t + 1.4; }
  rank() { this.order.sort((a, b) => (a.fin || 1e9) - (b.fin || 1e9) || b.prog - a.prog); this.order.forEach((k, i) => { k.place = i + 1; }); }

  step(dt, inputs) {
    this.t += dt; this.rank();
    for (const k of this.karts) if (this.mine.has(k.i)) { const bot = k.bot || k.fin || !inputs[k.i]; this.drive(k, bot ? this.think(k, dt) : inputs[k.i], dt, bot); }
    this.bumps(); this.things(dt);
  }

  drive(k, inp, dt, bot) {
    const T = this.track, c = this.cls, S = k.S, st = RACERS[k.ch].st, top = st[0] * S.top, acc = st[1] * S.acc, turn = st[2] * S.turn;
    if (this.t < 0) { // on the grid: hold the throttle just before the start for a flying start
      k.rev = inp.a ? k.rev + dt : 0; k.st += (inp.s - k.st) * Math.min(1, dt * 9); if (this.t + dt >= 0 && k.rev > .15 && k.rev < 1.15) { this.push(k, 1.1); this.on.boost?.(k, 2); } return;
    }
    for (const q of ['boost', 'small', 'shield', 'inv', 'spin', 'hop']) if (k[q] > 0) k[q] = Math.max(0, k[q] - dt);
    if (k.roll > 0 && (k.roll -= dt) <= 0) { k.roll = 0; const [n, m] = k.next; k.item = n; k.num = m; this.on.item?.(k); }
    if (k.out > 0) { k.out -= dt; k.v = 0; k.y = Math.max(k.y - dt * (T.sky ? 9 : 3), T.sky ? k.y - 1 : T.deep(k.s) - 1.7); if (k.out <= 0) this.rescue(k); return; }
    const max = c.top * top, boost = k.boost > 0, onGrass = k.air <= 0 && Math.abs(k.d) > T.hw[Math.floor(k.s / T.step) % T.n] + .3; k.grass = onGrass;
    const tgt = max * (boost ? 1.36 : onGrass ? .56 + .44 * S.off : 1) * (k.small > 0 ? .72 : 1) * (inp.top || 1);
    if (k.spin > 0) k.v *= Math.exp(-2.6 * dt);
    else if (inp.b && k.v > .5) k.v = Math.max(0, k.v - 42 * dt);
    else if (inp.b) k.v = Math.max(-8, k.v - 14 * dt);
    else if (inp.a || boost) k.v += k.v < tgt ? Math.min(tgt - k.v, 15 * acc * (boost ? 3.2 : 1) * Math.max(.16, 1 - (Math.max(0, k.v) / tgt) ** 2 * .9) * dt) : (tgt - k.v) * Math.min(1, dt * (onGrass ? 2.6 : 1.4));
    else k.v -= k.v * Math.min(1, .9 * dt);

    k.st += (inp.s - k.st) * Math.min(1, dt * (Math.abs(inp.s) > Math.abs(k.st) ? 7 : 11));
    const hit = inp.d && !k.wasD; k.wasD = inp.d;
    if (hit && k.air <= 0 && k.spin <= 0) { k.vy = 3.4; k.y += .02; k.air = .001; k.hop = .3; }
    else if (hit && k.air > .12 && !k.trick && k.hop <= 0) { k.trick = 1; this.on.trick?.(k); }
    if (inp.d && !k.drift && Math.abs(inp.s) > .25 && k.v > max * .5 && k.spin <= 0) { k.drift = Math.sign(inp.s); k.charge = 0; }
    if (k.drift && (!inp.d || k.v < max * .42 || k.spin > 0)) { // let go: the longer the slide, the bigger the push
      if (!inp.d && k.spin <= 0 && k.charge > LV1) { const lv = k.charge > LV2 ? 2 : 1; this.push(k, lv === 2 ? 1.35 : .7); this.on.boost?.(k, lv); } k.drift = 0; k.charge = 0;
    }
    let rate = 0;
    if (k.spin <= 0) {
      if (k.drift) { const w = k.st * k.drift; rate = k.drift * (1.3 + .95 * w) * turn; if (k.air <= 0) k.charge += dt * S.drift * (.75 + .45 * Math.max(0, w)); }
      else rate = k.st * 1.42 * turn * clamp(Math.abs(k.v) / 8, 0, 1) * (1 - .18 * clamp(k.v / max, 0, 1)) * Math.sign(k.v || 1) * (inp.b && k.v > 5 ? 1.25 : 1);
    }
    if (bot) rate *= 1.55;
    if (k.air > .1) rate *= .55;
    if (T.kind[T.idx(k.s)] === 4 && k.air <= 0) { const q = k.v * rate * dt * .62; k.kx += Math.cos(k.dir) * q; k.kz -= Math.sin(k.dir) * q; } // on ice the cart keeps going the way it went
    k.dir -= rate * dt;
    const lean = k.drift ? k.drift * .42 + k.st * .1 : k.st * .1; k.yaw += angDiff(k.yaw, k.dir - lean) * Math.min(1, dt * 10); // the cart points into the bend

    k.kx *= Math.exp(-4 * dt); k.kz *= Math.exp(-4 * dt);
    k.x += (Math.sin(k.dir) * k.v + k.kx) * dt; k.z += (Math.cos(k.dir) * k.v + k.kz) * dt;
    if (k.air <= 0) { const v = T.belt(k.s, k.d); if (v) { const i = T.idx(k.s); k.x += T.tx[i] * v * dt; k.z += T.tz[i] * v * dt; } }
    this.follow(k);
    // walls
    const i = Math.floor(k.s / T.step) % T.n, lim = T.lim[i] - R;
    const loose = T.edge[i] === 1 && (!k.bot && !k.fin || Math.hypot(k.kx, k.kz) > 5 || k.y < T.ground(k.s) - .5); // computer racers only go over the edge when they are shoved
    if (Math.abs(k.d) > lim && !loose && !(T.sky && k.y < T.ground(k.s) - 1)) {
      const sg = Math.sign(k.d), nx = -T.tz[i] * sg, nz = T.tx[i] * sg, over = Math.abs(k.d) - lim; k.x -= nx * over; k.z -= nz * over; k.d = sg * lim;
      const sv = Math.sign(k.v || 1), ux = Math.sin(k.dir) * sv, uz = Math.cos(k.dir) * sv, un = ux * nx + uz * nz, kn = k.kx * nx + k.kz * nz; if (kn > 0) { k.kx -= nx * kn; k.kz -= nz * kn; }
      if (un > 0) { if (un > .3 && Math.abs(k.v) > 7) this.on.bump?.(k, un); const q = 1.12, ax = ux - nx * un * q, az = uz - nz * un * q; k.dir = Math.atan2(ax * sv, az * sv); k.v *= 1 - un * .6; if (un > .5) { k.drift = 0; k.charge = 0; } }
    }
    // height
    const hole = T.void(k.s, k.d), deep = T.deep(k.s), g = hole ? -99 : T.ground(k.s);
    if (k.air > 0 || hole) {
      k.vy -= GRAV * dt; k.y += k.vy * dt; k.air += dt;
      if (k.y <= g && k.y > g - .9) { const hard = k.air; k.y = g; k.air = 0; k.vy = 0; if (hard > .4) this.on.land?.(k); if (k.trick) { k.trick = 0; this.push(k, .8); this.on.boost?.(k, 1); } }
      else if (k.y < deep && (hole || k.y < g - .9)) { k.out = T.sky ? .7 : 1.5; k.drift = 0; k.air = 0; k.trick = 0; this.on.splash?.(k); }
    } else {
      const drop = k.y - g; const climb = (g - k.y) / dt;
      if (drop > .06 && k.vy - GRAV * dt > -drop / dt) { k.air = .001; k.vy -= GRAV * dt; k.y += k.vy * dt; } else { k.y = g; k.vy = clamp(climb, -14, 9); }
    }
    if (hole && k.air <= 0 && k.out <= 0) k.air = .001;
    // pads, crates, items
    if (k.air <= .05) for (const [ps, pd, w, l] of T.pads) { const q = mod(k.s - ps, T.len); if (q < l && Math.abs(k.d - pd) < w + .5) { if (k.boost < .5) this.on.boost?.(k, 1); this.push(k, .95); } }
    if (inp.i && !k.wasI) this.use(k, inp.back); k.wasI = inp.i;
    // laps
    if (!k.fin && k.prog >= this.laps * T.len) { k.fin = Math.max(.01, this.t); k.item = ''; k.num = 0; this.on.finish?.(k); }
    const lap = clamp(Math.floor(k.prog / T.len) + 1, 1, this.laps); if (lap > k.lap) { k.lap = lap; if (lap > 1) this.on.lap?.(k, lap); }
    const al = Math.sin(k.dir) * T.tx[i] + Math.cos(k.dir) * T.tz[i]; k.wrong = al < -.3 && k.v > 3 ? k.wrong + dt : 0;
  }
  follow(k) { const q = this.track.locate(k.x, k.z, k.s), L = this.track.len; let ds = q.s - k.s; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; k.prog += ds; k.s = q.s; k.d = q.d; }
  rescue(k) { const T = this.track, g = T.gaps.find(g => k.s > g.lip - 26 && k.s < g.land + 5), s = g ? g.land + 5 : k.s, p = T.at(s, 0); k.prog += s - k.s; Object.assign(k, { s, d: 0, x: p.x, y: p.y + 2.2, z: p.z, dir: Math.atan2(p.tx, p.tz), v: 9, vy: 0, air: .001, kx: 0, kz: 0, spin: 0, out: 0, inv: 1.5 }); k.yaw = k.dir; }

  use(k, back) {
    if (!k.item || k.spin > 0 || k.out > 0) return; const it = k.item, fx = Math.sin(k.dir), fz = Math.cos(k.dir), t = +this.t.toFixed(3), n = v => +v.toFixed(2);
    if (it === 'ale') { this.push(k, 1.25); this.on.boost?.(k, 2); }
    else if (it === 'shield') { k.shield = 9 * k.S.shd; this.on.shield?.(k); }
    else if (it === 'bell') this.emit('bell', k.i);
    else if (it === 'grease') this.emit('throw', it, k.i, n(k.x - fx * 2.6), n(k.y), n(k.z - fz * 2.6), n(k.dir), n(mod(k.s - 2.6, this.track.len)), t, -1);
    else { const b = back && it === 'cabbage' ? -1 : 1, target = it === 'goose' ? this.order[k.place - 2]?.i ?? -1 : -1; this.emit('throw', it, k.i, n(k.x + fx * 2.4 * b), n(k.y), n(k.z + fz * 2.4 * b), n(b < 0 ? k.dir + Math.PI : k.dir), n(mod(k.s + 2.4 * b, this.track.len)), t, target); }
    this.on.use?.(k, it); if (--k.num <= 0) { k.item = ''; k.num = 0; }
  }
  give(k) {
    const n = this.karts.length, f = n < 2 ? 1 : (k.place - 1) / (n - 1), tab = ODDS[f === 0 ? 0 : f < .4 ? 1 : f < .8 ? 2 : 3]; let q = this.rnd() * Object.values(tab).reduce((a, b) => a + b, 0), it = 'ale';
    for (const [a, w] of Object.entries(tab)) if ((q -= w) <= 0) { it = a; break; } k.next = it === 'ale3' ? ['ale', 3] : [it, this.rnd() < k.S.luck ? 2 : 1]; k.roll = 1.1; this.on.roll?.(k);
  }

  bumps() {
    for (const k of this.karts) if (this.mine.has(k.i) && k.out <= 0) for (const o of this.karts) {
      if (o === k || o.out > 0 || Math.abs(o.y - k.y) > 1.4) continue; const dx = k.x - o.x, dz = k.z - o.z, d = Math.hypot(dx, dz) || .01, m = R * 2; if (d >= m) continue;
      const wk = k.S.wt, wo = o.S.wt, f = wo / (wk + wo), nx = dx / d, nz = dz / d; k.x += nx * (m - d) * f; k.z += nz * (m - d) * f;
      const rel = (Math.sin(o.dir) * o.v - Math.sin(k.dir) * k.v) * nx + (Math.cos(o.dir) * o.v - Math.cos(k.dir) * k.v) * nz; const push = Math.max(1.5, rel) * f * 1.1 * o.S.ram;
      if (k.kx * nx + k.kz * nz < push) { k.kx += nx * push; k.kz += nz * push; if (rel > 2) this.on.bump?.(k, .3, o); }
    }
  }
  moveEnt(e, dt) {
    const T = this.track; e.age += dt;
    if (e.kind === 'grease') { return; }
    const sp = e.kind === 'goose' ? this.cls.top * 1.5 : this.cls.top * 1.6;
    if (e.kind === 'goose') { const o = this.karts[e.target]; let want; const p = T.at(e.s + 9, 0); want = Math.atan2(p.x - e.x, p.z - e.z); if (o && Math.hypot(o.x - e.x, o.z - e.z) < 16) want = Math.atan2(o.x - e.x, o.z - e.z); e.dir += clamp(angDiff(e.dir, want), -5 * dt, 5 * dt); }
    e.x += Math.sin(e.dir) * sp * dt; e.z += Math.cos(e.dir) * sp * dt; const q = T.locate(e.x, e.z, e.s); e.s = q.s;
    const lim = T.lim[q.i] - .4; if (Math.abs(q.d) > lim) { const sg = Math.sign(q.d), nx = -T.tz[q.i] * sg, nz = T.tx[q.i] * sg, o = T.edge[q.i] && e.kind === 'cabbage' ? 0 : Math.abs(q.d) - lim, ux = Math.sin(e.dir), uz = Math.cos(e.dir), un = ux * nx + uz * nz; e.x -= nx * o; e.z -= nz * o; if (un > 0 && o) { e.dir = Math.atan2(ux - 2 * nx * un, uz - 2 * nz * un); e.bounce = (e.bounce || 0) + 1; this.on.bounce?.(e); } }
    if (e.kind === 'goose') { const o = this.karts[e.target], g = T.ground(e.s) + .5; e.y += ((o && Math.hypot(o.x - e.x, o.z - e.z) < 10 ? o.y + .3 : g) - e.y) * Math.min(1, dt * 10); }
    else { const g = T.void(e.s, q.d) ? -99 : T.ground(e.s); if (e.y > g + .05) { e.vy -= GRAV * dt; e.y += e.vy * dt; if (e.y < g) { e.y = g; e.vy = 0; } } else { e.y = g; e.vy = 0; } }
  }
  things(dt) {
    const T = this.track;
    for (const e of [...this.ents.values()]) {
      this.moveEnt(e, dt); if (e.age > (e.kind === 'grease' ? 45 : e.kind === 'goose' ? 14 : 7) || e.bounce > 5 || e.y < T.deep(e.s) - .7 && e.kind === 'cabbage') { this.ents.delete(e.key); continue; }
      for (const k of this.karts) {
        if (!this.mine.has(k.i) || k.out > 0 || k.i === e.by && e.age < .6 || k.inv > 0) continue; const r = e.kind === 'grease' ? 1.35 : 1.75; if (Math.hypot(k.x - e.x, k.z - e.z) > r || Math.abs(k.y - e.y) > 1.3) continue;
        const safe = k.shield > 0; if (safe) { k.shield = 0; k.inv = .6; } else this.spin(k, e.kind === 'grease' ? 1 : 1.3); this.emit('hit', e.key, k.i, safe ? 1 : 0); break;
      }
    }
    for (let i = 0; i < this.box.length; i++) {
      if (this.box[i] > 0) { this.box[i] -= dt; continue; } const b = T.boxes[i];
      for (const k of this.karts) if (Math.abs(k.x - b.x) < 1.7 && Math.abs(k.z - b.z) < 1.7 && Math.abs(k.y - b.y) < 2.2 && k.out <= 0) { this.box[i] = 3; this.on.box?.(b, k, i); if (this.mine.has(k.i) && !k.item && !k.roll && !k.fin) this.give(k); break; }
    }
  }

  // Computer racers steer towards a point ahead of them, stay near the people, and use their items after a moment.
  think(k, dt) {
    const T = this.track, a = k.ai, ahead = 7 + k.v * .42, i = Math.floor(mod(k.s + ahead, T.len) / T.step) % T.n; a.t -= dt;
    let bend = 0; for (let q = 4; q < 34; q += 5) bend += T.curv[(i + q) % T.n] / 6;
    const narrow = T.lim[(i + 8) % T.n] < 6.4 ? .35 : 1; let off = clamp(a.off * .7 + bend * 60, -T.hw[i] + 1.6, T.hw[i] - 1.6) * narrow;
    for (const b of T.belts) { const ds = mod(b.s0 - k.s, T.len); if (ds < 30 || k.s > b.s0 - 1 && k.s < b.s1) off = T.hw[i] * .5 + a.off * .45; } // keep to the walkway that helps
    for (const e of this.ents.values()) if (e.kind === 'grease') { const ds = mod(e.s - k.s, T.len); if (ds < 22) { const q = T.locate(e.x, e.z, e.s); if (Math.abs(q.d - off) < 1.8 && a.r() < .9) off = q.d + (q.d > 0 ? -3 : 3); } }
    const p = T.at(k.s + ahead, off), e = angDiff(k.dir, Math.atan2(p.x - k.x, p.z - k.z)), s = clamp(-e * 2.6, -1, 1);
    let sharp = 0; for (let q = 6; q < 26; q += 4) sharp = Math.max(sharp, Math.abs(T.curv[(Math.floor(k.s / T.step) + q) % T.n]));
    let lead = -1e9; for (const o of this.karts) if (!o.bot && !o.fin) lead = Math.max(lead, o.prog);
    const band = lead > -1e8 && !k.fin ? clamp((lead - k.prog) / 500, -.07, .09) : 0, top = this.cls.skill + band + (3.5 - k.i) * .004 + (k.i * 37 % 8) * .004;
    const v = Math.sqrt(33 / Math.max(.02, sharp)) * 1.12; let use = false;
    if (k.out > 0 || a.stuck > 3) a.stuck = 0; else if ((k.v < 1.5 || a.stuck > 1.2) && this.t > 2 && k.spin <= 0) a.stuck += dt; else a.stuck = Math.max(0, a.stuck - dt * 2);
    if (k.item && a.t < 0 && !k.fin) { const near = this.order[k.place - 2]; use = k.item === 'ale' ? sharp < .035 : k.item === 'cabbage' ? near && Math.abs(e) < .1 && near.prog - k.prog < 40 : true; if (use || a.t < -9) { use = true; a.t = 1.5 + a.r() * 5; k.wasI = false; } } else if (!k.item) a.t = Math.max(a.t, .8 + a.r());
    return { a: this.t < 0 ? this.t > -.6 - k.i * .1 : k.v < v || k.boost > 0, b: k.v > v * 1.25 && !(k.boost > 0) || a.stuck > 1.2 && a.stuck < 2.2, s: a.stuck > 1.2 ? -s : s, d: false, i: use, top: k.fin ? .7 : top };
  }

  // Compact form for the network.
  pack(k) { const n = (v, d = 2) => +v.toFixed(d); return [k.i, n(k.x), n(k.y), n(k.z), n(k.dir, 3), n(k.yaw, 3), n(k.v), n(k.st, 1), k.drift * (k.charge > LV2 ? 3 : k.charge > LV1 ? 2 : k.drift ? 1 : 0), (k.boost > 0) | (k.spin > 0) << 1 | (k.small > 0) << 2 | (k.shield > 0) << 3 | (k.out > 0) << 4 | (k.air > .1) << 5 | (k.trick > 0) << 6 | (k.grass ? 128 : 0), n(k.prog, 1), n(k.fin, 3), k.item || 0]; }
  unpack(a, now) {
    const k = this.karts[a?.[0]]; if (!k || this.mine.has(k.i) || a.length < 13 || a.slice(0, 12).some(v => !Number.isFinite(v))) return; const o = k.net;
    k.net = { x: a[1], y: a[2], z: a[3], dir: a[4], at: now, w: o ? clamp(angDiff(o.dir, a[4]) / Math.max(.03, now - o.at), -2.5, 2.5) : 0, vy: o ? clamp((a[2] - o.y) / Math.max(.03, now - o.at), -9, 9) : 0 };
    k.nyaw = a[5]; k.v = a[6]; k.st = a[7]; k.drift = Math.sign(a[8]); k.charge = [0, .5, 1.5, 3][Math.abs(a[8]) | 0] || 0; const f = a[9]; k.boost = f & 1 ? .3 : 0; if (f & 2 && !(k.spin > 0)) k.spin = 1.2; if (!(f & 2)) k.spin = 0; k.small = f & 4 ? 1 : 0; k.shield = f & 8 ? 1 : 0; if (f & 16 && !(k.out > 0)) this.on.splash?.(k); k.out = f & 16 ? 1 : 0; k.air = f & 32 ? .2 : 0; k.trick = f & 64 ? 1 : 0; k.grass = !!(f & 128);
    k.prog = a[10]; if (a[11] > 0 && !k.fin) { k.fin = a[11]; this.on.finish?.(k); } k.item = ITEMS[a[12]] ? a[12] : ''; k.lap = clamp(Math.floor(k.prog / this.track.len) + 1, 1, this.laps);
  }
  // Moves the karts that other computers drive: guess where they are now, and ease towards it.
  glide(dt, now) {
    for (const k of this.karts) {
      if (this.mine.has(k.i) || !k.net) continue; const q = k.net, age = Math.min(.3, now - q.at + .04), m = q.dir + q.w * age * .5, px = q.x + Math.sin(m) * k.v * age, pz = q.z + Math.cos(m) * k.v * age, py = q.y + q.vy * Math.min(age, .12);
      const far = Math.hypot(px - k.x, pz - k.z) > 9, e = far ? 1 : 1 - Math.exp(-14 * dt); if (!far && !k.out) { k.x += Math.sin(k.dir) * k.v * dt; k.z += Math.cos(k.dir) * k.v * dt; }
      k.x += (px - k.x) * e; k.y += (py - k.y) * e; k.z += (pz - k.z) * e; k.dir += angDiff(k.dir, q.dir + q.w * age) * e; k.yaw += angDiff(k.yaw, k.nyaw + q.w * age) * e; if (k.spin > 0) k.spin = Math.max(.01, k.spin - dt);
      const l = this.track.locate(k.x, k.z, far ? undefined : k.s, 12, k.y); k.s = l.s; k.d = l.d;
    }
  }
}
