// What a player owns and has learned: gear, the skill tree, and the numbers they add up to. No graphics in here.
import { RACERS } from './sim.js';
import { clamp } from './util.js';

/* ----- the numbers ----- */
// key: [text, unit]. Everything is a plain sum; stats() turns the sums into what the race uses.
export const STAT = {
  hp: ['hit points', '%'], arm: ['armour', ''], reg: ['hit points mended a second', ''], dmg: ['weapon damage', '%'], rate: ['rate of fire', '%'], crit: ['chance of a critical hit', '%'], cm: ['critical hit damage', '%'], burn: ['of weapon damage again as fire', '%'], leech: ['of damage dealt comes back as hit points', '%'],
  top: ['top speed', '%'], acc: ['acceleration', '%'], turn: ['turning', '%'], boost: ['boost length', '%'], drift: ['slide charge', '%'], off: ['speed kept off the road', '%'], wt: ['weight', '%'], ram: ['ramming damage', '%'], thorn: ['damage to anyone who rams you', ''],
  item: ['damage from thrown items', '%'], luck: ['chance of two items from a crate', '%'], mend: ['mending from crates and health packs', '%'], shd: ['shield strength', '%'], ires: ['less damage from thrown items', '%'], fix: ['faster repair after a wreck', '%'], coin: ['coins earned', '%'], xp: ['experience earned', '%'],
};
export const say = (k, v) => { const [t, u] = STAT[k], n = `${+Math.abs(v).toFixed(2)}${u}`; return `${v < 0 ? '−' : k === 'burn' || k === 'leech' || k === 'ires' || k === 'fix' ? '' : '+'}${n} ${t}`; };
export const lines = m => Object.entries(m).map(([k, v]) => k === 'rule' ? RULES[v] : say(k, v));

/* ----- gear ----- */
export const WEAPONS = [ // kind of shot, damage, seconds between shots, speed, seconds it flies, how near counts as a hit
  { shot: 'bolt', dmg: 10, cd: .75, v: 46, life: .95, r: 1.4, n: 1 },
  { shot: 'bolt', dmg: 5, cd: .3, v: 46, life: .8, r: 1.4, n: 1, wob: .035 },
  { shot: 'fire', dmg: 10, cd: .8, v: 44, life: .95, r: 1.4, n: 1, burn: 60 },
  { shot: 'bolt', dmg: 6, cd: 1.35, v: 42, life: .8, r: 1.4, n: 5, fan: .075 },
  { shot: 'flame', dmg: 6, cd: .22, v: 17, life: .62, r: 1.9, n: 1, wob: .1, burn: 50 },
  { shot: 'stone', dmg: 36, cd: 2.2, v: 26, life: 1.1, r: 0, n: 1, blast: 5 },
  { shot: 'spear', dmg: 34, cd: 1.9, v: 66, life: .9, r: 1.5, n: 1, pierce: 1 },
  { shot: 'ball', dmg: 42, cd: 2.4, v: 48, life: 1, r: 1.6, n: 1, blast: 4, spin: .6 },
];
export const SLOTS = [
  { name: 'Weapon', items: [['Crossbow', 0, {}, 'A steady shot along the road.'], ['Repeating crossbow', 260, {}, 'Light bolts, one after another.'], ['Fire arrows', 520, {}, 'Whatever they hit keeps burning.'], ['Arrow rack', 950, {}, 'Five arrows in a fan.'], ['Fire spout', 1400, {}, 'Burning oil at close quarters.'], ['Catapult', 2000, {}, 'Lobs a stone that hits everyone near it.'], ['Ballista', 2700, {}, 'A spear that goes through one cart and into the next.'], ['Bombard', 3800, {}, 'An iron ball that bursts and spins carts round.']] },
  { name: 'Armour', items: [['Bare wood', 0, {}], ['Boiled leather', 110, { hp: 8, arm: 8 }], ['Oak boards', 300, { hp: 10, arm: 18 }], ['Chain mail', 700, { hp: 14, arm: 32 }], ['Steel plate', 1500, { hp: 20, arm: 55, top: -1 }], ['Dragon scale', 3300, { hp: 28, arm: 70, reg: 1 }]] },
  { name: 'Wheels', items: [['Farm wheels', 0, {}], ['Iron rims', 150, { top: 1.5, wt: 4 }], ['Studded rims', 340, { off: 25, turn: 4 }], ['Racing spokes', 720, { top: 2.5, acc: 5 }], ['Gilded spokes', 1700, { top: 3.5, turn: 5, acc: 6 }], ['Saint Catherine’s wheels', 3400, { top: 5, turn: 7, off: 25 }]] },
  { name: 'Axle', items: [['Dry axle', 0, {}], ['Greased axle', 130, { acc: 5 }], ['Ash axle', 360, { acc: 8, boost: 8 }], ['Steel axle', 860, { acc: 10, drift: 14 }], ['Quicksilver axle', 2300, { acc: 14, boost: 18, drift: 14, top: 1 }]] },
  { name: 'Ram', items: [['No ram', 0, {}], ['Blunt beam', 150, { ram: 40 }], ['Iron spikes', 420, { ram: 70, thorn: 4 }], ['Iron boar', 1000, { ram: 120, wt: 10 }], ['Dragon’s tooth', 2500, { ram: 200, thorn: 9, wt: 14 }]] },
  { name: 'Charm', items: [['No charm', 0, {}], ['Rabbit’s foot', 180, { luck: 12 }], ['Saint’s medal', 460, { reg: 1, mend: 40 }], ['Merchant’s seal', 800, { coin: 20 }], ['Silver bell', 1300, { shd: 50, ires: 25, item: 25 }], ['Dragon’s heart', 2900, { crit: 10, dmg: 12, leech: 4 }]] },
].map(s => ({ name: s.name, items: s.items.map(([name, price, mod, text]) => ({ name, price, mod, text })) }));
export const cleanGear = b => { const s = String(b ?? ''); return SLOTS.map((q, i) => { const v = s.charCodeAt(i) - 48; return v >= 0 && v < q.items.length ? v : 0; }).join(''); };

