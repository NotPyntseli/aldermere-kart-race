// Keeps buildings from standing on top of each other.
export class Plots {
  constructor() { this.plots = []; }
  solid() {} post() {} floor() {} // the race has its own walls
  // Building plots, so nothing is built on top of anything else.
  claim(x, z, w, d, ry, kind) { this.plots.push({ x, z, w, d, ry, kind }); }
  isFree(x, z, w, d, ry, gap = 0) {
    const A = corners(x, z, w + gap, d + gap, ry);
    return !this.plots.some(p => overlap(A, corners(p.x, p.z, p.w, p.d, p.ry)));
  }
}
export function corners(x, z, w, d, ry) { const c = Math.cos(ry), s = Math.sin(ry); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2 * c + b * d / 2 * s, z - a * w / 2 * s + b * d / 2 * c]); }
function overlap(A, B) {
  for (const P of [A, B]) for (let i = 0; i < 2; i++) {
    const nx = P[i + 1][1] - P[i][1], nz = P[i][0] - P[i + 1][0], f = Q => { const v = Q.map(q => q[0] * nx + q[1] * nz); return [Math.min(...v), Math.max(...v)]; };
    const a = f(A), b = f(B); if (a[1] <= b[0] || b[1] <= a[0]) return false;
  }
  return true;
}
