// Which key or button does what, and the page where players change it.
import { clamp } from './util.js';
const $ = id => document.getElementById(id), el = (t, txt, cls) => { const e = document.createElement(t); if (txt !== undefined) e.textContent = txt; if (cls) e.className = cls; return e; };
export const ACTIONS = { left: 'Steer left', right: 'Steer right', drive: 'Drive', brake: 'Brake, reverse', slide: 'Hop and slide', item: 'Use item', mute: 'Sound on or off' }, SLOTS = 3;
// Keys by their place on the keyboard, mouse buttons as Mouse0. On a controller b7 is button 7 and a0- is axis 0 pushed to the minus side.
const DEF = {
  keys: { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], drive: ['ArrowUp', 'KeyW'], brake: ['ArrowDown', 'KeyS'], slide: ['Space'], item: ['ShiftLeft', 'ShiftRight', 'KeyE'], mute: ['KeyM'] },
  pad: { left: ['a0-', 'b14'], right: ['a0+', 'b15'], drive: ['b7', 'b0'], brake: ['b6', 'b1'], slide: ['b5'], item: ['b2', 'b4', 'b3'], mute: ['b8'] },
};
const OK = { keys: /^(?!Control|Alt|Meta|Escape|OS|ContextMenu|F\d+$)[A-Za-z][A-Za-z0-9]{0,24}$/, pad: /^(b(?!9$)\d{1,2}|a\d{1,2}[+-])$/ };
const SAY = { Space: 'Space', ArrowLeft: 'Left arrow', ArrowRight: 'Right arrow', ArrowUp: 'Up arrow', ArrowDown: 'Down arrow', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', Enter: 'Enter', NumpadEnter: 'Keypad Enter', CapsLock: 'Caps Lock', Mouse0: 'Left mouse', Mouse1: 'Middle mouse', Mouse2: 'Right mouse' };
const PADS = { sony: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options'], nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'Minus', 'Plus'], xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu'] }, REST = ['Left stick press', 'Right stick press', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Home'], STICK = { 'a0-': 'Stick left', 'a0+': 'Stick right', 'a1-': 'Stick up', 'a1+': 'Stick down', 'a2-': 'Right stick left', 'a2+': 'Right stick right', 'a3-': 'Right stick up', 'a3+': 'Right stick down' };
export const brand = id => /054c|playstation|dualsense|dualshock/i.test(id) ? 'sony' : /057e|nintendo|joy-con/i.test(id) ? 'nintendo' : 'xbox';
export const padName = (t, kind = 'xbox') => t[0] === 'b' ? PADS[kind][+t.slice(1)] || REST[+t.slice(1) - 10] || `Button ${+t.slice(1) + 1}` : STICK[t] || `Axis ${parseInt(t.slice(1)) + 1}${t.slice(-1)}`;

export class Binds {
  constructor(store) {
    this.store = store; let d = {}; try { d = JSON.parse(store.get('kart-binds') || '{}') || {}; } catch { /* use the usual ones */ } this.say = {}; for (const [k, v] of Object.entries(d.say || {})) if (OK.keys.test(k) && typeof v === 'string') this.say[k] = v.slice(0, 12);
    for (const dev of ['keys', 'pad']) { const used = new Set(); this[dev] = Object.fromEntries(Object.keys(ACTIONS).map(a => [a, (Array.isArray(d[dev]?.[a]) ? d[dev][a] : DEF[dev][a]).filter(t => typeof t === 'string' && OK[dev].test(t) && !used.has(t) && used.add(t)).slice(0, SLOTS)])); }
  }
  write() { this.store.set('kart-binds', JSON.stringify({ keys: this.keys, pad: this.pad, say: this.say })); }
  reset(dev) { this[dev] = structuredClone(DEF[dev]); this.write(); }
  usual(dev) { return JSON.stringify(this[dev]) === JSON.stringify(DEF[dev]); }
  allowed(dev, t) { return OK[dev].test(t); }
  // Puts a key on an action. A key does one thing only, so it leaves the action it was on; returns that action.
  put(dev, action, slot, t) { let from = null; for (const a of Object.keys(ACTIONS)) { const i = this[dev][a].indexOf(t); if (i < 0) continue; if (a === action) { if (i === slot) return null; const old = this[dev][a][slot]; if (old) this[dev][a][i] = old; else this[dev][a].splice(i, 1); } else { this[dev][a].splice(i, 1); from = a; } } const l = this[dev][action]; l[Math.min(slot, l.length)] = t; this.write(); return from; }
  drop(dev, action, slot) { this[dev][action].splice(slot, 1); this.write(); }
  keyName(t) { return SAY[t] || this.say[t] || t.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Keypad ').replace(/([a-z])([A-Z])/g, '$1 $2'); }
  name(dev, t, kind) { return dev === 'keys' ? this.keyName(t) : padName(t, kind); }
  first(dev, a, kind) { const t = this[dev][a][0]; return t ? this.name(dev, t, kind) : 'nothing'; }
  held(keys, a) { return this.keys[a].some(t => keys[t]); }
  // How far a controller's button, trigger or stick is pressed, 0 to 1.
  amount(p, a) { let m = 0; for (const t of this.pad[a]) { let v; if (t[0] === 'b') { const b = p.buttons[+t.slice(1)]; v = b ? Math.max(b.value, b.pressed ? 1 : 0) : 0; } else { const q = Math.max(0, (p.axes[parseInt(t.slice(1))] || 0) * (t.endsWith('-') ? -1 : 1)); v = q < .16 ? 0 : clamp((q - .16) / .76, 0, 1) ** 1.25; } m = Math.max(m, v); } return m; }
}

export function controls(binds, { change, sound, pad }) {
  let dev = 'keys', wait = null, note = ''; const kind = () => pad().kind;
  function draw(focus) {
    for (const b of $('devs').children) b.setAttribute('aria-pressed', b.dataset.dev === dev);
    $('binds').replaceChildren(...Object.entries(ACTIONS).map(([a, label]) => { const l = el('li'); l.append(el('span', label)); for (let i = 0; i < SLOTS; i++) { const t = binds[dev][a][i], on = wait?.a === a && wait.i === i, b = el('button', on ? 'Press…' : t ? binds.name(dev, t, kind()) : i ? '+' : 'None', on ? 'wait' : t ? '' : i ? 'free' : 'none'); b.type = 'button'; b.dataset.k = a + i; b.setAttribute('aria-label', `${label}: ${t ? binds.name(dev, t, kind()) : 'free'}. Change`); b.onclick = () => ask(a, i); l.append(b); } return l; }));
    $('bnote').textContent = wait ? dev === 'keys' ? 'Press a key, or click here with a mouse button. Escape cancels, Backspace empties it.' : pad().found ? `Press a button or push a stick. ${padName('b9', kind())} cancels.` : 'Connect a controller and press a button on it. Escape cancels.' : note || (dev === 'pad' ? `${padName('b9', kind())} twice always leaves a race. Menus keep their usual buttons.` : 'Choose a box, then press the key you want.');
    $('breset').disabled = binds.usual(dev); if (focus) $('binds').querySelector(`[data-k=${focus}]`)?.focus({ preventScroll: true });
  }
  function ask(a, i) { wait = { a, i, until: performance.now() + 9000 }; note = ''; pad().listen(dev === 'pad' ? t => take(t) : null); draw(a + i); }
  function end(text = '') { const w = wait; wait = null; note = text; pad().listen(null); draw(w ? w.a + w.i : null); change(); }
  function take(t) { // null means cancelled
    if (!wait) return; if (!t) { end(); return; } if (!binds.allowed(dev, t)) { note = ''; $('bnote').textContent = 'The browser needs that one. Try another.'; return; }
    const from = binds.put(dev, wait.a, wait.i, t), n = binds.name(dev, t, kind()); sound('got'); end(from ? `${n} moved here from “${ACTIONS[from]}”${binds[dev][from].length ? '' : ', which now has nothing'}.` : '');
  }
  const eat = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  addEventListener('keydown', e => { if (!wait) return; eat(e); if (e.repeat) return; if (e.code === 'Escape') { take(null); return; } if (dev !== 'keys') return; if (e.code === 'Backspace' || e.code === 'Delete') { binds.drop(dev, wait.a, wait.i); end(); return; } if (e.key?.length === 1 && e.key.trim()) binds.say[e.code] = e.key.toUpperCase(); take(e.code || ''); }, true);
  let swallow = false; addEventListener('mousedown', e => { swallow = false; if (!wait) return; const q = e.target.closest?.('button'); if (dev !== 'keys' || q && !q.classList.contains('wait')) { if (q) { wait = null; pad().listen(null); } else take(null); return; } eat(e); swallow = true; take('Mouse' + e.button); }, true);
  for (const n of ['click', 'auxclick', 'contextmenu']) addEventListener(n, e => { if (swallow) { eat(e); if (n !== 'contextmenu') swallow = false; } }, true);
  setInterval(() => { if (wait && performance.now() > wait.until) end(); }, 500);
  for (const b of $('devs').children) b.onclick = () => { if (wait) end(); dev = b.dataset.dev; note = ''; sound('pop'); draw(); }; $('breset').onclick = () => { if (wait) end(); binds.reset(dev); note = 'Back to the usual buttons.'; sound('pop'); draw(); change(); };
  return { open() { dev = pad().on ? 'pad' : 'keys'; note = ''; wait = null; draw(); }, close() { if (wait) end(); }, flip() { $('devs').children[dev === 'keys' ? 1 : 0].click(); }, refresh() { if (!wait) draw(document.activeElement?.dataset?.k); } };
}
