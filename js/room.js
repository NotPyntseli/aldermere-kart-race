// One online room: who is here, who leads it, and keeping every computer's race in step.
import { RACERS, CLASSES } from './sim.js';
import { WEAPONS, cleanGear, botGear, MAXLV } from './build.js';
const str = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n);
const int = (v, a, b) => Number.isFinite(v) ? Math.min(b, Math.max(a, v | 0)) : a;
export const SEATS = 8;
export function cleanCfg(c) { // a race set-up that came from another computer
  if (!c || typeof c !== 'object' || !Array.isArray(c.grid) || !c.grid.length) return null;
  return { id: str(c.id, 12), cls: int(c.cls, 0, CLASSES.length - 1), laps: int(c.laps, 1, 9), lv: int(c.lv, 1, MAXLV), even: c.even ? 1 : 0, grid: c.grid.slice(0, SEATS).map(g => ({ pid: str(g?.pid, 80), ch: int(g?.ch, 0, RACERS.length - 1), name: str(g?.name, 16) || 'Someone', gear: cleanGear(g?.gear) })) };
}
export class Room {
  constructor(link, code, me, first) {
    this.link = link; this.code = code; this.me = me; this.n = 0; this.cfg = null; this.opt = { cls: 1, laps: 3, bots: 1, even: 0 }; this.seen = new Map(); this.evt = new Map(); this.off = null; this.sent = 0; this.order = 1;
    if (!first) for (const { doc } of link.others.values()) this.order = Math.max(this.order, int(doc.o, 1, 1e6) + 1); // whoever has been here longest leads
  }
  get id() { return this.link.id; }
  docs() { return [...this.link.others].map(([id, { doc, at }]) => ({ id, doc, at })); }
  leader() { let b = [this.order, this.id]; for (const { id, doc } of this.docs()) { const o = int(doc.o, 1, 1e6); if (o < b[0] || o === b[0] && id < b[1]) b = [o, id]; } return b[1]; }
  get leads() { return this.leader() === this.id; }
  people() { const l = this.leader(); return [{ id: this.id, name: this.me.name, ch: this.me.ch, lv: this.me.lv, gear: this.me.gear, you: true, o: this.order }, ...this.docs().map(({ id, doc }) => ({ id, name: str(doc.name, 16) || 'Someone', ch: int(doc.ch, 0, RACERS.length - 1), lv: int(doc.lv, 1, MAXLV), gear: cleanGear(doc.g), o: int(doc.o, 1, 1e6), busy: !!doc.r }))].map(p => ({ ...p, leads: p.id === l })).sort((a, b) => a.o - b.o || (a.id < b.id ? -1 : 1)); }
  options() { if (this.leads) return this.opt; const d = this.link.others.get(this.leader())?.doc.opt; return { cls: int(d?.cls, 0, 2), laps: int(d?.laps, 1, 9), bots: d?.bots ? 1 : 0, even: d?.even ? 1 : 0 }; }
  makeRace() {
    const ps = this.people().slice(0, SEATS), lv = Math.round(ps.reduce((a, p) => a + p.lv, 0) / ps.length), grid = ps.map(p => ({ pid: p.id, ch: p.ch, name: p.name, gear: p.gear })).sort(() => Math.random() - .5);
    if (this.opt.bots || grid.length < 2) { const free = RACERS.map((_, i) => i).filter(i => !grid.some(g => g.ch === i)).sort(() => Math.random() - .5); const b = []; while (grid.length + b.length < SEATS && free.length) { const ch = free.pop(); b.push({ pid: '', ch, name: RACERS[ch].name, gear: botGear(lv) }); } grid.unshift(...b); }
    this.cfg = { id: Math.random().toString(36).slice(2, 10), cls: this.opt.cls, laps: this.opt.laps, lv, even: this.opt.even, grid }; this.off = null; return this.cfg;
  }
  // Which karts this computer drives. The leader also drives the computer racers, and anyone who has left.
  mine(cfg) { const leads = this.leads; return cfg.grid.flatMap((g, i) => g.pid === this.id || leads && (!g.pid || !this.link.others.has(g.pid)) ? [i] : []); }
  // Reads what is new. Returns the race the leader is running, or null.
  read(race) {
    const now = performance.now() / 1000, L = this.leader();
    for (const { id, doc, at } of this.docs()) {
      if (this.seen.get(id) === doc.n) continue; this.seen.set(id, doc.n);
      if (id === L && doc.race && Number.isFinite(doc.clk)) { if (this.clkId !== doc.race.id) { this.clkId = doc.race.id; this.off = null; } const o = doc.clk - at / 1000; if (this.off === null || o > this.off) this.off = o; }
      if (!race || doc.r !== race.cfg.id) continue;
      if (Array.isArray(doc.k)) for (const p of doc.k.slice(0, SEATS)) { const g = Array.isArray(p) && race.cfg.grid[p[0]]; if (g && (g.pid === id || id === L)) race.unpack(p, now); }
      const key = id + race.cfg.id; let last = this.evt.get(key) || 0; if (Array.isArray(doc.e)) for (const e of doc.e.slice(0, 24)) if (Array.isArray(e) && e[0] > last && okEvent(e, race)) { last = e[0]; race.apply(e); } this.evt.set(key, last);
    }
    if (this.leads) return this.cfg; const d = this.link.others.get(L)?.doc; const c = d?.race; if (!c && race && d?.r === race.cfg.id) return this.cfg ??= race.cfg; /* a new leader has just taken over */ if (!c) { this.cfg = null; return null; } if (c.id !== this.cfg?.id) this.cfg = cleanCfg(c); return this.cfg;
  }
  clock() { return this.off === null ? null : performance.now() / 1000 + this.off; }
  send(race, force) {
    const now = performance.now(); if (!force && now - this.sent < (race ? 48 : 600)) return; this.sent = now;
    const d = { n: ++this.n, o: this.order, name: this.me.name, ch: this.me.ch, lv: this.me.lv, g: this.me.gear }; if (race) { d.r = race.cfg.id; d.k = race.karts.filter(k => race.mine.has(k.i)).map(k => race.pack(k)); d.e = race.recent(); }
    if (this.leads) { d.opt = this.opt; if (this.cfg) { d.race = this.cfg; if (race) d.clk = +race.t.toFixed(3); } } this.link.send(d);
  }
}
function okEvent(e, race) { // never trust shapes that came over the network
  const N = race.karts.length, k = i => Number.isInteger(i) && i >= 0 && i < N;
  if (e[1] === 'throw') return ['cabbage', 'goose', 'grease'].includes(e[2]) && k(e[3]) && e.slice(4, 11).every(Number.isFinite) && (e[10] === -1 || k(e[10])) && e.length === 11;
  const by = i => i === -1 || k(i);
  if (e[1] === 'shot') return Number.isInteger(e[2]) && !!WEAPONS[e[2]] && k(e[3]) && e.length === 17 && e.slice(4).every(Number.isFinite) && e[9] >= 0 && e[9] < 140 && e[10] > 0 && e[10] < 3 && e[12] >= 0 && e[12] < 900 && e[13] >= 1;
  if (e[1] === 'hit') return typeof e[2] === 'string' && k(e[3]) && Number.isFinite(e[5]) && e[5] >= 0 && by(e[6]);
  if (e[1] === 'smite') return k(e[2]) && by(e[3]) && Number.isFinite(e[4]) && e[4] > 0 && e[4] < 400; if (e[1] === 'wreck') return k(e[2]) && by(e[3]); if (e[1] === 'gone') return typeof e[2] === 'string'; return e[1] === 'bell' && k(e[2]);
}
