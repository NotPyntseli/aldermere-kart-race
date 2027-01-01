// The workshop, where coins buy gear.
import { SLOTS, lines } from './build.js';

const $ = id => document.getElementById(id), el = (t, txt, cls) => { const e = document.createElement(t); if (txt !== undefined) e.textContent = txt; if (cls) e.className = cls; return e; };

/* ----- the workshop ----- */
export function workshop(save, { change, sound }) {
  let slot = 0;
  const draw = () => {
    $('purse').textContent = `${save.coins} coins`;
    $('slots').replaceChildren(...SLOTS.map((s, i) => { const b = el('button', s.name); b.type = 'button'; b.setAttribute('aria-pressed', i === slot); b.onclick = () => { slot = i; sound('pop'); draw(); $('slots').children[i].focus(); }; return b; }));
    $('stock').replaceChildren(...SLOTS[slot].items.map((it, i) => {
      const l = el('li'), own = save.own[slot].has(i), on = +save.gear[slot] === i, d = el('div'), b = el('button', on ? 'In use' : own ? 'Use' : `Buy ${it.price}`), eff = lines(it.mod).join(', '); d.append(el('b', it.name), el('span', eff || 'Nothing special')); b.type = 'button';
      b.disabled = on || !own && save.coins < it.price; b.className = own ? 'have' : ''; b.setAttribute('aria-label', `${b.textContent}: ${it.name}`); if (on) l.className = 'on'; b.onclick = () => { if (own) { save.equip(slot, i); sound('pop'); } else if (save.buy(slot, i)) sound('coin'); draw(); change(); $('stock').children[i].querySelector('button').focus(); }; l.append(d, b); return l;
    }));
  };
  return { open() { draw(); $('stock').scrollTop = 0; } };
}
