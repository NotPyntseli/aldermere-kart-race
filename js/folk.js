// Home-made people: the racers and the crowd.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, side: THREE.DoubleSide });
export class Part { // a rigid body part built from coloured shapes
  constructor() { this.g = []; }
  add(geo, color, x = 0, y = 0, z = 0, r = [0, 0, 0], s = [1, 1, 1]) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(color); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.g.push(g); return this;
  }
  mesh() { const m = new THREE.Mesh(mergeGeometries(this.g), mat); m.castShadow = true; m.receiveShadow = true; return m; }
}
const ball = new THREE.SphereGeometry(1, 14, 10), cyl = (b, t, h, n = 12, open) => new THREE.CylinderGeometry(t, b, h, n, 1, open), lathe = (p, n = 16) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n);
const dark = (c, k) => new THREE.Color(c).multiplyScalar(k);

export function buildModel(L) {
  const skin = L.skin || 0xe3b08c, hair = L.hair || 0x4a3222, top = L.tunic, long = L.robe || L.dress, w = L.wide || 1;
  const body = new Part(), hem = long ? .06 : .62;
  body.add(lathe(long ? [[.3, hem], [.27, .35], [.2, .8], [.165, 1.02], [.2, 1.25], [.195, 1.38], [.09, 1.46], [.06, 1.47]] : [[.225, hem], [.2, .8], [.175, 1], [.205, 1.25], [.2, 1.38], [.09, 1.46], [.06, 1.47]]), top, 0, 0, 0, [0, 0, 0], [w, 1, .72 * w]);
  body.add(cyl(.172, .176, .07, 16), L.belt || 0x3b2618, 0, 1.0, 0, [0, 0, 0], [w * 1.04, 1, .75 * w]);
  body.add(ball, L.belt || 0x8a6a35, 0, 1, .135 * w, [0, 0, 0], [.03, .03, .015]);
  body.add(cyl(.052, .05, .12, 10), skin, 0, 1.5, 0); body.add(lathe([[.13, 1.4], [.1, 1.46], [.062, 1.485]]), dark(top, .7), 0, 0, 0, [0, 0, 0], [w, 1, .85]);
  if (L.apron) body.add(new THREE.CylinderGeometry(.19, long ? .275 : .235, long ? .8 : .5, 10, 1, true, -.95, 1.9), L.apron, 0, long ? .62 : .78, .012, [0, 0, 0], [w, 1, .78 * w]);
  const head = new Part(); // origin at the base of the skull
  head.add(ball, skin, 0, .12, 0, [0, 0, 0], [.104, .135, .115]).add(ball, skin, 0, .06, .025, [0, 0, 0], [.076, .075, .085]).add(ball, dark(skin, .93), 0, .105, .118, [0, 0, 0], [.018, .027, .024]);
  for (const a of [-1, 1]) head.add(ball, skin, a * .104, .11, -.005, [0, 0, 0], [.014, .03, .02]).add(ball, 0xf6f1e8, a * .038, .138, .1, [0, 0, 0], [.018, .014, .01]).add(ball, 0x2a1c14, a * .038, .138, .108, [0, 0, 0], [.009, .011, .006]).add(new THREE.BoxGeometry(.04, .009, .012), dark(L.beard || hair, .8), a * .039, .168, .107, [0, 0, a * -.12]);
  head.add(new THREE.BoxGeometry(.045, .008, .01), dark(skin, .58), 0, .055, .106);
  const cap = (r0, r1, c, y = .13) => head.add(new THREE.SphereGeometry(1, 16, 10, 0, 6.29, r0, r1), c, 0, y, -.012, [-.32, 0, 0], [.116, .142, .127]);
  if (L.hat === 'tonsure') cap(.75, 1, hair); else cap(0, 1.62, hair);
  if (L.dress || L.bun) head.add(ball, hair, 0, .1, -.075, [0, 0, 0], [.1, .12, .07]); if (L.bun) head.add(ball, hair, 0, .22, -.11, [0, 0, 0], [.06, .06, .055]);
  if (L.beard) head.add(ball, L.beard, 0, .025, .055, [.2, 0, 0], [.078, .085, .065]).add(new THREE.BoxGeometry(.075, .018, .02), L.beard, 0, .076, .108);
  if (L.hat === 'kettle') head.add(new THREE.SphereGeometry(1, 16, 8, 0, 6.29, 0, 1.57), 0x8a8f96, 0, .165, 0, [0, 0, 0], [.128, .13, .14]).add(lathe([[.12, 0], [.21, -.035], [.21, -.028], [.12, .015]], 18), 0x9da2a8, 0, .168, 0);
  if (L.hat === 'straw') head.add(lathe([[0, .12], [.09, .11], [.115, 0], [.25, -.02], [.25, -.01], [.12, .02]], 18), 0xd8b660, 0, .19, 0).add(cyl(.119, .117, .03, 16, true), 0x7d1f28, 0, .21, 0);
  if (L.hat === 'coif') head.add(new THREE.SphereGeometry(1, 16, 10, 0, 6.29, 0, 1.75), 0xf2ebdc, 0, .13, -.02, [-.42, 0, 0], [.124, .148, .132]);
  if (L.hat === 'veil') head.add(new THREE.SphereGeometry(1, 16, 10, 0, 6.29, 0, 1.6), 0xefe3cb, 0, .135, -.018, [-.4, 0, 0], [.125, .15, .135]).add(new THREE.CylinderGeometry(.11, .17, .34, 12, 1, true, 1.9, 2.5), 0xefe3cb, 0, -.02, -.015).add(cyl(.127, .127, .022, 16, true), 0xd9a13b, 0, .2, -.005, [-.2, 0, 0]);
  if (L.hat === 'hood') head.add(new THREE.SphereGeometry(1, 16, 10, 0, 6.29, 0, 1.85), dark(top, .75), 0, .125, -.028, [-.55, 0, 0], [.135, .16, .145]).add(lathe([[.21, -.13], [.15, -.03], [.11, .04]]), dark(top, .75), 0, 0, -.01);
  if (L.hat === 'feather') head.add(lathe([[0, .1], [.1, .08], [.13, 0], [.15, -.015], [.13, -.02]], 14), dark(top, .6), .01, .2, 0, [0, 0, -.14]).add(cyl(.001, .022, .3, 5), 0xf0e6cf, -.12, .33, -.07, [-.6, 0, .35], [1, 1, .3]);
  const arm = side => { // origin at the shoulder
    const p = new Part(), slv = L.apron && !L.dress ? .3 : .5;
    p.add(ball, top, 0, 0, 0, [0, 0, 0], [.07, .075, .07]).add(cyl(.052, .064, .3), top, 0, -.15, 0).add(ball, top, 0, -.3, 0, [0, 0, 0], [.052, .052, .052]);
    p.add(cyl(.036, .048, .27), slv > .4 ? top : skin, 0, -.41, .045, [-.32, 0, 0]).add(ball, skin, 0, -.575, .1, [0, 0, 0], [.04, .055, .042]).add(ball, skin, -side * .03, -.555, .125, [0, 0, 0], [.014, .03, .016]);
    if (side > 0 && L.prop === 'hammer') p.add(cyl(.014, .014, .34, 7), 0x7a5230, 0, -.585, .2, [Math.PI / 2, 0, 0]).add(new THREE.BoxGeometry(.06, .13, .065), 0x55585f, 0, -.585, .37);
    return p.mesh();
  };
  const leg = () => { const p = new Part(), c = L.legs || 0x43372c; p.add(cyl(.062, .085, .46), c, 0, -.23, 0).add(cyl(.045, .062, .36), c, 0, -.61, 0).add(cyl(.062, .066, .16), 0x3a271a, 0, -.74, 0).add(ball, 0x3a271a, 0, -.83, .045, [0, 0, 0], [.056, .045, .125]); return p.mesh(); };
  const root = new THREE.Group(), rig = { body: body.mesh(), head: head.mesh(), arms: [arm(-1), arm(1)], legs: [leg(), leg()] };
  const up = new THREE.Group(); up.add(rig.body, rig.head, ...rig.arms); root.add(up, ...rig.legs); rig.up = up;
  rig.head.position.y = 1.52; rig.arms.forEach((a, i) => a.position.set((i ? 1 : -1) * .235 * w, 1.35, 0)); rig.legs.forEach((l, i) => l.position.set((i ? 1 : -1) * .095 * w, .87, 0));
  if (long) rig.legs.forEach(l => l.scale.set(.85, 1, .85));
  if (L.prop === 'spear' || L.prop === 'staff') { const p = new Part(), h = L.prop === 'spear' ? 2.25 : 1.6; p.add(cyl(.018, .018, h, 7), 0x7a5230, 0, h / 2, 0); if (h > 2) p.add(cyl(.045, .001, .28, 4), 0xb9bdc4, 0, h + .13, 0, [0, 0, 0], [1, 1, .4]); const m = p.mesh(); m.position.set(.36 * w, 0, .25); root.add(m); rig.hold = 1; }
  if (L.prop === 'lute') { const p = new Part(); p.add(ball, 0xb87333, 0, 0, 0, [0, 0, 0], [.16, .2, .075]).add(cyl(.02, .024, .42, 8), 0x5b3a22, 0, .36, .02).add(new THREE.BoxGeometry(.05, .13, .03), 0x3b2618, 0, .6, -.01, [-.5, 0, 0]).add(cyl(.045, .045, .008, 12), 0x2a1c14, 0, .05, .073, [Math.PI / 2, 0, 0]); const m = p.mesh(); m.position.set(-.04, 1.08, .24); m.rotation.set(-.12, 0, 1.05); up.add(m); }
  root.scale.setScalar(L.h || 1);
  return { root, rig, height: 1.8 * (L.h || 1) };
}


