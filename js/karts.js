// Carts, their drivers, thrown things and the floating crates.
import * as THREE from 'three';
import { Part, buildModel, LOOKS, mat } from './folk.js';
import { RACERS } from './sim.js';
import { clamp, lerp } from './util.js';

const PI = Math.PI, box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14, open) => new THREE.CylinderGeometry(b, a, h, n, 1, open), ball = new THREE.SphereGeometry(1, 14, 10);
const OAK = 0x9a6a3c, DARK = 0x5a3a22, PALE = 0xc0935a, IRON = 0x4a4a50, GOLD = 0xd9a13b;

function wheel(r, w = .16, kind = 0) { // spoked, lying across the x axis
  const p = new Part(); p.add(new THREE.TorusGeometry(r - .05, .062, 7, 20), DARK, 0, 0, 0, [0, PI / 2, 0], [1, 1, w / .124]).add(new THREE.TorusGeometry(r, kind ? .034 : .022, 5, 20), RIM[kind], 0, 0, 0, [0, PI / 2, 0], [1, 1, w / .05]).add(cyl(.09, .09, w + .1, 10), OAK, 0, 0, 0, [0, 0, PI / 2]).add(ball, IRON, 0, 0, 0, [0, 0, 0], [w / 2 + .07, .045, .045]);
  if (kind === 2 || kind === 5) for (let i = 0; i < 12; i++) { const a = i * PI / 6; p.add(new THREE.ConeGeometry(.035, .09, 4), RIM[kind], 0, Math.cos(a) * (r + .04), Math.sin(a) * (r + .04), [a, 0, 0]); }
  for (let i = 0; i < 4; i++) p.add(box(.05, r * 1.86, .06), kind > 3 ? GOLD : kind === 3 ? RED : PALE, 0, 0, 0, [i * PI / 4, 0, 0]); return p.mesh();
}
function hull(kind, color) {
  const p = new Part(), dk = new THREE.Color(color).multiplyScalar(.62);
  p.add(box(.12, .12, 1.9), DARK, -.3, .34, 0).add(box(.12, .12, 1.9), DARK, .3, .34, 0).add(cyl(.05, .05, 1.55, 8), DARK, 0, .36, .78, [0, 0, PI / 2]).add(cyl(.055, .055, 1.65, 8), DARK, 0, .4, -.72, [0, 0, PI / 2]);
  if (kind === 'barrel') { // a cask on its side with the top cut open
    const prof = [[.36, -1.02], [.45, -.7], [.52, -.25], [.53, .1], [.5, .5], [.42, .9], [.36, 1.05]].map(q => new THREE.Vector2(...q));
    p.add(new THREE.LatheGeometry(prof, 18, PI * .5 + .75, PI * 2 - 1.5), OAK, 0, .72, 0, [PI / 2, 0, 0]).add(cyl(.36, .36, .04, 18), PALE, 0, .72, 1.03, [PI / 2, 0, 0]).add(cyl(.37, .37, .04, 18), PALE, 0, .72, -1, [PI / 2, 0, 0]);
    for (const [z, r] of [[-.82, .435], [-.45, .505], [.62, .485], [.92, .425]]) p.add(new THREE.TorusGeometry(r, .03, 6, 22), z > .5 || z < -.7 ? color : IRON, 0, .72, z);
    p.add(new THREE.LatheGeometry(prof.slice(4), 18), OAK, 0, .72, 0, [PI / 2, 0, 0]).add(cyl(.05, .07, .16, 8), GOLD, 0, .6, 1.12, [PI / 2, 0, 0]).add(box(.05, .13, .05), GOLD, 0, .7, 1.17);
  } else if (kind === 'tub') {
    const o = [[.0, .32], [.46, .34], [.55, .95], [.5, .95], [.43, .42], [0, .42]].map(q => new THREE.Vector2(...q)); p.add(new THREE.LatheGeometry(o, 22), PALE, 0, 0, 0, [0, 0, 0], [1.05, 1, 1.75]);
    for (const [y, r] of [[.5, .487], [.8, .535]]) p.add(new THREE.TorusGeometry(r, .024, 6, 26), color, 0, y, 0, [PI / 2, 0, 0], [1.05, 1.75, 1.4]);
    p.add(cyl(.02, .1, .5, 8), GOLD, 0, 1.02, .98, [.5, 0, 0]).add(ball, GOLD, 0, 1.28, 1.1, [0, 0, 0], [.09, .09, .09]);
  } else if (kind === 'chariot') {
    p.add(box(1, .08, 1.9), OAK, 0, .43, -.05).add(new THREE.CylinderGeometry(.62, .52, .72, 18, 1, true, -1.35, 2.7), color, 0, .8, .38, [0, 0, 0], [1, 1, 1.12]).add(new THREE.CylinderGeometry(.635, .62, .07, 18, 1, true, -1.35, 2.7), GOLD, 0, 1.17, .38, [0, 0, 0], [1, 1, 1.12]);
    for (const a of [-1, 1]) p.add(box(.06, .42, 1.15), color, a * .56, .66, -.32, [0, 0, 0]).add(box(.09, .06, 1.2), GOLD, a * .57, .89, -.32).add(cyl(.3, .3, .05, 18), GOLD, a * .61, .68, -.35, [0, 0, PI / 2]).add(cyl(.21, .21, .07, 18), dk, a * .61, .68, -.35, [0, 0, PI / 2]);
    p.add(ball, GOLD, 0, .82, 1.1, [0, 0, 0], [.17, .2, .08]).add(box(1, .4, .06), color, 0, .65, -.95);
  } else { // wagon: planks with a wedge nose
    p.add(box(1.06, .1, 2), OAK, 0, .42, -.05);
    for (const a of [-1, 1]) for (const y of [.58, .8]) p.add(box(.07, .17, 1.9), y > .7 ? color : OAK, a * (.52 + (y - .5) * .16), y, -.08, [0, 0, -a * .16]);
    for (const y of [.58, .8]) p.add(box(1.1, .17, .07), y > .7 ? color : OAK, 0, y, -1).add(box(1.02, .17, .07), OAK, 0, y - .05, .95 - (y - .5) * .3, [-.35, 0, 0]);
    p.add(box(.98, .06, .7), color, 0, .74, .74, [.42, 0, 0]).add(cyl(.02, .06, .3, 6), IRON, -.3, .66, 1.12, [PI / 2, 0, 0]).add(cyl(.02, .06, .3, 6), IRON, .3, .66, 1.12, [PI / 2, 0, 0]);
  }
  p.add(box(.7, .5, .07), DARK, 0, .95, -.62, [-.15, 0, 0]).add(cyl(.025, .02, 1.3, 6), PALE, -.42, 1.45, -.86).add(cyl(.02, .02, .5, 6), IRON, 0, .92, .5, [-.7, 0, 0]);
  const flag = new THREE.Shape([[0, 0], [-.0, -.36], [.62, -.18]].map(q => new THREE.Vector2(...q))); p.add(new THREE.ShapeGeometry(flag), color, -.42, 2.08, -.88, [0, PI / 2, 0]);
  return p.mesh();
}
const label = name => { const e = document.createElement('canvas'), x = e.getContext('2d'); e.width = 256; e.height = 48; x.font = '600 30px "Pixelify Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 7; x.strokeStyle = '#2a1206'; x.lineJoin = 'round'; x.strokeText(name, 128, 25, 246); x.fillStyle = '#fff3d2'; x.fillText(name, 128, 25, 246); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false })); s.scale.set(2.6, .49, 1); s.position.y = 2.75; return s; };
const shieldMat = new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xd98a20, emissiveIntensity: .5, transparent: true, opacity: .26, roughness: .3, depthWrite: false, side: THREE.DoubleSide });

