// What a player owns: coins, gear for the cart, and the numbers it adds up to. No graphics in here.
import { RACERS } from './sim.js';
import { clamp } from './util.js';

// key: [text, unit]. Everything is a plain sum; stats() turns the sums into what the race uses.
export const STAT = {
  top: ['top speed', '%'], acc: ['acceleration', '%'], turn: ['turning', '%'], boost: ['boost length', '%'], drift: ['slide charge', '%'], off: ['speed kept off the road', '%'], wt: ['weight', '%'], ram: ['shove when you bump a cart', '%'],
  grip: ['shorter spins', '%'], shd: ['shield time', '%'], luck: ['chance of two items from a crate', '%'], coin: ['coins earned', '%'],
};
export const say = (k, v) => `${v < 0 ? '−' : k === 'grip' ? '' : '+'}${Math.abs(v)}${STAT[k][1]} ${STAT[k][0]}`;
export const lines = m => Object.entries(m).map(([k, v]) => say(k, v));
export const SLOTS = [
  { name: 'Wheels', items: [['Farm wheels', 0, {}], ['Iron rims', 150, { top: 1.5, wt: 4 }], ['Studded rims', 340, { off: 25, turn: 4 }], ['Racing spokes', 720, { top: 2.5, acc: 5 }], ['Gilded spokes', 1700, { top: 3.5, turn: 5, acc: 6 }], ['Saint Catherine’s wheels', 3400, { top: 5, turn: 7, off: 25 }]] },
  { name: 'Axle', items: [['Dry axle', 0, {}], ['Greased axle', 130, { acc: 5 }], ['Ash axle', 360, { acc: 8, boost: 8 }], ['Steel axle', 860, { acc: 10, drift: 14 }], ['Quicksilver axle', 2300, { acc: 14, boost: 18, drift: 14, top: 1 }]] },
  { name: 'Bumper', items: [['No bumper', 0, {}], ['Blunt beam', 150, { ram: 25 }], ['Iron spikes', 420, { ram: 50, wt: 4 }], ['Iron boar', 1000, { ram: 75, wt: 12 }], ['Dragon’s tooth', 2500, { ram: 120, wt: 18 }]] },
  { name: 'Charm', items: [['No charm', 0, {}], ['Rabbit’s foot', 180, { luck: 12 }], ['Saint’s medal', 460, { grip: 20 }], ['Merchant’s seal', 800, { coin: 20 }], ['Silver bell', 1300, { shd: 60, luck: 15 }], ['Dragon’s heart', 2900, { boost: 12, luck: 20, grip: 30 }]] },
].map(s => ({ name: s.name, items: s.items.map(([name, price, mod]) => ({ name, price, mod })) }));
export const PLAIN = '0'.repeat(SLOTS.length);
export const cleanGear = b => { const s = String(b ?? ''); return SLOTS.map((q, i) => { const v = s.charCodeAt(i) - 48; return v >= 0 && v < q.items.length ? v : 0; }).join(''); };
export const worth = g => [...cleanGear(g)].reduce((a, v) => a + +v, 0) / SLOTS.length; // how good a set of gear is, 0 to about 5

export function stats(ch, gear = PLAIN, extra = {}) {
  const m = Object.fromEntries(Object.keys(STAT).map(k => [k, 0])), put = o => { for (const [k, v] of Object.entries(o)) m[k] += v; }; gear = cleanGear(gear); SLOTS.forEach((s, i) => put(s.items[+gear[i]].mod)); put(extra); const p = k => 1 + m[k] / 100;
  return { top: p('top'), acc: p('acc'), turn: p('turn'), boost: p('boost'), drift: p('drift'), off: clamp(m.off / 100, 0, .9), wt: RACERS[ch].st[3] * p('wt'), ram: p('ram'), grip: 1 - m.grip / 100, shd: p('shd'), luck: m.luck / 100, coin: p('coin') };
}
// Computer racers get better carts as the people they race do. lv is the average worth of those people's gear.
export const botGear = (lv, rnd = Math.random) => SLOTS.map(s => Math.min(s.items.length - 1, Math.floor(rnd() * 1.2 + lv * (.6 + rnd() * .8)))).join('');
export const botStats = (ch, gear, lv) => stats(ch, gear, { top: lv * .8, acc: lv * 1.5 });

const PRIZE = [150, 115, 92, 75, 62, 52, 45, 40];
export function reward(place, n, cls, laps, S) { const prize = Math.round((PRIZE[place - 1] || 40) * Math.sqrt(laps / 3) * (laps < 3 ? .75 : 1) * [1, 1.25, 1.5][cls] * (n < 4 ? .6 + n * .1 : 1)); return { prize, coins: Math.round(prize * S.coin) }; }

export class Save {
  constructor(store) {
    this.store = store; let d = {}; try { d = JSON.parse(store.get('kart-save') || '{}') || {}; } catch { /* start afresh */ } this.coins = Number.isFinite(d.coins) && d.coins > 0 ? Math.floor(d.coins) : 0; let own = Array.isArray(d.own) ? d.own : [], gear = String(d.gear ?? '');
    const old = d.v === 1; if (old) { // weapons and armour are gone: give back what was paid for them
      const paid = [[0, 260, 520, 950, 1400, 2000, 2700, 3800], [0, 110, 300, 700, 1500, 3300]]; paid.forEach((p, i) => { for (const v of new Set(Array.isArray(own[i]) ? own[i] : [])) this.coins += p[v] || 0; }); own = own.slice(2); gear = gear.slice(2);
    }
    this.own = SLOTS.map((s, i) => new Set([0, ...(Array.isArray(own[i]) ? own[i] : []).filter(v => Number.isInteger(v) && s.items[v])])); this.gear = [...cleanGear(gear)].map((v, i) => this.own[i].has(+v) ? v : '0').join(''); if (old) this.write();
  }
  write() { this.store.set('kart-save', JSON.stringify({ v: 2, coins: this.coins, own: this.own.map(s => [...s]), gear: this.gear })); }
  earn(r) { this.coins += r.coins; this.write(); }
  equip(slot, i) { if (!this.own[slot].has(i)) return false; this.gear = [...this.gear].map((v, j) => j === slot ? i : v).join(''); this.write(); return true; }
  buy(slot, i) { const it = SLOTS[slot].items[i]; if (!it || this.own[slot].has(i) || this.coins < it.price) return false; this.coins -= it.price; this.own[slot].add(i); return this.equip(slot, i); }
  stats(ch) { return stats(ch, this.gear); }
}
