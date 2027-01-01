// The course: a closed curve sampled every metre. No graphics here, so the race logic can run anywhere.
import { clamp } from './util.js';

// x, z, height, half road width, zone. Zones: 0 = town street, 1 = open country, 2 = bridge.
const PTS = [
  [24, 92, 0, 7, 0], [62, 90, 0, 6.5, 0], [97, 72, 0, 6.5, 0], [111, 38, 0, 6, 0], [116, 6, .6, 6, 1], [134, -36, 4, 6.5, 1],
  [124, -78, 9, 6.5, 1], [82, -100, 13, 6, 1], [38, -90, 11.5, 6.5, 1], [16, -60, 8.5, 6.5, 1], [32, -30, 5.5, 6.5, 1], [16, -6, 4, 6.5, 1],
  [-16, -10, 4, 6.5, 1], [-36, -34, 5, 6, 1], [-66, -42, 5.4, 5, 1], [-104, -42, 4.4, 5.5, 1], [-142, -32, 2.6, 6.5, 1], [-160, 4, .8, 6.5, 1],
  [-146, 34, 0, 6, 1], [-112, 40, 0, 6, 0], [-86, 60, 0, 6, 0], [-60, 56, 0, 6, 0], [-42, 76, 0, 6, 0], [-14, 89, 0, 6.8, 0],
];
const crom = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export const mod = (a, n) => ((a % n) + n) % n;
export const RIVER = [[-70, -190], [-88, -130], [-80, -90], [-85, -42], [-92, -14], [-104, -4]];
export const POND = [-108, 0, 17], WATER = 1.1;
export const TOWN = [[-138, 18], [-70, 20], [0, 24], [84, 20], [134, 22], [138, 72], [112, 112], [40, 124], [-50, 112], [-116, 86], [-142, 54]];

