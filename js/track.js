// The course: a closed curve sampled every metre. No graphics here, so the race logic can run anywhere.
import { clamp } from './util.js';
import { MAPS } from './maps.js';

const crom = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export const mod = (a, n) => ((a % n) + n) % n;
export const RIVER = [[-70, -190], [-88, -130], [-80, -90], [-85, -42], [-92, -14], [-104, -4]];
export const POND = [-108, 0, 17], WATER = 1.1;
export const TOWN = [[-138, 18], [-70, 20], [0, 24], [84, 20], [134, 22], [138, 72], [112, 112], [40, 124], [-50, 112], [-116, 86], [-142, 54]];

const WIDE = 1.2; // every road is this much wider than the plan says
export class Track {
  constructor(map = MAPS[0]) {
    const PTS = map.pts.map(([x, z, y, w, k]) => [x, z, y, w * WIDE, k]), n = PTS.length, raw = []; this.map = map; this.sky = map.water === null;
    for (let i = 0; i < n; i++) for (let j = 0; j < 200; j++) {
      const p = k => PTS[mod(i + k, n)], t = j / 200, q = [0, 1, 2, 3].map(m => crom(p(-1)[m], p(0)[m], p(1)[m], p(2)[m], t));
      q.push(p(0)[4] && p(1)[4] ? 1 : !p(0)[4] && !p(1)[4] ? 0 : p(0)[4] ? 1 - t : t); /* 0 on paved streets, 1 in the open */ raw.push(q);
    }
    let L = 0; const acc = [0]; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); acc.push(L); }
    const N = this.n = Math.round(L); this.len = L; this.step = L / N;
    for (const k of ['x', 'z', 'y', 'hw', 'open', 'tx', 'tz', 'lim', 'curv']) this[k] = new Float32Array(N);
    for (let i = 0, j = 0; i < N; i++) {
      const s = i * this.step; while (acc[j + 1] < s) j++; const u = (s - acc[j]) / (acc[j + 1] - acc[j] || 1), a = raw[j], b = raw[(j + 1) % raw.length];
      ['x', 'z', 'y', 'hw', 'open'].forEach((k, m) => { this[k][i] = a[m] + (b[m] - a[m]) * u; });
      this.y[i] = Math.max(map.low || 0, this.y[i]);
    }
    this.kind = new Uint8Array(N); this.edge = new Uint8Array(N);
    for (let i = 0; i < N; i++) { const a = mod(i - 1, N), b = (i + 1) % N, dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz); this.tx[i] = dx / l; this.tz[i] = dz / l; }
    for (let i = 0; i < N; i++) { const a = mod(i - 5, N), b = (i + 5) % N; this.curv[i] = (this.tx[a] * this.tz[b] - this.tz[a] * this.tx[b]) / (10 * this.step); } // > 0 turns right
    const near = (x, z) => { let m = 1e9, k = 0; for (let i = 0; i < N; i++) { const d = Math.hypot(this.x[i] - x, this.z[i] - z); if (d < m) { m = d; k = i; } } return k * this.step; }; this.near = near;
    // what the road is made of: every metre takes after the closest point of the plan
    const ps = PTS.map(p => near(p[0], p[1])), apart = (a, b) => { const d = Math.abs(a - b) % L; return Math.min(d, L - d); };
    for (let i = 0; i < N; i++) { let m = 1e9; ps.forEach((p, j) => { const d = apart(p, i * this.step); if (d < m) { m = d; this.kind[i] = PTS[j][4]; } }); }
    // jumps
    this.gaps = (map.gaps || []).map(({ at: [x, z], deck }) => { const mid = near(x, z); return { mid, lip: mid - 7, land: mid + 7, deck: deck && [mid - deck[0], mid + deck[1]] }; });
    for (const { deck } of this.gaps) if (deck) for (let i = 0; i < N; i++) if (i * this.step > deck[0] && i * this.step < deck[1]) this.kind[i] = 2;
    const narrow = i => [2, 3, 6].includes(this.kind[i]), gs = this.gates(), ends = []; for (let i = 0; i < N; i++) if (narrow(i) !== narrow((i + 1) % N)) ends.push(i * this.step);
    for (let i = 0; i < N; i++) {
      const s = i * this.step; let e = this.hw[i] + 1 + 5 * this.open[i];
      if (narrow(i) || this.kind[i] === 5) e = this.hw[i]; else e = Math.min(e, this.hw[i] + Math.min(99, ...ends.map(q => apart(q, s))) * .35); // funnel towards bridges and gates
      this.lim[i] = Math.min(e, 5.6 * WIDE + Math.max(0, Math.min(99, ...gs.map(q => apart(q, s))) - 2) * .4);
      // in the sky the road has a rail only in the bends, by the jumps and at the start
      if (this.kind[i] === 5) { let k = 0; for (let j = -10; j <= 6; j++) k = Math.max(k, Math.abs(this.curv[mod(i + j, N)])); this.edge[i] = k < .0235 && !this.gaps.some(g => s > g.lip - 16 && s < g.land + 12) && apart(s, 0) > 30 ? 1 : 0; }
    }
    // boost pads [s, lateral, half width, length], crates [s, laterals]
    this.pads = [...this.gaps.map(g => [g.lip - 17, 0, 6, 6]), ...map.pads.map(([x, z, d]) => [near(x, z), d * WIDE, 2, 6])];
    this.belts = (map.belts || []).map(([a, b, v]) => ({ s0: near(...a), s1: near(...b), v }));
    const row = [-5.1, -1.7, 1.7, 5.1]; this.boxes = map.boxes.map(([x, z]) => near(x, z)).flatMap(s => row.map(d => { const p = this.at(s, d); return { s, d, x: p.x, y: p.y, z: p.z }; }));
    const g = this.gaps[0]; if (g) { this.lip = g.lip; this.land = g.land; this.bridge = g.deck; }
  }
  gates() { return this._g ??= (this.map.gates || []).map(([x, z]) => this.near(x, z)); }
  idx(s) { return Math.floor(mod(s, this.len) / this.step) % this.n; }
  // Position on the course: s metres along it, d metres right of the middle.
  at(s, d = 0) {
    const f = mod(s, this.len) / this.step, i = Math.floor(f) % this.n, j = (i + 1) % this.n, u = f - Math.floor(f), L = (k) => this[k][i] + (this[k][j] - this[k][i]) * u, tx = L('tx'), tz = L('tz');
    return { x: L('x') - tz * d, z: L('z') + tx * d, y: this.ground(s), tx, tz, hw: L('hw'), lim: L('lim'), open: L('open'), curv: L('curv') };
  }
  ramp(s) { s = mod(s, this.len); for (const g of this.gaps) { const u = (s - g.lip + 9) / 9; if (u > 0 && u <= 1) return 1.7 * u * u; } return 0; }
  hole(s) { s = mod(s, this.len); for (const g of this.gaps) if (s > g.lip && s < g.land) return true; return false; }
  // Is there nothing under a cart here?
  void(s, d) { const i = this.idx(s); return this.hole(s) || this.edge[i] === 1 && Math.abs(d) > this.hw[i] + .5; }
  // Below this height a cart is lost.
  deep(s) { return this.sky ? this.y[this.idx(s)] - 15 : this.map.pit ?? WATER - .3; }
  // How fast the floor itself moves here.
  belt(s, d) { for (const b of this.belts) if (s > b.s0 && s < b.s1 && Math.abs(d) > .15 && Math.abs(d) < this.hw[this.idx(s)] - .3) return d > 0 ? b.v : -b.v; return 0; }
  ground(s) { const f = mod(s, this.len) / this.step, i = Math.floor(f) % this.n, u = f - Math.floor(f); return this.y[i] + (this.y[(i + 1) % this.n] - this.y[i]) * u + this.ramp(s); }
  // Nearest place on the course to (x, z). With a hint it only looks nearby, so nobody can skip part of a lap.
  locate(x, z, hint, reach = 12, y) {
    let best = 1e9, k = 0; const N = this.n, h = hint === undefined ? 0 : Math.round(mod(hint, this.len) / this.step), a = hint === undefined ? 0 : h - reach, b = hint === undefined ? N : h + reach;
    for (let i = a; i < b; i++) { const j = mod(i, N), dx = x - this.x[j], dz = z - this.z[j], d = dx * dx + dz * dz + (y === undefined ? 0 : 9 * (y - this.y[j]) ** 2); if (d < best) { best = d; k = j; } }
    const dx = x - this.x[k], dz = z - this.z[k], al = clamp(dx * this.tx[k] + dz * this.tz[k], -1.5, 1.5);
    return { s: mod(k * this.step + al, this.len), d: -dx * this.tz[k] + dz * this.tx[k], i: k };
  }
}
