// Small things the kit does not include: barrels, bread, trees, tables, lamps.
import * as THREE from 'three';
import { rng } from './util.js';

const at = (g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(b, a, h, n);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, n = 8) => new THREE.SphereGeometry(r, n, Math.max(5, n - 2));

export function defineProps(kit) {
  const P = (geo, color) => ({ mat: 'Plain', geo, color }), W = geo => ({ mat: 'Wood', geo });
  // barrel
  const prof = [[0, 0], [.27, 0], [.33, .2], [.36, .45], [.33, .7], [.27, .9], [.25, .86], [0, .86]].map(p => new THREE.Vector2(...p));
  const hoop = (y, r) => P(at(new THREE.TorusGeometry(r, .018, 5, 18), 0, y, 0, Math.PI / 2), 0x3a3634);
  kit.define('Barrel', [W(new THREE.LatheGeometry(prof, 14)), hoop(.17, .325), hoop(.72, .328), hoop(.45, .362)]);
  // table and bench, 2 m long
  const legs = (w, d, h) => [-1, 1].flatMap(a => [-1, 1].map(b => W(at(box(.09, h, .09), a * w, h / 2, b * d))));
  kit.define('Table', [W(at(box(2, .07, .85), 0, .78, 0)), ...legs(.85, .32, .75), W(at(box(1.7, .06, .06), 0, .3, 0))]);
  kit.define('Bench', [W(at(box(1.9, .06, .34), 0, .46, 0)), ...legs(.8, .11, .44)]);
  kit.define('Counter', [W(at(box(2, .08, .8), 0, 1.02, 0)), W(at(box(1.94, 1, .6), 0, .5, 0))]);
  kit.define('Mugs', [[-.6, .1], [.1, -.2], [.55, .15]].flatMap(([x, z]) => [P(at(cyl(.05, .055, .15, 9), x, .89, z), 0x8d6a45), P(at(cyl(.045, .045, .02, 9), x, .965, z), 0xf3e6c4)]));
  const r = rng(4), pile = (n, w, d, y, f) => Array.from({ length: n }, (_, i) => f((r() - .5) * w, y + (i > n * .65 ? .1 : 0), (r() - .5) * d, r));
  kit.define('Bread', pile(14, 1.6, .55, .9, (x, y, z, r) => P(at(ball(.12, 9), x, y, z, 0, r() * 3, 0, 1.45, .75, .95), [0xc98743, 0xb87333, 0xdba45c][r() * 3 | 0])));
  kit.define('Apples', pile(34, 1.6, .55, .88, (x, y, z, r) => P(at(ball(.065, 7), x, y, z), [0xb7352a, 0xc94f33, 0x9cab3b][r() * 3 | 0])));
  kit.define('Cabbages', pile(13, 1.6, .55, .93, (x, y, z, r) => P(at(new THREE.IcosahedronGeometry(.14, 1), x, y, z, r(), r()), [0x7fa04a, 0x98b45f, 0x7b4a72][r() * 3 | 0])));
  kit.define('Cloth', Array.from({ length: 9 }, (_, i) => P(at(cyl(.1, .1, .7, 12), -.8 + i * .2, .92, 0, Math.PI / 2), [0x8b2f35, 0x2f4f7a, 0xc79a3a, 0x3f6b4b, 0x74406b, 0xd8c9a8][i % 6])));
  kit.define('Pots', pile(9, 1.6, .5, .82, (x, y, z, r) => P(at(new THREE.LatheGeometry([[.0, 0], [.07, 0], [.12, .1], [.09, .2], [.06, .24], [.08, .28]].map(p => new THREE.Vector2(...p)), 10), x, .82, z), [0xa8583a, 0x8c6b4e, 0x5e7580][r() * 3 | 0])));
  kit.define('Anvil', [W(at(cyl(.26, .23, .55, 12), 0, .275, 0)), P(at(box(.2, .16, .26), 0, .62, 0), 0x3d3f45), P(at(box(.55, .13, .22), 0, .76, 0), 0x54575e), P(at(cyl(.02, .09, .28, 8), -.4, .77, 0, 0, 0, -Math.PI / 2), 0x54575e)]);
  kit.define('Hay', [P(at(ball(.9, 12), 0, .2, 0, 0, 0, 0, 1, .85, 1), 0xc9a549), ...pile(26, 2, 2, .1, (x, y, z, r) => P(at(box(.5, .03, .05), x * .8, .1 + r() * .6 * (1 - Math.hypot(x, z) * .6), z * .8, r(), r() * 6, r()), 0xdabb62))]);
  kit.define('Lamp', [W(at(box(.13, 3.1, .13), 0, 1.55, 0)), W(at(box(.62, .08, .08), .26, 2.95, 0)), P(at(cyl(.02, .16, .12, 4), .5, 2.8, 0, Math.PI, 0, 0), 0x2f2c2b), P(at(box(.2, .03, .2), .5, 2.43, 0), 0x2f2c2b), { mat: 'Glow', geo: at(box(.13, .26, .13), .5, 2.59, 0) }]);
  kit.define('Embers', [{ mat: 'Glow', geo: at(box(1, .1, .7), 0, 0, 0) }]);
  kit.define('Candle', [P(at(cyl(.03, .03, .13, 7), 0, .065, 0), 0xf0e6cf), { mat: 'Glow', geo: at(ball(.022, 6), 0, .16, 0, 0, 0, 0, 1, 1.8, 1) }]);
  kit.define('Banner', (() => { // hanging cloth with a swallow tail
    const s = new THREE.Shape([[-.55, 0], [.55, 0], [.55, -3.2], [0, -2.6], [-.55, -3.2]].map(p => new THREE.Vector2(...p)));
    const d = new THREE.Shape([[0, -.6], [.3, -1.1], [0, -1.6], [-.3, -1.1]].map(p => new THREE.Vector2(...p)));
    return [P(new THREE.ShapeGeometry(s), 0x7d1f28), P(at(new THREE.ShapeGeometry(d), 0, 0, .015), 0xe0b04a), W(at(box(1.4, .08, .08), 0, 0, 0))];
  })());
  const pen = [0x9b2d2f, 0xd9a13b, 0x35557d, 0xe6d9b8];
  kit.define('Pennant', pen.map((c, i) => P(at(new THREE.ShapeGeometry(new THREE.Shape([[-.2, 0], [.2, 0], [0, -.5]].map(p => new THREE.Vector2(...p)))), i * .6, 0, 0), c)));
  // trees: a green core with cards of the kit's leaves around it
  for (let t = 0; t < 3; t++) {
    const R = rng(20 + t), parts = [W(at(cyl(.24, .12, 3.4, 8), 0, 1.7, 0, 0, 0, (R() - .5) * .12))], N = 5 + t;
    for (let b = 0; b < N; b++) {
      const a = b / N * 6.3 + R(), d = b ? .75 + R() * .5 : 0, cx = Math.cos(a) * d, cz = Math.sin(a) * d, cy = 3.4 + (b ? R() * 1.3 : 1.7), rad = 1 + R() * .4;
      parts.push(P(at(new THREE.IcosahedronGeometry(rad * .86, 1), cx, cy, cz), [0x35521f, 0x3e5c25, 0x2f4a1e][b % 3]));
      for (let i = 0; i < 26; i++) {
        const y = 1 - 2 * (i + .5) / 26, th = i * 2.4 + b, q = Math.sqrt(1 - y * y), n = new THREE.Vector3(q * Math.cos(th), y, q * Math.sin(th)), g = new THREE.PlaneGeometry(1.15, 1.15);
        const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n.clone().add(new THREE.Vector3(R() - .5, R() - .2, R() - .5).multiplyScalar(.9)).normalize());
        g.applyMatrix4(new THREE.Matrix4().compose(n.clone().multiplyScalar(rad * .92).add(new THREE.Vector3(cx, cy, cz)), rot, new THREE.Vector3(1, 1, 1)));
        for (let k = 0; k < 4; k++) g.attributes.normal.setXYZ(k, n.x, n.y * .7 + .3, n.z);
        parts.push({ mat: 'Vine', geo: g });
      }
    }
    kit.define('Tree' + t, parts);
  }
}