const STEEL = 0x9aa0a8, RED = 0x9b2d2f;
const NOSE = { barrel: [1.3, .62], tub: [1.14, .72], chariot: [1.34, .66], wagon: [1.06, .66] }; // where a weapon stands on each cart: height, forward
function weapon(w) { // points along z; its own origin is the pivot on top of the post
  const p = new Part(); p.add(cyl(.05, .035, .34, 8), DARK, 0, -.2, 0).add(ball, IRON, 0, -.03, 0, [0, 0, 0], [.07, .06, .07]);
  const bow = (W, z, c = OAK) => { for (const a of [-1, 1]) p.add(box(W * .56, .07, .06), c, a * W * .26, .07, z - .05, [0, a * .32, 0]).add(cyl(.009, .009, W * .62, 5), PALE, a * W * .25, .08, z - .24, [PI / 2, 0, a * 1.05 + (a > 0 ? 0 : 0)]); };
  if (w === 0) { p.add(box(.1, .1, .78), OAK, 0, .04, .1).add(cyl(.018, .012, .6, 6), PALE, 0, .11, .24, [PI / 2, 0, 0]); bow(.8, .44); }
  if (w === 1) { p.add(box(.13, .12, .84), OAK, 0, .04, .1).add(box(.13, .3, .34), DARK, 0, .25, .02).add(box(.16, .05, .38), IRON, 0, .41, .02).add(cyl(.02, .02, .3, 6), IRON, .14, .18, -.2, [0, 0, .9]); bow(.86, .46, DARK); }
  if (w === 2) { p.add(box(.1, .1, .78), DARK, 0, .04, .1).add(cyl(.018, .018, .6, 6), PALE, 0, .11, .28, [PI / 2, 0, 0]).add(ball, 0xff8a20, 0, .12, .62, [0, 0, 0], [.07, .07, .12]).add(ball, 0xffd060, 0, .13, .7, [0, 0, 0], [.04, .04, .08]); bow(.86, .44, RED); }
  if (w === 3) { p.add(box(.74, .34, .5), OAK, 0, .16, 0).add(box(.8, .06, .54), IRON, 0, .35, 0).add(box(.8, .06, .54), IRON, 0, -.01, 0); for (let i = 0; i < 5; i++) for (const y of [.09, .24]) p.add(cyl(.018, .018, .3, 5), PALE, (i - 2) * .14, y, .36, [PI / 2, 0, 0]).add(cyl(.035, .001, .1, 5), STEEL, (i - 2) * .14, y, .55, [PI / 2, 0, 0]); }
  if (w === 4) { p.add(ball, 0xb87333, 0, .16, -.12, [0, 0, 0], [.24, .22, .26]).add(cyl(.09, .07, .55, 10), 0xb87333, 0, .16, .32, [PI / 2, 0, 0]).add(cyl(.07, .13, .14, 10), GOLD, 0, .16, .64, [PI / 2, 0, 0]).add(cyl(.05, .05, .16, 8), IRON, 0, .4, -.12).add(new THREE.TorusGeometry(.24, .025, 6, 18), IRON, 0, .16, -.12, [0, PI / 2, 0]); }
  if (w === 5) { for (const a of [-1, 1]) p.add(box(.07, .1, .9), DARK, a * .24, 0, 0).add(box(.07, .5, .07), OAK, a * .24, .24, .16); p.add(cyl(.045, .045, .6, 8), IRON, 0, .44, .16, [0, 0, PI / 2]).add(box(.08, .08, .86), PALE, 0, .3, -.2, [-.55, 0, 0]).add(new THREE.SphereGeometry(.17, 10, 6, 0, 6.29, 1.6, 1.5), OAK, 0, .16, -.58).add(new THREE.IcosahedronGeometry(.15, 0), 0x8b8b86, 0, .2, -.58); }
  if (w === 6) { p.add(box(.16, .14, 1.15), DARK, 0, .05, .12).add(cyl(.03, .03, 1.1, 7), PALE, 0, .16, .3, [PI / 2, 0, 0]).add(cyl(.075, .001, .28, 4), STEEL, 0, .16, .96, [PI / 2, 0, 0]).add(box(.34, .2, .14), IRON, 0, .1, .44); bow(1.3, .5, OAK); }
  if (w === 7) { p.add(box(.44, .16, .62), DARK, 0, .02, -.02).add(new THREE.LatheGeometry([[0, -.42], [.17, -.4], [.21, -.2], [.17, .1], [.16, .5], [.22, .58], [.22, .66], [.13, .66], [.12, .3], [0, .3]].map(q => new THREE.Vector2(...q)), 14), 0x55585f, 0, .22, 0, [PI / 2, 0, 0]); for (const z of [-.25, .1, .42]) p.add(new THREE.TorusGeometry(.19, .025, 6, 18), GOLD, 0, .22, z); }
  return p.mesh();
}
function outfit(gear, cart) { // everything bolted to the cart itself, by what has been bought
  const [, arm, , axle, ram, charm] = [...gear].map(Number), p = new Part(), c = [0, 0x6b4428, OAK, 0x7d828a, 0xaeb4bd, 0x2f7d5a][arm]; let any = false; const put = (...a) => { any = true; p.add(...a); };
  if (arm) for (const a of [-1, 1]) { put(box(.06, arm > 2 ? .5 : .42, 1.02), c, a * .7, .82, -.12, [0, 0, -a * .12]); for (const z of [-.5, .26]) put(ball, arm > 3 ? GOLD : IRON, a * .74, .94, z, [0, 0, 0], [.035, .045, .045]);
    if (arm === 2) for (const y of [.72, .9]) put(box(.03, .02, 1.02), DARK, a * .735, y, -.12, [0, 0, -a * .12]); if (arm === 3) for (let i = 0; i < 12; i++) put(new THREE.TorusGeometry(.085, .02, 5, 10), 0xa9afb8, a * (.735 + (i % 2 - .5) * .01), .7 + (i % 3) * .13, -.54 + (i >> 1) * .165, [0, PI / 2, 0]);
    if (arm === 4) put(box(.03, .06, 1.06), GOLD, a * .715, 1.05, -.12, [0, 0, -a * .12]); if (arm === 5) for (let i = 0; i < 15; i++) put(new THREE.ConeGeometry(.12, .24, 4), i % 2 ? 0x3f9a70 : 0x276b4c, a * (.72 + (i % 3) * .014), 1 - (i % 3) * .15, -.54 + Math.floor(i / 3) * .21, [PI, 0, a * .1], [.4, 1, 1]); }
  if (ram) { put(box(1.1, .16, .14), ram === 1 ? OAK : IRON, 0, .5, 1.22); for (const a of [-1, 1]) put(box(.08, .08, .5), DARK, a * .3, .44, 1.0); if (ram === 1) for (const a of [-1, 1]) put(box(.08, .2, .18), IRON, a * .4, .5, 1.22);
    if (ram === 2) for (let i = 0; i < 5; i++) put(cyl(.06, .001, .36, 6), STEEL, (i - 2) * .23, .5, 1.45, [PI / 2, 0, 0]); if (ram === 3) { put(ball, 0x6b6f76, 0, .56, 1.38, [0, 0, 0], [.27, .24, .3]); put(cyl(.13, .13, .12, 12), 0x55585f, 0, .52, 1.68, [PI / 2, 0, 0]); for (const a of [-1, 1]) { put(cyl(.045, .005, .3, 6), 0xf2ead2, a * .19, .58, 1.66, [.5, 0, a * -.5]); put(new THREE.ConeGeometry(.08, .2, 4), 0x55585f, a * .17, .82, 1.3, [0, 0, a * -.4]); } }
    if (ram === 4) for (const [x, l] of [[-.36, .5], [0, .85], [.36, .5]]) put(cyl(.13, .003, l, 8), 0xefe6cc, x, .5 + l * .06, 1.25 + l / 2, [PI / 2 - .12, 0, 0]); }
  if (axle) { const m = [0, 0x3a2a1c, PALE, STEEL, 0xd8e6f0][axle]; put(cyl(.075, .075, 1.5, 8), m, 0, .36, .78, [0, 0, PI / 2]); put(cyl(.08, .08, 1.56, 8), m, 0, .42, -.72, [0, 0, PI / 2]); }
  if (charm) { const m = [0, 0xf0e6cf, STEEL, GOLD, 0xd5dbe2, 0xe0342c][charm]; put(cyl(.01, .01, .3, 5), DARK, .4, 1.02, -.98); if (charm === 4) put(cyl(.1, .04, .16, 10), m, .4, .82, -.98); else if (charm === 1) put(ball, m, .4, .8, -.98, [0, 0, 0], [.05, .13, .06]); else put(cyl(.1, .1, .03, 12), m, .4, .8, -1, [PI / 2, 0, 0]); }
  return any ? p.mesh() : null;
}
const RIM = [IRON, 0x7d828a, 0x6a6e75, 0xb8bec6, 0xe0b040, 0xffd35c];
const barMat = c => new THREE.SpriteMaterial({ color: c, depthWrite: false, fog: false, toneMapped: false }), BAR = { bg: barMat(0x2a1206), hi: barMat(0x7dc04a), mid: barMat(0xf0a92c), lo: barMat(0xd8342c) };