/* ----- the skill tree ----- */
export const RULES = {
  wall: '+60% hit points, but 4% less top speed', stand: 'Once a race, survive a wrecking blow with a third of your hit points and a shield', bash: 'Ramming does double damage. Weapons do a quarter less', toast: 'Every boost mends 6 hit points',
  dragon: 'All your shots set carts on fire for 45% of their damage. No critical hits', heavy: '+50% weapon damage, 25% slower fire', twin: 'One more shot each time you fire. Each does 30% less damage', bounce: 'Shots bounce off walls twice',
  allegro: '+5% top speed, but a quarter fewer hit points', encore: 'Every slide boost counts as a long one', grass: 'Grass and gardens no longer slow you', wind: 'Burst forward after a spin or a wreck', pockets: 'Crates always hold two items. Thrown items do 25% less damage', blood: '+60% coins, but you take 15% more damage', miracle: 'Hit points mend twice as fast, but armour does nothing', meek: 'In the back half of the race you take 30% less damage',
};
// One sector for each racer, going round. st: the two small skills on its paths. c: eight clusters [name, small skill, the big skill in the middle].
export const SECTORS = [
  { id: 'osric', name: 'Bulwark', st: [{ hp: 3 }, { arm: 3 }], k: [['Stone wall', 'wall'], ['Last stand', 'stand']], c: [['Thick planks', { hp: 4 }, { hp: 12 }], ['Shield drill', { arm: 4 }, { arm: 14 }], ['Gatehouse', { hp: 4 }, { hp: 10, arm: 8 }], ['Tower shield', { shd: 10 }, { shd: 40, arm: 6 }], ['Weight of iron', { wt: 3 }, { hp: 10, ram: 20, wt: 6 }], ['Old soldier', { ires: 3 }, { ires: 15, hp: 8 }], ['Portcullis', { arm: 5 }, { arm: 20, thorn: 4 }], ['Night watch', { reg: .2 }, { reg: 1, hp: 8 }]] },
  { id: 'rolf', name: 'Brawl', st: [{ ram: 8 }, { wt: 3 }], k: [['Battering ram', 'bash'], ['One for the road', 'toast']], c: [['Full barrel', { wt: 3 }, { wt: 10, hp: 8 }], ['Shoulder in', { ram: 10 }, { ram: 40 }], ['Strong ale', { boost: 5 }, { boost: 18 }], ['Bar fight', { ram: 10 }, { ram: 30, thorn: 6 }], ['Broken bottles', { thorn: 1.5 }, { thorn: 8, dmg: 8 }], ['Thick skin', { hp: 4 }, { hp: 14, ires: 8 }], ['Runaway cask', { top: .5 }, { top: 1.5, ram: 30 }], ['Last orders', { leech: .6 }, { leech: 3, ram: 20 }]] },
  { id: 'hilda', name: 'Arms', st: [{ dmg: 4 }, { crit: 1.5 }], k: [['Dragonsmith', 'dragon'], ['Heavy draw', 'heavy']], c: [['Whetstone', { dmg: 5 }, { dmg: 16 }], ['Keen eye', { crit: 2 }, { crit: 7 }], ['Hot coals', { burn: 4 }, { burn: 15, dmg: 6 }], ['Tempered points', { dmg: 5 }, { dmg: 12, cm: 25 }], ['Quick hands', { rate: 3 }, { rate: 8, dmg: 8 }], ['Weak spot', { cm: 10 }, { cm: 45 }], ['Forge fire', { burn: 5 }, { burn: 22 }], ['Masterwork', { dmg: 6 }, { dmg: 20, crit: 3 }]] },
  { id: 'tib', name: 'Mischief', st: [{ rate: 2.5 }, { item: 6 }], k: [['Twin strings', 'twin'], ['Trick shot', 'bounce']], c: [['Good arm', { item: 8 }, { item: 30 }], ['Nimble fingers', { rate: 3 }, { rate: 10 }], ['Light feet', { acc: 3 }, { acc: 10 }], ['Rotten apples', { item: 8 }, { item: 25, luck: 6 }], ['Skip a stone', { rate: 3 }, { rate: 7, top: 1 }], ['Quick start', { acc: 3 }, { acc: 8, boost: 10 }], ['Slingshot', { crit: 2 }, { crit: 6, rate: 5 }], ['Stolen buns', { luck: 2 }, { luck: 10, mend: 20 }]] },
  { id: 'perrin', name: 'Swiftness', st: [{ top: .4 }, { boost: 4 }], k: [['Allegro', 'allegro'], ['Encore', 'encore']], c: [['Marching song', { top: .5 }, { top: 1.6 }], ['Crescendo', { boost: 5 }, { boost: 20 }], ['Light heart', { acc: 3 }, { acc: 9, top: .8 }], ['Refrain', { drift: 5 }, { drift: 20 }], ['Dance step', { turn: 2 }, { turn: 6, drift: 10 }], ['Tailwind', { top: .5 }, { top: 1.4, boost: 10 }], ['Finale', { boost: 6 }, { boost: 16, acc: 6 }], ['Fast fingers', { rate: 2.5 }, { rate: 7, top: 1 }]] },
  { id: 'wat', name: 'Roadcraft', st: [{ turn: 1.5 }, { drift: 4 }], k: [['Old paths', 'grass'], ['Second wind', 'wind']], c: [['Steady reins', { turn: 2 }, { turn: 7 }], ['Long slide', { drift: 5 }, { drift: 18 }], ['Short cuts', { off: 6 }, { off: 25 }], ['Know the bends', { turn: 2 }, { turn: 5, top: 1 }], ['Lucky find', { luck: 2 }, { luck: 8, coin: 8 }], ['Spare parts', { fix: 6 }, { fix: 30, hp: 6 }], ['Seen it all', { ires: 3 }, { ires: 14, turn: 4 }], ['Second nature', { drift: 5 }, { drift: 14, boost: 10 }]] },
  { id: 'ysolde', name: 'Fortune', st: [{ coin: 3 }, { luck: 1.5 }], k: [['Deep pockets', 'pockets'], ['Blood money', 'blood']], c: [['Good price', { coin: 4 }, { coin: 14 }], ['Full crates', { luck: 2 }, { luck: 9 }], ['Letters home', { xp: 3 }, { xp: 12 }], ['Silk lining', { shd: 8 }, { shd: 25, ires: 8 }], ['Charity', { mend: 10 }, { mend: 40, coin: 6 }], ['Trade winds', { top: .4 }, { top: 1.2, coin: 8 }], ['Hired guards', { dmg: 4 }, { dmg: 12, coin: 6 }], ['Golden touch', { coin: 5 }, { coin: 18, luck: 5 }]] },
  { id: 'anselm', name: 'Grace', st: [{ reg: .15 }, { mend: 8 }], k: [['Miracle', 'miracle'], ['Bless the meek', 'meek']], c: [['Morning prayer', { reg: .2 }, { reg: .8 }], ['Daily bread', { mend: 12 }, { mend: 45 }], ['Sanctuary', { shd: 10 }, { shd: 35 }], ['Laying on of hands', { fix: 6 }, { fix: 25, reg: .4 }], ['Pilgrim', { hp: 4 }, { hp: 10, off: 12 }], ['Righteous fire', { burn: 4 }, { burn: 14, reg: .4 }], ['Communion', { leech: .6 }, { leech: 3, hp: 6 }], ['Vigil', { reg: .25 }, { reg: 1.2 }]] },
];
export const TREE = (() => {
  const nodes = [], by = new Map(), RAD = Math.PI / 180;
  const add = (id, r, deg, o) => { const n = { id, x: r * Math.sin(deg * RAD), y: -r * Math.cos(deg * RAD), to: [], ...o }; nodes.push(n); by.set(id, n); return n; };
  const join = (a, b, ring) => { a.to.push(b); b.to.push(a); (a.arc ??= new Map()).set(b, ring); (b.arc ??= new Map()).set(a, ring); };
  SECTORS.forEach((S, i) => { // the spine
    const A = i * 45; let p = add(`${i}s`, 230, A, { type: 'start', sec: i, name: S.name, mod: { ...S.st[0], ...S.st[1] } }); S.spine = [p];
    [330, 430, 525, 620, 715, 810, 915, 1020].forEach((r, j) => { const n = add(`${i}p${j}`, r, A, { type: 'small', sec: i, mod: S.st[j % 2] }); join(p, n); S.spine.push(p = n); });
  });
  SECTORS.forEach((S, i) => {
    const A = i * 45, j2 = (i + 1) % 8, N = SECTORS[j2], ring = (name, r, count, from, to) => { let p = from; const out = []; for (let q = 1; q <= count; q++) { const mine = q <= (count + 1) / 2, n = add(`${i}${name}${q}`, r, A + 45 * q / (count + 1), { type: 'small', sec: mine ? i : j2, mod: (mine ? S : N).st[q % 2] }); join(p, n, r); out.push(n); p = n; } join(p, to, r); return out; };
    ring('i', 230, 3, S.spine[0], N.spine[0]); const mid = ring('m', 620, 5, S.spine[4], N.spine[4]), out = ring('o', 1020, 7, S.spine[8], N.spine[8]);
    const cluster = (q, r, deg, R, from) => { // five small skills in a wheel, the big one in the middle, reached from the far side
      const [name, small, big] = S.c[q], c = add(`${i}c${q}`, r, deg, { type: 'big', sec: i, name, mod: big }), a0 = Math.atan2(from.y - c.y, from.x - c.x), w = [];
      for (let z = 0; z < 5; z++) { const a = a0 + z * Math.PI * 2 / 5; w.push(add(`${i}c${q}.${z}`, 0, 0, { type: 'small', sec: i, mod: small, x: c.x + Math.cos(a) * R, y: c.y + Math.sin(a) * R, wheel: c })); }
      w.forEach((n, z) => join(n, w[(z + 1) % 5])); join(w[2], c); join(w[3], c); join(from, w[0]); c.wheelR = R;
    };
    cluster(0, 440, A - 12.5, 42, S.spine[2]); cluster(1, 440, A + 12.5, 42, S.spine[2]); cluster(2, 815, A - 9.5, 56, S.spine[6]); cluster(3, 815, A + 9.5, 56, S.spine[6]);
    cluster(4, 820, A + 22.5, 56, mid[2]); cluster(5, 1200, A + 22.5, 60, out[3]); cluster(6, 1200, A + 12.6, 56, out[1]); S.late = () => cluster(7, 1200, A - 12.6, 56, by.get(`${(i + 7) % 8}o6`));
    S.k.forEach(([name, rule], q) => { const n = add(`${i}k${q}`, 1190, A + (q ? 4.6 : -4.6), { type: 'key', sec: i, name, mod: { rule } }); join(S.spine[8], n); });
  });
  SECTORS.forEach(S => S.late()); return { nodes, by };
})();
export const startOf = ch => TREE.by.get(SECTORS.findIndex(s => s.id === RACERS[ch].id) + 's');
export function reach(ch, set) { // the learned skills that still connect to the start
  const st = startOf(ch), ok = new Set([st.id]), q = [st]; while (q.length) for (const n of q.pop().to) if (set.has(n.id) && !ok.has(n.id)) { ok.add(n.id); q.push(n); } ok.delete(st.id); return ok;
}
export function pathTo(ch, set, id) { // the shortest way to a skill, as the ids still to learn
  const st = startOf(ch), from = new Map([[st.id, null]]); let q = [st]; for (const i of set) { from.set(i, null); q.push(TREE.by.get(i)); }
  while (q.length) { const next = []; for (const n of q) { if (n.id === id) { const out = []; for (let i = id; from.get(i); i = from.get(i)) out.push(i); return out.reverse(); } for (const m of n.to) if (!from.has(m.id)) { from.set(m.id, n.id); next.push(m); } } q = next; } return null;
}

