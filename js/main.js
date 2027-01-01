import * as THREE from 'three';
import { loadKit } from './kit.js';
import { defineProps } from './props.js';
import { makeSky, SUN } from './sky.js';
import { Track, mod } from './track.js';
import { buildTown } from './town.js';
import { Race, RACERS, CLASSES, ITEMS, LV1, LV2 } from './sim.js';
import { makePad } from './pad.js';
import { KartView, Crates, Packs, Dust, thing, moveThing, drop } from './karts.js';
import { connect, newCode, cleanCode } from './net.js';
import { Room } from './room.js';
import { makeAudio } from './audio.js';
import { Save, botGear, reward, level } from './build.js';
import { workshop, skillTree } from './shop.js';
import { clamp, lerp, angDiff } from './util.js';

const $ = id => document.getElementById(id), touch = matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('touch', touch);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window */ } } };
const me = { name: (store.get('kart-name') || '').slice(0, 14), ch: clamp(+(store.get('kart-ch') ?? 5) | 0, 0, 7) };
const save = new Save(store); Object.defineProperties(me, { lv: { get: () => save.lv }, gear: { get: () => save.gear } });
const css = c => '#' + c.toString(16).padStart(6, '0'), el = (t, txt, cls) => { const e = document.createElement(t); if (txt !== undefined) e.textContent = txt; if (cls) e.className = cls; return e; };
const time = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`, nth = n => n + (['st', 'nd', 'rd'][n - 1] || 'th');

/* ----- pixel pictures for the items ----- */
const PAL = { k: '#2a1206', b: '#9a5a2c', o: '#c98743', w: '#fff6e0', y: '#ffc23a', g: '#6b8f3a', l: '#a6c763', d: '#456b28', r: '#b0252e', s: '#9da2a8', t: '#ead9a0', h: '#fff3c8' };
const ART = {
  ale: ['..............', '...wwwwwww....', '..wwwwwwwww...', '..kwwwwwwwk...', '..kyywwyyykkk.', '..kbyyyyybk.kk', '..kboyyyobk..k', '..kboyyyobk..k', '..kboyyyobk..k', '..kboyyyobk.kk', '..kboyyyobkkk.', '..kbbbbbbbk...', '..kkkkkkkkk...', '..............'],
  cabbage: ['..............', '.....kkkkk....', '...kkllgllkk..', '..kglllgllllk.', '.kgllglggllglk', '.kglggllglglgk', 'kgllglllllgllk', 'kglglllwllglgk', 'kgglllwwlllggk', '.kgglllwllggk.', '.kdggllllggdk.', '..kkdggggdkk..', '....kkkkkk....', '..............'],
  goose: ['....kkkk......', '...kwwwwk.....', 'kkkkwkwwk.....', 'oooowwwwk.....', 'kkkkwwwk......', '...kwwk.......', '...kwwk...kk..', '...kwwkkkkwwk.', '..kwwwwwwwwwk.', '..kwwwssswwk..', '..kwwwwsswwk..', '...kkwwwwkk...', '....kokok.....', '....oo.oo.....'],
  grease: ['..............', '..............', '......kkk.....', '....kkhhtkk...', '...khhhhtttk..', '...kthhtttbk..', '..kktttttbkkk.', '.kttttttttttbk', 'khhttttttttbbk', 'kthtttttttbbk.', '.kkttttbbbkkk.', '...kkkkkkk....', '..............', '..............'],
  shield: ['..............', '.kkkkkkkkkkkk.', '.krrrryyrrrrk.', '.krrrryyrrrrk.', '.krrrryyrrrrk.', '.kyyyyyyyyyyk.', '.kyyyyyyyyyyk.', '.krrrryyrrrrk.', '..krrryyrrrk..', '..krrryyrrrk..', '...krryyrrk...', '....kryyrk....', '.....kyyk.....', '......kk......'],
  bell: ['......kk......', '.....kook.....', '....kyyyyk....', '...kyhyyyok...', '...kyhyyyok...', '...kyhyyyok...', '..kyhyyyyook..', '..kyhyyyyook..', '..kyhyyyyook..', '.kyhyyyyyyook.', 'kyyyyyyyyyyook', 'kkkkkkkkkkkkkk', '.....kook.....', '......kk......'],
};
const icon = $('icon').getContext('2d'); let shown = ''; const drawIcon = n => { if (n === shown) return; shown = n; icon.clearRect(0, 0, 14, 14); ART[n]?.forEach((l, y) => [...l].forEach((c, x) => { if (PAL[c]) { icon.fillStyle = PAL[c]; icon.fillRect(x, y, 1, 1); } })); };

async function boot() {
  let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { $('load').textContent = 'This browser cannot show 3D. Turn on hardware acceleration or try another browser.'; return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.04; $('view').append(renderer.domElement);
  let ratio = Math.min(devicePixelRatio, touch ? 1.2 : 1.5); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, 1, .1, 1100); scene.fog = new THREE.Fog(0xb9c8c6, 90, 520);
  const kit = await loadKit(renderer, p => { $('fill').style.width = p * 100 + '%'; }); $('load').textContent = 'Raising the town'; await new Promise(r => setTimeout(r, 30));
  defineProps(kit); const track = new Track(), skyT = makeSky(renderer, scene), town = buildTown(kit, track, scene), crates = new Crates(kit, track, scene), packs = new Packs(track, scene), dust = new Dust(scene);
  const size = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); dust.m.uniforms.h.value = innerHeight * ratio * .8; }; size(); addEventListener('resize', size);
  const sun = new THREE.DirectionalLight(0xffe2b8, 3.5), SR = 46; sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 220 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; scene.add(sun, sun.target, new THREE.HemisphereLight(0xbfd4e6, 0x8a7350, .6));

  let audio = null, muted = store.get('kart-mute') === '1', state = 'title', race = null, room = null, hub, busy = false, views = [], own = -1, things = new Map(), shake = 0, watch = 0, goAt = -1, count = 9, solo = { cls: 1, laps: 3 }, ended = false, T = 0;
  const sound = () => { if (!audio) try { audio = makeAudio(); audio.mute(muted); } catch { /* no sound here */ } audio?.ctx.resume(); };
  const showMute = () => { $('sound').firstElementChild.src = muted ? 'ui/mute.png' : 'ui/sound.png'; $('sound').setAttribute('aria-pressed', !muted); }; showMute(); $('sound').onclick = () => { muted = !muted; store.set('kart-mute', muted ? '1' : '0'); sound(); audio?.mute(muted); showMute(); $('sound').blur(); };

  /* ----- pages ----- */
  const PAGES = ['title', 'online', 'room', 'solo', 'over', 'shop', 'tree']; const page = p => { state = p; for (const q of PAGES) $(q).hidden = q !== p; $('hud').hidden = !race || p !== 'race'; $('quit').hidden = !race || p === 'shop' || p === 'tree' || p === 'over' && (!room || room.leads); document.body.classList.toggle('racing', !!race && p === 'race'); $('corner').hidden = p === 'tree'; if (p !== 'tree') skills.close(); purse(); };
  const purse = () => { $('purse2').textContent = `Level ${save.lv}, ${save.coins} coins`; for (const b of document.querySelectorAll('[data-go=tree]')) { const n = save.left(me.ch); b.textContent = n > 0 ? `Skills (${n})` : 'Skills'; b.classList.toggle('new', n > 0); } };
  const tell = () => { purse(); racer(); if (!race) room?.send(null, true); }, play = n => { sound(); audio?.[n](); }, shop = workshop(save, { change: tell, sound: play }), skills = skillTree(save, me, { change: tell, sound: play }); let back = 'title';
  for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => { back = state; play('pop'); page(b.dataset.go); (b.dataset.go === 'shop' ? shop : skills).open(); }; for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => { play('pop'); page(back); };
  let demo = null; const racer = () => { const R = RACERS[me.ch], S = save.stats(me.ch); $('rname').textContent = R.name; $('rrole').textContent = R.role; [...$('stats').querySelectorAll('i b')].forEach((b, i) => { b.style.width = clamp([(R.st[0] * S.top - .955) / .14, (R.st[1] * S.acc - .8) / .55, (R.st[2] * S.turn - .88) / .34, (S.wt - .45) / 1.2][i], .1, 1) * 100 + '%'; }); store.set('kart-ch', me.ch); demo?.dispose(scene); demo = race ? null : new KartView(me.ch, scene, '', save.gear); };
  const pick = d => { me.ch = mod(me.ch + d, RACERS.length); racer(); purse(); sound(); audio?.pop(); room?.send(null, true); }; $('prev').onclick = () => pick(-1); $('next').onclick = () => pick(1);
  $('name').value = me.name; $('name').oninput = () => { me.name = $('name').value.trim().slice(0, 14); store.set('kart-name', me.name); }; const named = () => { me.name ||= RACERS[me.ch].name; };
  const seg = (box, opt, can, change) => { box.replaceChildren(...[['Speed', 'cls', CLASSES.map((c, i) => [c.name, i])], ['Laps', 'laps', [1, 3, 5].map(n => [n, n])], ...('bots' in opt ? [['Others', 'bots', [['Fill to eight', 1], ['People only', 0]]], ['Gear', 'even', [['Your own', 0], ['Same for all', 1]]]] : [])].map(([n, k, vs]) => { const r = el('div', undefined, 'seg'), d = el('div'); r.append(el('span', n), d); for (const [t, v] of vs) { const b = el('button', t); b.type = 'button'; b.setAttribute('aria-pressed', opt[k] === v); b.disabled = !can; b.onclick = () => { change(k, v); audio?.pop(); }; d.append(b); } return r; })); };
  const soloOpts = () => seg($('sopts'), solo, true, (k, v) => { solo[k] = v; soloOpts(); });
  $('goAlone').onclick = () => { sound(); named(); soloOpts(); page('solo'); }; $('sback').onclick = () => page('title'); $('sgo').onclick = () => startSolo();
  const note = t => { $('note').textContent = t || ''; };
  $('goOnline').onclick = async () => { sound(); named(); page('online'); note(hub ? '' : 'Looking for a connection'); $('create').disabled = $('join').disabled = true; hub ??= await connect(); $('create').disabled = $('join').disabled = !hub; note(hub ? '' : 'Online play is not available here. Sign in to claude.ai, open the page from its own link, and make sure its owner has invited you.'); if (hub?.kind === 'hall' && !hub.watching) { hub.watching = true; hub.onRooms(listRooms); } listRooms(); };
  const listRooms = () => { if (state !== 'online' || !hub) return; const rs = hub.rooms(), s = JSON.stringify(rs); if ($('open').dataset.s === s) return; $('open').dataset.s = s; $('open').replaceChildren(...(rs.length ? [el('p', 'Open rooms')] : []), ...rs.map(r => { const b = el('button'); b.append(el('span', `${r.name}’s room`), el('span', `${r.n} of 8`)); b.onclick = () => enter(r.code, false); return b; })); };
  $('onback').onclick = () => page('title'); $('create').onclick = () => enter(newCode(), true); $('joinf').onsubmit = e => { e.preventDefault(); const c = cleanCode($('code').value); if (c.length < 4) note('A room code has four letters.'); else enter(c, false); };
  async function enter(code, create) {
    if (busy || !hub) return; busy = true; $('create').disabled = $('join').disabled = true; note(create ? 'Opening your room' : 'Knocking on the door');
    try { const link = await hub.open(code, create); room = new Room(link, code, me, create); link.lost = m => { if (room?.link === link) { leave(); page('online'); note(m); } }; note(''); $('rcode').textContent = code; $('rnote').textContent = ''; lastRoom = ''; room.send(null, true); page('room'); }
    catch (e) { if (!e.shown) console.error(e); note(e.shown ? e.message : 'That did not work. Try again in a moment.'); } busy = false; $('create').disabled = $('join').disabled = false;
  }
  function leave() { const r = room; room = null; endRace(); r?.link.close(); hub?.announce(null); page('title'); }
  $('leave').onclick = leave; $('quit').onclick = () => { if (room) { if (room.leads) { room.cfg = null; endRace(); room.send(null, true); page('room'); } else leave(); } else { endRace(); page('title'); } $('quit').blur(); };
  $('copy').onclick = async () => { const url = hub.kind === 'peers' ? location.href.split('#')[0] + '#' + room.code : ''; const text = url || `Join my kart race in Aldermere. Room code: ${room.code}`; try { await navigator.clipboard.writeText(text); $('copy').textContent = url ? 'Link copied' : 'Code copied'; } catch { $('copy').textContent = `The code is ${room.code}`; } setTimeout(() => { $('copy').textContent = 'Copy invitation'; }, 2500); };
  $('start').onclick = () => { if (room?.leads) { startRace(room.makeRace()); room.send(race, true); } }; $('again').onclick = () => { if (room) { if (room.leads) $('start').onclick(); } else startSolo(); };
  $('toroom').onclick = () => { if (!room) { endRace(); page('title'); return; } if (room.leads) { room.cfg = null; endRace(); room.send(null, true); page('room'); } };
  let lastRoom = ''; function drawRoom() {
    const ps = room.people(), o = room.options(), s = JSON.stringify([ps, o, room.cfg?.id]); if (s === lastRoom) return; lastRoom = s; const lead = room.leads;
    $('who').replaceChildren(...ps.map(p => { const l = el('li'), i = el('i'); i.style.background = css(RACERS[p.ch].color); l.append(i, el('span', p.name + (p.you ? ' (you)' : '')), el('small', `${p.leads ? 'leads, ' : p.busy ? 'racing, ' : ''}level ${p.lv}`)); return l; }));
    seg($('opts'), o, lead, (k, v) => { room.opt[k] = v; room.send(null, true); }); $('start').hidden = !lead; $('rnote').textContent = lead ? ps.length < 2 ? 'You can start now, or wait for friends to join.' : '' : `Waiting for ${ps.find(p => p.leads)?.name || 'the leader'} to start.`; if (hub.kind === 'hall') hub.announce(lead ? { code: room.code, name: me.name, n: ps.length } : null);
  }

  /* ----- a race begins and ends ----- */
  const mineAt = () => views[own] && race.karts[own], ears = k => { const m = race.karts[own >= 0 ? own : watch]; return clamp(1.2 - Math.hypot(k.x - m.x, k.z - m.z) / 45, 0, 1); }, big = (t, s = 1.4) => { $('big').textContent = t; goAt = T + s; }, msg = (t, s = 2.4) => { $('msg').textContent = t; msgAt = T + s; }; let msgAt = 0;
  const hooks = {
    boost(k, l) { const v = ears(k); if (v > 0) dust.burst(12, k.x, k.y + .4, k.z, 5, 3, l > 1 ? [0xffa030, 0xffe08a] : [0x7fd0ff, 0xffffff], .5, .4, 3); if (k.i === own) audio?.boost(l); },
    bump(k, f, o) { const v = ears(k); if (v > .1) { audio?.bump(clamp(f * v, .15, 1)); dust.burst(6, k.x, k.y + .6, k.z, 5, 4, [0xc0935a, 0xffe08a], .16, .5, 12); } if (k.i === own || o?.i === own) shake = Math.max(shake, f * .5); },
    land(k) { dust.burst(10, k.x, k.y + .1, k.z, 5, 1.5, 0xbca27a, .9, .6, 0); if (k.i === own) { audio?.land(); shake = .25; } }, trick(k) { if (k.i === own) audio?.trick(); },
    splash(k) { dust.burst(46, k.x, 1.2, k.z, 5, 10, [0xd8eef2, 0x8fc4cc], .5, 1, 16); if (ears(k) > .1) audio?.splash(); if (k.i === own) msg('Into the river!'); },
    throw(e) { const v = ears(e); if (v > .1) audio?.throw(e.kind, v); if (e.kind === 'goose' && e.target === own && own >= 0) msg('A goose is after you!'); },
    hit(k, e, safe, dmg, o, kind) {
      if (!k) return; const v = ears(k), me = k.i === own, item = e && e.kind !== 'shot'; if (kind === 'burn' || kind === 'river') { if (me) ouch = Math.max(ouch, .25); return; }
      if (v > .1) { if (safe) audio?.shield(); else if (item) audio?.hit(); else audio?.thud(v); dust.burst(item ? 26 : 9, k.x, k.y + .8, k.z, item ? 7 : 5, item ? 6 : 4, safe ? [0xffd98a, 0xffffff] : { goose: [0xffffff, 0xf0e8d8], grease: [0xead9a0, 0xfff3c8], cabbage: [0x98b45f, 0x6b8f3a], fire: [0xff9a30, 0xffd060], flame: [0xff9a30, 0xffd060] }[kind] || [0xc0935a, 0xffe08a], item ? .4 : .22, item ? .9 : .5, 9); }
      if (me && !safe) { shake = Math.max(shake, item ? .8 : clamp(dmg / 40, .12, .7)); ouch = Math.max(ouch, clamp(dmg / 30, .25, .9)); if (item) msg(`${{ goose: 'Goosed', cabbage: 'Cabbaged', grease: 'Greased' }[kind]} by ${o === k ? 'your own hand' : o?.name || 'someone'}`); }
      else if (o?.i === own && own >= 0 && o !== k) { if (item && !safe) msg(`You got ${k.name}`); else audio?.tink(safe ? .4 : 1); }
    },
    shot(k, W, crit) { const w = views[k.i], v = ears(k); if (w) w.kick = 1; if (v > .05) audio?.shot(W.shot, v * (k.i === own ? 1 : .6)); if (W.shot === 'ball' && v > 0) dust.burst(9, k.x + Math.sin(k.dir) * 1.8, k.y + 1.3, k.z + Math.cos(k.dir) * 1.8, 2.5, 2, [0xd8d2c4, 0xa8a296], .8, .8, 0); },
    boom(e) { const v = ears(e); if (v > 0) { audio?.boom(v); dust.burst(34, e.x, Math.max(.4, e.y), e.z, 8, 7, e.shot === 'ball' ? [0xffb040, 0xffe08a, 0x6b665c] : [0x9a958a, 0xbcb6a8, 0x7a756a], .6, .9, 9); shake = Math.max(shake, v * .45); } },
    wreck(k, o) { const v = ears(k); if (v > .02) { audio?.wreck(v); dust.burst(44, k.x, k.y + .8, k.z, 7, 9, [0x9a6a3c, 0x5a3a22, 0xffb040, RACERS[k.ch].color], .34, 1.2, 14); } if (k.i === own) { shake = 1; ouch = 1; msg(o && o !== k ? `${o.name} wrecked your cart` : 'Your cart is a wreck'); } else if (o?.i === own && own >= 0) { msg(`You wrecked ${k.name}`); audio?.coin(); } },
    fixed(k) { if (k.i === own) { msg('Back on the road', 1.2); audio?.got(); } },
    bell(k) { audio?.bell(); msg(k.i === own ? 'The bell tolls for them' : `${k.name} rang the church bell`); shake = .5; }, item(k) { if (k.i === own) { audio?.got(); if (!store.get('kart-i-' + k.item)) { store.set('kart-i-' + k.item, '1'); msg({ ale: 'Strong ale: a burst of speed', cabbage: 'Cabbage: rolls straight ahead', goose: 'Angry goose: hunts the cart in front', grease: 'Lard: drop it behind you', shield: 'Shield: stops one hit', bell: 'Church bell: shrinks everyone ahead' }[k.item], 3.5); } } }, use(k, it) { if (k.i === own) audio?.pop(); }, shield(k) { if (k.i === own) audio?.shield(); }, box(b) { dust.burst(14, b.x, b.y + 1, b.z, 5, 5, [0xc0935a, 0x9a6a3c, 0xffd98a], .28, .7, 14); },
    pack(b, k) { const v = ears(k); if (v > 0) dust.burst(16, b.x, b.y + 1, b.z, 4, 5, [0xff5b6a, 0xfff6e0, 0x9fe07a], .3, .8, 4); if (k.i === own) { audio?.heal(); msg('Cart patched up', 1.2); } },
    lap(k, n) { if (k.i !== own) return; audio?.lap(n === race.laps); big(n === race.laps ? 'Final lap' : `Lap ${n}`); if (n === race.laps) audio?.music(true, true); town.cheer(); },
    finish(k) { town.cheer(); if (k.i !== own) return; race.rank(); cash(k); audio?.finish(k.place < 4); audio?.music(false); big(k.place === 1 ? 'Victory!' : nth(k.place) + ' place', 3); finAt = T; },
  };
  let finAt = 0, jolt = 0, ouch = 0, paid = '';
  function cash(k) { if (paid === race.cfg.id) return; paid = race.cfg.id; const S = save.stats(me.ch), r = reward(k.place, race.karts.length, race.cfg.cls, race.laps, k.tally, S), up = save.earn(r), l = level(save.xp); $('gain').replaceChildren(el('span', `+${r.coins} coins: ${r.prize} for the race, ${r.fight} for fighting${S.coin !== 1 ? `, times ${+S.coin.toFixed(2)}` : ''}. `), el('span', up ? `You are now level ${l.lv}, with ${up === 1 ? 'a new skill point' : `${up} new skill points`}!` : `${l.need - l.into} experience to level ${l.lv + 1}.`)); if (up) setTimeout(() => audio?.learn(), 1400); }
  function clear() { views.forEach(v => v.dispose(scene)); views = []; for (const m of things.values()) { scene.remove(m); drop(m); } things.clear(); ouch = 0; $('big').textContent = $('msg').textContent = ''; }
  function startRace(cfg) {
    clear(); demo?.dispose(scene); demo = null; race = new Race(track, cfg, [], hooks); own = room ? cfg.grid.findIndex(g => g.pid === room.id) : cfg.grid.findIndex(g => g.pid === 'me'); race.setMine(room ? room.mine(cfg) : cfg.grid.map((_, i) => i)); if (own >= 0 && !cfg.even) race.fit(own, save.stats(me.ch)); if (paid !== cfg.id) $('gain').textContent = '';
    views = race.karts.map((k, i) => new KartView(k.ch, scene, i === own ? '' : cfg.grid[i].pid ? k.name : '-', k.gear)); watch = 0; ended = false; finAt = 0; count = 9; camYaw = null; page('race'); $('hud').hidden = false; audio?.music(false); shown = '-'; if (own < 0) msg('The race is on. You are in the next one.', 6); else if (!touch || pad.on) { $('keys').hidden = false; hint(); } document.activeElement?.blur?.(); prevKeys = {};
  }
  function startSolo() { named(); const o = RACERS.map((_, i) => i).filter(i => i !== me.ch).sort(() => Math.random() - .5), grid = o.map(ch => ({ pid: '', ch, name: RACERS[ch].name, gear: botGear(save.lv) })); grid.splice(5, 0, { pid: 'me', ch: me.ch, name: me.name, gear: save.gear }); startRace({ id: 'solo' + Math.random(), cls: solo.cls, laps: solo.laps, lv: save.lv, even: 0, grid }); }
  function endRace() { if (!race) return; clear(); race = null; own = -1; audio?.music(false); audio?.engine(0, 0, 0, 0, 1, 0); racer(); }
  let overS = ''; function drawOver() {
    const rows = race.order.map((k, i) => [i + 1, k.name, RACERS[k.ch].color, k.fin ? time(k.fin) : 'racing', k.i === own]), lead = !room || room.leads, s = JSON.stringify([rows, lead]); if (s === overS) return; overS = s;
    $('olist').replaceChildren(...rows.map(([n, a, c, t, y]) => { const l = el('li', undefined, y ? 'you' : ''), w = el('i', undefined, 'sw'); w.style.background = css(c); l.append(el('span', n), w, el('span', a), el('span', t)); return l; })); $('again').hidden = $('toroom').hidden = !lead; $('toroom').textContent = room ? 'Back to the room' : 'Back to the start'; $('onote').textContent = lead ? '' : `${room.people().find(p => p.leads)?.name} picks the next race.`; $('otitle').textContent = own >= 0 && race.karts[own].fin ? `You came ${nth(race.karts[own].place)}` : 'Results';
  }

  /* ----- controls ----- */
  const keys = {}, press = {}; let prevKeys = {}, usedKeys = false; const typing = () => document.activeElement?.tagName === 'INPUT';
  addEventListener('keydown', e => { if (e.ctrlKey && e.code !== 'ControlLeft' || e.metaKey || e.altKey || typing()) return; keys[e.code] = true; if (race && /^(Arrow|Space|Shift)/.test(e.code) && document.activeElement?.tagName !== 'BUTTON') e.preventDefault(); if (e.code === 'KeyM' && !e.repeat) $('sound').onclick(); }); addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in press) press[k] = false; });
  for (const id of ['tl', 'tr', 'td', 'ti', 'tb', 'tf']) { const b = $(id), set = v => e => { e.preventDefault(); press[id] = v; }; b.addEventListener('pointerdown', set(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, set(false)); } addEventListener('contextmenu', e => { if (race) e.preventDefault(); });
  $('view').addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) press.mouse = true; }); addEventListener('pointerup', e => { if (e.pointerType === 'mouse') press.mouse = false; });
  function input() {
    const g = pad.drive() || {}, k = keys;
    const r = { s: clamp((k.ArrowRight || k.KeyD || press.tr ? 1 : 0) - (k.ArrowLeft || k.KeyA || press.tl ? 1 : 0) + (g.s || 0), -1, 1), a: !!(k.ArrowUp || k.KeyW || g.a || touch && !press.tb && !pad.on), b: !!(k.ArrowDown || k.KeyS || press.tb || g.b), d: !!(k.Space || press.td || g.d), i: !!(k.ShiftLeft || k.ShiftRight || k.KeyE || k.Enter || press.ti || g.i), f: !!(k.KeyF || k.KeyX || k.KeyZ || k.KeyQ || press.tf || press.mouse || g.f) }; r.back = r.b; if (r.d) usedKeys = true; return r;
  }

  const hint = () => { const n = pad.names; $('keys').textContent = n ? `${n.rt} drives, stick steers, ${n.rb} slides, ${n.lb} fires, ${n.x} throws` : 'Arrows steer, Space slides, F fires, Shift throws'; $('padhow').textContent = n ? `${n.rt} or ${n.a} drive, ${n.lt} or ${n.b} brake, ${n.rb} slide, ${n.lb} or ${n.y} fire, ${n.x} use your item` : ''; $('padhow').hidden = !n; };
  const pad = makePad({ state: () => state, racing: () => !!race && state === 'race', skills, sound: n => { sound(); audio?.[n](); }, mute: () => $('sound').onclick(), leave: sure => { if (sure) $('quit').onclick(); else msg(`Press ${pad.names.start} again to leave the race`, 2.5); }, change: () => hint() }); hint();

  /* ----- map ----- */
  const mc = $('map').getContext('2d'), base = document.createElement('canvas'); base.width = base.height = 300; const X = x => (x + 176) * .88 + 8, Z = z => (z + 134) * .88 + 30; { const x = base.getContext('2d'); x.lineJoin = 'round'; for (const [w, c] of [[17, '#2a1206'], [11, '#f3e2b6']]) { x.lineWidth = w; x.strokeStyle = c; x.beginPath(); for (let i = 0; i < track.n; i += 4) x[i ? 'lineTo' : 'moveTo'](X(track.x[i]), Z(track.z[i])); x.closePath(); x.stroke(); } const p = track.at(0); x.fillStyle = '#8f1f26'; x.fillRect(X(p.x) - 2, Z(p.z) - 8, 4, 16); }
  const packSpots = track.packs.map(b => [X(b.x), Z(b.z)]);
  function drawHud() {
    const k = race.karts[own >= 0 ? own : watch]; $('laps').textContent = `Lap ${k.lap || 1} of ${race.laps}`; $('time').textContent = time(k.fin || Math.max(0, race.t)); if (+$('place').dataset.p !== k.place) { $('place').dataset.p = k.place; const n = nth(k.place); $('place').replaceChildren(n.slice(0, -2), el('small', n.slice(-2))); }
    const names = Object.keys(ITEMS); drawIcon(k.roll > 0 ? names[Math.floor(T * 14) % 6] : own >= 0 ? k.item : ''); $('num').textContent = k.item && k.num > 1 ? k.num : '';
    const hp = $('hp'), f = clamp(k.hp / k.mhp, 0, 1); hp.className = f > .5 ? '' : f > .25 ? 'mid' : 'low'; hp.firstElementChild.style.width = f * 100 + '%'; hp.lastElementChild.textContent = k.wreck > 0 ? 'Mending the cart' : `${Math.ceil(k.hp)} / ${k.mhp}`; $('cool').firstElementChild.style.transform = `scaleX(${own < 0 ? 0 : clamp(1 - k.cool / (k.full || 1), 0, 1)})`; $('ouch').style.opacity = ouch * .8;
    mc.clearRect(0, 0, 300, 300); mc.drawImage(base, 0, 0); mc.fillStyle = '#c4182e'; packSpots.forEach(([x, y], i) => { if (!(race.pack_[i] > 0)) { mc.fillRect(x - 2, y - 5, 4, 10); mc.fillRect(x - 5, y - 2, 10, 4); } }); for (const o of [...race.order].reverse()) { mc.fillStyle = css(RACERS[o.ch].color); mc.strokeStyle = o.i === own ? '#fff' : '#2a1206'; mc.lineWidth = o.i === own ? 4 : 3; mc.beginPath(); mc.arc(X(o.x), Z(o.z), o.i === own ? 10 : 7, 0, 7); mc.fill(); mc.stroke(); }
    const s = race.order.map(o => o.i).join(); if ($('names').dataset.s !== s) { $('names').dataset.s = s; $('names').replaceChildren(...race.order.map(o => { const l = el('li', undefined, o.i === own ? 'you' : ''), i = el('i', undefined, 'sw'); i.style.background = css(RACERS[o.ch].color); l.append(i, el('span', o.name)); return l; })); }
  }

  /* ----- every frame ----- */
  let camYaw = null, look = new THREE.Vector3(), fov = 66, tickSound = 0; const P = new THREE.Vector3();
  function logic(dt) { // also runs, slowly, while the page is in the background so a race never freezes for the others
    if (room) {
      if (race) race.setMine(room.mine(race.cfg)); const cfg = room.read(race);
      if (cfg && cfg.id !== race?.cfg.id) { startRace(cfg); room.read(race); } else if (!cfg && race) { const s = state; endRace(); if (s === 'shop' || s === 'tree') back = 'room'; else page('room'); } else if (!race && state === 'room') drawRoom();
      if (race) { for (const k of race.karts) k.bot = !race.cfg.grid[k.i].pid || !!race.cfg.grid[k.i].pid && race.cfg.grid[k.i].pid !== room.id && race.mine.has(k.i); if (!room.leads) { const c = room.clock(); if (c !== null) { const d = c - race.t; race.t += race.t < 0 && c < 0 || Math.abs(d) > .4 ? d : d * .05; } } }
    }
    if (race) { const inp = own >= 0 ? { [own]: input() } : {}; let left = Math.min(dt, room ? 1.5 : .1); while (left > 1e-4) { const h = Math.min(left, 1 / 60); race.step(h, inp); left -= h; } race.glide(dt, performance.now() / 1000); }
    room?.send(race);
  }
  function chase(dt) {
    const k = race.karts[own >= 0 ? own : watch]; if (own < 0 && k.fin) watch = race.order.find(o => !o.fin)?.i ?? watch; const turn = k.dir - k.drift * .1; camYaw = camYaw === null ? turn : camYaw + angDiff(camYaw, turn) * Math.min(1, dt * (k.spin > 0 ? 2 : 6.5));
    const done = own >= 0 && k.fin && T - finAt > 1, a = camYaw + (done ? 2.6 : 0) + (race.t < 0 ? Math.max(0, -race.t - 2.4) * 1.1 : 0), up = cam.aspect < 1 ? 1.35 : 1, D = (done ? 5 : 5.7) * up, H = (done ? 1.7 : 2.55) * up;
    P.set(k.x - Math.sin(a) * D, k.y + H, k.z - Math.cos(a) * D); const q = track.locate(P.x, P.z, k.s, 16), gy = track.hole(q.s) ? 0 : track.ground(q.s) + .9; P.y = Math.max(P.y, gy); const L = track.lim[q.i] + .1; if (Math.abs(q.d) > L) { const o = Math.abs(q.d) - L, sg = Math.sign(q.d); P.x += track.tz[q.i] * sg * o; P.z -= track.tx[q.i] * sg * o; }
    const fresh = cam.position.distanceTo(P) > 25; cam.position.set(P.x, fresh ? P.y : lerp(cam.position.y, P.y, Math.min(1, dt * 11)), P.z); look.set(k.x + Math.sin(camYaw) * (done ? 0 : 5), lerp(fresh ? k.y : look.y - 1.1, k.y, Math.min(1, dt * 13)) + 1.1, k.z + Math.cos(camYaw) * (done ? 0 : 5));
    if (shake > jolt + .1) pad.rumble(shake, 120 + shake * 160); shake = Math.max(0, shake - dt * 2); jolt = shake; if (shake) { cam.position.x += (Math.random() - .5) * shake * .3; cam.position.y += (Math.random() - .5) * shake * .3; } cam.lookAt(look); const f = (cam.aspect < 1 ? 80 : 66) + (k.boost > 0 ? 13 : clamp(k.v / 26, 0, 1) * 4); fov += (f - fov) * Math.min(1, dt * 5); cam.fov = fov; cam.updateProjectionMatrix();
    return k;
  }
  function fly(e, dt) { // flames and smoke behind shots
    const c = () => [0xff7a20, 0xffb040, 0xffe08a][Math.random() * 3 | 0]; if (e.shot === 'flame') { if (Math.random() < dt * 70) dust.add(e.x, e.y, e.z, Math.sin(e.dir) * 9 + (Math.random() - .5) * 4, 1 + Math.random() * 2, Math.cos(e.dir) * 9 + (Math.random() - .5) * 4, c(), .5 + e.age * 1.2, .3, -2, .8); } else if ((e.burn > 0 || e.shot === 'ball') && Math.random() < dt * 50) dust.add(e.x, e.y, e.z, 0, .8, 0, e.shot === 'ball' ? 0xb8b2a4 : c(), .3, .35, 0, .6); else if (Math.random() < dt * 60) dust.add(e.x, e.y, e.z, 0, 0, 0, 0xfff3d2, .16, .22, 0, .5);
  }
  function hurtSmoke(k, dt) {
    if (k.out > 0) return; if (k.burn && Math.random() < dt * 40) dust.add(k.x + (Math.random() - .5), k.y + .7, k.z + (Math.random() - .5) * 1.4, Math.sin(k.dir) * k.v * .7, 2 + Math.random() * 2, Math.cos(k.dir) * k.v * .7, [0xff7a20, 0xffb040, 0xffe08a][Math.random() * 3 | 0], .45, .4, -1, .85);
    const f = k.hp / k.mhp; if ((k.wreck > 0 || f < .3) && Math.random() < dt * (k.wreck > 0 ? 26 : 10)) dust.add(k.x + (Math.random() - .5) * .6, k.y + 1, k.z + (Math.random() - .5) * .6, Math.sin(k.dir) * k.v * .4, 2.2, Math.cos(k.dir) * k.v * .4, 0x4a443c, .7, 1.1, 0, .4);
  }
  function trail(k, dt) { // dust behind the wheels, sparks in a slide
    if (k.air > .1 || k.out > 0 || k.v < 4) return; const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), rx = -fz, rz = fx, open = track.open[Math.floor(k.s / track.step) % track.n] > .5;
    for (const s of [-1, 1]) { const x = k.x - fx * .8 + rx * s * .8, z = k.z - fz * .8 + rz * s * .8; if (k.drift && Math.random() < dt * 45) { const lv = k.charge > LV2 ? [0xff9a20, 0xffd060] : k.charge > LV1 ? [0x58b8ff, 0xc8ecff] : null; if (lv) dust.add(x, k.y + .15, z, (Math.random() - .5) * 5 - fx * 3, 2 + Math.random() * 3, (Math.random() - .5) * 5 - fz * 3, lv[Math.random() * 2 | 0], .22, .35, 14, 1); else dust.add(x, k.y + .1, z, 0, .8, 0, 0xcabfa8, .6, .5, 0, .35); }
      if ((k.grass || open) && Math.random() < dt * (k.grass ? 26 : 12)) dust.add(x, k.y + .15, z, (Math.random() - .5) * 2, 1 + Math.random(), (Math.random() - .5) * 2, k.grass ? 0x8a9a55 : 0xb89c74, .7, .8, 0, .34); if (k.boost > 0 && Math.random() < dt * 40) dust.add(x, k.y + .4, z, -fx * 4, 1, -fz * 4, [0xffb040, 0xffe9a0, 0xff7a30][Math.random() * 3 | 0], .55, .3, 0, .9); }
  }
  let smokeT = 0;
  function frame(dt) {
    T += dt; skyT.value = T; town.tick(dt, T); pad.tick(dt); logic(dt); crates.update(T, dt, race?.box); packs.update(T, dt, race?.pack_); let focus;
    if ((smokeT -= dt) < 0) { smokeT = .16; const p = town.smoke[Math.random() * town.smoke.length | 0]; if (p && p.distanceTo(cam.position) < 130) dust.add(p.x, p.y, p.z, .7, 1.4, -.3, 0xd8d4cc, 1.1, 4, 0, .3); }
    if (race) {
      views.forEach((v, i) => { const k = race.karts[i]; v.update(k, dt, track); if (v.label) v.label.visible = Math.hypot(k.x - cam.position.x, k.z - cam.position.z) < 60; if (ears(k) > 0) { trail(k, dt); hurtSmoke(k, dt); } }); ouch = Math.max(0, ouch - dt * 1.8); focus = chase(dt);
      for (const [key, e] of race.ents) { let m = things.get(key); if (!m) { m = thing(e); scene.add(m); things.set(key, m); } moveThing(m, e, T); if (e.kind === 'shot') fly(e, dt); } for (const [key, m] of things) if (!race.ents.has(key)) { scene.remove(m); drop(m); things.delete(key); }
      const c = Math.ceil(-race.t); if (c !== count) { if (c > 0 && c <= 3) { big(String(c), 1); audio?.count(); } else if (c === 0 && count === 1) { big('Go!', 1); audio?.go(); audio?.music(true, false); } count = c; }
      if (T > goAt) $('big').textContent = ''; if (T > msgAt) $('msg').textContent = ''; if (race.t > 9) $('keys').hidden = true; drawHud();
      const o = mineAt(); if (audio) { audio.engine(focus.v, focus.grass, focus.drift ? 1 + (focus.charge > LV1) + (focus.charge > LV2) : 0, focus.boost > 0, focus.air > .1 || focus.out > 0, dt); audio.tick2(); if (o?.roll > 0 && T - tickSound > .08) { tickSound = T; audio.tick(); } }
      if (o?.wrong > 1.2) msg('Turn around!', .3);
      if (!ended && (o?.fin && T - finAt > 3.5 || own < 0 && race.karts.every(k => k.fin))) { ended = true; overS = ''; page('over'); $('hud').hidden = true; } if (ended) drawOver(); sun.target.position.set(focus.x + Math.sin(camYaw) * 22, focus.y, focus.z + Math.cos(camYaw) * 22);
    } else { // the chosen racer waits by the start line
      const p = track.at(-9, 0), a = Math.atan2(p.tx, p.tz) + PI2 * .06 + Math.sin(T * .22) * .5 + .35, wide = cam.aspect > 1.15; demo?.update({ x: p.x, y: p.y, z: p.z, yaw: Math.atan2(p.tx, p.tz), v: 0, st: Math.sin(T * .8) * .3, drift: 0, s: mod(-9, track.len), out: 0, spin: 0, small: 0, air: 0, boost: 0, shield: 0 }, dt, track); cam.position.set(p.x + Math.sin(a) * 5.4, p.y + 1.75, p.z + Math.cos(a) * 5.4); cam.lookAt(p.x, p.y + (wide ? 1.35 : .2), p.z); if (wide) cam.rotateY(.36); else cam.rotateX(-.1); cam.fov = fov = wide ? 50 : 66; cam.updateProjectionMatrix(); sun.target.position.set(p.x, 0, p.z); audio?.engine(0, 0, 0, 0, 1, dt);
    }
    dust.tick(dt); const st = SR * 2 / sun.shadow.mapSize.x * 4, q = sun.target.position; q.set(Math.round(q.x / st) * st, Math.round(q.y / st) * st, Math.round(q.z / st) * st); sun.position.copy(q).addScaledVector(SUN, 110); renderer.render(scene, cam);
  }
  const PI2 = Math.PI * 2; let last = performance.now(), slow = 0, frames = 0;
  const loop = now => { const raw = (now - last) / 1000; last = now; if (raw > 0) frame(Math.min(raw, .1)); if (++frames > 60 && raw < .5) { slow = slow * .97 + raw * .03; if (slow > .024 && ratio > .6) { ratio = Math.max(.6, ratio * .85); size(); slow = .016; frames = 0; } else if (slow > .03 && ratio <= .6 && sun.castShadow) { sun.castShadow = false; slow = .016; frames = 0; } } }; renderer.setAnimationLoop(loop);
  try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }))); let bg = 0; w.onmessage = () => { const n = performance.now(); if (document.hidden && room) { logic(Math.min(1.5, (n - (bg || n)) / 1000)); bg = n; last = n; } else bg = 0; }; } catch { /* the race then waits while the page is hidden */ }
  addEventListener('pagehide', () => room?.link.close());
  page('title'); racer(); $('loading').hidden = true; $('front').hidden = false; const h = cleanCode(location.hash.slice(1)); if (h.length === 4 && location.hash.length === 5) { $('code').value = h; $('goOnline').click(); }
  window.kart = { pad, get race() { return race; }, get room() { return room; }, save, page, dust, views: () => views, skills, track, town, renderer, scene, cam, frame, me, startSolo, solo, loop, get own() { return own; } };
}
boot().catch(e => { console.error(e); $('load').textContent = 'The course could not be loaded. Reload the page to try again.'; });