export class KartView {
  constructor(ch, scene, name, gear = '000000') {
    const R = RACERS[ch], g = this.g = new THREE.Group(), b = this.body = new THREE.Group(); this.ch = ch; g.add(b); b.add(hull(R.cart, R.color));
    const m = buildModel({ ...LOOKS[R.id], robe: 0, dress: 0 }); this.gear = gear; m.rig.legs.forEach(l => { l.visible = false; }); m.root.position.set(0, -.28, -.28); this.rig = m.rig; b.add(m.root); m.rig.arms.forEach((a, i) => a.rotation.set(-1.15, 0, i ? -.28 : .28));
    this.wheels = [[-.74, .36, .78, .34], [.74, .36, .78, .34], [-.78, .42, -.72, .42], [.78, .42, -.72, .42]].map(([x, y, z, r], i) => { const h = new THREE.Group(), w = wheel(r, (i > 1 ? .2 : .16) * (+gear[2] > 1 ? 1.15 : 1), +gear[2]); h.position.set(x, y, z); h.add(w); g.add(h); return { h, w, r }; });
    const s = this.shield = new THREE.Group(); s.add(new THREE.Mesh(new THREE.SphereGeometry(1.75, 20, 14), shieldMat)); const sh = new Part(), sp = new THREE.Shape(); sp.moveTo(-.34, .38); sp.lineTo(.34, .38); sp.quadraticCurveTo(.36, -.2, 0, -.46); sp.quadraticCurveTo(-.36, -.2, -.34, .38); sh.add(new THREE.ExtrudeGeometry(sp, { depth: .07, bevelEnabled: false }), 0x9b2d2f).add(box(.1, .8, .03), GOLD, 0, -.02, .08).add(box(.62, .1, .03), GOLD, 0, .1, .08);
    for (let i = 0; i < 3; i++) { const q = sh.mesh(), h = new THREE.Group(); q.position.z = 1.55; h.rotation.y = i * PI * 2 / 3; h.add(q); s.add(h); } s.position.y = .9; s.visible = false; g.add(s);
    const fit = outfit(gear, R.cart); if (fit) b.add(fit); this.gun = new THREE.Group(); this.gun.add(weapon(+gear[0])); this.gun.position.set(0, NOSE[R.cart][0] + .12, NOSE[R.cart][1]); b.add(this.gun); this.kick = 0; this.wreck = 0;
    if (name) { this.bar = [new THREE.Sprite(BAR.bg), new THREE.Sprite(BAR.hi)]; this.bar.forEach((q, i) => { q.position.y = 2.42; q.renderOrder = 5 + i; q.visible = false; g.add(q); }); this.bar[0].scale.set(1.42, .18, 1); }
    if (name && name !== '-') g.add(this.label = label(name)); this.t = Math.random() * 9; this.pitch = 0; this.roll = 0; this.sq = 1; this.py = null; scene.add(g);
  }
  update(k, dt, track) {
    this.t += dt; const g = this.g, b = this.body, p = track && !track.hole(k.s) ? (track.ground(k.s + 1) - track.ground(k.s - 1)) / 2 : 0, al = track ? Math.cos(k.yaw - Math.atan2(track.tx[Math.floor(k.s / track.step) % track.n], track.tz[Math.floor(k.s / track.step) % track.n])) : 1;
    this.pitch = lerp(this.pitch, k.air > .1 ? clamp(-k.vy * .03, -.3, .3) : -Math.atan(p) * al, Math.min(1, dt * 9)); this.roll = lerp(this.roll, k.st * clamp(k.v / 20, 0, 1) * .1 + k.drift * .1, Math.min(1, dt * 8));
    g.visible = !(k.out > 0 && k.y < 0); g.position.set(k.x, k.y, k.z); g.rotation.set(0, k.yaw + (k.spin > 0 ? k.spin * 9.6 : 0), 0); g.rotation.order = 'YXZ'; g.rotation.x = this.pitch; if (k.trick) g.rotation.z = Math.sin(this.t * 14) * .5; else g.rotation.z = 0;
    const small = k.small > 0 ? .62 : 1; this.sq += (small - this.sq) * Math.min(1, dt * 7); g.scale.setScalar(this.sq);
    const rough = clamp(k.v / 26, 0, 1.3) * (k.grass ? 2.6 : 1) * (k.air > .1 ? 0 : 1); b.position.y = Math.sin(this.t * 31) * .012 * rough; b.rotation.set(Math.sin(this.t * 23) * .008 * rough, 0, this.roll + Math.sin(this.t * 19) * .008 * rough);
    this.wheels.forEach((w, i) => { w.w.rotation.x += k.v * dt / w.r; w.h.rotation.y = i < 2 ? -k.st * .42 : 0; });
    const r = this.rig; r.head.rotation.y = -k.st * .4; r.up.rotation.z = -this.roll * 1.3 + (k.spin > 0 ? Math.sin(this.t * 25) * .15 : 0); r.up.rotation.x = k.boost > 0 ? -.16 : .02; const cheer = k.fin || k.trick; r.arms.forEach((a, i) => { a.rotation.x = cheer || k.spin > 0 ? -2.7 + Math.sin(this.t * 13 + i * 2) * .3 : -1.15 + (i ? 1 : -1) * k.st * .22; });
    this.kick = Math.max(0, this.kick - dt * 4); this.gun.position.z = NOSE[RACERS[this.ch].cart][1] - this.kick * .22; this.gun.rotation.x = -this.kick * .18;
    this.wreck += ((k.wreck > 0 ? 1 : 0) - this.wreck) * Math.min(1, dt * 9); if (this.wreck > .01) { const q = this.wreck; b.position.y -= .2 * q; b.rotation.z += .2 * q; b.rotation.x += .1 * q; this.wheels.forEach((w, i) => { w.h.rotation.z = (i % 2 ? -1 : 1) * [.5, .75, .3, .55][i] * q; w.h.position.y = [.36, .36, .42, .42][i] - .08 * q; }); this.bent = true; } else if (this.bent) { this.bent = false; this.wheels.forEach((w, i) => { w.h.rotation.z = 0; w.h.position.y = [.36, .36, .42, .42][i]; }); }
    if (k.inv > 0 && !(k.spin > 0) && !(k.wreck > 0)) b.visible = Math.sin(this.t * 38) > -.55; else b.visible = true;
    if (this.bar) { const f = clamp(k.hp / k.mhp || 0, 0, 1), on = f < .999 && !k.fin && k.out <= 0, [bg, fg] = this.bar; bg.visible = on; fg.visible = on && f > 0; if (on) { fg.material = f > .5 ? BAR.hi : f > .25 ? BAR.mid : BAR.lo; fg.scale.set(1.32 * Math.max(.01, f), .1, 1); fg.center.x = .5 / Math.max(.01, f); } }
    this.shield.visible = k.shield > 0; this.shield.rotation.y = this.t * 2.6;
  }
  dispose(scene) { scene.remove(this.g); this.g.traverse(o => { if (o.isMesh && o.material !== shieldMat) o.geometry.dispose(); }); this.bar = null; this.label?.material.map.dispose(); this.label?.material.dispose(); }
}