/* ----- adding it up ----- */
export function stats(ch, gear = '000000', skills = [], extra = {}) {
  const m = Object.fromEntries(Object.keys(STAT).map(k => [k, 0])), rules = new Set(), put = o => { for (const [k, v] of Object.entries(o)) if (k === 'rule') rules.add(v); else m[k] += v; };
  gear = cleanGear(gear); SLOTS.forEach((s, i) => put(s.items[+gear[i]].mod)); for (const id of skills) { const n = TREE.by.get(id); if (n) put(n.mod); } put(extra);
  const R = n => rules.has(n), p = (v, lo = -.6, hi = 9) => 1 + clamp(v / 100, lo, hi), W = WEAPONS[+gear[0]], wt = RACERS[ch].st[3];
  if (R('wall')) { m.hp += 60; m.top -= 4; } if (R('allegro')) { m.top += 5; m.hp -= 25; } if (R('heavy')) { m.dmg += 50; m.rate -= 25; } if (R('blood')) m.coin += 60; if (R('dragon')) { m.burn += 45; m.crit = -99; } if (R('miracle')) { m.reg *= 2; m.arm = 0; }
  return { sum: m, w: +gear[0], hp: Math.round(300 * (.72 + .28 * wt) * p(m.hp)), arm: Math.max(0, m.arm), reg: m.reg, dmg: p(m.dmg) * (R('bash') ? .75 : 1) * (R('twin') ? .7 : 1), rate: p(m.rate, -.6, 1.5), crit: clamp(.05 + m.crit / 100, 0, .75), cm: 1.6 + m.cm / 100, burn: (W.burn || 0) + m.burn, leech: Math.min(.3, m.leech / 100),
    top: p(m.top, -.1, .16), acc: p(m.acc, -.3, .8), turn: p(m.turn, -.2, .4), boost: p(m.boost, -.5, 1), drift: p(m.drift, -.5, 1), off: R('grass') ? 1 : clamp(m.off / 100, 0, .9), wt: wt * p(m.wt, -.5, 1), ram: p(m.ram) * (R('bash') ? 2 : 1), thorn: m.thorn, item: p(m.item) * (R('pockets') ? .75 : 1), luck: R('pockets') ? 1 : m.luck / 100, mend: p(m.mend), shd: p(m.shd), ires: 1 - clamp(m.ires / 100, 0, .7), fix: 1 - clamp(m.fix / 100, 0, .6), coin: p(m.coin), xp: p(m.xp),
    n: W.n + (R('twin') ? 1 : 0), ric: R('bounce') ? 2 : 0, taken: R('blood') ? 1.15 : 1, stand: R('stand'), toast: R('toast'), encore: R('encore'), wind: R('wind'), meek: R('meek') };
}
// Computer racers get stronger with the people they race.
export const botGear = (lv, rnd = Math.random) => SLOTS.map((s, i) => { const t = Math.min(s.items.length - 1, Math.floor(rnd() * (i ? 1.2 : 1.8) + lv / 9 * (.4 + rnd() * .8))); return t; }).join('');
export const botStats = (ch, gear, lv) => stats(ch, gear, [], { hp: lv * 1.6, dmg: lv * 1.8, arm: lv * .6, top: Math.min(9, lv * .2), acc: Math.min(12, lv * .3) });

