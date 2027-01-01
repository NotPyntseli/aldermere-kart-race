// The workshop, where coins buy gear, and the skill tree.
import { SLOTS, WEAPONS, SECTORS, TREE, STAT, RULES, lines, startOf, pathTo } from './build.js';
import { RACERS } from './sim.js';
import { clamp } from './util.js';

const $ = id => document.getElementById(id), el = (t, txt, cls) => { const e = document.createElement(t); if (txt !== undefined) e.textContent = txt; if (cls) e.className = cls; return e; };

/* ----- the workshop ----- */
export function workshop(save, { change, sound }) {
  let slot = 0;
  const gun = i => { const w = WEAPONS[i], hit = w.n > 1 ? `${w.n} × ${w.dmg}` : w.dmg; return `${hit} damage, every ${w.cd} seconds`; };
  const draw = () => {
    $('purse').textContent = `${save.coins} coins`;
    $('slots').replaceChildren(...SLOTS.map((s, i) => { const b = el('button', s.name); b.type = 'button'; b.setAttribute('aria-pressed', i === slot); b.onclick = () => { slot = i; sound('pop'); draw(); $('slots').children[i].focus(); }; return b; }));
    $('stock').replaceChildren(...SLOTS[slot].items.map((it, i) => {
      const l = el('li'), own = save.own[slot].has(i), on = +save.gear[slot] === i, d = el('div'), b = el('button', on ? 'In use' : own ? 'Use' : `Buy ${it.price}`), eff = lines(it.mod).join(', '); d.append(el('b', it.name), el('span', slot ? eff || 'Nothing special' : `${it.text} ${gun(i)}`)); b.type = 'button';
      b.disabled = on || !own && save.coins < it.price; b.className = own ? 'have' : ''; b.setAttribute('aria-label', `${b.textContent}: ${it.name}`); if (on) l.className = 'on'; b.onclick = () => { if (own) { save.equip(slot, i); sound('pop'); } else if (save.buy(slot, i)) sound('coin'); draw(); change(); $('stock').children[i].querySelector('button').focus(); }; l.append(d, b); return l;
    }));
  };
  return { open() { draw(); $('stock').scrollTop = 0; } };
}

/* ----- little pictures for the skills, nine dots square ----- */
const G = {
  heart: '.##...##./####.####/#########/#########/#########/.#######./..#####../...###.../....#....',
  shield: '#########/#...#...#/#...#...#/#...#...#/#########/#...#...#/.#..#..#./..#.#.#../...###...',
  cross: '...###.../...###.../...###.../#########/#########/#########/...###.../...###.../...###...',
  sword: '.......##/......###/.....###./#...###../##.###.../.####..../..###..../.#.###.../#....#...',
  rate: '#...#..../##..##.../###.###../.###.###./..###.###/.###.###./###.###../##..##.../#...#....',
  star: '....#..../....#..../...###.../#########/.#######./..#####../..#####../.###.###./.#.....#.',
  flame: '....#..../...##..../...###.../..####.#./.######../.#######./##..####./##...###./.##..##..',
  wing: '....#..../...###.../..#####../.#######./####.####/###...###/##.###.##/..#####../.##...##.',
  wheel: '..#####../.#..#..#./#...#...#/#...#...#/#########/#...#...#/#...#...#/.#..#..#./..#####..',
  leaf: '......###/...######/..######./.####.##./.###.###./.##.####./.#.####../.#####.../#........',
  weight: '...###.../...#.#.../...###.../..#####../.#######./.#######./#########/#########/#########',
  horn: '##......./####...../######.../########./#########/########./######.../####...../##.......',
  spike: '....#..../.#..#..#./..#.#.#../...###.../####.####/...###.../..#.#.#../.#..#..#./....#....',
  apple: '.....##../....#..../.###.###./#########/#########/#########/.#######./.#######./..##.##..',
  clover: '.##...##./####.####/####.####/.##.#.##./...###.../.##.#.##./####.####/####.####/.##...##.',
  bread: '........./..#####../.#######./##.#.#.##/##.#.#.##/#########/#########/.#######./.........',
  hammer: '.######../########./########./.######../...##..../...##..../...##..../...##..../...##....',
  coin: '..#####../.#######./###...###/##.####.#/##.######/##.####.#/###...###/.#######./..#####..',
  book: '........./###...###/####.####/####.####/####.####/####.####/####.####/.###.###./....#....',
  crown: '#...#...#/#...#...#/##.###.##/#########/#########/#########/.#######./........./.#######.',
}, ICON = { hp: 'heart', arm: 'shield', reg: 'cross', dmg: 'sword', rate: 'rate', crit: 'star', cm: 'star', burn: 'flame', leech: 'heart', top: 'wing', acc: 'rate', turn: 'wheel', boost: 'wing', drift: 'wheel', off: 'leaf', wt: 'weight', ram: 'horn', thorn: 'spike', item: 'apple', luck: 'clover', mend: 'bread', shd: 'shield', ires: 'shield', fix: 'hammer', coin: 'coin', xp: 'book', rule: 'crown' };
const pics = new Map(), pic = (name, color) => { const k = name + color; let c = pics.get(k); if (!c) { c = document.createElement('canvas'); c.width = c.height = 9; const x = c.getContext('2d'); x.fillStyle = color; [...G[name].replaceAll('/', '')].forEach((v, i) => { if (v === '#') x.fillRect(i % 9, Math.floor(i / 9), 1, 1); }); pics.set(k, c); } return c; };