export class Track {
  constructor() {
    const n = PTS.length, raw = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < 200; j++) {
      const p = k => PTS[mod(i + k, n)], t = j / 200, q = [0, 1, 2, 3].map(m => crom(p(-1)[m], p(0)[m], p(1)[m], p(2)[m], t));
      q.push(p(0)[4] === 1 && p(1)[4] === 1 ? 1 : p(0)[4] === p(1)[4] ? 0 : p(0)[4] ? 1 - t : t); raw.push(q);
    }
    let L = 0; const acc = [0]; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); acc.push(L); }
    const N = this.n = Math.round(L); this.len = L; this.step = L / N;
    for (const k of ['x', 'z', 'y', 'hw', 'open', 'tx', 'tz', 'lim', 'curv']) this[k] = new Float32Array(N);
    for (let i = 0, j = 0; i < N; i++) {
      const s = i * this.step; while (acc[j + 1] < s) j++; const u = (s - acc[j]) / (acc[j + 1] - acc[j] || 1), a = raw[j], b = raw[(j + 1) % raw.length];
      ['x', 'z', 'y', 'hw', 'open'].forEach((k, m) => { this[k][i] = a[m] + (b[m] - a[m]) * u; });
      this.y[i] = Math.max(0, this.y[i]);
    }
    for (let i = 0; i < N; i++) { const a = mod(i - 1, N), b = (i + 1) % N, dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz); this.tx[i] = dx / l; this.tz[i] = dz / l; }
    for (let i = 0; i < N; i++) { const a = mod(i - 5, N), b = (i + 5) % N; this.curv[i] = (this.tx[a] * this.tz[b] - this.tz[a] * this.tx[b]) / (10 * this.step); } // > 0 turns right
    // the broken bridge
    const near = (x, z) => { let m = 1e9, k = 0; for (let i = 0; i < N; i++) { const d = Math.hypot(this.x[i] - x, this.z[i] - z); if (d < m) { m = d; k = i; } } return k * this.step; };
    const mid = near(-85, -42); this.lip = mid - 7; this.land = mid + 7; this.bridge = [mid - 19, mid + 17];
    for (let i = 0; i < N; i++) {
      const s = i * this.step, b = s > this.bridge[0] && s < this.bridge[1]; let e = this.hw[i] + 1 + 5 * this.open[i];
      const c = Math.min(Math.abs(s - this.bridge[0]), Math.abs(s - this.bridge[1])), g = Math.min(...this.gates(near).map(q => Math.abs(q - s)));
      if (b) e = this.hw[i]; else e = Math.min(e, this.hw[i] + c * .35); // funnel towards the bridge and the gates
      this.lim[i] = Math.min(e, 5.6 + Math.max(0, g - 2) * .4);
    }
    this.near = near;
    // boost pads [s, lateral, half width, length], crates [s, laterals]
    this.pads = [[this.lip - 17, 0, 5, 6], [near(66, 90), -3, 1.7, 6], [near(56, -97), 2.5, 1.7, 6], [near(-150, -14), -2.5, 1.7, 6], [near(-46, 71), 3, 1.7, 6], [near(24, -45), -2.5, 1.7, 6]];
    const row = [-4.4, -1.5, 1.5, 4.4]; this.boxes = [near(104, 60), near(130, -62), near(20, -54), near(-26, -22), near(-128, -39), near(-74, 58)].flatMap(s => row.map(d => { const p = this.at(s, d); return { s, d, x: p.x, y: p.y, z: p.z }; }));
  }
  // health packs [s, lateral], one at a time between the rows of crates
  get packs() { return this._p ??= [[64, -2.5], [152, 3], [255, -3], [345, 3], [405, -3], [450, 2.5], [578, 0], [650, 3], [722, -2.5], [838, 2.5]].map(([s, d]) => { const p = this.at(s, d); return { s, d, x: p.x, y: p.y, z: p.z }; }); }
  gates(near = this.near) { return this._g ??= [near(113, 21), near(-139, 36), near(82, -100)]; }
  // Position on the course: s metres along it, d metres right of the middle.
  at(s, d = 0) {
    const f = mod(s, this.len) / this.step, i = Math.floor(f) % this.n, j = (i + 1) % this.n, u = f - Math.floor(f), L = (k) => this[k][i] + (this[k][j] - this[k][i]) * u, tx = L('tx'), tz = L('tz');
    return { x: L('x') - tz * d, z: L('z') + tx * d, y: this.ground(s), tx, tz, hw: L('hw'), lim: L('lim'), open: L('open'), curv: L('curv') };
  }
  ramp(s) { s = mod(s, this.len); const u = (s - this.lip + 9) / 9; return u > 0 && u <= 1 ? 1.7 * u * u : 0; }
  hole(s) { s = mod(s, this.len); return s > this.lip && s < this.land; }
  ground(s) { const f = mod(s, this.len) / this.step, i = Math.floor(f) % this.n, u = f - Math.floor(f); return this.y[i] + (this.y[(i + 1) % this.n] - this.y[i]) * u + this.ramp(s); }
  // Nearest place on the course to (x, z). With a hint it only looks nearby, so nobody can skip part of a lap.
  locate(x, z, hint, reach = 12) {
    let best = 1e9, k = 0; const N = this.n, h = hint === undefined ? 0 : Math.round(mod(hint, this.len) / this.step), a = hint === undefined ? 0 : h - reach, b = hint === undefined ? N : h + reach;
    for (let i = a; i < b; i++) { const j = mod(i, N), dx = x - this.x[j], dz = z - this.z[j], d = dx * dx + dz * dz; if (d < best) { best = d; k = j; } }
    const dx = x - this.x[k], dz = z - this.z[k], al = clamp(dx * this.tx[k] + dz * this.tz[k], -1.5, 1.5);
    return { s: mod(k * this.step + al, this.len), d: -dx * this.tz[k] + dz * this.tx[k], i: k };
  }
}
