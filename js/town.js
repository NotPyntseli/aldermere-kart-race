// Everything you race past: road, land, houses, walls, the bridge. Built once when the page loads.
import * as THREE from 'three';
import { Frame } from './kit.js';
import { Plots, corners } from './plots.js';
import { rng, segDist, inPoly, clamp, lerp } from './util.js';
import { TOWN, RIVER, POND, WATER, mod } from './track.js';
import { ROOF, c, storey, roof, house, brickTower, neat, church, tavern, smithy, bakery, hall, stall, makeHills } from './builders.js';
import { buildModel, LOOKS, mat as folkMat } from './folk.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const river = (x, z) => { let m = Math.hypot(x - POND[0], z - POND[1]) - POND[2] + 6; for (let i = 0; i < RIVER.length - 1; i++) m = Math.min(m, segDist(x, z, RIVER[i], RIVER[i + 1])); return m; };
const wallGap = (x, z) => Math.min(...TOWN.map((p, i) => segDist(x, z, p, TOWN[(i + 1) % TOWN.length])));

export function buildTown(kit, T, scene) {
  const r = rng(77), world = new Plots(), smoke = [], lights = [], spin = [];
  // distance from the road edge limit, and the course height nearby
  const near = (x, z) => { let m = 1e9, k = 0, a = 0, b = 0; for (let i = 0; i < T.n; i += 2) { const dx = x - T.x[i], dz = z - T.z[i], q = dx * dx + dz * dz, w = 1 / (q * q + .01); a += w * T.y[i]; b += w; if (q < m) { m = q; k = i; } } return { gap: Math.sqrt(m) - T.lim[k], i: k, y: T.y[k], avg: a / b }; };
  const wild = (x, z) => 3.2 + 2.4 * Math.sin(x * .031 + 1) * Math.cos(z * .027) + 1.4 * Math.sin(x * .07 + z * .05) + 5 * smooth(60, 140, -z - 10) + smooth(170, 330, Math.hypot(x, z)) * 7;
  const height = (x, z, q = near(x, z)) => {
    const tw = inPoly(x, z, TOWN) ? 0 : smooth(0, 26, wallGap(x, z)), base = wild(x, z) * tw; let h = lerp(q.avg, base, smooth(2, 38, q.gap));
    const rv = river(x, z); h = lerp(-1.6, h, smooth(4.2, 11, rv));
    if (q.gap < 3) { const s = q.i * T.step; if (!(s > T.bridge[0] - 1 && s < T.bridge[1] + 1)) h = Math.min(h, q.y - .35); else h = Math.min(h, q.y - .5); } return h;
  };
  const H = (x, z) => height(x, z), F = (x, z, ry = 0, y = 0) => Frame.at(kit, x, y, z, ry), G = (x, z, ry = 0) => F(x, z, ry, H(x, z));

  /* ----- land ----- */
  const NX = 150, S = 640, pos = [], mask = [], idx = [], warp = u => Math.sign(u) * (Math.abs(u) * .62 + .38 * Math.abs(u) ** 3) * S / 2;
  for (let j = 0; j <= NX; j++) for (let i = 0; i <= NX; i++) {
    const x = warp(i / NX * 2 - 1) - 10, z = warp(j / NX * 2 - 1) - 5, q = near(x, z), y = height(x, z, q), town = inPoly(x, z, TOWN) ? smooth(0, 5, wallGap(x, z)) : 0; pos.push(x, y, z);
    mask.push(town * smooth(16, 5, q.gap) * .9, 0, clamp(town * .75 + smooth(3, 0, q.gap) * .35 + smooth(WATER + 1.2, WATER, y) * .9, 0, 1), 0);
  }
  for (let j = 0; j < NX; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const land = new THREE.BufferGeometry(); land.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); land.setAttribute('mx', new THREE.Float32BufferAttribute(mask, 4)); land.setIndex(idx); land.computeVertexNormals();
  const gm = groundMaterial(kit), ground = new THREE.Mesh(land, gm); ground.receiveShadow = true; scene.add(ground);

  /* ----- road ----- */
  const rp = [], rm = [], ri = [], cols = 13; let row = 0;
  const line = (s, y0) => { const p = T.at(s), o = p.open; for (const [d, dy, cob, bri, dirt, edge] of [[-p.lim - 1.6, -1.6, 0, 0, .3, 0], [-p.lim - .6, 0, 0, 0, .3, 0], [-p.hw - .5, 0, 0, 0, .35, 0], [-p.hw - .1, 0, 1 - o, 0, .8, 1], [-p.hw + .5, 0, 1 - o, 0, 1, 1], [-p.hw + .9, 0, 1 - o, 0, 1, 0], [0, 0, 1 - o, 0, 1, 0], [p.hw - .9, 0, 1 - o, 0, 1, 0], [p.hw - .5, 0, 1 - o, 0, 1, 1], [p.hw + .1, 0, 1 - o, 0, .8, 1], [p.hw + .5, 0, 0, 0, .35, 0], [p.lim + .6, 0, 0, 0, .3, 0], [p.lim + 1.6, -1.6, 0, 0, .3, 0]]) {
    const wide = Math.sign(d) * Math.max(Math.abs(d), 0); rp.push(p.x - p.tz * wide, (y0 ?? p.y) + dy + .02, p.z + p.tx * wide); const inTown = o < .5 ? 1 : 0; rm.push(Math.max(cob, inTown * .9), edge * inTown, dirt, 0); } row++; };
  const strip = (a, b) => { const n = Math.ceil((b - a) / 1.5); for (let i = 0; i <= n; i++) { line(a + (b - a) * i / n); if (i) for (let q = 0; q < cols - 1; q++) { const e = (row - 2) * cols + q, f = e + cols; ri.push(e, e + 1, f, e + 1, f + 1, f); } } };
  strip(T.bridge[1] - .5, T.len + T.bridge[0] + .5);
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('mx', new THREE.Float32BufferAttribute(rm, 4)); rg.setIndex(ri); rg.computeVertexNormals();
  const road = new THREE.Mesh(rg, gm); road.receiveShadow = true; scene.add(road);
  // start line and boost pads are painted strips that follow the road
  const decal = (s0, s1, d0, d1, material, lift = .05) => { const p = [], uv = [], ix = [], n = Math.max(1, Math.ceil((s1 - s0) / .7)); for (let i = 0; i <= n; i++) for (const d of [d0, (d0 + d1) / 2, d1]) { const q = T.at(s0 + (s1 - s0) * i / n, d); p.push(q.x, q.y + lift, q.z); uv.push((d - d0) / (d1 - d0), i / n); } for (let i = 0; i < n; i++) for (const e of [0, 1]) { const a = i * 3 + e; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, material); m.receiveShadow = true; scene.add(m); return m; };
  const paint = (w, h, f) => { const e = document.createElement('canvas'); e.width = w; e.height = h; f(e.getContext('2d')); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.anisotropy = 8; return t; };
  const chk = paint(56, 8, x => { for (let i = 0; i < 28; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#241a14' : '#efe6d2'; x.fillRect(i * 2, j * 2, 2, 2); } });
  decal(-1, 1, -T.at(0).hw, T.at(0).hw, new THREE.MeshStandardMaterial({ map: chk, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 }));
  const arrow = paint(32, 32, x => { x.fillStyle = '#7a2412'; x.fillRect(0, 0, 32, 32); x.fillStyle = '#ffc23a'; for (let j = 0; j < 14; j++) { x.fillRect(2 + j, 6 + (13 - j), 2, 9); x.fillRect(28 - j, 6 + (13 - j), 2, 9); } }); arrow.wrapT = THREE.RepeatWrapping; arrow.repeat.set(1, 2); arrow.flipY = false;
  const padMat = new THREE.MeshStandardMaterial({ map: arrow, emissiveMap: arrow, emissive: 0xffffff, emissiveIntensity: .75, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const [s, d, w, l] of T.pads) if (w > 3) for (const q of [-3.3, 0, 3.3]) decal(s, s + l, q - 1.4, q + 1.4, padMat); else decal(s, s + l, d - w, d + w, padMat);

  /* ----- water ----- */
  const wm = new THREE.MeshStandardMaterial({ color: 0x2f5a5e, roughness: .12, metalness: .1, transparent: true, opacity: .88 }); const wt = { value: 0 };
  wm.onBeforeCompile = s => { s.uniforms.wt = wt; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float wt;').replace('#include <normal_fragment_maps>', 'vec2 q=vW.xz; vec3 wn=normalize(vec3(sin(q.x*1.7+wt*1.3+sin(q.y*.9))*.08+sin(q.y*3.1-wt*2.)*.04,1.,sin(q.y*1.3+wt*1.7+sin(q.x*1.1))*.08)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);'); };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(90, 230).rotateX(-PI / 2), wm); water.position.set(-98, WATER, -92); scene.add(water);

  /* ----- the broken bridge ----- */
  const [b0, b1] = T.bridge, plank = c(0xd9c2a4);
  for (let s = b0 + 1; s < b1; s += 2) {
    if (s > T.lip - .3 && s < T.land + .6) continue; const p = T.at(s), ry = Math.atan2(p.tx, p.tz), q = T.at(s + 1), o = T.at(s - 1), rx = -Math.atan2(q.y - o.y, 2), hole = T.hole(s + 1), y = hole ? p.y : (q.y + o.y) / 2, f = Frame.at(kit, p.x, y + .03, p.z, ry);
    const tilt = hole ? -.3 : rx; for (let k = -2; k <= 2; k++) f.put('Floor_WoodDark', k * 2 * p.hw / 5, 0, 0, 0, [p.hw / 5 * 1.01, 6, 1.06], { WoodTrim: plank }, tilt);
    for (const a of [-1, 1]) { f.put('Prop_WoodenFence_Extension' + (1 + (s & 1)), a * (p.hw + .1), 0, 0, PI / 2, [1.05, 1.25, 1.4]); f.put('Corner_ExteriorWide_Wood', a * (p.hw - .3), -4.4, 0, 0, [1.4, 1.45, 1.4]); } f.block('Wood', 0, -.5, 0, p.hw * 2, .35, .4);
  }
  for (const [s, a] of [[T.lip - .2, -.5], [T.land + .8, .6]]) { const p = T.at(s - (a < 0 ? .3 : -.3)), f = Frame.at(kit, p.x, p.y, p.z, Math.atan2(p.tx, p.tz)); for (let k = -4; k <= 4; k++) if (k % 2) f.put('Floor_WoodDark_Half1', k * 1.1 + 1, -.1 - r() * .15, a < 0 ? .5 : -.5, (r() - .5) * .3, [.8, 5, .8], { WoodTrim: plank }, -a * (.5 + r() * .5)); }
  // red pennants on poles mark the jump
  for (const a of [-1, 1]) for (const s of [T.lip - 12, T.lip - 1]) { const p = T.at(s, a * (T.at(s).hw + .4)); F(p.x, p.z, Math.atan2(p.tx, p.tz) + PI, p.y).put('Corner_Exterior_Wood', 0, -.5, 0, 0, [1.2, 1.5, 1.2]).put('Banner', 0, 3.9, .15, 0, [.7, .55, 1]); }

  /* ----- town wall, gates ----- */
  const gateAt = T.gates().map(s => ({ s, ...T.at(s) })), HW = 5, TW = 2.2;
  const crown = (g, len, z) => { g.block('Brick', 0, HW, z, len, .8, .42); const n = Math.max(1, Math.round(len / 1.8)); for (let i = 0; i < n; i++) g.block('Brick', (i + .5) / n * len - len / 2, HW + .8, z, .9, .7, .42); };
  for (let i = 0; i < TOWN.length; i++) {
    const a = TOWN[i], b = TOWN[(i + 1) % TOWN.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; let run = null; const runs = [];
    for (let t = 0; t <= L; t += 1) { const x = a[0] + ux * t, z = a[1] + uz * t, ok = !gateAt.some(g => Math.hypot(g.x - x, g.z - z) < 8.2); if (ok) { run ??= [t, t]; run[1] = t; } else if (run) { runs.push(run); run = null; } } if (run) runs.push(run);
    for (const [p, q] of runs) { const m = (p + q) / 2, f = F(a[0] + ux * m, a[1] + uz * m, Math.atan2(-uz, ux)), len = q - p + 1; f.block('Brick', 0, -1, 0, len, HW + 1, TW); f.block('Brick', 0, -1, -TW / 2, len, 2, .5); crown(f, len, -TW / 2 + .2); f.block('Brick', 0, HW, TW / 2 - .15, len, .5, .3); }
    if (!gateAt.some(g => Math.hypot(g.x - a[0], g.z - a[1]) < 12)) { const f = F(a[0], a[1], Math.atan2(-uz, ux)); f.block('Brick', 0, -1, 0, 5, HW + 1.05, 5); for (const e of [-1, 1]) { crown(f, 5, e * 2.3); for (const d of [-1, 1]) f.put('Corner_ExteriorWide_Wood', e * 2.1, HW, d * 2.1, 0, [1, 1.1, 1]); } f.put('Roof_Tower_RoundTiles', 0, HW + 3.25, 0, 0, [1.08, 1, 1.08], neat); }
  }
  for (const [i, g] of gateAt.entries()) {
    const f = F(g.x, g.z, Math.atan2(g.tx, g.tz), g.y - .1), W = g.lim + .35, big = i === 2;
    for (const a of [-1, 1]) { f.block('Brick', a * (W + 2.2), -4, 0, 4.3, 4.1, 4.3); brickTower(f.sub(a * (W + 2.2), 0, 0), big ? 5 : 4, neat, r, world); world.claim(g.x - g.tz * a * (W + 2.2), g.z + g.tx * a * (W + 2.2), 5, 5, 0); }
    const s = new THREE.Shape(); s.moveTo(-W - .2, 3); s.absellipse(0, 3, W, 4.3, PI, 0, true); s.lineTo(W + .2, 3); s.lineTo(W + .2, 9.4); s.lineTo(-W - .2, 9.4); s.closePath();
    f.shape('Brick', new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false, curveSegments: 20 }), 0, 0, -1.5);
    for (let k = -3; k < 4; k++) for (const e of [-1.3, 1.3]) f.block('Brick', k * W / 3.3, 9.4, e, 1, .8, .4);
    for (const e of [0, 1]) for (const a of [-1, 1]) f.sub(0, 0, 0, e * PI).put('Banner', a * (W + 2.2), 8.6, 2.36, 0, 1.15);
  }

  /* ----- edges of the course ----- */
  const barrier = (side) => { for (let s = 0; s < T.len; s += 2) {
    if (s > b0 - 1 && s < b1 + 1) continue; const g = Math.min(...gateAt.map(q => Math.abs(mod(q.s - s + 50, T.len) - 50))); if (g < 2) continue;
    const e = T.at(s + 1), w = e.lim + .15, a = T.at(s, side * (T.at(s).lim + .15)), b = T.at(s + 2, side * (T.at(s + 2).lim + .15)), L = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(-(b.z - a.z), b.x - a.x), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, y = (a.y + b.y) / 2;
    if (e.open > .5) F(mx, mz, ry, y - .1).put('Prop_WoodenFence_' + ['Extension1', 'Extension2'][(s / 2) & 1], 0, 0, 0, 0, [L / 2 * 1.02, 1.2, 1.2]);
    else F(mx, mz, ry, y).block('Brick', 0, -.3, 0, L * 1.04, 1.02, .42, 2).block('RockTrim', 0, .72, 0, L * 1.04, .1, .54, 3);
  } }; barrier(1); barrier(-1);

  /* ----- landmarks ----- */
  const place = (x, z, ry, w, d) => { world.claim(x, z, w, d, ry); return F(x, z, ry); };
  church(place(40, 62, 0, 5, 5), r, world); world.claim(40, 53, 11, 16, 0);
  lights.push(tavern(place(8, 66, 0, 8, 10), r, world)); world.claim(8, 73, 9, 6, 0);
  { const s = smithy(place(74, 62, -.2, 9, 7), r, world); lights.push(s.light); smoke.push(s.smoke); }
  bakery(place(-14, 68, 0, 6, 9), r, world, smoke);
  hall(place(-98, 76, .5, 9, 13), r, world); world.claim(-95, 80, 18, 6, .5);
  const TT = [0xffffff, 0xe0b0a0, 0xb8c4c9, 0xd9c79a].map(c);
  for (const [x, z, ry, g, i] of [[22, 75, .1, 'Apples', 0], [28, 73, -.1, 'Cloth', 1], [52, 77, .15, 'Cabbages', 2], [58, 74, -.1, 'Pots', 3], [-28, 71, .4, 'Bread', 1]]) { world.claim(x, z, 3, 3, ry); stall(F(x, z, ry), g, TT[i], world); }
  // windmill on the hill, inside the bend
  { const x = 84, z = -70, y = H(x, z), f = F(x, z, PI * .25, y); world.claim(x, z, 6, 6, 0); f.block('Brick', 0, -3, 0, 4.4, 3.05, 4.4); brickTower(f, 4, { Plaster: c(0xfff6e6), RoundTiles: c(0xc9a08c) }, r, world);
    const w = new THREE.Group(), wood = kit.mats.Wood, cloth = new THREE.MeshStandardMaterial({ color: 0xece0c4, side: THREE.DoubleSide, roughness: 1 }); for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.rotation.z = i * PI / 2; const m = new THREE.Mesh(new THREE.BoxGeometry(.22, 7.6, .18), wood); m.position.y = 3.8; const s = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 5.6), cloth); s.position.set(.85, 4.5, .05); s.castShadow = m.castShadow = true; a.add(m, s); w.add(a); } w.position.copy(f.world(0, 11.2, 2.9)); w.rotation.y = f.ry; scene.add(w); spin.push(w); }
  // farm by the S bend, barn by the pond
  for (const [x, z, ry, W, L] of [[62, -34, .4, 6, 10], [-128, -66, .8, 6, 8], [-52, -8, 1.2, 6, 8], [150, -88, -.7, 6, 8]]) { const y = H(x, z) - .2, f = F(x, z, ry, y), t = { Plaster: c(0xf6e3c0), RoundTiles: ROOF[r() * 6 | 0] }; world.claim(x, z, W, L, ry); f.block('Brick', 0, -2.5, 0, W, 2.6, L); storey(f, W, L, 0, false, t, r, (s, i) => s === 'f' ? ['window', 'door', 'window'][i] : i % 2 ? 'window' : 'base'); smoke.push(roof(f, W, L, 3, t, r)); f.put('Hay', W / 2 + 2, 0, 1, r(), 1.1).put('Prop_Wagon', -W / 2 - 2, 0, 0, .3); }

  /* ----- the crowd by the start ----- */
  const stands = [], crowd = [[], [], []]; const names = Object.keys(LOOKS);
  { const add = (x, z, y, ry, i) => { const m = buildModel({ ...LOOKS[names[i % 8]], tunic: [0x7d1f28, 0x35557d, 0xd9a13b, 0x3f6b4b, 0x74406b, 0x9b4a3a, 0xb8a888][i * 5 % 7], h: .92 + r() * .16 }); m.root.position.set(x, y, z); m.root.rotation.y = ry; m.rig.arms[0].rotation.z = -2.6 + r() * .6; if (i % 2) m.rig.arms[1].rotation.z = 2.5 - r() * .6; m.root.updateMatrixWorld(true); m.root.traverse(o => { if (o.isMesh) crowd[i % 3].push(o.geometry.clone().applyMatrix4(o.matrixWorld)); }); };
    let n = 0; for (const [s, sd, k] of [[5, -1, 7], [15, -1, 7], [25, -1, 7], [36, -1, 6], [12, 1, 7]]) { const p = T.at(s, sd * (T.at(s).lim + 2.2)), ry = Math.atan2(p.tz * sd, -p.tx * sd), f = F(p.x, p.z, ry); if (!world.isFree(p.x, p.z, 7, 2.6, ry, 0)) continue; world.claim(p.x, p.z, 8, 3, ry); for (const x of [-3, -1, 1, 3]) f.put('Stairs_Exterior_Straight', x, -.02, 0, PI, [1, .9, 1]); for (let i = 0; i < k; i++) { const q = f.world(-3.4 + i * 1.1 + r() * .3, 0, i % 2 ? -.6 : .5); add(q.x, q.z, i % 2 ? .82 : .3, ry + (r() - .5) * .5, n++); } } }
  for (const list of crowd) if (list.length) { const m = new THREE.Mesh(mergeGeometries(list), folkMat); m.castShadow = true; scene.add(m); stands.push(m); }

  /* ----- houses along the streets ----- */
  let count = 0; const gapOf = (x, z) => near(x, z).gap;
  const tryHouse = (s, side, back = 0) => {
    const turned = r() < .5, base = { W: turned ? 6 : r() < .5 ? 4 : 6, L: turned ? (r() < .6 ? 8 : 6) : r() < .5 ? 8 : 6, turned, jetty: !turned && r() < .5, floors: r() < .18 ? 1 : r() < .72 ? 2 : 3 };
    for (const o of [base, { W: 6, L: 6, turned: true, floors: 2 }, { W: 4, L: 6, floors: 2, jetty: false }]) {
      if (o.floors === 1) o.jetty = false; if (o.jetty && o.L === 8 && o.W === 4) o.L = 6; o.w = o.turned ? o.L : o.W; o.d = o.turned ? o.W : o.L;
      const p = T.at(s), d = p.lim + 1.1 + back + o.d / 2 + (o.jetty ? 1 : 0), x = p.x - p.tz * side * d, z = p.z + p.tx * side * d, ry = Math.atan2(p.tz * side, -p.tx * side), cs = corners(x, z, o.w, o.d + (o.jetty ? 2 : 0), ry);
      if (!world.isFree(x, z, o.w, o.d, ry, 1.1) || cs.some(([a, b]) => !inPoly(a, b, TOWN) || wallGap(a, b) < 3 || gapOf(a, b) < .75) || cs.some((q, i) => gapOf((q[0] + cs[(i + 1) % 4][0]) / 2, (q[1] + cs[(i + 1) % 4][1]) / 2) < .75)) continue;
      world.claim(x, z, o.w, o.d, ry); house(F(x, z, ry), o, r, world, smoke); count++; return o.w;
    } return 0;
  };
  for (const side of [1, -1]) for (let s = 0; s < T.len;) { if (T.at(s).open > .3 || side < 0 && s > 1 && s < 44) { s += 3; continue; } const w = tryHouse(s, side); /* the market square stays open */ s += w ? w + .4 : 1.5; }
  for (const side of [1, -1]) for (let s = 0; s < T.len;) { if (T.at(s).open > .3) { s += 4; continue; } const w = count < 62 && !(side < 0 && s < 50) && tryHouse(s, side, 11 + r() * 3); s += w ? w + 5 : 4; }

  /* ----- greenery and clutter ----- */
  const leaf = [0xffffff, 0xd8e8a0, 0xb8d098].map(c); let trees = 0;
  for (let i = 0; i < 2600 && trees < 190; i++) {
    const x = (r() - .5) * 460, z = (r() - .5) * 420 - 10, q = near(x, z), inT = inPoly(x, z, TOWN); if (q.gap < 2.6 || q.gap > 85 || river(x, z) < 8 || wallGap(x, z) < 5 || !world.isFree(x, z, 2.4, 2.4, 0, 1)) continue; if (inT && r() < .4) continue;
    world.claim(x, z, inT ? 3 : 2, 2, 0); trees++; F(x, z, r() * 6, height(x, z, q) - .15).put('Tree' + (r() * 3 | 0), 0, 0, 0, 0, inT ? .8 + r() * .3 : 1 + r() * .8, { Vine: leaf[r() * 3 | 0] });
  }
  for (let i = 0; i < 60; i++) { const s = r() * T.len, p = T.at(s); if (p.open < .9 || s > b0 - 12 && s < b1 + 12) continue; const sd = r() < .5 ? 1 : -1, d = p.lim + 1.6 + r() * 3, x = p.x - p.tz * sd * d, z = p.z + p.tx * sd * d; if (gapOf(x, z) < 1.4 || !world.isFree(x, z, 2, 2, 0, .5)) continue; world.claim(x, z, 2, 2, 0); const f = G(x, z, r() * 6); if (r() < .6) f.put('Hay', 0, .15, 0, 0, 1); else f.put('Prop_Crate', 0, .2, 0, 0, .9).put('Barrel', 1, .2, .2).put('Barrel', .4, .2, 1); }
  // bales against the outside of the tight bends
  for (let i = 0; i < T.n; i += 3) { const k = T.curv[i]; if (Math.abs(k) < .038 || T.open[i] > .5) continue; const p = T.at(i * T.step, -Math.sign(k) * (T.lim[i] - .15)); F(p.x, p.z, Math.atan2(p.tx, p.tz), p.y).put('Hay', 0, 0, 0, r(), [.55, .8, .9]); }
  // pennants across the streets, lamps
  for (let s = 14; s < T.len; s += 27) { const p = T.at(s); if (p.open > .1) continue; const n = Math.ceil(p.lim * 2 / 2.4), f = F(p.x, p.z, Math.atan2(p.tx, p.tz), p.y); for (let i = 0; i < n; i++) f.put('Pennant', -p.lim + .3 + i * 2.4, 6.4 - .7 * Math.sin((i + .5) / n * PI), 0, 0, 1.25); for (const a of [-1, 1]) f.put('Corner_Exterior_Wood', a * (p.lim + .5), 0, 0, 0, [.8, 2.2, .8]); }
  // start arch
  { const p = T.at(0), f = F(p.x, p.z, Math.atan2(p.tx, p.tz) + PI), w = p.lim + .55; for (const a of [-1, 1]) { f.put('Corner_ExteriorWide_Wood', a * w, 0, 0, 0, [1.7, 2.1, 1.7]); f.put('Banner', a * (w - 1.3), 5.7, .3, 0, [1, .8, 1]); } for (let x = -w + 1; x < w; x += 2) f.put('Roof_Wooden_2x1_Center', x, 6.05, 0, 0, [1.03, .8, .7]).put('Roof_Wooden_2x1_Center_Mirror', x, 6.05, 0, 0, [1.03, .8, .7]); f.block('Wood', 0, 5.75, 0, w * 2 + .8, .4, .4); }

  scene.add(makeHills(), ...lights); const stats = kit.build(scene);
  let hop = 0;
  return { height: H, smoke: smoke.filter(Boolean), stats: { ...stats, houses: count, trees }, cheer: () => { hop = 3; },
    tick(dt, t) { wt.value = t; arrow.offset.y = -(t * 1.6) % 1; hop = Math.max(0, hop - dt); for (const w of spin) w.children.forEach((a, i) => { a.rotation.z = i * PI / 2 - t * .7; }); stands.forEach((m, i) => { m.position.y = Math.abs(Math.sin(t * (4.6 + i * .5) + i)) * (.05 + .16 * Math.min(1, hop)); }); lights.forEach((l, i) => { l.userData.b ??= l.intensity; l.intensity = l.userData.b * (.9 + .1 * Math.sin(t * 11 + i)); }); } };
}

function groundMaterial(kit) { // mx: cobbles, brick edging, dirt; the rest is grass
  const X = kit.tex, m = new THREE.MeshStandardMaterial({ roughness: .95 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tCob: { value: X.UnevenBrick }, tCobN: { value: X.UnevenBrick_n }, tBri: { value: X.RedBrick }, tGra: { value: X.Grass }, tDir: { value: X.Dirt }, tNoi: { value: X.Noise } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mx; varying vec4 vK; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=mx; vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vK; varying vec3 vW; uniform sampler2D tCob,tCobN,tBri,tGra,tDir,tNoi; float gCob;')
      .replace('#include <map_fragment>', `
      vec2 P=vW.xz; float n1=texture2D(tNoi,P/23.).r, n2=texture2D(tNoi,P/5.3).r, n=n1*.5+n2*.5;
      float di=smoothstep(.4,.62,vK.z+(n-.5)*.75), cb=smoothstep(.42,.6,vK.x+(n-.5)*.35), br=smoothstep(.45,.55,vK.y);
      vec3 gra=texture2D(tGra,P/3.4).rgb*mix(vec3(.86,.95,.72),vec3(1.2,1.15,.8),n1), dir=texture2D(tDir,P/3.6).rgb*vec3(1.32,1.2,1.02);
      vec3 cl=mix(gra,dir,di); cl=mix(cl,texture2D(tCob,P/3.2).rgb*mix(vec3(1.),vec3(1.15,1.1,1.),n1),cb); cl=mix(cl,texture2D(tBri,P/1.6).rgb*1.15,br);
      diffuseColor.rgb*=cl*(.84+.32*n1); gCob=cb*(1.-br);`)
      .replace('#include <normal_fragment_maps>', 'vec3 cn=texture2D(tCobN,vW.xz/3.2).xyz*2.-1.; normal=normalize(normal+(viewMatrix*vec4(cn.x*.7*gCob,0.,-cn.y*.7*gCob,0.)).xyz);');
  };
  return m;
}
