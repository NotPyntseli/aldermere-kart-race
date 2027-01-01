// Online rooms. Every player keeps one small document up to date and sees everybody else's.
// Two ways to connect, with the same calls:
//   Hall: when the game is an artifact on claude.ai, through the page's own "room" (players must be signed in and invited).
//   Peers: when the game is on an ordinary web site, straight between the browsers with PeerJS.
const CODE = 'BCDFGHKLMNPRSTVW', PREFIX = 'aldermere-karts-3-';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), v => CODE[v % 16]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
const wait = ms => new Promise(r => setTimeout(r, ms));
const fail = m => Object.assign(new Error(m), { shown: true });

export async function connect() { // resolves to a way of making rooms, or null
  if (window.claude?.use) { const r = await Promise.race([window.claude.use('room'), wait(15000).then(() => null)]).catch(() => null); return r ? new Hall(r) : null; }
  if (!window.RTCPeerConnection) return null; return new Peers();
}

class Link { // others: Map of id -> { doc, at }
  constructor(id) { this.id = id; this.others = new Map(); this.lost = null; }
  put(id, doc) { if (doc && typeof doc === 'object') this.others.set(id, { doc, at: performance.now() }); }
}

class Hall {
  constructor(r) { this.r = r; this.kind = 'hall'; }
  rooms() { const out = new Map(); for (const p of this.r.peers()) { const o = p.presence?.open; if (o && !p.sameTab && /^[A-Z]{4}$/.test(o.code)) out.set(o.code, { code: o.code, name: String(o.name || 'Someone').slice(0, 16), n: Math.min(8, o.n | 0) || 1 }); } return [...out.values()]; }
  onRooms(f) { return this.r.onPeers(f, () => {}); }
  announce(o) { this.r.presence({ open: o }).catch(() => {}); }
  // Everyone on the page shares one channel; g says which race room a player is in. (The platform's own named rooms are not offered everywhere.)
  async open(code, create) {
    const r = this.r, here = p => p.kind === 'viewer' && !p.sameTab && p.presence?.g === code, seen = new Map();
    for (let i = 0; i < 80 && !(r.connected() && r.peers().some(p => p.sameTab)); i++) await wait(100);
    const me = r.peers().find(p => p.sameTab)?.peer; if (!me || !r.connected()) throw fail('No connection right now. Try again in a moment.');
    if (!create) { for (let i = 0; i < 40 && !r.peers().some(here); i++) await wait(100); const n = r.peers().filter(here).length; if (!n) throw fail('No room with that code is open right now.'); if (n >= 8) throw fail('That room is full. Eight can play at once.'); }
    const link = new Link(me), take = peers => { const ids = new Set(); for (const p of peers) if (here(p)) { ids.add(p.peer); if (seen.get(p.peer) !== p.presence && p.presence.d) { seen.set(p.peer, p.presence); link.put(p.peer, p.presence.d); } } for (const k of [...link.others.keys()]) if (!ids.has(k)) { link.others.delete(k); seen.delete(k); } };
    const stop = r.onPeers(c => take(c.peers), () => link.lost?.('The connection to the room was lost.')); take(r.peers());
    link.send = d => { r.presence({ g: code, d }).catch(() => {}); }; link.close = () => { stop(); r.presence({ g: null, d: null, open: null }).catch(() => {}); }; return link;
  }
}

class Peers {
  constructor() { this.kind = 'peers'; }
  rooms() { return []; } onRooms() { return () => {}; } announce() {}
  async lib() { return this.P ??= (await import('./peerjs.js')).default || window.Peer; }
  async open(code, create) {
    await this.lib(); const P = window.Peer, opt = window.PEER_OPTIONS || {}, peer = create ? new P(PREFIX + code, opt) : new P(opt);
    await new Promise((ok, no) => { peer.once('open', ok); peer.once('error', e => no(fail(e.type === 'unavailable-id' ? 'That room code is taken. Try again.' : 'The meeting server did not answer. Check your connection and try again.'))); setTimeout(() => no(fail('The meeting server did not answer. Try again in a moment.')), 12000); }).catch(e => { peer.destroy(); throw e; });
    const link = new Link(peer.id), conns = new Map(); let mine = null, closed = false;
    link.close = () => { closed = true; clearInterval(timer); peer.destroy(); };
    let timer;
    if (create) { // the host passes everybody's document on to everybody
      peer.on('connection', c => { c.on('open', () => { if (conns.size >= 7) { c.send({ full: 1 }); setTimeout(() => c.close(), 500); return; } conns.set(c.peer, c); }); c.on('data', m => { if (conns.has(c.peer) && m?.d) link.put(c.peer, m.d); }); const bye = () => { if (conns.delete(c.peer)) link.others.delete(c.peer); }; c.on('close', bye); c.on('error', bye); });
      peer.on('disconnected', () => { if (!closed) peer.reconnect(); });
      link.send = d => { mine = d; for (const [id, c] of conns) { if (!c.open || c.dataChannel?.bufferedAmount > 60000) continue; const all = [[peer.id, mine]]; for (const [k, v] of link.others) if (k !== id) all.push([k, v.doc]); c.send({ all }); } };
      timer = setInterval(() => { const t = performance.now(); for (const [k, v] of link.others) if (t - v.at > 9000) { conns.get(k)?.close(); conns.delete(k); link.others.delete(k); } }, 2000);
    } else {
      const c = peer.connect(PREFIX + code, { reliable: false, serialization: 'json' }); let last = performance.now();
      await new Promise((ok, no) => { c.once('open', ok); peer.once('error', e => no(fail(e.type === 'peer-unavailable' ? 'No room with that code is open right now.' : 'Could not reach the room. A strict network or firewall may be in the way.'))); setTimeout(() => no(fail('Could not reach the room. A strict network or firewall may be in the way.')), 15000); }).catch(e => { peer.destroy(); throw e; });
      let full = false; const over = m => { if (!closed) { link.close(); link.lost?.(m); } };
      c.on('data', m => { last = performance.now(); if (m?.full) { full = true; over('That room is full. Eight can play at once.'); return; } if (!Array.isArray(m?.all)) return; const ids = new Set(m.all.map(a => a[0])); for (const [k, d] of m.all) if (k !== peer.id) link.put(k, d); for (const k of link.others.keys()) if (!ids.has(k)) link.others.delete(k); });
      c.on('close', () => over('The host closed the room.')); link.send = d => { if (c.open) c.send({ d }); }; timer = setInterval(() => { if (performance.now() - last > 9000) over('The connection to the host was lost.'); }, 2000);
      for (let i = 0; i < 60 && !link.others.size && !closed; i++) await wait(100); if (full) throw fail('That room is full. Eight can play at once.');
    }
    return link;
  }
}