// Looks, by name
export const LOOKS = {
  osric: { tunic: 0x7d1f28, legs: 0x3b3a40, hat: 'kettle', beard: 0x6b4a2c }, anselm: { tunic: 0x3a2f2a, hat: 'tonsure', hair: 0x8a8378, belt: 0xd8c9a8 },
  hilda: { tunic: 0x4d5a4a, legs: 0x3a2d24, apron: 0x5b3a22, hair: 0xa4502a, bun: 1, skin: 0xd9a27e, wide: 1.12 }, rolf: { tunic: 0x35557d, legs: 0x4a3a2c, apron: 0xd8cbb0, hair: 0x2c211b, beard: 0x2c211b, skin: 0xd9a27e, wide: 1.25 },
  wat: { tunic: 0x6d6a52, hat: 'hood', hair: 0xd9d6cf, beard: 0xd9d6cf, skin: 0xdcae92, h: .96 }, ysolde: { tunic: 0x74406b, hair: 0x1d1613, belt: 0xd9a13b, hat: 'veil', skin: 0x9a6343, bun: 1 },
  perrin: { tunic: 0x2f6b52, legs: 0xb8862f, hat: 'feather', hair: 0xc08a45 }, tib: { tunic: 0xd9a13b, legs: 0x5a4632, hair: 0x7a4c2a, h: .82, skin: 0xe8b796 },
};