/* ----- thrown things ----- */
const cabbage = () => { const p = new Part(); p.add(new THREE.IcosahedronGeometry(.5, 1), 0x7fa04a); for (let i = 0; i < 7; i++) p.add(new THREE.SphereGeometry(.56, 7, 5, 0, 1.7, .5, 1.5), i % 2 ? 0x98b45f : 0x6b8f3a, 0, 0, 0, [i * .9, i * 1.9, i]); return p.mesh(); };
const goose = () => { const g = new THREE.Group(), p = new Part(), w = 0xf6f1e6; p.add(ball, w, 0, 0, 0, [0, 0, 0], [.3, .28, .5]).add(cyl(.11, .07, .62, 8), w, 0, .3, .52, [.55, 0, 0]).add(ball, w, 0, .58, .72, [0, 0, 0], [.12, .11, .16]).add(cyl(.06, .01, .24, 6), 0xe8862c, 0, .56, .94, [PI / 2, 0, 0]).add(ball, 0x1a120c, .09, .62, .78, [0, 0, 0], [.02, .025, .025]).add(ball, 0x1a120c, -.09, .62, .78, [0, 0, 0], [.02, .025, .025]).add(cyl(.2, .02, .4, 6), w, 0, .1, -.55, [-1.8, 0, 0]); g.add(p.mesh());
  for (const a of [-1, 1]) { const q = new Part(); q.add(ball, 0xe6dfd0, a * .5, 0, -.05, [0, a * .3, 0], [.55, .04, .25]); const m = q.mesh(); m.position.set(a * .2, .12, 0); g.add(m); } return g; };
