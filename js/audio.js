// Sounds and the lute tune are made on the spot. The 16-bit track is a recording, fetched only when it is chosen.
// All public domain (CC0). Each file has LEAD seconds of its own ending before the first beat and of its own start after the last, so the loop has no seam.
const LEAD = .1;
export const SONGS = {
  overdrive: { name: 'Overdrive', about: '203 BPM', loop: 94.5813, gain: 0.45 },
  lightning: { name: 'Lightning', about: '211 BPM', loop: 81.8958, gain: 0.46 },
  metal: { name: 'Heavy metal', about: '204 BPM', loop: 70.5883, gain: 0.61 },
  final: { name: 'Final stage', about: '174 BPM', loop: 66.2069, gain: 0.47 },
  'dizzy-racing': { name: 'Dizzy racing', about: '175 BPM', loop: 94 * 240 / 175, gain: 1.34 },
};
export function makeAudio() {
  const A = new (window.AudioContext || window.webkitAudioContext)(), out = A.createGain(), mus = A.createGain(); out.gain.value = .8; mus.gain.value = .5; out.connect(A.destination); mus.connect(out);
  const nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const env = (g, a, v, r, t) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + r); };
  const tone = (f, v, a, r, type = 'sine', t = A.currentTime, f2, to = out) => { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + r); env(g, a, v, r, t); o.connect(g).connect(to); o.start(t); o.stop(t + a + r + .05); };
  const noise = (f, q, v, r, t = A.currentTime, to = out, f2) => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = nb; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + r); b.Q.value = q; env(g, .005, v, r, t); s.connect(b).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + r + .1); };
  const loop = (type, f, q) => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { b, g }; };
  const roll = loop('lowpass', 160, 1), slide = loop('bandpass', 1500, 3), rush = loop('bandpass', 700, .6);
  // A jig in D dorian: lute, bass and drum. Twelve eighth notes a line; 0 is a rest.
  const N = { D: 293.7, E: 329.6, F: 349.2, G: 392, A: 440, B: 493.9, C: 523.3, d: 587.3, e: 659.3, f: 698.5, g: 784, a: 880 };
  const tune = ['D.FA.AG.EC..', 'D.FA.dc.AA..', 'd.cA.GF.GA.F', 'G.EC.ED..D..', 'A.dd.ef.ed..', 'c.ee.gf.ed..', 'f.ed.cA.GF.G', 'A.GF.ED..D..'].map(l => l.replace(/c/g, 'C')), bass = [146.8, 146.8, 110, 130.8, 146.8, 130.8, 116.5, 146.8];
  let step = 0, next = 0, tempo = .17, on = false, clack = 0;
  let kind = 'lute', rec = null, wait = null, src = null, quick = false;
  const fetchTrack = () => { const k = kind; return wait ??= fetch(new URL(`../music/${k}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => A.decodeAudioData(b, ok, no))).then(b => { if (k === kind) { rec = b; retune(); } }).catch(() => { if (k === kind) wait = null; }); };
  const hush = () => { if (src) { src.g.gain.setTargetAtTime(0, A.currentTime, .12); src.s.stop(A.currentTime + .8); src = null; } };
  const retune = () => { const song = SONGS[kind], want = on && song && rec; if (want && !src) { const g = A.createGain(), s = A.createBufferSource(); g.gain.value = song.gain * 1.25; s.buffer = rec; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + song.loop; s.connect(g).connect(mus); s.start(0, LEAD); src = { s, g }; } else if (!want) hush(); src?.s.playbackRate.setTargetAtTime(quick ? 1.1 : 1, A.currentTime, .1); };
  return {
    get playing() { return on && kind !== 'off' ? SONGS[kind] && !src ? '' : kind : ''; },
    choose(k) { if (k !== kind) { next = A.currentTime + .1; step = 0; hush(); rec = wait = null; } kind = k; if (SONGS[k]) fetchTrack(); retune(); },
    ctx: A, mute(m) { out.gain.setTargetAtTime(m ? 0 : .8, A.currentTime, .05); },
    music(v, fast) { if (v && !on) next = A.currentTime + .1; on = v; quick = !!fast; tempo = fast ? .135 : .165; if (v && SONGS[kind]) fetchTrack(); retune(); },
    engine(v, grass, drift, boost, air, dt) { const t = A.currentTime, s = Math.min(1.4, Math.abs(v) / 26); roll.g.gain.setTargetAtTime(air ? .02 : s * (grass ? .4 : .24), t, .05); roll.b.frequency.setTargetAtTime(90 + s * (grass ? 180 : 330), t, .08); slide.g.gain.setTargetAtTime(drift && !air ? .1 : 0, t, .04); slide.b.frequency.setTargetAtTime(900 + drift * 350, t, .1); rush.g.gain.setTargetAtTime(boost ? .16 : 0, t, .08);
      if (!air && (clack += dt * v / 2.1) > 1) { clack %= 1; noise(420 + Math.random() * 300, 3, .07 * Math.min(1, s + .2), .05); } },
    count() { tone(293.7, .16, .005, .3, 'triangle'); noise(180, 1, .3, .15); }, go() { [587.3, 880, 1174.7].forEach(f => tone(f, .11, .005, .8, 'triangle')); noise(250, .7, .4, .4); },
    boost(l) { noise(400, .8, .3, .5, A.currentTime, out, 2400); tone(l > 1 ? 330 : 262, .1, .01, .35, 'sawtooth', A.currentTime, l > 1 ? 880 : 620); },
    bump(k = 1) { noise(230, 1.2, .5 * k, .16); tone(95, .25 * k, .004, .16, 'triangle', A.currentTime, 50); }, land() { noise(150, .8, .45, .2); }, trick() { tone(523, .09, .005, .1, 'square', A.currentTime, 1046); },
    splash() { noise(900, .5, .5, .8, A.currentTime, out, 250); }, fall() { tone(880, .12, .01, .9, 'triangle', A.currentTime, 110); }, hit() { tone(520, .16, .005, .5, 'sawtooth', A.currentTime, 90); noise(500, .8, .35, .3); },
    tick() { tone(700 + Math.random() * 500, .035, .002, .05, 'square'); }, got() { [523, 659, 784].forEach((f, i) => tone(f, .08, .005, .25, 'triangle', A.currentTime + i * .07)); },
    throw(kind, v = 1) { if (kind === 'goose') [0, .16, .3].forEach((t, i) => { tone(430 + i * 30, .13 * v, .01, .1, 'sawtooth', A.currentTime + t, 330); }); else noise(kind === 'grease' ? 300 : 800, 1, .3 * v, .2, A.currentTime, out, kind === 'grease' ? 120 : 300); },
    coin() { [988, 1319].forEach((f, i) => tone(f, .06, .003, .22, 'triangle', A.currentTime + i * .08)); },
    shield() { [392, 587, 784].forEach((f, i) => tone(f, .07, .02, .6, 'sine', A.currentTime + i * .05)); },
    bell() { [[1, .3, 3.5], [2, .2, 2.6], [2.4, .16, 2], [3, .1, 1.6], [4.2, .08, 1], [.5, .2, 4]].forEach(([m, v, r]) => tone(196 * m, v * .8, .004, r)); },
    lap(last) { [587, 698, 880, ...(last ? [1174, 1174] : [])].forEach((f, i) => tone(f, .1, .005, .22, 'triangle', A.currentTime + i * .1)); }, finish(good) { (good ? [587, 740, 880, 1174, 880, 1174] : [587, 523, 440, 392]).forEach((f, i) => tone(f, .13, .01, .4, 'triangle', A.currentTime + i * .15)); }, pop() { tone(392, .06, .005, .12, 'triangle'); },
    tick2() { // keeps the tune going
      if (!on || kind !== 'lute' || A.state !== 'running') return; if (next < A.currentTime - .5) next = A.currentTime; while (next < A.currentTime + .15) { const bar = Math.floor(step / 12) % tune.length, q = step % 12, n = N[tune[bar][q]]; if (n) { tone(n, .1, .004, .28, 'triangle', next, 0, mus); tone(n * 2, .025, .004, .12, 'square', next, 0, mus); }
        if (q % 6 === 0) { tone(bass[bar], .16, .005, .5, 'triangle', next, 0, mus); noise(110, 1, .5, .12, next, mus); } else if (q % 6 === 3) { tone(bass[bar] * 1.5, .1, .005, .35, 'triangle', next, 0, mus); noise(1800, 1, .1, .06, next, mus); } else if (q % 3 === 2) noise(3000, 2, .05, .03, next, mus); step++; next += tempo; }
    },
  };
}
