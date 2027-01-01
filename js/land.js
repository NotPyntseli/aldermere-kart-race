// What every course is made of: land, road, decks, ramparts, rails, water, boosts, the crowd. worlds.js dresses it up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Frame } from './kit.js';
import { Plots, corners } from './plots.js';
import { house } from './builders.js';
import { rng, clamp, lerp } from './util.js';
import { mod } from './track.js';
import { buildModel, LOOKS, mat as folkMat } from './folk.js';

const PI = Math.PI;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const geo = (pos, idx, extra = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); for (const [k, [a, n]] of Object.entries(extra)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(idx); g.computeVertexNormals(); return g; };
export const paint = (w, h, f) => { const e = document.createElement('canvas'); e.width = w; e.height = h; f(e.getContext('2d')); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.anisotropy = 8; return t; };

/* ----- painted strips that follow the road ----- */
export function decal(T, scene, s0, s1, d0, d1, material, lift = .05) {
  const p = [], uv = [], ix = [], n = Math.max(1, Math.ceil((s1 - s0) / .7)); for (let i = 0; i <= n; i++) for (const d of [d0, (d0 + d1) / 2, d1]) { const q = T.at(s0 + (s1 - s0) * i / n, d); p.push(q.x, q.y + lift, q.z); uv.push((d - d0) / (d1 - d0), i / n); } for (let i = 0; i < n; i++) for (const e of [0, 1]) { const a = i * 3 + e; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  const m = new THREE.Mesh(geo(p, ix, { uv: [uv, 2] }), material); m.receiveShadow = true; scene.add(m); return m;
}
export function startLine(T, scene) {
  const map = paint(56, 8, x => { for (let i = 0; i < 28; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#241a14' : '#efe6d2'; x.fillRect(i * 2, j * 2, 2, 2); } });
  decal(T, scene, -1, 1, -T.at(0).hw, T.at(0).hw, new THREE.MeshStandardMaterial({ map, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 }), .06);
}
export function boosts(T, scene) { // the chevrons point, and run, the way you should drive
  const arrow = paint(32, 32, x => { x.fillStyle = '#7a2412'; x.fillRect(0, 0, 32, 32); x.fillStyle = '#ffc23a'; for (let j = 0; j < 14; j++) { x.fillRect(2 + j, 4 + j, 2, 9); x.fillRect(28 - j, 4 + j, 2, 9); } }); arrow.wrapT = THREE.RepeatWrapping; arrow.repeat.set(1, 2); arrow.flipY = false;
  const m = new THREE.MeshStandardMaterial({ map: arrow, emissiveMap: arrow, emissive: 0xffffff, emissiveIntensity: .75, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const [s, d, w, l] of T.pads) if (w > 3) for (const q of [-4, 0, 4]) decal(T, scene, s, s + l, q - 1.7, q + 1.7, m, .07); else decal(T, scene, s, s + l, d - w, d + w, m, .07);
  return t => { arrow.offset.y = -(t * 1.6) % 1; };
}
export function waterMaterial(o = {}) {
  const wt = { value: 0 }, m = new THREE.MeshStandardMaterial({ color: o.color ?? 0x2f5a5e, roughness: o.rough ?? .12, metalness: .1, transparent: true, opacity: o.opacity ?? .88 }); m.userData.t = wt;
  m.onBeforeCompile = s => { s.uniforms.wt = wt; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float wt;').replace('#include <normal_fragment_maps>', 'vec2 q=vW.xz; float wf=1./(1.+length(vViewPosition)*.02); vec3 wn=normalize(vec3((sin(q.x*1.7+wt*1.3+sin(q.y*.9))*.08+sin(q.y*3.1-wt*2.)*.04)*wf,1.,sin(q.y*1.3+wt*1.7+sin(q.x*1.1))*.08*wf)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);'); };
  return m;
}
/* ----- cheering people on steps by the start ----- */
export function crowd(kit, T, scene, world, r, F, spots = [[5, -1, 7], [15, -1, 7], [25, -1, 7], [36, -1, 6], [12, 1, 7]], loose = []) {
  const stands = [], piles = [[], [], []], names = Object.keys(LOOKS); let n = 0, hop = 0;
  const add = (x, z, y, ry, i) => { const m = buildModel({ ...LOOKS[names[i % 8]], tunic: [0x7d1f28, 0x35557d, 0xd9a13b, 0x3f6b4b, 0x74406b, 0x9b4a3a, 0xb8a888][i * 5 % 7], h: .92 + r() * .16 }); m.root.position.set(x, y, z); m.root.rotation.y = ry; m.rig.arms[0].rotation.z = -2.6 + r() * .6; if (i % 2) m.rig.arms[1].rotation.z = 2.5 - r() * .6; m.root.updateMatrixWorld(true); m.root.traverse(o => { if (o.isMesh) { piles[i % 3].push(o.geometry.clone().applyMatrix4(o.matrixWorld)); o.geometry.dispose(); } }); };
  for (const [s, sd, k] of spots) { const a = T.at(s), p = T.at(s, sd * (a.lim + 2.2)), y = a.y, ry = Math.atan2(p.tz * sd, -p.tx * sd), f = F(p.x, p.z, ry, y); if (!world.isFree(p.x, p.z, 7, 2.6, ry, 0)) continue; world.claim(p.x, p.z, 8, 3, ry); f.block('Brick', 0, -3, -.1, 8, 3, 2.4); for (const x of [-3, -1, 1, 3]) f.put('Stairs_Exterior_Straight', x, -.02, 0, PI, [1, .9, 1]); for (let i = 0; i < k; i++) { const q = f.world(-3.4 + i * 1.1 + r() * .3, 0, i % 2 ? -.6 : .5); add(q.x, q.z, y + (i % 2 ? .82 : .3), ry + (r() - .5) * .5, n++); } }
  for (const [x, y, z, ry] of loose) add(x, z, y, ry, n++);
  for (const list of piles) if (list.length) { const m = new THREE.Mesh(mergeGeometries(list), folkMat); m.castShadow = true; scene.add(m); stands.push(m); }
  return { cheer: () => { hop = 3; }, tick(dt, t) { hop = Math.max(0, hop - dt); stands.forEach((m, i) => { m.position.y = Math.abs(Math.sin(t * (4.6 + i * .5) + i)) * (.05 + .16 * Math.min(1, hop)); }); } };
}
export function arch(T, F, post = .55) { const p = T.at(0), f = F(p.x, p.z, Math.atan2(p.tx, p.tz) + PI, p.y), w = p.lim + post; for (const a of [-1, 1]) { f.put('Corner_ExteriorWide_Wood', a * w, 0, 0, 0, [1.7, 2.1, 1.7]); f.put('Banner', a * (w - 1.3), 5.7, .3, 0, [1, .8, 1]); } for (let x = -w + 1; x < w; x += 2) f.put('Roof_Wooden_2x1_Center', x, 6.05, 0, 0, [1.03, .8, .7]).put('Roof_Wooden_2x1_Center_Mirror', x, 6.05, 0, 0, [1.03, .8, .7]); f.block('Wood', 0, 5.75, 0, w * 2 + .8, .4, .4); }

/* ----- a course outside the town ----- */
export class Land {
  // o: wild(x, z) height of open land; wet(x, z) metres from water (below 0 is under it); bed; bank; ground: colours; rails: { kind: fn }
  constructor(kit, T, scene, o) {
    Object.assign(this, { kit, T, scene, o, r: rng(o.seed || 1), world: new Plots(), smoke: [], lights: [], ticks: [], houses: 0, trees: 0, glows: [] });
    const N = T.n; this.g = []; this.up = []; for (let i = 0; i < N; i += 2) ([2, 3, 5, 6].includes(T.kind[i]) ? this.up : this.g).push(i);
    this.mat = groundMaterial(kit, o.ground);
  }
  // nearest piece of road on the ground (gap, y, avg) and nearest raised road (ug, uy)
  near(x, z) {
    const T = this.T; let m = 1e9, k = 0, a = 0, b = 0, um = 1e9, uk = 0;
    for (const i of this.g) { const dx = x - T.x[i], dz = z - T.z[i], q = dx * dx + dz * dz, w = 1 / (q * q + .01); a += w * T.y[i]; b += w; if (q < m) { m = q; k = i; } }
    for (const i of this.up) { const dx = x - T.x[i], dz = z - T.z[i], q = dx * dx + dz * dz; if (q < um) { um = q; uk = i; } }
    const gap = Math.sqrt(m) - T.lim[k], ug = Math.sqrt(um) - T.lim[uk]; return { gap, i: k, y: T.y[k], avg: b ? a / b : 0, ug, uy: T.y[uk], any: Math.min(gap, ug) };
  }
  H(x, z, q = this.near(x, z)) {
    const o = this.o, fx = o.fix?.(x, z); if (fx !== undefined) return fx; let h = this.g.length ? lerp(q.avg, o.wild(x, z), smooth(2, o.ease || 38, q.gap)) : o.wild(x, z);
    if (o.wet) h = lerp(o.bed ?? -1.6, h, smooth(0, o.bank || 7, o.wet(x, z))); if (q.gap < 3) h = Math.min(h, q.y - .35); if (q.ug < 1.5 && q.gap > 1) h = Math.min(h, q.uy - .7); return h;
  }
  F(x, z, ry = 0, y = 0) { return Frame.at(this.kit, x, y, z, ry); }
  G(x, z, ry = 0) { return this.F(x, z, ry, this.H(x, z)); }
  runs(ok) { const T = this.T, R = []; let a = null, i0 = 0; while (i0 < T.n && ok(T.kind[i0], i0)) i0++; if (i0 === T.n) return [[0, T.len]]; for (let j = 1; j <= T.n; j++) { const i = mod(i0 + j, T.n), y = ok(T.kind[i], i); if (y && a === null) a = i0 + j; if (!y && a !== null) { R.push([a * T.step, (i0 + j) * T.step]); a = null; } } return R; }
  land(S = 640, NX = 150, cx = 0, cz = 0) {
    const pos = [], mask = [], idx = [], warp = u => Math.sign(u) * (Math.abs(u) * .62 + .38 * Math.abs(u) ** 3) * S / 2, o = this.o, W = this.T.map.water;
    for (let j = 0; j <= NX; j++) for (let i = 0; i <= NX; i++) { const x = warp(i / NX * 2 - 1) + cx, z = warp(j / NX * 2 - 1) + cz, q = this.near(x, z), y = this.H(x, z, q); pos.push(x, y, z); const m = o.mask?.(x, z, q) || [0, 0]; mask.push(m[0], 0, clamp(m[1] + smooth(3, 0, q.gap) * .35 + smooth(W + 1.2, W, y) * .9, 0, 1), 0); }
    for (let j = 0; j < NX; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const m = new THREE.Mesh(geo(pos, idx, { mx: [mask, 4] }), this.mat); m.receiveShadow = true; this.scene.add(m); return this;
  }
  // The road itself, wherever it lies on the ground or on a rampart.
  road() {
    const T = this.T, p = [], m = [], ix = []; let row = 0;
    const line = s => { const q = T.at(s), o = q.open, c = 1 - o, k = T.kind[T.idx(s)], deck = k === 3, L = deck ? [[-q.lim - .3, 0, 1, 0, .8], [-q.hw + .6, 0, 1, 1, 1], [-q.hw + .9, 0, 1, 0, 1], [0, 0, 1, 0, 1], [q.hw - .9, 0, 1, 0, 1], [q.hw - .6, 0, 1, 1, 1], [q.lim + .3, 0, 1, 0, .8]] : [[-q.lim - 1.6, -1.6, 0, 0, .3], [-q.lim - .6, 0, 0, 0, .3], [-q.hw - .5, 0, 0, 0, .35], [-q.hw - .1, 0, c, 1, .8], [-q.hw + .5, 0, c, 1, 1], [-q.hw + .9, 0, c, 0, 1], [0, 0, c, 0, 1], [q.hw - .9, 0, c, 0, 1], [q.hw - .5, 0, c, 1, 1], [q.hw + .1, 0, c, 1, .8], [q.hw + .5, 0, 0, 0, .35], [q.lim + .6, 0, 0, 0, .3], [q.lim + 1.6, -1.6, 0, 0, .3]];
      for (const [d, dy, cob, e, dirt] of L) { p.push(q.x - q.tz * d, q.y + dy + .02, q.z + q.tx * d); const t = deck || o < .5 ? 1 : 0; m.push(deck ? 1 : Math.max(cob, t * .9), e * t, dirt, 0); } return L.length; };
    for (const ok of [k => k === 0 || k === 1, k => k === 3]) for (const [a, b] of this.runs(ok)) { const n = Math.ceil((b - a + 1) / 1.5); let base = row, c = 0; for (let i = 0; i <= n; i++) { c = line(clamp(a - .5 + (b - a + 1) * i / n, a + .02, b - .02)); if (i) for (let q = 0; q < c - 1; q++) { const e = base + (i - 1) * c + q, f = e + c; ix.push(e, e + 1, f, e + 1, f + 1, f); } } row = base + (n + 1) * c; }
    if (ix.length) { const g = new THREE.Mesh(geo(p, ix, { mx: [m, 4] }), this.mat); g.receiveShadow = true; g.castShadow = true; this.scene.add(g); } return this;
  }
  // Planks on posts over water. rail(f, L, side, i) draws two metres of railing.
  decks(tint, rail, post = [1.4, 1.4]) {
    const T = this.T, plank = { WoodTrim: new THREE.Color(tint) };
    for (const [a, b] of this.runs(k => k === 2)) for (let s = a - 1, i = 0; s < b + .5; s += 2, i++) {
      const g = T.gaps.find(g => s > g.lip - 1.2 && s < g.land - .8); if (g) continue; const p = T.at(s + 1), q = T.at(s + 1.9), o = T.at(s + .1), ry = Math.atan2(p.tx, p.tz), rx = -Math.atan2(q.y - o.y, 1.8), y = (q.y + o.y) / 2, f = this.F(p.x, p.z, ry, y), w = p.hw / 5, kv = p.curv;
      for (let k = -2; k <= 2; k++) f.put('Floor_WoodDark', -k * 2 * w, .03 - (i & 1) * .006, 0, 0, [w * 1.01, 6, 1.05 * (1 - k * 2 * w * kv)], plank, rx); // the frame's x runs to the left of the road
      for (const d of [-1, 1]) rail?.(f, 1 + d * p.hw * kv, d, i, p); if (i % 3 === 0) { f.block('Wood', 0, -.5, 0, p.hw * 2, .35, .4); for (const d of [-1, 1]) f.put('Corner_ExteriorWide_Wood', d * (p.hw - .3), -y - 1.8, 0, 0, [post[0], (y + 1.75) / 3, post[1]], plank); }
    }
    for (const g of T.gaps) for (const [s, e] of [[g.lip, -1], [g.land, 1]]) { const p = T.at(s + e * .4), f = this.F(p.x, p.z, Math.atan2(p.tx, p.tz), p.y); if (T.kind[T.idx(s + e * 2)] !== 2) continue; for (let k = -2; k <= 2; k++) f.put('Floor_WoodDark_Half1', k * p.hw / 2.6 + .5, -.12 - this.r() * .15, -e * .5, (this.r() - .5) * .3, [.8, 5, .8], plank, e * (-.5 - this.r() * .5)); }
    return this;
  }
  // Stone ramparts: solid walls down to the ground, open where another road runs beneath.
  ramparts(merlon = true) {
    const T = this.T, over = (s, y) => { const p = T.at(s); let m = 1e9; for (const i of this.g) if (y - T.y[i] > 4) m = Math.min(m, Math.hypot(T.x[i] - p.x, T.z[i] - p.z) - T.hw[i]); return m; };
    for (const [a, b] of this.runs(k => k === 3)) for (let s = a, i = 0; s < b; s += 2, i++) {
      const e = T.at(s + 1), open = over(s + 1, e.y) < 2.5; for (const d of [-1, 1]) { const q = d * (e.lim + .45), A = T.at(s, q), B = T.at(s + 2, q), L = Math.hypot(B.x - A.x, B.z - A.z), f = this.F((A.x + B.x) / 2, (A.z + B.z) / 2, Math.atan2(-(B.z - A.z), B.x - A.x), (A.y + B.y) / 2), low = open ? -1.1 : Math.min(-1.2, this.H(A.x, A.z) - A.y - 1.5);
        f.block('Brick', 0, low, 0, L * 1.06, 1 - low, .7); if (merlon && i % 2 === 0) f.block('Brick', 0, 1, 0, L * .62, .6, .7); f.block('RockTrim', 0, -.35, d * 0, L * 1.06, .25, .95, 3); }
      if (open) { const f = this.F(e.x, e.z, Math.atan2(e.tx, e.tz), e.y); f.block('Brick', 0, -1.1, 0, e.lim * 2 + .8, .95, 2.15); }
    } return this;
  }
  // Something along both edges of the road. draw(f, L, side, i, e): f's x runs along the edge.
  rails(ok, draw, out = .15) {
    const T = this.T, gs = T.gates(); for (const d of [1, -1]) for (let s = 0, i = 0; s < T.len - .5; s += 2, i++) { const k = T.kind[T.idx(s + 1)]; if (!ok(k, T.idx(s + 1)) || gs.some(g => Math.abs(mod(g - s - 1 + 50, T.len) - 50) < 2.4)) continue; const e = T.at(s + 1), t = Math.min(s + 2, T.len), A = T.at(s, d * (T.at(s).lim + out)), B = T.at(t, d * (T.at(t).lim + out)), L = Math.hypot(B.x - A.x, B.z - A.z); draw(this.F((A.x + B.x) / 2, (A.z + B.z) / 2, Math.atan2(-(B.z - A.z), B.x - A.x), (A.y + B.y) / 2), L, d, i, e); } return this;
  }
  lowWall(f, L) { f.block('Brick', 0, -.3, 0, L * 1.04, 1.02, .42, 2).block('RockTrim', 0, .72, 0, L * 1.04, .1, .54, 3); }
  fence(f, L, d, i, tint) { f.put('Prop_WoodenFence_Extension' + (1 + (i & 1)), 0, -.1, 0, 0, [L / 2 * 1.02, 1.2, 1.2], tint); }
  water(color, o = {}) { const m = waterMaterial({ color, ...o }), w = new THREE.Mesh(new THREE.PlaneGeometry(o.w || 900, o.d || o.w || 900).rotateX(-PI / 2), m); w.position.set(o.x || 0, this.T.map.water, o.z || 0); w.receiveShadow = !!o.shade; this.scene.add(w); this.ticks.push((dt, t) => { m.userData.t.value = t; }); return this; }
  // Stands something beside the road if there is room: s metres along, side, gap from the edge, w by d metres.
  beside(s, side, gap, w, d, free = .5) {
    const p = this.T.at(s), q = p.lim + gap + d / 2, x = p.x - p.tz * side * q, z = p.z + p.tx * side * q, ry = Math.atan2(p.tz * side, -p.tx * side), cs = corners(x, z, w, d, ry);
    if (!this.world.isFree(x, z, w, d, ry, free)) return null; for (let i = 0; i < 4; i++) { const a = cs[i], b = cs[(i + 1) % 4]; if (this.near(...a).any < gap * .6 || this.near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).any < gap * .6) return null; }
    return { x, z, ry, cs, y: p.y, claim: () => this.world.claim(x, z, w, d, ry) };
  }
  // Houses along a stretch of road. make(o) may change the style; base(x, z) gives the floor height.
  street(s0, s1, sides, o = {}) {
    for (const side of sides) for (let s = s0; s < s1;) { const r = this.r, turned = r() < .5, c = { W: turned ? 6 : r() < .5 ? 4 : 6, L: turned ? (r() < .6 ? 8 : 6) : r() < .5 ? 8 : 6, turned, jetty: !turned && r() < .5, floors: r() < .25 ? 1 : r() < .8 ? 2 : 3 }; let done = 0;
      for (const h of [c, { W: 6, L: 6, turned: true, floors: 2 }, { W: 4, L: 6, floors: 1, jetty: false }]) { if (h.floors === 1) h.jetty = false; if (h.jetty && h.L === 8 && h.W === 4) h.L = 6; h.w = h.turned ? h.L : h.W; h.d = h.turned ? h.W : h.L; const q = this.beside(s, side, (o.back || 1.1) + (h.jetty ? 1 : 0), h.w, h.d, o.free ?? 1.1); if (!q || o.ok && !o.ok(q)) continue; q.claim(); const ys = q.cs.map(a => this.H(...a)), y = o.floor?.(q) ?? Math.max(...ys) + .05, f = this.F(q.x, q.z, q.ry, y); (o.base || ((f, h) => f.block('Brick', 0, Math.min(...ys) - y - .6, 0, h.w, y - Math.min(...ys) + .62, h.d)))(f, h, y); house(f, h, r, this.world, this.smoke); o.after?.(f, h, y); this.houses++; done = h.w; break; }
      s += done ? done + (o.gap ?? .6) : 2; } return this;
  }
  // Drops things over the open land. draw(x, z, y, q)
  scatter(n, want, ok, draw, o = {}) { const r = this.r, [x0, x1, z0, z1] = o.box || [-230, 230, -215, 205]; let c = 0; for (let i = 0; i < n && c < want; i++) { const x = lerp(x0, x1, r()), z = lerp(z0, z1, r()), q = this.near(x, z); if (q.any < (o.min ?? 2.6) || q.any > (o.max ?? 85) || this.o.wet && this.o.wet(x, z) < (o.dry ?? 5) || ok && !ok(x, z, q) || !this.world.isFree(x, z, o.size || 2.4, o.size || 2.4, 0, .6)) continue; this.world.claim(x, z, o.size || 2, o.size || 2, 0); draw(x, z, this.H(x, z, q), q); c++; } return c; }
  // A soft pool of lamplight on the road: looks like a lamp, costs almost nothing.
  glow(x, y, z, size, color, a = .5) { this.glows.push([x, y, z, size, new THREE.Color(color).multiplyScalar(a)]); return this; }
  lamp(s, side, color = 0xff9a3c, size = 9, a = .5) { const T = this.T, p = T.at(s), d = p.lim + .9, q = T.at(s, side * d), e = T.at(s, side * (d - 2)); this.F(q.x, q.z, Math.atan2(p.tz * side, -p.tx * side) - PI / 2, q.y - .1).put('Lamp'); this.glow(e.x, e.y + .09, e.z, size, color, a); return this; }
  spin(o, v) { this.scene.add(o); this.ticks.push((dt, t) => v(o, t)); return o; }
  done(extra = {}) {
    if (this.glows.length) { const tex = new THREE.CanvasTexture((() => { const e = document.createElement('canvas'); e.width = e.height = 64; const x = e.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#777'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return e; })());
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: true }), this.glows.length), M = new THREE.Matrix4(); this.glows.forEach(([x, y, z, s, c], i) => { M.makeScale(s, 1, s).setPosition(x, y, z); m.setMatrixAt(i, M); m.setColorAt(i, c); }); m.frustumCulled = false; m.renderOrder = 2; this.scene.add(m); }
    startLine(this.T, this.scene); this.ticks.push((dt, t) => this.boost(t)); this.boost = boosts(this.T, this.scene); if (this.lights.length) this.scene.add(...this.lights); const st = this.kit.build(this.scene);
    return { height: (x, z) => this.H(x, z), smoke: this.smoke.filter(Boolean), stats: { ...st, houses: this.houses, trees: this.trees }, cheer: () => this.people?.cheer(), tick: (dt, t) => { this.people?.tick(dt, t); for (const f of this.ticks) f(dt, t); }, ...extra };
  }
}

export function groundMaterial(kit, o = {}) { // mx: cobbles, brick edging, dirt; the rest is grass
  const X = kit.tex, m = new THREE.MeshStandardMaterial({ roughness: .95 }), v = (a, d) => ({ value: new THREE.Vector3(...(a || d)) });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tCob: { value: X.UnevenBrick }, tCobN: { value: X.UnevenBrick_n }, tBri: { value: X.RedBrick }, tGra: { value: X.Grass }, tDir: { value: X.Dirt }, tNoi: { value: X.Noise }, uG: v(o.grass, [1, 1, 1]), uD: v(o.dirt, [1, 1, 1]), uC: v(o.stone, [1, 1, 1]), uW: { value: o.snow || 0 }, uT: { value: o.trod ?? 1 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mx; varying vec4 vK; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=mx; vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vK; varying vec3 vW; uniform sampler2D tCob,tCobN,tBri,tGra,tDir,tNoi; uniform vec3 uG,uD,uC; uniform float uW,uT; float gCob;')
      .replace('#include <map_fragment>', `
      vec2 P=vW.xz; float n1=texture2D(tNoi,P/23.).r, n2=texture2D(tNoi,P/5.3).r, n=n1*.5+n2*.5;
      float di=smoothstep(.4,.62,vK.z+(n-.5)*.75), cb=smoothstep(.42,.6,vK.x+(n-.5)*.35), br=smoothstep(.45,.55,vK.y);
      vec3 gra=texture2D(tGra,P/3.4).rgb*mix(vec3(.86,.95,.72),vec3(1.2,1.15,.8),n1)*uG, dir=texture2D(tDir,P/3.6).rgb*vec3(1.32,1.2,1.02)*uD;
      vec3 sno=vec3(.86,.91,.98)*(.9+.14*n2); gra=mix(gra,sno,uW); dir=mix(dir,sno*.93,uW*uT*smoothstep(.25,.7,n+.18));
      vec3 cl=mix(gra,dir,di); cl=mix(cl,texture2D(tCob,P/3.2).rgb*mix(vec3(1.),vec3(1.15,1.1,1.),n1)*uC,cb); cl=mix(cl,sno,uW*cb*smoothstep(.5,.75,n)*.8); cl=mix(cl,texture2D(tBri,P/1.6).rgb*1.15,br);
      diffuseColor.rgb*=cl*(.84+.32*n1); gCob=cb*(1.-br);`)
      .replace('#include <normal_fragment_maps>', 'vec3 cn=texture2D(tCobN,vW.xz/3.2).xyz*2.-1.; normal=normalize(normal+(viewMatrix*vec4(cn.x*.7*gCob,0.,-cn.y*.7*gCob,0.)).xyz);');
  };
  return m;
}
