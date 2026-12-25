// Every sound is made here in code, so there is nothing to download. Off until the visitor turns it on
export function createSound() {
  let c, out, noise, timer, night = 0, on = false;
  const env = (g, peak, len, at = c.currentTime) => { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at+.008); g.gain.exponentialRampToValueAtTime(.0001, at+len); };
  const tone = (f, peak, len, at = c.currentTime, to = f) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(to, at+len); env(g, peak, len, at); o.connect(g).connect(out); o.start(at); o.stop(at+len+.05); };
  const hiss = (type, f, q, peak, len, at = c.currentTime) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; env(g, peak, len, at); s.connect(b).connect(g).connect(out); s.start(at, Math.random()*2, len+.1); };
  function setup() {
    c = new AudioContext(); out = c.createGain(); out.gain.value = 0; out.connect(c.destination);
    noise = c.createBuffer(1, c.sampleRate*4, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random()*2-1;
    for (const [f,q,v,rate] of [[170,.6,.05,.07],[520,.4,.014,.11]]) { // the hum of traffic, and a breeze that comes and goes
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), depth = c.createGain(); s.buffer = noise; s.loop = true; b.type = 'lowpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v; lfo.frequency.value = rate; depth.gain.value = v*.5; lfo.connect(depth).connect(g.gain); s.connect(b).connect(g).connect(out); s.start(); lfo.start(); }
  }
  const life = () => { const t = c.currentTime; if (night > .5) for (let i = 0; i < 4; i++) tone(4300, .006, .05, t+i*.07); // crickets after dark, birds by day
    else for (let i = 0, n = 2+Math.random()*3|0, f = 2500+Math.random()*1500; i < n; i++) tone(f, .014, .09, t+i*.13, f*(1.15+Math.random()*.3)); timer = setTimeout(life, 1400+Math.random()*4200); };
  const wake = v => { clearTimeout(timer); if (!c) return; out.gain.setTargetAtTime(v ? 1 : 0, c.currentTime, .3); if (v) { c.resume(); life(); } else setTimeout(() => { if (!on || document.hidden) c.suspend(); }, 1200); };
  document.addEventListener('visibilitychange', () => on && wake(!document.hidden));
  return {
    toggle() { on = !on; if (on && !c) setup(); wake(on); return on; }, set night(v) { night = v; },
    tap() { if (on) hiss('bandpass', 1900, 1.2, .12, .05); },
    bell() { if (on) { tone(880, .05, 1.3); tone(1318, .035, 1.6, c.currentTime+.18); } },
    pencil() { if (on) for (let i = 0; i < 16; i++) hiss('bandpass', 2600+Math.random()*1800, .9, .07, .1+Math.random()*.1, c.currentTime+i*.19); },
    printer() { if (on) for (let i = 0; i < 9; i++) hiss('bandpass', 900, 3, .11, .09, c.currentTime+i*.15); }
  };
}