const grease = () => { const p = new Part(); for (const [x, z, s] of [[0, 0, .85], [.55, .3, .5], [-.5, .35, .55], [.1, -.6, .5], [-.4, -.4, .4]]) p.add(ball, 0xead9a0, x, .02, z, [0, 0, 0], [s, .075, s]); p.add(ball, 0xfff3c8, .1, .1, .05, [0, 0, 0], [.4, .16, .36]); return p.mesh(); };
const SHOTS = {
  bolt: () => new Part().add(cyl(.025, .025, .8, 6), PALE, 0, 0, 0, [PI / 2, 0, 0]).add(cyl(.05, .001, .16, 5), STEEL, 0, 0, .46, [PI / 2, 0, 0]).add(box(.14, .01, .16), 0xf6f1e6, 0, 0, -.36).add(box(.01, .14, .16), 0xf6f1e6, 0, 0, -.36).mesh(),
  fire: () => new Part().add(cyl(.028, .028, .8, 6), DARK, 0, 0, 0, [PI / 2, 0, 0]).add(ball, 0xff8a20, 0, 0, .4, [0, 0, 0], [.1, .1, .18]).add(ball, 0xffe08a, 0, 0, .46, [0, 0, 0], [.06, .06, .12]).mesh(),
  flame: () => new THREE.Group(), stone: () => new Part().add(new THREE.IcosahedronGeometry(.42, 1), 0x8b8b86).mesh(),
  spear: () => new Part().add(cyl(.045, .045, 1.9, 7), PALE, 0, 0, 0, [PI / 2, 0, 0]).add(cyl(.12, .001, .42, 4), STEEL, 0, 0, 1.12, [PI / 2, 0, 0]).add(box(.3, .02, .3), RED, 0, 0, -.8).mesh(), ball: () => new Part().add(ball, 0x2f3238, 0, 0, 0, [0, 0, 0], [.3, .3, .3]).mesh(),
}, spare = {}; // shots come and go quickly, so their models are kept and used again
export function thing(e) { if (e.kind === 'shot') { const m = spare[e.shot]?.pop() || SHOTS[e.shot](); m.userData.shot = e.shot; return m; } return { cabbage, goose, grease }[e.kind](); }
export function drop(m) { if (m.userData.shot) (spare[m.userData.shot] ??= []).push(m); }
export function moveThing(m, e, t) { if (e.kind === 'shot') { m.position.set(e.x, e.y, e.z); m.rotation.set(e.shot === 'stone' ? e.age * 7 : 0, e.dir, 0, 'YXZ'); m.scale.setScalar((e.crit ? 1.35 : 1) * (e.shot === 'bolt' || e.shot === 'fire' ? 1.6 : 1.1)); return; } m.position.set(e.x, e.y + (e.kind === 'cabbage' ? .5 : e.kind === 'goose' ? .35 : .03), e.z); m.rotation.y = e.dir; if (e.kind === 'cabbage') { m.rotation.order = 'YXZ'; m.rotation.x = e.age * 22; } if (e.kind === 'goose') { m.children[1].rotation.z = -Math.sin(t * 24) * .7; m.children[2].rotation.z = Math.sin(t * 24) * .7; } }

