// Game controllers: reading the buttons, and moving around the menus without a mouse.
import { clamp } from './util.js';
import { brand, padName } from './binds.js';
const $ = id => document.getElementById(id), LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', FIT = 'button:not(:disabled),input';
const shown = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, mid = e => { const r = e.getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2, r.width / 2, r.height / 2]; };

export function makePad({ binds, state, racing, sound, leave, mute, change }) {
  let id = -1, using = false, was = [], wait = .4, held = null, next = 0, page = '', spot = null, edit = null, quitAt = -9, T = 0, names = null, kind = 'xbox', hear = null, rest = null, muted = false; const memo = new Map();
  const live = p => p && p.connected && p.buttons.length >= 8 && p.axes.length >= 2, busy = p => p.buttons.some(b => b.pressed || b.value > .4) || Math.abs(p.axes[0]) > .45 || Math.abs(p.axes[1]) > .45;
  const all = () => { try { return [...(navigator.getGamepads?.() || [])].filter(live); } catch { return []; } };
  function pick() { const ps = all(), now = ps.find(p => p.index === id), other = ps.find(p => p !== now && busy(p)); if (other && !(now && busy(now))) { id = other.index; was = other.buttons.map(() => true); use(true, other); return other; } if (now) { if (!using && busy(now)) use(true, now); return now; } id = -1; if (using) use(false); return null; }
  const down = (p, i) => { const b = p.buttons[i]; return !!b && (b.pressed || b.value > .35); };
  function axis(v) { const a = Math.abs(v || 0), z = .16; return a < z ? 0 : Math.sign(v) * clamp((a - z) / (.92 - z), 0, 1) ** 1.25; } // no drift from a worn stick, and fine control near the middle
  function use(on, p) {
    using = on; document.body.classList.toggle('pad', on); if (!on) { stopEdit(); change(null); return; }
    kind = brand(p.id); names = Object.fromEntries(['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'start'].map((n, i) => [n, padName('b' + i, kind)]));
    spot = null; change(names); bar();
  }
  for (const n of ['keydown', 'pointerdown']) addEventListener(n, e => { if (using && e.isTrusted) use(false); }, true); // back to keyboard or mouse; the next button press brings the controller back
  function bar() { const n = names; if (n) $('padbar').textContent = edit ? `Up and down change the letter, right adds one, left removes one, ${n.a} is done` : state() === 'controls' ? `${n.a} changes a button, ${n.lb} and ${n.rb} change device, ${n.b} goes back` : state() === 'shop' ? `${n.a} chooses, ${n.lb} and ${n.rb} change shelf, ${n.b} goes back` : `Stick moves, ${n.a} chooses${{ title: '', room: '', over: '' }[state()] ?? `, ${n.b} goes back`}`; }

  /* ----- menus ----- */
  const items = () => [...$(page).querySelectorAll(FIT), ...(page === 'over' && !$('quit').hidden ? [$('quit')] : [])].filter(shown), first = () => $(page).querySelector('.plank.red:not(:disabled)') || items()[0];
  function focus(e) { if (!e) return; e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); spot = mid(e); memo.set(page, e); }
  function here() { // what is chosen now. Lists are redrawn now and then, so if it is gone take the nearest thing to where it was
    const a = document.activeElement, l = items(); if (l.includes(a)) return a; const m = memo.get(page); let e = m && l.includes(m) ? m : null; if (!e && spot) { let b = 1e9; for (const q of l) { const [x, y] = mid(q), d = Math.hypot(x - spot[0], y - spot[1]) + (y < spot[1] - 4 ? 12 : 0); if (d < b) { b = d; e = q; } } } e ||= first(); if (e && l.includes(e)) focus(e); return e;
  }
  function step(dx, dy) { const c = here(); if (!c) return; const [x, y, w, h] = mid(c); let best = 1e9, to = null; for (const q of items()) { if (q === c) continue; const [qx, qy, qw, qh] = mid(q), a = dx ? (qx - x) * dx : (qy - y) * dy, gap = dx ? Math.max(0, Math.abs(qy - y) - h - qh + 4) : Math.max(0, Math.abs(qx - x) - w - qw + 4), side = dx ? Math.abs(qy - y) : Math.abs(qx - x); if (a < 6 || dx && gap > 0) continue; const d = a + gap * 3 + side * .3; if (d < best) { best = d; to = q; } } if (to) { focus(to); sound('tick'); } }
  const set = v => { edit.value = v; edit.dispatchEvent(new Event('input', { bubbles: true })); };
  function stopEdit() { if (edit) { edit.classList.remove('edit'); edit = null; } }
  function letter(dx, dy) { const v = edit.value, L = edit.id === 'code' ? 'BCDFGHKLMNPRSTVW' : LET + LET.toLowerCase() + ' '; if (dx < 0) set(v.slice(0, -1)); else if (dx > 0) { if (v.length < (edit.maxLength > 0 ? edit.maxLength : 20)) set(v + (v.length && edit.id === 'name' ? 'a' : L[0])); } else { const c = v.slice(-1), i = L.indexOf(edit.id === 'code' ? c.toUpperCase() : c); set(v.slice(0, -1) + L[i < 0 ? 0 : (i + dy + L.length) % L.length]); } sound('tick'); }
  const back = () => { const b = $(page).querySelector('[data-back]') || { online: $('onback'), solo: $('sback') }[page]; b?.click(); };
  function menu(p, hit, dt) {
    if (page !== state()) { page = state(); wait = .35; held = null; stopEdit(); spot = null; quitAt = -9; bar(); } if ((wait -= dt) > 0) return;
    const sx = axis(p.axes[0]), sy = axis(p.axes[1]), far = Math.abs(sx) > Math.abs(sy), stick = Math.max(Math.abs(sx), Math.abs(sy)) > .45;
    const d = down(p, 12) ? 'u' : down(p, 13) ? 'd' : down(p, 14) ? 'l' : down(p, 15) ? 'r' : stick ? far ? sx > 0 ? 'r' : 'l' : sy > 0 ? 'd' : 'u' : null; let go = null;
    if (d !== held) { held = d; go = d; next = T + .38; } else if (d && T > next) { go = d; next = T + (edit ? .09 : .13); } const dx = go === 'r' ? 1 : go === 'l' ? -1 : 0, dy = go === 'd' ? 1 : go === 'u' ? -1 : 0;
    if (edit) { if (go) letter(dx, dy); if (hit(0) || hit(1) || hit(9)) { const e = edit; stopEdit(); focus(e); sound('pop'); bar(); } return; }
    if (go) step(dx, dy); else here(); if (hit(1)) { back(); return; }
    if (page === 'shop' && (hit(4) || hit(5))) { const b = [...$('slots').children], i = b.findIndex(q => q.getAttribute('aria-pressed') === 'true'), n = (i + (hit(5) ? 1 : -1) + b.length) % b.length; b[n].click(); const t = $('stock').querySelector('button:not(:disabled)'); if (t) focus(t); }
    if (page === 'controls' && (hit(4) || hit(5))) { $('devs').querySelector('[aria-pressed=false]').click(); focus($('binds').querySelector('button')); }
    if (page === 'title' && (hit(4) || hit(5))) $(hit(5) ? 'next' : 'prev').click();
    if (hit(0) || hit(9) && page !== 'room') { const e = here(); if (!e) return; if (e.tagName === 'INPUT') { edit = e; e.classList.add('edit'); if (!e.value) set(e.id === 'code' ? 'B' : 'A'); sound('pop'); bar(); } else { e.click(); wait = .12; } }
  }
  function listen(p) { // waiting for a button to put an action on: whatever is already held does not count until it is let go
    if (!rest) { rest = { b: p.buttons.map((_, i) => down(p, i)), a: [...p.axes] }; return; } const give = t => { const f = hear; hear = rest = null; f(t); };
    for (let i = 0; i < p.buttons.length; i++) { const d = down(p, i); if (d && !rest.b[i]) { give(i === 9 ? null : 'b' + i); return; } if (!d) rest.b[i] = false; }
    for (let i = 0; i < p.axes.length; i++) { const v = p.axes[i]; if (Math.abs(v) < .2 && Math.abs(rest.a[i]) < .99) rest.a[i] = 0; if (Math.abs(v - rest.a[i]) > .6 && Math.abs(v) > .3) { give(`a${i}${v > 0 ? '+' : '-'}`); return; } }
  }
  return {
    get kind() { return kind; }, get found() { return all().length > 0; }, listen(f) { hear = f; rest = null; },
    get names() { return using ? names : null; }, get on() { return using; },
    tick(dt) { T += dt; const p = pick(); if (hear) { const q = p || all()[0]; if (q) { listen(q); was = q.buttons.map(() => true); wait = .25; } return; } if (!p || !using) return; const now = p.buttons.map((_, i) => down(p, i)), hit = i => now[i] && !was[i]; const m = binds.amount(p, 'mute') > .5; if (m && !muted) mute(); muted = m; if (racing()) { page = ''; if (hit(9)) { if (T - quitAt < 2.5) { quitAt = -9; leave(true); } else { quitAt = T; leave(false); } } } else menu(p, hit, dt); was = now; },
    drive() { const p = using && all().find(q => q.index === id); if (!p) return null; const v = a => binds.amount(p, a), on = a => v(a) > .35; return { s: clamp(v('right') - v('left'), -1, 1), a: on('drive'), b: on('brake'), d: on('slide'), i: on('item') }; },
    rumble(v, ms) { if (!using) return; const p = all().find(q => q.index === id), m = p?.vibrationActuator; try { m?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(v, 0, 1), weakMagnitude: clamp(v * .7, 0, 1) })?.catch?.(() => {}); } catch { /* this one does not shake */ } },
  };
}