/* ----- coins, experience and the saved game ----- */
export const MAXLV = 80, need = lv => 60 + lv * 6;
export function level(xp) { let l = 1; while (l < MAXLV && xp >= need(l)) xp -= need(l++); return { lv: l, into: xp, need: need(l) }; }
const PRIZE = [120, 92, 74, 60, 50, 42, 36, 30];
export function reward(place, n, cls, laps, tally, S) { // coins and experience for one race
  const size = Math.sqrt(laps / 3) * (laps < 3 ? .75 : 1) * [1, 1.25, 1.5][cls], alone = n < 4 ? .6 + n * .1 : 1, prize = Math.round((PRIZE[place - 1] || 30) * size * alone), fight = Math.round(Math.min(250, tally.dmg * .12) + Math.min(10, tally.wrecks) * 15);
  return { prize, fight, coins: Math.round((prize + fight) * S.coin), xp: Math.round((55 + (PRIZE[place - 1] || 30) * .6 + fight * .4) * size * alone * S.xp) };
}
export class Save {
  constructor(store) {
    this.store = store; let d = {}; try { d = JSON.parse(store.get('kart-save') || '{}') || {}; } catch { /* start afresh */ } const num = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
    this.coins = num(d.coins); this.xp = num(d.xp); this.own = SLOTS.map((s, i) => new Set([0, ...(Array.isArray(d.own?.[i]) ? d.own[i] : []).filter(v => Number.isInteger(v) && s.items[v])])); this.gear = [...cleanGear(d.gear)].map((v, i) => this.own[i].has(+v) ? v : '0').join('');
    this.skills = RACERS.map((_, ch) => { const a = Array.isArray(d.skills?.[ch]) ? d.skills[ch].filter(i => TREE.by.has(i)) : [], ok = reach(ch, new Set(a)); return ok.size <= this.points ? ok : new Set(); });
  }
  get lv() { return level(this.xp).lv; }
  get points() { return this.lv + 1; } // two to begin with
  left(ch) { return this.points - this.skills[ch].size; }
  write() { this.store.set('kart-save', JSON.stringify({ v: 1, coins: this.coins, xp: this.xp, own: this.own.map(s => [...s]), gear: this.gear, skills: this.skills.map(s => [...s]) })); }
  earn(r) { const a = this.lv; this.coins += r.coins; this.xp += r.xp; this.write(); return this.lv - a; }
  equip(slot, i) { if (!this.own[slot].has(i)) return false; this.gear = [...this.gear].map((v, j) => j === slot ? i : v).join(''); this.write(); return true; }
  buy(slot, i) { const it = SLOTS[slot].items[i]; if (!it || this.own[slot].has(i) || this.coins < it.price) return false; this.coins -= it.price; this.own[slot].add(i); return this.equip(slot, i); }
  learn(ch, id) { const p = pathTo(ch, this.skills[ch], id); if (!p || !p.length || p.length > this.left(ch)) return false; p.forEach(i => this.skills[ch].add(i)); this.write(); return true; }
  canForget(ch, id) { const s = new Set(this.skills[ch]); return s.delete(id) && reach(ch, s).size === s.size; }
  forget(ch, id) { if (!this.canForget(ch, id)) return false; this.skills[ch].delete(id); this.write(); return true; }
  forgetAll(ch) { this.skills[ch] = new Set(); this.write(); }
  stats(ch) { return stats(ch, this.gear, this.skills[ch]); }
}