/* ----- crates from the kit, floating over the road ----- */
export class Crates {
  constructor(kit, track, scene) {
    this.b = track.boxes; this.parts = kit.pieces.Prop_Crate.map(p => { const mt = kit.mats[p.mat].clone(); mt.emissive = new THREE.Color(0xffa030); mt.emissiveIntensity = .22; const m = new THREE.InstancedMesh(p.geo, mt, this.b.length); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; });
    const e = document.createElement('canvas'); e.width = e.height = 16; const x = e.getContext('2d'); x.fillStyle = '#ffe9a8'; for (const [a, b, w, h] of [[5, 2, 6, 2], [3, 4, 3, 2], [10, 4, 3, 3], [8, 7, 3, 2], [7, 9, 2, 2], [7, 12, 2, 2]]) x.fillRect(a, b, w, h); const t = new THREE.CanvasTexture(e); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    this.q = this.b.map(b => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.setScalar(.9); scene.add(s); return s; }); this.s = this.b.map(() => 1); this.o = new THREE.Object3D();
  }
  update(t, dt, off) { this.b.forEach((b, i) => { this.s[i] += ((off?.[i] > 0 ? 0 : 1) - this.s[i]) * Math.min(1, dt * 12); const y = b.y + .55 + Math.sin(t * 2 + i) * .1, o = this.o; o.position.set(b.x, y, b.z); o.rotation.set(0, t * 1.4 + i, 0); o.scale.setScalar(Math.max(.001, this.s[i] * 1.05)); o.updateMatrix(); for (const p of this.parts) p.setMatrixAt(i, o.matrix); const q = this.q[i]; q.position.set(b.x, y + 1.75, b.z); q.visible = this.s[i] > .5; }); for (const p of this.parts) p.instanceMatrix.needsUpdate = true; }
}