/* ----- the skill tree ----- */
const SIZE = { small: 12, start: 30, big: 23, key: 28 }, HUE = SECTORS.map(s => '#' + RACERS.find(r => r.id === s.id).color.toString(16).padStart(6, '0'));
export function skillTree(save, me, { change, sound }) {
  const cv = $('sky'), x = cv.getContext('2d'); let sx = 0, sy = 0, z = 1, W = 1, H = 1, R = 1, dirty = false, at = null, plan = [], found = null, open = false;
  const learned = id => save.skills[me.ch].has(id) || id === startOf(me.ch).id, redraw = () => { if (!dirty) { dirty = true; requestAnimationFrame(() => { dirty = false; if (open) draw(); }); } };
  const size = () => { R = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * R; cv.height = H * R; }, X = n => (n.x - sx) * z + W / 2, Y = n => (n.y - sy) * z + H / 2;
  addEventListener('resize', () => { if (open) { size(); redraw(); } });
  function edge(a, b) {
    const r = a.arc.get(b); x.beginPath(); if (r) { const p = Math.atan2(a.y, a.x); let q = Math.atan2(b.y, b.x) - p; if (q > Math.PI) q -= Math.PI * 2; if (q < -Math.PI) q += Math.PI * 2; x.arc(0, 0, r, p, p + q, q < 0); }
    else if (a.wheel && a.wheel === b.wheel) { const c = a.wheel, p = Math.atan2(a.y - c.y, a.x - c.x); let q = Math.atan2(b.y - c.y, b.x - c.x) - p; if (q > Math.PI) q -= Math.PI * 2; if (q < -Math.PI) q += Math.PI * 2; x.arc(c.x, c.y, c.wheelR, p, p + q, q < 0); } else { x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); } x.stroke();
  }
  function draw() {
    x.setTransform(R, 0, 0, R, 0, 0); x.fillStyle = '#20140d'; x.fillRect(0, 0, W, H); x.setTransform(R * z, 0, 0, R * z, R * (W / 2 - sx * z), R * (H / 2 - sy * z)); x.imageSmoothingEnabled = false;
    SECTORS.forEach((s, i) => { const a = (i * 45 - 90) * Math.PI / 180, h = Math.PI / 8; x.fillStyle = HUE[i]; x.globalAlpha = .24; x.beginPath(); x.arc(0, 0, 1290, a - h, a + h); x.arc(0, 0, 150, a + h, a - h, true); x.fill(); x.globalAlpha = 1; });
    x.strokeStyle = '#4a3322'; x.lineWidth = 3; for (const r of [150, 1290]) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; SECTORS.forEach((s, i) => { const a = i * 45 * Math.PI / 180; x.save(); x.rotate(a); x.translate(0, -1350); if (i > 2 && i < 6) x.rotate(Math.PI); x.fillStyle = '#e8cf9a'; x.font = '400 92px "Jacquard 24",serif'; x.fillText(s.name, 0, 0); x.restore(); });
    x.fillStyle = '#e8cf9a'; x.font = '400 60px "Jacquard 24",serif'; x.fillText(RACERS[me.ch].name, 0, -14); x.font = '34px "Jersey 10",sans-serif'; const left = save.left(me.ch); x.fillText(left === 1 ? '1 point' : `${left} points`, 0, 34);
    const inPlan = new Set(plan), hot = n => learned(n.id) || inPlan.has(n.id); for (const pass of [0, 1, 2]) for (const n of TREE.nodes) for (const m of n.to) if (n.id < m.id) { const on = learned(n.id) && learned(m.id), pl = !on && hot(n) && hot(m), k = on ? 2 : pl ? 1 : 0; if (k !== pass) continue; x.strokeStyle = ['#5d4632', '#fff3d2', '#ffc23a'][k]; x.lineWidth = [3.5, 5, 7][k]; edge(n, m); }
    const mx = 60 / z; for (const n of TREE.nodes) {
      if (Math.abs(n.x - sx) > W / 2 / z + mx || Math.abs(n.y - sy) > H / 2 / z + mx) continue; const r = SIZE[n.type], on = learned(n.id), near = !on && n.to.some(m => learned(m.id)), dim = found && !found.has(n.id);
      x.globalAlpha = dim ? .22 : 1; x.beginPath(); if (n.type === 'key') { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .8 : r * 1.12; x[i ? 'lineTo' : 'moveTo'](n.x + Math.cos(a) * q, n.y + Math.sin(a) * q); } x.closePath(); } else x.arc(n.x, n.y, r, 0, 7);
      x.fillStyle = on ? HUE[n.sec] : near || inPlan.has(n.id) ? '#5b4028' : '#36241a'; x.fill(); x.lineWidth = n.type === 'small' ? 3 : 5; x.strokeStyle = on ? '#ffc23a' : inPlan.has(n.id) ? '#fff3d2' : near ? '#c98743' : n.type === 'small' ? '#6f543b' : '#9a7a52'; x.stroke(); if (found?.has(n.id)) { x.beginPath(); x.arc(n.x, n.y, r + 9, 0, 7); x.strokeStyle = '#7fd0ff'; x.lineWidth = 5; x.stroke(); } if (at === n) { x.beginPath(); x.arc(n.x, n.y, r + 6, 0, 7); x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke(); }
      const s = n.type === 'small' ? 13.5 : n.type === 'big' ? 27 : 31, name = ICON[Object.keys(n.mod)[0]]; if (z * s > 5) x.drawImage(pic(name, on ? '#fff6e0' : n.type === 'small' ? '#c7a878' : '#ead0a0'), n.x - s / 2, n.y - s / 2, s, s); x.globalAlpha = 1;
    }
  }
  function show(n) {
    at = n; const tip = $('tip'); plan = []; if (!n) { tip.hidden = true; redraw(); return; } const home = n === startOf(me.ch), on = learned(n.id), path = on ? [] : pathTo(me.ch, save.skills[me.ch], n.id) || [], left = save.left(me.ch), can = path.length <= left; plan = path; const act = document.body.classList.contains('pad') ? `Press ${document.body.dataset.a}` : matchMedia('(pointer: coarse)').matches ? 'Tap again' : 'Click';
    const text = lines(n.mod); tip.replaceChildren(...(n.type === 'small' ? [] : [el('b', n.type === 'start' ? `${n.name}: ${RACERS.find(r => r.id === SECTORS[n.sec].id).name}’s start` : n.name)]), ...(home ? [el('span', 'Your path begins here')] : text.map(t => el('span', t))), ...(home ? [] : [el('small', on ? save.canForget(me.ch, n.id) ? `${act} to forget it and get the point back` : 'Other skills depend on this one' : can ? `${act} to learn: ${path.length === 1 ? '1 point' : `${path.length} points, with the skills on the way`}` : `Needs ${path.length} points. You have ${left}`)])); tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight, r = SIZE[n.type] * z + 12; let px = X(n) + r, py = Y(n) - h / 2; if (px + w > W - 8) px = X(n) - r - w; if (px < 8) { px = clamp(X(n) - w / 2, 8, W - w - 8); py = Y(n) + r; if (py + h > H - 8) py = Y(n) - r - h; } tip.style.left = px + 'px'; tip.style.top = clamp(py, 8, H - h - 8) + 'px'; redraw();
  }
  function act(n) { if (!n || n === startOf(me.ch)) return; const ok = learned(n.id) ? save.forget(me.ch, n.id) && 'pop' : save.learn(me.ch, n.id) && 'learn'; if (ok) { sound(ok); change(); } totals(); show(n); }
  function totals() {
    const left = save.left(me.ch); $('points').textContent = left === 1 ? '1 point to spend' : `${left} points to spend`; const m = {}, rules = []; for (const id of save.skills[me.ch]) for (const [k, v] of Object.entries(TREE.by.get(id).mod)) if (k === 'rule') rules.push(v); else m[k] = (m[k] || 0) + v;
    const ord = Object.keys(STAT).filter(k => m[k]); $('sums').replaceChildren(...(ord.length || rules.length ? [...lines(Object.fromEntries(ord.map(k => [k, m[k]]))), ...rules.map(r => RULES[r])] : ['Nothing learned yet']).map(t => el('li', t))); $('forget').disabled = !save.skills[me.ch].size;
  }
  const pick = (px, py, slack = 6) => { let b = null, bd = 1e9; for (const n of TREE.nodes) { const d = Math.hypot(X(n) - px, Y(n) - py) - SIZE[n.type] * z; if (d < slack && d < bd) { bd = d; b = n; } } return b; };
  const zoom = (f, px = W / 2, py = H / 2) => { const nz = clamp(z * f, Math.min(W, H) / 3100, 2.2), k = 1 / z - 1 / nz; sx += (px - W / 2) * k; sy += (py - H / 2) * k; z = nz; bound(); show(at && !$('tip').hidden ? at : null); }, bound = () => { const d = Math.hypot(sx, sy); if (d > 1350) { sx *= 1350 / d; sy *= 1350 / d; } };
  const touches = new Map(); let moved = 0, gap = 0;
  cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch { /* not a real pointer */ } touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 1) moved = 0; gap = 0; cv.focus({ preventScroll: true }); });
  cv.addEventListener('pointermove', e => {
    const p = touches.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') { const n = pick(e.clientX, e.clientY); if (n !== at) show(n); cv.style.cursor = n ? 'pointer' : 'grab'; } return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; touches.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); if (touches.size === 1 && moved > 6) { sx -= dx / z; sy -= dy / z; bound(); show(null); cv.style.cursor = 'grabbing'; }
    else if (touches.size === 2) { moved = 99; const [a, b] = [...touches.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(g / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = g; sx -= dx / 2 / z; sy -= dy / 2 / z; bound(); redraw(); }
  });
  const up = e => { const was = touches.delete(e.pointerId); gap = 0; if (was && e.type === 'pointerup' && moved <= 6 && !touches.size) { const mouse = e.pointerType === 'mouse', n = pick(e.clientX, e.clientY, mouse ? 6 : 14); if (n && (mouse || n === at)) act(n); else show(n); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-clamp(e.deltaY, -120, 120) * .0022), e.clientX, e.clientY); }, { passive: false });
  const press = e => { // from skill to skill along the lines
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key], n = at || startOf(me.ch); if (d) { e.preventDefault(); let b = null, bs = .2; for (const m of n.to) { const l = Math.hypot(m.x - n.x, m.y - n.y), c = ((m.x - n.x) * d[0] + (m.y - n.y) * d[1]) / l; if (c > bs) { bs = c; b = m; } } if (!at) b = n; if (b) { sx = b.x; sy = b.y; show(b); } } else if (e.key === 'Enter' && at) { e.preventDefault(); act(at); } else if (e.key === '+' || e.key === '=') zoom(1.25); else if (e.key === '-') zoom(.8);
  }; cv.addEventListener('keydown', press);
  $('zin').onclick = () => zoom(1.35); $('zout').onclick = () => zoom(.74); let sure = 0; $('forget').onclick = () => { if (performance.now() - sure > 3000) { sure = performance.now(); $('forget').textContent = 'Really?'; setTimeout(() => { $('forget').textContent = 'Forget all'; }, 3000); return; } sure = 0; $('forget').textContent = 'Forget all'; save.forgetAll(me.ch); sound('pop'); change(); totals(); show(null); };
  $('seek').oninput = () => { const q = $('seek').value.trim().toLowerCase(); found = q.length > 1 ? new Set(TREE.nodes.filter(n => `${n.name || ''} ${lines(n.mod).join(' ')}`.toLowerCase().includes(q)).map(n => n.id)) : null; $('hits').textContent = found ? `${found.size} found` : ''; redraw(); };
  return { open() { open = true; size(); const s = startOf(me.ch); z = clamp(H / 900, .55, 1.05); sx = s.x * 1.5; sy = s.y * 1.5; at = null; plan = []; found = null; $('seek').value = ''; $('hits').textContent = ''; $('tip').hidden = true; totals(); draw(); document.fonts?.ready.then(redraw); }, close() { open = false; }, key(k) { press({ key: k, preventDefault() {} }); },
    glide(dx, dy, zm, dt) { // a controller's stick moves the view and picks whatever is nearest the middle
      if (zm) zoom(Math.exp(zm * dt * 1.5)); if (!dx && !dy) return; sx += dx * 900 / z; sy += dy * 900 / z; bound(); let b = null, bd = 90; for (const n of TREE.nodes) { const d = Math.hypot(n.x - sx, n.y - sy) - (n.type === 'small' ? 0 : 8); if (d < bd) { bd = d; b = n; } } show(b); }, get view() { return { sx, sy, z, X, Y }; } };
}
