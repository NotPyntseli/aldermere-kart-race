import * as THREE from 'three';
import { loadKit, SNOW } from './kit.js';
import { defineProps } from './props.js';
import { defineMore } from './props2.js';
import { makeSky, makeWeather, SUN, LOOK } from './sky.js';
import { MAPS } from './maps.js';
import { Track, mod } from './track.js';
import { buildTown } from './town.js';
import { BUILD } from './worlds.js';
import { Race, RACERS, CLASSES, ITEMS, LV1, LV2 } from './sim.js';
import { makePad } from './pad.js';
import { Binds, controls } from './binds.js';
import { KartView, Crates, Dust, thing, moveThing } from './karts.js';
import { connect, newCode, cleanCode } from './net.js';
import { Room } from './room.js';
import { makeAudio, SONGS } from './audio.js';
import { Save, botGear, worth, reward } from './build.js';
import { workshop } from './shop.js';
import { clamp, lerp, angDiff } from './util.js';

const $ = id => document.getElementById(id), touch = matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('touch', touch);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window */ } } };
const me = { name: (store.get('kart-name') || '').slice(0, 14), ch: clamp(+(store.get('kart-ch') ?? 5) | 0, 0, 7) };
const save = new Save(store); Object.defineProperty(me, 'gear', { get: () => save.gear });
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
  const kit = await loadKit(renderer, p => { $('fill').style.width = p * 100 + '%'; }); $('load').textContent = 'Raising the walls'; await new Promise(r => setTimeout(r, 30));
  defineProps(kit); defineMore(kit); const sky = makeSky(renderer, scene), weather = makeWeather(scene), dust = new Dust(scene), tracks = MAPS.map(() => null); let at = -1, track, town, crates, base, ground, L = LOOK.town;
  const size = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); dust.m.uniforms.h.value = weather.u.h.value = innerHeight * ratio * .8; }; size(); addEventListener('resize', size);
  const sun = new THREE.DirectionalLight(0xffe2b8, 3.5), SR = 46; sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 220 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; const hemi = new THREE.HemisphereLight(0xbfd4e6, 0x8a7350, .6); scene.add(sun, sun.target, hemi);
  // Takes down the course that stands and builds another. The kit's own shapes and pictures are kept.
  function setMap(i) {
    if (i === at || !MAPS[i]) return; if (ground) { scene.remove(ground); const keep = new Set([...Object.values(kit.mats)]), pics = new Set(Object.values(kit.tex)), own = new Set(Object.values(kit.pieces).flat().map(p => p.geo)); ground.traverse(o => { if (o.isBatchedMesh || o.isInstancedMesh) o.dispose(); if (o.geometry && !own.has(o.geometry)) o.geometry.dispose(); for (const m of [o.material].flat()) if (m && !keep.has(m)) { for (const t of [m.map, m.emissiveMap]) if (t && !pics.has(t)) t.dispose(); m.dispose(); } }); }
    at = i; const m = MAPS[i]; L = LOOK[m.id]; track = tracks[i] ??= new Track(m); SNOW.value = L.snow; kit.mats.WindowGlass.emissiveIntensity = L.windows; sky.set(L); weather.set(L); sun.color.setHex(L.sun); sun.intensity = L.power; hemi.color.setHex(L.up); hemi.groundColor.setHex(L.down); hemi.intensity = L.fill;
    ground = new THREE.Group(); town = m.id === 'town' ? buildTown(kit, track, ground) : BUILD[m.id](kit, track, ground); crates = new Crates(kit, track, ground); scene.add(ground); drawBase(); camYaw = null;
  }

  let audio = null, muted = store.get('kart-mute') === '1', state = 'title', race = null, room = null, hub, busy = false, views = [], own = -1, things = new Map(), shake = 0, watch = 0, goAt = -1, count = 9, solo = { cls: 1, laps: 3, map: clamp(+(store.get('kart-map') || 0) | 0, 0, MAPS.length - 1) }, ended = false, T = 0;
  let tune = (t => t === 'bits' ? 'dizzy-racing' : t === 'off' || SONGS[t] ? t : 'lute')(store.get('kart-music')), hush = 0;
  const sound = () => { if (!audio) try { audio = makeAudio(); audio.mute(muted); audio.choose(tune); } catch { /* no sound here */ } audio?.ctx.resume(); };
  const showMute = () => { $('sound').firstElementChild.src = muted ? 'ui/mute.png' : 'ui/sound.png'; $('sound').setAttribute('aria-pressed', !muted); }; showMute(); $('sound').onclick = () => { muted = !muted; store.set('kart-mute', muted ? '1' : '0'); sound(); audio?.mute(muted); showMute(); $('sound').blur(); };

  /* ----- pages ----- */
  const PAGES = ['title', 'online', 'room', 'solo', 'over', 'shop', 'controls']; const page = p => { state = p; for (const q of PAGES) $(q).hidden = q !== p; $('hud').hidden = !race || p !== 'race'; $('quit').hidden = !race || p === 'shop' || p === 'controls' || p === 'over' && (!room || room.leads); document.body.classList.toggle('racing', !!race && p === 'race'); if (p !== 'controls') ctrl?.close(); purse(); };
  const purse = () => { $('purse2').textContent = `${save.coins} coins`; };
  const tell = () => { purse(); racer(); if (!race) room?.send(null, true); }, play = n => { sound(); audio?.[n](); }, shop = workshop(save, { change: tell, sound: play }); let back = 'title', ctrl = null; const binds = new Binds(store);
  for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => { back = state; play('pop'); page(b.dataset.go); ({ shop, controls: ctrl })[b.dataset.go].open(); }; for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => { play('pop'); page(back); };
  let demo = null; const racer = () => { const R = RACERS[me.ch], S = save.stats(me.ch); $('rname').textContent = R.name; $('rrole').textContent = R.role; [...$('stats').querySelectorAll('i b')].forEach((b, i) => { b.style.width = clamp([(R.st[0] * S.top - .955) / .14, (R.st[1] * S.acc - .8) / .55, (R.st[2] * S.turn - .88) / .34, (S.wt - .45) / 1.2][i], .1, 1) * 100 + '%'; }); store.set('kart-ch', me.ch); demo?.dispose(scene); demo = race ? null : new KartView(me.ch, scene, '', save.gear); };
  const pick = d => { me.ch = mod(me.ch + d, RACERS.length); racer(); sound(); audio?.pop(); room?.send(null, true); }; $('prev').onclick = () => pick(-1); $('next').onclick = () => pick(1);
  $('name').value = me.name; $('name').oninput = () => { me.name = $('name').value.trim().slice(0, 14); store.set('kart-name', me.name); }; const named = () => { me.name ||= RACERS[me.ch].name; };
  const seg = (box, opt, can, change) => { box.replaceChildren(...[['Speed', 'cls', CLASSES.map((c, i) => [c.name, i])], ['Laps', 'laps', [1, 3, 5].map(n => [n, n])], ...('bots' in opt ? [['Others', 'bots', [['Fill to eight', 1], ['People only', 0]]], ['Gear', 'even', [['Your own', 0], ['Same for all', 1]]]] : [])].map(([n, k, vs]) => { const r = el('div', undefined, 'seg'), d = el('div'); r.append(el('span', n), d); for (const [t, v] of vs) { const b = el('button', t); b.type = 'button'; b.setAttribute('aria-pressed', opt[k] === v); b.disabled = !can; b.onclick = () => { change(k, v); audio?.pop(); }; d.append(b); } return r; })); };
  // Each player picks their own music; choosing one plays a few seconds of it.
  const TUNES = [['lute', 'Lute jig', 'The old town tune'], ...Object.entries(SONGS).map(([k, t]) => [k, t.name, '16-bit, ' + t.about]), ['off', 'No music', 'Only the race']];
  const musicRow = () => { const r = el('div', undefined, 'seg tune'), d = el('div'), t = el('p'), n = TUNES.findIndex(q => q[0] === tune), go = by => () => { tune = TUNES[mod(n + by, TUNES.length)][0]; store.set('kart-music', tune); sound(); audio?.choose(tune); if (!race && audio) { audio.music(tune !== 'off', false); clearTimeout(hush); hush = setTimeout(() => { if (!race) audio.music(false); }, 15000); } r.replaceWith(musicRow()); document.querySelector('.panel:not([hidden]) .tune button' + (by < 0 ? '' : ':last-child'))?.focus({ preventScroll: true }); };
    t.setAttribute('aria-live', 'polite'); t.append(el('b', TUNES[n][1]), el('span', TUNES[n][2])); const bs = [['‹', 'Previous music', -1], ['›', 'Next music', 1]].map(([c, l, by]) => { const b = el('button', c); b.type = 'button'; b.setAttribute('aria-label', l); b.onclick = go(by); return b; }); d.append(bs[0], t, bs[1]); r.append(el('span', 'Music'), d); return r; };
  const plan = (x, T, w, h, q = 1) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < T.n; i++) { a = Math.min(a, T.x[i]); b = Math.max(b, T.x[i]); c = Math.min(c, T.z[i]); d = Math.max(d, T.z[i]); } const pad = 14 * q, k = Math.min((w - pad * 2) / (b - a), (h - pad * 2) / (d - c)), X = v => (v - (a + b) / 2) * k + w / 2, Z = v => (v - (c + d) / 2) * k + h / 2; x.lineJoin = 'round'; const sky = T.sky && ['#e5484d', '#f2903a', '#f3d23c', '#58b65b', '#4a90d9', '#8a5bd0'];
    for (const [W, c] of [[17 * q, '#2a1206'], [11 * q, '#f3e2b6']]) { x.lineWidth = W; x.strokeStyle = c; x.beginPath(); for (let i = 0; i < T.n; i += 4) x[i ? 'lineTo' : 'moveTo'](X(T.x[i]), Z(T.z[i])); x.closePath(); x.stroke(); } if (sky) { x.lineWidth = 11 * q; for (let i = 0; i < T.n; i += 4) { x.strokeStyle = sky[Math.floor(i / T.n * 12) % 6]; x.beginPath(); x.moveTo(X(T.x[i]), Z(T.z[i])); const j = (i + 5) % T.n; x.lineTo(X(T.x[j]), Z(T.z[j])); x.stroke(); } }
    const p = T.at(0); x.save(); x.translate(X(p.x), Z(p.z)); x.rotate(Math.atan2(p.tz, p.tx)); x.fillStyle = '#8f1f26'; x.fillRect(-2.5 * q, -8 * q, 5 * q, 16 * q); x.restore(); return [X, Z]; };
  const course = (o, can, change) => { const d = el('div', undefined, 'course paper'), v = document.createElement('canvas'), t = el('div'), go = n => () => { change('map', mod(o.map + n, MAPS.length)); audio?.pop(); document.querySelector('.panel:not([hidden]) .course button' + (n < 0 ? '' : ':last-child'))?.focus({ preventScroll: true }); }; v.width = 168; v.height = 112; plan(v.getContext('2d'), tracks[o.map] ??= new Track(MAPS[o.map]), 168, 112, .8); t.append(el('b', MAPS[o.map].name), el('span', MAPS[o.map].about)); t.setAttribute('aria-live', 'polite');
    const bs = [['‹', 'Previous course', -1], ['›', 'Next course', 1]].map(([c, l, n]) => { const b = el('button', c); b.type = 'button'; b.setAttribute('aria-label', l); b.onclick = go(n); return b; }); d.append(...(can ? [bs[0], v, t, bs[1]] : [v, t])); return d; };
  const soloOpts = () => { const ch = (k, v) => { solo[k] = v; if (k === 'map') { store.set('kart-map', v); } soloOpts(); }; seg($('sopts'), solo, true, ch); $('sopts').prepend(course(solo, true, ch)); $('sopts').append(musicRow()); };
  $('goAlone').onclick = () => { sound(); named(); soloOpts(); page('solo'); }; $('sback').onclick = () => page('title'); $('sgo').onclick = () => startSolo();
  const note = t => { $('note').textContent = t || ''; };
  $('goOnline').onclick = async () => { sound(); named(); page('online'); note(hub ? '' : 'Looking for a connection'); $('create').disabled = $('join').disabled = true; hub ??= await connect(); $('create').disabled = $('join').disabled = !hub; note(hub ? '' : 'Online play is not available here. Sign in to claude.ai, open the page from its own link, and make sure its owner has invited you.'); if (hub?.kind === 'hall' && !hub.watching) { hub.watching = true; hub.onRooms(listRooms); } listRooms(); };
  const listRooms = () => { if (state !== 'online' || !hub) return; const rs = hub.rooms(), s = JSON.stringify(rs); if ($('open').dataset.s === s) return; $('open').dataset.s = s; $('open').replaceChildren(...(rs.length ? [el('p', 'Open rooms')] : []), ...rs.map(r => { const b = el('button'); b.append(el('span', `${r.name}’s room`), el('span', `${r.n} of 8`)); b.onclick = () => enter(r.code, false); return b; })); };
  $('onback').onclick = () => page('title'); $('create').onclick = () => enter(newCode(), true); $('joinf').onsubmit = e => { e.preventDefault(); const c = cleanCode($('code').value); if (c.length < 4) note('A room code has four letters.'); else enter(c, false); };
  async function enter(code, create) {
    if (busy || !hub) return; busy = true; $('create').disabled = $('join').disabled = true; note(create ? 'Opening your room' : 'Knocking on the door');
    try { const link = await hub.open(code, create); room = new Room(link, code, me, create); room.opt.map = solo.map; link.lost = m => { if (room?.link === link) { leave(); page('online'); note(m); } }; note(''); $('rcode').textContent = code; $('rnote').textContent = ''; lastRoom = ''; room.send(null, true); page('room'); }
    catch (e) { if (!e.shown) console.error(e); note(e.shown ? e.message : 'That did not work. Try again in a moment.'); } busy = false; $('create').disabled = $('join').disabled = false;
  }
  function leave() { const r = room; room = null; endRace(); r?.link.close(); hub?.announce(null); page('title'); }
  $('leave').onclick = leave; $('quit').onclick = () => { if (room) { if (room.leads) { room.cfg = null; endRace(); room.send(null, true); page('room'); } else leave(); } else { endRace(); page('title'); } $('quit').blur(); };
  $('copy').onclick = async () => { const url = hub.kind === 'peers' ? location.href.split('#')[0] + '#' + room.code : ''; const text = url || `Join my kart race in Aldermere. Room code: ${room.code}`; try { await navigator.clipboard.writeText(text); $('copy').textContent = url ? 'Link copied' : 'Code copied'; } catch { $('copy').textContent = `The code is ${room.code}`; } setTimeout(() => { $('copy').textContent = 'Copy invitation'; }, 2500); };
  $('start').onclick = () => { if (room?.leads) { startRace(room.makeRace()); room.send(race, true); } }; $('again').onclick = () => { if (room) { if (room.leads) $('start').onclick(); } else startSolo(); };
  $('toroom').onclick = () => { if (!room) { endRace(); page('title'); return; } if (room.leads) { room.cfg = null; endRace(); room.send(null, true); page('room'); } };
  let lastRoom = ''; function drawRoom() {
    const ps = room.people(), o = room.options(), s = JSON.stringify([ps, o, room.cfg?.id]); if (s === lastRoom) return; lastRoom = s; const lead = room.leads;
    $('who').replaceChildren(...ps.map(p => { const l = el('li'), i = el('i'); i.style.background = css(RACERS[p.ch].color); l.append(i, el('span', p.name + (p.you ? ' (you)' : '')), el('small', p.leads ? 'leads' : p.busy ? 'racing' : RACERS[p.ch].name)); return l; }));
    { const ch = (k, v) => { room.opt[k] = v; if (k === 'map') store.set('kart-map', v); room.send(null, true); drawRoom(); }; seg($('opts'), o, lead, ch); $('opts').prepend(course(o, lead, ch)); $('opts').append(musicRow()); } $('start').hidden = !lead; $('rnote').textContent = lead ? ps.length < 2 ? 'You can start now, or wait for friends to join.' : '' : `Waiting for ${ps.find(p => p.leads)?.name || 'the leader'} to start.`; if (hub.kind === 'hall') hub.announce(lead ? { code: room.code, name: me.name, n: ps.length } : null);
  }

  /* ----- a race begins and ends ----- */
  const mineAt = () => views[own] && race.karts[own], ears = k => { const m = race.karts[own >= 0 ? own : watch]; return clamp(1.2 - Math.hypot(k.x - m.x, k.z - m.z) / 45, 0, 1); }, big = (t, s = 1.4) => { $('big').textContent = t; goAt = T + s; }, msg = (t, s = 2.4) => { $('msg').textContent = t; msgAt = T + s; }; let msgAt = 0;
  const hooks = {
    boost(k, l) { const v = ears(k); if (v > 0) dust.burst(12, k.x, k.y + .4, k.z, 5, 3, l > 1 ? [0xffa030, 0xffe08a] : [0x7fd0ff, 0xffffff], .5, .4, 3); if (k.i === own) audio?.boost(l); },
    bump(k, f, o) { const v = ears(k); if (v > .1) { audio?.bump(clamp(f * v, .15, 1)); dust.burst(6, k.x, k.y + .6, k.z, 5, 4, [0xc0935a, 0xffe08a], .16, .5, 12); } if (k.i === own || o?.i === own) shake = Math.max(shake, f * .5); },
    land(k) { dust.burst(10, k.x, k.y + .1, k.z, 5, 1.5, 0xbca27a, .9, .6, 0); if (k.i === own) { audio?.land(); shake = .25; } }, trick(k) { if (k.i === own) audio?.trick(); },
    splash(k) { if (track.sky) { dust.burst(40, k.x, k.y, k.z, 8, 9, [0xffd35c, 0xff7ac0, 0x7ad0ff, 0xffffff], .5, 1, 3); if (ears(k) > .1) audio?.fall(); } else { dust.burst(46, k.x, track.deep(k.s) + .4, k.z, 5, 10, [0xd8eef2, 0x8fc4cc], .5, 1, 16); if (ears(k) > .1) audio?.splash(); } if (k.i === own) msg(track.map.fall); },
    throw(e) { const v = ears(e); if (v > .1) audio?.throw(e.kind, v); if (e.kind === 'goose' && e.target === own && own >= 0) msg('A goose is after you!'); },
    hit(k, e, safe) { if (!k) return; const v = ears(k); if (v > .1) { safe ? audio?.shield() : audio?.hit(); dust.burst(26, k.x, k.y + .8, k.z, 7, 6, safe ? [0xffd98a, 0xffffff] : e?.kind === 'goose' ? [0xffffff, 0xf0e8d8] : e?.kind === 'grease' ? [0xead9a0, 0xfff3c8] : [0x98b45f, 0x6b8f3a], .4, .9, 8); } if (k.i === own) { shake = .8; if (!safe && e) msg(`${{ goose: 'Goosed', cabbage: 'Cabbaged', grease: 'Greased' }[e.kind]} by ${e.by === own ? 'your own hand' : race.karts[e.by].name}`); } else if (e?.by === own && own >= 0 && !safe) msg(`You got ${k.name}`); },
    bell(k) { audio?.bell(); msg(k.i === own ? 'The bell tolls for them' : `${k.name} rang the church bell`); shake = .5; }, item(k) { if (k.i === own) { audio?.got(); if (!store.get('kart-i-' + k.item)) { store.set('kart-i-' + k.item, '1'); msg({ ale: 'Strong ale: a burst of speed', cabbage: 'Cabbage: rolls straight ahead', goose: 'Angry goose: hunts the cart in front', grease: 'Lard: drop it behind you', shield: 'Shield: stops one hit', bell: 'Church bell: shrinks everyone ahead' }[k.item], 3.5); } } }, use(k, it) { if (k.i === own) audio?.pop(); }, shield(k) { if (k.i === own) audio?.shield(); }, box(b) { dust.burst(14, b.x, b.y + 1, b.z, 5, 5, [0xc0935a, 0x9a6a3c, 0xffd98a], .28, .7, 14); },
    lap(k, n) { if (k.i !== own) return; audio?.lap(n === race.laps); big(n === race.laps ? 'Final lap' : `Lap ${n}`); if (n === race.laps) audio?.music(true, true); town.cheer(); },
    finish(k) { town.cheer(); if (k.i !== own) return; race.rank(); cash(k); audio?.finish(k.place < 4); audio?.music(false); big(k.place === 1 ? 'Victory!' : nth(k.place) + ' place', 3); finAt = T; },
  };
  let finAt = 0, jolt = 0, paid = '';
  function cash(k) { if (paid === race.cfg.id) return; paid = race.cfg.id; const S = save.stats(me.ch), w = reward(k.place, race.karts.length, race.cfg.cls, race.laps, S); save.earn(w); $('gain').textContent = `+${w.coins} coins. You have ${save.coins}.`; }
  function clear() { views.forEach(v => v.dispose(scene)); views = []; for (const m of things.values()) scene.remove(m); things.clear(); $('big').textContent = $('msg').textContent = ''; }
  function startRace(cfg) {
    clear(); clearTimeout(hush); audio?.music(false); demo?.dispose(scene); demo = null; setMap(cfg.map || 0); race = new Race(track, cfg, [], hooks); own = room ? cfg.grid.findIndex(g => g.pid === room.id) : cfg.grid.findIndex(g => g.pid === 'me'); race.setMine(room ? room.mine(cfg) : cfg.grid.map((_, i) => i)); if (paid !== cfg.id) $('gain').textContent = '';
    views = race.karts.map((k, i) => new KartView(k.ch, scene, i === own ? '' : cfg.grid[i].pid ? k.name : '', k.gear)); watch = 0; ended = false; finAt = 0; count = 9; camYaw = null; page('race'); $('hud').hidden = false; audio?.music(false); shown = '-'; if (own < 0) msg('The race is on. You are in the next one.', 6); else if (!touch || pad.on) { $('keys').hidden = false; hint(); } document.activeElement?.blur?.(); prevKeys = {};
  }
  function startSolo() { named(); const lv = worth(save.gear), o = RACERS.map((_, i) => i).filter(i => i !== me.ch).sort(() => Math.random() - .5), grid = o.map(ch => ({ pid: '', ch, name: RACERS[ch].name, gear: botGear(lv) })); grid.splice(5, 0, { pid: 'me', ch: me.ch, name: me.name, gear: save.gear }); startRace({ id: 'solo' + Math.random(), cls: solo.cls, laps: solo.laps, map: solo.map, lv, even: 0, grid }); }
  function endRace() { if (!race) return; clear(); race = null; own = -1; audio?.music(false); audio?.engine(0, 0, 0, 0, 1, 0); racer(); }
  let overS = ''; function drawOver() {
    const rows = race.order.map((k, i) => [i + 1, k.name, RACERS[k.ch].color, k.fin ? time(k.fin) : 'racing', k.i === own]), lead = !room || room.leads, s = JSON.stringify([rows, lead]); if (s === overS) return; overS = s;
    $('olist').replaceChildren(...rows.map(([n, a, c, t, y]) => { const l = el('li', undefined, y ? 'you' : ''), w = el('i', undefined, 'sw'); w.style.background = css(c); l.append(el('span', n), w, el('span', a), el('span', t)); return l; })); $('again').hidden = $('toroom').hidden = !lead; $('toroom').textContent = room ? 'Back to the room' : 'Back to the start'; $('onote').textContent = lead ? '' : `${room.people().find(p => p.leads)?.name} picks the next race.`; $('otitle').textContent = own >= 0 && race.karts[own].fin ? `You came ${nth(race.karts[own].place)}` : 'Results';
  }

  /* ----- controls ----- */
  const keys = {}, press = {}; let prevKeys = {}, usedKeys = false; const typing = () => document.activeElement?.tagName === 'INPUT';
  addEventListener('keydown', e => { if (e.ctrlKey && e.code !== 'ControlLeft' || e.metaKey || e.altKey || typing()) return; keys[e.code] = true; if (race && state === 'race' && (/^(Arrow|Space|Shift)/.test(e.code) || Object.values(binds.keys).some(l => l.includes(e.code))) && document.activeElement?.tagName !== 'BUTTON') e.preventDefault(); if (binds.keys.mute.includes(e.code) && !e.repeat) $('sound').onclick(); }); addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in press) press[k] = false; });
  for (const id of ['tl', 'tr', 'td', 'ti', 'tb']) { const b = $(id), set = v => e => { e.preventDefault(); press[id] = v; }; b.addEventListener('pointerdown', set(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, set(false)); } addEventListener('contextmenu', e => { if (race) e.preventDefault(); });
  $('view').addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); keys['Mouse' + e.button] = true; if (binds.keys.mute.includes('Mouse' + e.button)) $('sound').onclick(); }); addEventListener('mouseup', e => { keys['Mouse' + e.button] = false; });
  function input() {
    const g = pad.drive() || {}, k = keys;
    const on = a => binds.held(k, a), r = { s: clamp((on('right') || press.tr ? 1 : 0) - (on('left') || press.tl ? 1 : 0) + (g.s || 0), -1, 1), a: !!(on('drive') || g.a || touch && !press.tb && !pad.on), b: !!(on('brake') || press.tb || g.b), d: !!(on('slide') || press.td || g.d), i: !!(on('item') || press.ti || g.i) }; r.back = r.b; if (r.d) usedKeys = true; return r;
  }

  const hint = () => { // the buttons in use now, wherever the game mentions them
    const n = pad.names, d = n ? 'pad' : 'keys', f = a => binds.first(d, a, pad.kind), L = f('left'), R = f('right'), steer = L === 'Stick left' && R === 'Stick right' ? 'stick steers' : L === 'Left arrow' && R === 'Right arrow' ? 'arrows steer' : `${L} and ${R} steer`; $('keys').textContent = `${f('drive')} drives, ${steer}, ${f('slide')} slides, ${f('item')} throws`;
    $('padhow').textContent = n ? `${f('drive')} drive, ${f('brake')} brake, ${f('slide')} slide, ${f('item')} use your item` : ''; $('padhow').hidden = !n;
    const all = (...as) => as.map(a => binds.first('keys', a)).join(', '), go = all('drive', 'left', 'brake', 'right'); [go === 'Up arrow, Left arrow, Down arrow, Right arrow' ? 'Arrows' : go, all('slide'), all('item')].forEach((t, i) => { $('how').querySelectorAll('dt')[i].textContent = t; }); if (state === 'controls') ctrl?.refresh();
  };
  const pad = makePad({ binds, state: () => state, racing: () => !!race && state === 'race', sound: n => { sound(); audio?.[n](); }, mute: () => $('sound').onclick(), leave: sure => { if (sure) $('quit').onclick(); else msg(`Press ${pad.names.start} again to leave the race`, 2.5); }, change: () => hint() }); ctrl = controls(binds, { change: () => hint(), sound: play, pad: () => pad }); hint();

  /* ----- map ----- */
  const mc = $('map').getContext('2d'); let X, Z; base = document.createElement('canvas'); base.width = base.height = 300; function drawBase() { const x = base.getContext('2d'); x.clearRect(0, 0, 300, 300); [X, Z] = plan(x, track, 300, 300); }
  function drawHud() {
    const k = race.karts[own >= 0 ? own : watch]; $('laps').textContent = `Lap ${k.lap || 1} of ${race.laps}`; $('time').textContent = time(k.fin || Math.max(0, race.t)); if (+$('place').dataset.p !== k.place) { $('place').dataset.p = k.place; const n = nth(k.place); $('place').replaceChildren(n.slice(0, -2), el('small', n.slice(-2))); }
    const names = Object.keys(ITEMS); drawIcon(k.roll > 0 ? names[Math.floor(T * 14) % 6] : own >= 0 ? k.item : ''); $('num').textContent = k.item && k.num > 1 ? k.num : '';
    mc.clearRect(0, 0, 300, 300); mc.drawImage(base, 0, 0); for (const o of [...race.order].reverse()) { mc.fillStyle = css(RACERS[o.ch].color); mc.strokeStyle = o.i === own ? '#fff' : '#2a1206'; mc.lineWidth = o.i === own ? 4 : 3; mc.beginPath(); mc.arc(X(o.x), Z(o.z), o.i === own ? 10 : 7, 0, 7); mc.fill(); mc.stroke(); }
    const s = race.order.map(o => o.i).join(); if ($('names').dataset.s !== s) { $('names').dataset.s = s; $('names').replaceChildren(...race.order.map(o => { const l = el('li', undefined, o.i === own ? 'you' : ''), i = el('i', undefined, 'sw'); i.style.background = css(RACERS[o.ch].color); l.append(i, el('span', o.name)); return l; })); }
  }

  /* ----- every frame ----- */
  let camYaw = null, look = new THREE.Vector3(), fov = 66, tickSound = 0; const P = new THREE.Vector3();
  function logic(dt) { // also runs, slowly, while the page is in the background so a race never freezes for the others
    if (room) {
      if (race) race.setMine(room.mine(race.cfg)); const cfg = room.read(race);
      if (cfg && cfg.id !== race?.cfg.id) { startRace(cfg); room.read(race); } else if (!cfg && race) { const s = state; endRace(); if (s === 'shop' || s === 'controls') back = 'room'; else page('room'); } else if (!race && state === 'room') drawRoom();
      if (race) { for (const k of race.karts) k.bot = !race.cfg.grid[k.i].pid || !!race.cfg.grid[k.i].pid && race.cfg.grid[k.i].pid !== room.id && race.mine.has(k.i); if (!room.leads) { const c = room.clock(); if (c !== null) { const d = c - race.t; race.t += race.t < 0 && c < 0 || Math.abs(d) > .4 ? d : d * .05; } } }
    }
    if (race) { const inp = own >= 0 ? { [own]: input() } : {}; let left = Math.min(dt, room ? 1.5 : .1); while (left > 1e-4) { const h = Math.min(left, 1 / 60); race.step(h, inp); left -= h; } race.glide(dt, performance.now() / 1000); }
    room?.send(race);
  }
  function chase(dt) {
    const k = race.karts[own >= 0 ? own : watch]; if (own < 0 && k.fin) watch = race.order.find(o => !o.fin)?.i ?? watch; const turn = k.dir - k.drift * .1; camYaw = camYaw === null ? turn : camYaw + angDiff(camYaw, turn) * Math.min(1, dt * (k.spin > 0 ? 2 : 6.5));
    const done = own >= 0 && k.fin && T - finAt > 1, a = camYaw + (done ? 2.6 : 0) + (race.t < 0 ? Math.max(0, -race.t - 2.4) * 1.1 : 0), up = cam.aspect < 1 ? 1.35 : 1, D = (done ? 5 : 5.7) * up, H = (done ? 1.7 : 2.55) * up;
    P.set(k.x - Math.sin(a) * D, k.y + H, k.z - Math.cos(a) * D); const q = track.locate(P.x, P.z, k.s, 16), gy = track.hole(q.s) ? track.sky ? -99 : track.deep(k.s) : track.ground(q.s) + .9; P.y = Math.max(P.y, gy); const wall = track.lim[q.i] + (track.sky ? 3 : .1); if (Math.abs(q.d) > wall) { const o = Math.abs(q.d) - wall, sg = Math.sign(q.d); P.x += track.tz[q.i] * sg * o; P.z -= track.tx[q.i] * sg * o; }
    const fresh = cam.position.distanceTo(P) > 25; cam.position.set(P.x, fresh ? P.y : lerp(cam.position.y, P.y, Math.min(1, dt * 11)), P.z); look.set(k.x + Math.sin(camYaw) * (done ? 0 : 5), lerp(fresh ? k.y : look.y - 1.1, k.y, Math.min(1, dt * 13)) + 1.1, k.z + Math.cos(camYaw) * (done ? 0 : 5));
    if (shake > jolt + .1) pad.rumble(shake, 120 + shake * 160); shake = Math.max(0, shake - dt * 2); jolt = shake; if (shake) { cam.position.x += (Math.random() - .5) * shake * .3; cam.position.y += (Math.random() - .5) * shake * .3; } cam.lookAt(look); const f = (cam.aspect < 1 ? 80 : 66) + (k.boost > 0 ? 13 : clamp(k.v / 26, 0, 1) * 4); fov += (f - fov) * Math.min(1, dt * 5); cam.fov = fov; cam.updateProjectionMatrix();
    return k;
  }
  function trail(k, dt) { // dust behind the wheels, sparks in a slide
    if (k.air > .1 || k.out > 0 || k.v < 4) return; const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), rx = -fz, rz = fx, ti = track.idx(k.s), kind = track.kind[ti], open = track.open[ti] > .5 && kind === 1 || kind === 4; if (kind === 5 && Math.random() < dt * 20) dust.add(k.x - fx, k.y + .3, k.z - fz, 0, 1, 0, [0xff8ac8, 0xffe07a, 0x8ad8ff, 0xa8ff9a][Math.random() * 4 | 0], .3, .6, 0, .9);
    for (const s of [-1, 1]) { const x = k.x - fx * .8 + rx * s * .8, z = k.z - fz * .8 + rz * s * .8; if (k.drift && Math.random() < dt * 45) { const lv = k.charge > LV2 ? [0xff9a20, 0xffd060] : k.charge > LV1 ? [0x58b8ff, 0xc8ecff] : null; if (lv) dust.add(x, k.y + .15, z, (Math.random() - .5) * 5 - fx * 3, 2 + Math.random() * 3, (Math.random() - .5) * 5 - fz * 3, lv[Math.random() * 2 | 0], .22, .35, 14, 1); else dust.add(x, k.y + .1, z, 0, .8, 0, 0xcabfa8, .6, .5, 0, .35); }
      if ((k.grass || open) && Math.random() < dt * (k.grass ? 26 : 12)) dust.add(x, k.y + .15, z, (Math.random() - .5) * 2, 1 + Math.random(), (Math.random() - .5) * 2, L.dust[k.grass ? 0 : 1], .7, .8, 0, .34); if (k.boost > 0 && Math.random() < dt * 40) dust.add(x, k.y + .4, z, -fx * 4, 1, -fz * 4, [0xffb040, 0xffe9a0, 0xff7a30][Math.random() * 3 | 0], .55, .3, 0, .9); }
  }
  let smokeT = 0;
  function frame(dt) {
    T += dt; sky.t.value = T; weather.tick(T, cam.position); town.tick(dt, T); pad.tick(dt); logic(dt); crates.update(T, dt, race?.box); let focus;
    if ((smokeT -= dt) < 0) { smokeT = .16; const p = town.smoke[Math.random() * town.smoke.length | 0]; if (p && p.distanceTo(cam.position) < 130) dust.add(p.x, p.y, p.z, .7, 1.4, -.3, 0xd8d4cc, 1.1, 4, 0, .3); }
    if (race) {
      views.forEach((v, i) => { const k = race.karts[i]; v.update(k, dt, track); if (v.label) v.label.visible = Math.hypot(k.x - cam.position.x, k.z - cam.position.z) < 60; if (ears(k) > 0) trail(k, dt); }); focus = chase(dt);
      for (const [key, e] of race.ents) { let m = things.get(key); if (!m) { m = thing(e.kind); scene.add(m); things.set(key, m); } moveThing(m, e, T); } for (const [key, m] of things) if (!race.ents.has(key)) { scene.remove(m); things.delete(key); }
      const c = Math.ceil(-race.t); if (c !== count) { if (c > 0 && c <= 3) { big(String(c), 1); audio?.count(); } else if (c === 0 && count === 1) { big('Go!', 1); audio?.go(); audio?.music(true, false); } count = c; }
      if (T > goAt) $('big').textContent = ''; if (T > msgAt) $('msg').textContent = ''; if (race.t > 9) $('keys').hidden = true; drawHud();
      const o = mineAt(); if (audio) { audio.engine(focus.v, focus.grass, focus.drift ? 1 + (focus.charge > LV1) + (focus.charge > LV2) : 0, focus.boost > 0, focus.air > .1 || focus.out > 0, dt); audio.tick2(); if (o?.roll > 0 && T - tickSound > .08) { tickSound = T; audio.tick(); } }
      if (o?.wrong > 1.2) msg('Turn around!', .3);
      if (!ended && (o?.fin && T - finAt > 3.5 || own < 0 && race.karts.every(k => k.fin))) { ended = true; overS = ''; page('over'); $('hud').hidden = true; } if (ended) drawOver(); sun.target.position.set(focus.x + Math.sin(camYaw) * 22, focus.y, focus.z + Math.cos(camYaw) * 22);
    } else { // the chosen racer waits by the start line
      const p = track.at(-9, 0), a = Math.atan2(p.tx, p.tz) + PI2 * .06 + Math.sin(T * .22) * .5 + .35, wide = cam.aspect > 1.15; demo?.update({ x: p.x, y: p.y, z: p.z, yaw: Math.atan2(p.tx, p.tz), v: 0, st: Math.sin(T * .8) * .3, drift: 0, s: mod(-9, track.len), out: 0, spin: 0, small: 0, air: 0, boost: 0, shield: 0 }, dt, track); cam.position.set(p.x + Math.sin(a) * 5.4, p.y + 1.75, p.z + Math.cos(a) * 5.4); cam.lookAt(p.x, p.y + (wide ? 1.35 : .2), p.z); if (wide) cam.rotateY(.36); else cam.rotateX(-.1); cam.fov = fov = wide ? 50 : 66; cam.updateProjectionMatrix(); sun.target.position.set(p.x, p.y, p.z); audio?.engine(0, 0, 0, 0, 1, dt);
    }
    dust.tick(dt); const st = SR * 2 / sun.shadow.mapSize.x * 4, q = sun.target.position; q.set(Math.round(q.x / st) * st, Math.round(q.y / st) * st, Math.round(q.z / st) * st); sun.position.copy(q).addScaledVector(SUN, 110); renderer.render(scene, cam);
  }
  const PI2 = Math.PI * 2; let last = performance.now(), slow = 0, frames = 0;
  const loop = now => { const raw = (now - last) / 1000; last = now; if (raw > 0) frame(Math.min(raw, .1)); if (++frames > 60 && raw < .5) { slow = slow * .97 + raw * .03; if (slow > .024 && ratio > .6) { ratio = Math.max(.6, ratio * .85); size(); slow = .016; frames = 0; } else if (slow > .03 && ratio <= .6 && sun.castShadow) { sun.castShadow = false; slow = .016; frames = 0; } } }; renderer.setAnimationLoop(loop);
  try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }))); let bg = 0; w.onmessage = () => { const n = performance.now(); if (document.hidden && room) { logic(Math.min(1.5, (n - (bg || n)) / 1000)); bg = n; last = n; } else bg = 0; }; } catch { /* the race then waits while the page is hidden */ }
  addEventListener('pagehide', () => room?.link.close());
  setMap(solo.map); page('title'); racer(); $('loading').hidden = true; $('front').hidden = false; const h = cleanCode(location.hash.slice(1)); if (h.length === 4 && location.hash.length === 5) { $('code').value = h; $('goOnline').click(); }
  window.kart = { get audio() { return audio; }, pad, binds, get race() { return race; }, get room() { return room; }, save, page, dust, views: () => views, setMap, get track() { return track; }, get town() { return town; }, renderer, scene, cam, frame, me, startSolo, solo, loop, get own() { return own; } };
}
boot().catch(e => { console.error(e); $('load').textContent = 'The course could not be loaded. Reload the page to try again.'; });