/* ----- health packs: a white box with a red heart, turning over the road ----- */
export class Packs {
  constructor(track, scene) {
    const h = new THREE.Shape(); h.moveTo(0, -.3); h.bezierCurveTo(-.5, .02, -.34, .36, -.13, .33); h.quadraticCurveTo(-.03, .31, 0, .2); h.quadraticCurveTo(.03, .31, .13, .33); h.bezierCurveTo(.34, .36, .5, .02, 0, -.3); const heart = new THREE.ExtrudeGeometry(h, { depth: .05, bevelEnabled: false, curveSegments: 6 }), glow = mat.clone(); glow.emissive = new THREE.Color(0xffffff); glow.emissiveIntensity = .14;
    this.b = track.packs; this.m = this.b.map(b => { const p = new Part(); p.add(box(1.05, .8, .7), 0xf4ead2).add(box(1.1, .1, .75), 0xb88746, 0, .32, 0).add(box(1.1, .1, .75), 0xb88746, 0, -.36, 0).add(new THREE.TorusGeometry(.17, .035, 6, 14, PI), 0x4a4a50, 0, .4, 0); for (const a of [0, PI]) p.add(heart, 0xc4182e, 0, -.04, Math.cos(a) * .35, [0, a, 0]); const g = p.mesh(); g.material = glow; g.castShadow = true; g.position.set(b.x, b.y, b.z); scene.add(g); return g; }); this.s = this.b.map(() => 1);
  }
  update(t, dt, off) { this.m.forEach((m, i) => { this.s[i] += ((off?.[i] > 0 ? 0 : 1) - this.s[i]) * Math.min(1, dt * 11); m.visible = this.s[i] > .02; m.scale.setScalar(Math.max(.01, this.s[i] * 1.15)); m.position.y = this.b[i].y + 1 + Math.sin(t * 2.4 + i * 2) * .12; m.rotation.y = t * 1.7 + i; }); }
}

/* ----- dust, sparks, spray ----- */
export class Dust {
  constructor(scene, n = 700) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.z = new Float32Array(n); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.g = new Float32Array(n); this.a = new Float32Array(n);
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.z, 1));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 } }, vertexShader: 'attribute vec4 col; attribute float size; varying vec4 c; uniform float h; void main(){ c=col; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(size*h/max(.1,-p.z),h*.4); }',
      fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.35,d));\n#include <colorspace_fragment>\n}' }); const o = new THREE.Points(g, this.m); o.frustumCulled = false; scene.add(o); this.col = new THREE.Color();
  }
  add(x, y, z, vx, vy, vz, color, size, life, grav = 0, alpha = .6) { const i = this.i; this.i = (i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.col.set(color); this.c.set([this.col.r, this.col.g, this.col.b, alpha], i * 4); this.z[i] = size; this.life[i] = this.max[i] = life; this.g[i] = grav; this.a[i] = alpha; }
  burst(n, x, y, z, sp, up, color, size, life, grav) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, s = Math.random() * sp; this.add(x, y, z, Math.cos(a) * s, up * (.3 + Math.random() * .7), Math.sin(a) * s, Array.isArray(color) ? color[i % color.length] : color, size * (.6 + Math.random() * .7), life * (.6 + Math.random() * .6), grav, .9); } }
  tick(dt) { for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) { if (this.z[i]) this.z[i] = 0; continue; } this.life[i] -= dt; this.v[i * 3 + 1] -= this.g[i] * dt; for (let j = 0; j < 3; j++) this.p[i * 3 + j] += this.v[i * 3 + j] * dt; const u = Math.max(0, this.life[i] / this.max[i]); this.c[i * 4 + 3] = this.a[i] * u; if (!this.g[i]) this.z[i] += dt * .9; } for (const k of ['position', 'col', 'size']) this.geo.attributes[k].needsUpdate = true; }
}
