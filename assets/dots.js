// The 10,000-dot engine shared by the home, story and play pages.
const $ = id => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const N = 10000;

// ---- stats
const erf = x => { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + .3275911 * x);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x)); };
const Phi = z => .5 * (1 + erf(z / Math.SQRT2));
const pdf = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
const r2 = (a, b) => { const n = a.length, ma = a.reduce((s, v) => s + v) / n, mb = b.reduce((s, v) => s + v) / n;
  let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { const da = a[i] - ma, db = b[i] - mb; sab += da * db; saa += da * da; sbb += db * db; }
  return saa && sbb ? sab * sab / (saa * sbb) : 0; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const walk = n => { const w = [0]; for (let i = 1; i < n; i++) w.push(w[i - 1] + gauss()); return w; };
const diff = a => a.slice(1).map((v, i) => v - a[i]);
console.assert(Math.abs(Phi(2.326) - .99) < 1e-3 && Math.abs(r2([1, 2, 3], [2, 4, 6]) - 1) < 1e-9, 'stats');

// ---- colours from the theme tokens (0 grey, 1 ink, 2 signal, 3 hidden)
let COL = [], LBL = {};
const readColors = () => { const s = getComputedStyle(document.documentElement), v = n => s.getPropertyValue(n).trim();
  COL = [v('--dot'), v('--ink'), v('--signal')]; LBL = { ink: v('--ink'), muted: v('--muted'), signal: v('--signal'), line: v('--line') }; };
readColors();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readColors(); engines.forEach(e => e.kick()); });
new MutationObserver(() => { readColors(); engines.forEach(e => e.kick()); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

// ---- text -> points (sampled from an offscreen canvas)
function textPoints(str, w, h) {
  w = Math.max(40, Math.floor(w)); h = Math.max(40, Math.floor(h));
  const oc = document.createElement('canvas'); oc.width = w; oc.height = h; const g = oc.getContext('2d', { willReadFrequently: true });
  let fs = Math.min(h * .78, w / Math.max(1.6, [...str].length * .6));
  const font = s => `700 ${s}px "IBM Plex Sans", "Segoe UI", system-ui, sans-serif`;
  g.font = font(fs); while (g.measureText(str).width > w * .94 && fs > 10) { fs *= .93; g.font = font(fs); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, w / 2, h / 2);
  const d = g.getImageData(0, 0, w, h).data; let pts = [];
  for (let step = 1; step <= 10; step++) { pts = []; for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (d[(y * w + x) * 4 + 3] > 120) pts.push([x, y]); if (pts.length <= N * 1.6) break; }
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
  return pts;
}

// ---- layouts: each fills tx/ty/c for all N dots inside area a, returns labels
const font = (s, w = 400) => `${w} ${s}px "IBM Plex Mono", ui-monospace, monospace`;
const LAYOUT = {
  cloud(e, a) { const cx = a.x + a.w / 2, cy = a.y + a.h / 2, r = Math.min(a.w, a.h) * .17;
    for (let i = 0; i < N; i++) { e.tx[i] = cx + e.gx[i] * r * 1.25; e.ty[i] = cy + e.gy[i] * r; e.c[i] = i % 37 === 0 ? 2 : 0; } return []; },
  grid(e, a) { const p = Math.min(a.w, a.h * .9) / 100, ox = a.x + (a.w - p * 99) / 2, oy = a.y + (a.h - p * 99) / 2;
    for (let i = 0; i < N; i++) { e.tx[i] = ox + (i % 100) * p; e.ty[i] = oy + Math.floor(i / 100) * p; e.c[i] = 1; }
    return [{ t: '10,000 customers · 1 dot = 1 customer', x: a.x + a.w / 2, y: oy + p * 99 + 26, al: 'center', col: 'muted' }]; },
  waffle(e, a) { const R = [['Germany', .32], ['Spain', .17], ['France', .16]], m = Math.floor(N / 3), cols = 58, rows = Math.ceil(m / cols);
    const gap = a.w * .06, bw = (a.w - gap * 2) / 3, p = Math.min(bw / cols, a.h * .72 / rows), bh = rows * p, base = a.y + (a.h + bh) / 2, L = [];
    for (let i = 0; i < N; i++) { const b = Math.floor(i / m); if (b > 2) { e.tx[i] = a.x + a.w / 2; e.ty[i] = base; e.c[i] = 3; continue; }
      const k = i - b * m, bx = a.x + b * (bw + gap) + (bw - cols * p) / 2; e.tx[i] = bx + (k % cols) * p; e.ty[i] = base - Math.floor(k / cols) * p; e.c[i] = k < R[b][1] * m ? 2 : 0; }
    R.forEach(([n, r], b) => { const cx = a.x + b * (bw + gap) + bw / 2; L.push({ t: n, x: cx, y: base + 24, al: 'center', col: 'ink', sz: 13 }, { t: `≈${Math.round(r * 100)}% left`, x: cx, y: base - bh - 12, al: 'center', col: 'signal', sz: 13, w: 500 }); });
    return L; },
  walks(e, a, P) { const [A, B] = P.walks, h = N / 2, L = [];
    const place = (S, i0, col) => { const lo = Math.min(...S), hi = Math.max(...S), rg = hi - lo || 1, n = S.length - 1;
      for (let j = 0; j < h; j++) { const t = j / (h - 1) * n, k = Math.min(n - 1, Math.floor(t)), f = t - k, v = S[k] + (S[k + 1] - S[k]) * f, i = i0 + j;
        e.tx[i] = a.x + t / n * a.w + e.gx[i] * .7; e.ty[i] = a.y + a.h * .88 - (v - lo) / rg * a.h * .72 + e.gy[i] * .9; e.c[i] = col; } };
    place(A, 0, 1); place(B, h, 2);
    L.push({ t: '— series X', x: a.x, y: a.y + a.h * .08, col: 'ink' }, { t: '— series Y', x: a.x + 110, y: a.y + a.h * .08, col: 'signal' },
      { t: 'month 1', x: a.x, y: a.y + a.h * .96, col: 'muted' }, { t: '135', x: a.x + a.w, y: a.y + a.h * .96, al: 'right', col: 'muted' });
    return L; },
  decoy(e, a, P) { const cnt = P.with ? [1600, 0, 8400] : [6800, 0, 3200], names = [['Web only', '$59'], ['Print only', '$125'], ['Print + web', '$125']];
    const bw = a.w * .2, p = Math.sqrt(bw * a.h * .66 / 8400), cols = Math.max(1, Math.floor(bw / p)), base = a.y + a.h * .8, L = [];
    let i = 0;
    cnt.forEach((n, b) => { const cx = a.x + a.w * (b * 2 + 1) / 6, ox = cx - cols * p / 2;
      for (let k = 0; k < n; k++, i++) { e.tx[i] = ox + (k % cols) * p; e.ty[i] = base - Math.floor(k / cols) * p; e.c[i] = b === 2 ? 2 : 1; }
      const gone = b === 1 && !P.with;
      L.push({ t: names[b][0], x: cx, y: base + 24, al: 'center', col: gone ? 'muted' : 'ink', sz: 13, strike: gone },
        { t: gone ? 'removed' : names[b][1], x: cx, y: base + 42, al: 'center', col: 'muted' },
        { t: gone ? '' : `${n / 100}%`, x: cx, y: base - Math.ceil(n / cols) * p - 12, al: 'center', col: b === 2 ? 'signal' : 'ink', sz: 15, w: 500 }); });
    return L; },
  curve(e, a, P) { const B = 72, x0 = -4, x1 = 4.5, dx = (x1 - x0) / B, bw = a.w / B, w = []; let tot = 0;
    for (let b = 0; b < B; b++) { w.push(pdf(x0 + (b + .5) * dx)); tot += w[b]; }
    const cnt = w.map(v => Math.floor(v / tot * N)); let rest = N - cnt.reduce((s, v) => s + v, 0); for (let b = Math.floor(B * 4 / 8.5); rest > 0; b++, rest--) cnt[b % B]++;
    const cpb = Math.max(2, Math.floor(bw / 2.1)), p = Math.min(bw / cpb, a.h * .64 / Math.ceil(Math.max(...cnt) / cpb)), base = a.y + a.h * .82, X = v => a.x + (v - x0) / (x1 - x0) * a.w;
    let i = 0;
    cnt.forEach((n, b) => { const xc = x0 + (b + .5) * dx, tail = xc > P.z;
      for (let k = 0; k < n; k++, i++) { e.tx[i] = a.x + b * bw + (bw - cpb * p) / 2 + (k % cpb) * p + p / 2; e.ty[i] = base - Math.floor(k / cpb) * p; e.c[i] = tail ? 2 : 0; } });
    const L = [-3, -2, -1, 0, 1, 2, 3, 4].map(t => ({ t: String(t), x: X(t), y: base + 22, al: 'center', col: 'muted' }));
    L.push({ line: [X(2.326), base + 4, X(2.326), a.y + a.h * .12], dash: true, col: 'muted' }, { t: 'α = 0.01', x: X(2.326) + 6, y: a.y + a.h * .14, col: 'muted' },
      { line: [X(P.z), base + 4, X(P.z), a.y + a.h * .2], col: 'signal', lw: 2 }, { t: `z = ${P.z.toFixed(2)}`, x: X(P.z) + (P.z > 3 ? -6 : 6), y: a.y + a.h * .22, al: P.z > 3 ? 'right' : 'left', col: 'signal', w: 500 });
    return L; },
  text(e, a, P) { const pts = textPoints(P.text || '?', a.w, a.h), M = pts.length || 1;
    for (let i = 0; i < N; i++) { const q = pts[i % M] || [a.w / 2, a.h / 2]; e.tx[i] = a.x + q[0] + e.gx[i] * .5; e.ty[i] = a.y + q[1] + e.gy[i] * .5; e.c[i] = i % 9 === 0 ? 1 : 2; }
    return []; },
};

// ---- the engine: 10,000 dots that ease toward their targets; a pointer pushes them aside
const engines = [];
class Dots {
  constructor(cv, areaFn) {
    Object.assign(this, { cv, ctx: cv.getContext('2d'), areaFn, x: new Float32Array(N), y: new Float32Array(N), tx: new Float32Array(N), ty: new Float32Array(N),
      gx: new Float32Array(N), gy: new Float32Array(N), k: new Float32Array(N), c: new Uint8Array(N), layout: null, P: {}, L: [], ptr: null, ptrT: 0, raf: 0, fade: 1, live: true });
    for (let i = 0; i < N; i++) { this.gx[i] = gauss(); this.gy[i] = gauss(); this.k[i] = .045 + Math.random() * .085; }
    engines.push(this);
    this.resize(); new ResizeObserver(() => this.resize()).observe(cv);
    const at = e => { const r = cv.getBoundingClientRect(); this.ptr = [e.clientX - r.left, e.clientY - r.top]; this.ptrT = performance.now(); this.kick(); };
    cv.addEventListener('pointermove', at); cv.addEventListener('pointerdown', at); cv.addEventListener('pointerleave', () => this.ptr = null);
    // iOS cancels pointer events once a swipe starts scrolling; touch events keep coming, so the dots still scatter under the finger
    const touch = e => { if (e.touches[0]) at(e.touches[0]); };
    cv.addEventListener('touchstart', touch, { passive: true }); cv.addEventListener('touchmove', touch, { passive: true });
  }
  resize() {
    const W = this.cv.clientWidth, H = this.cv.clientHeight; if (!W || !H) return;
    const dpr = Math.min(2, devicePixelRatio || 1); this.W = W; this.H = H; this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); this.s = W < 600 ? 1.5 : 1.9;
    const first = !this.area; this.area = this.areaFn(W, H);
    if (first) for (let i = 0; i < N; i++) { this.x[i] = W / 2 + this.gx[i] * W * .3; this.y[i] = H / 2 + this.gy[i] * H * .3; }
    if (this.layout) this.set(this.layout, this.P);
  }
  set(name, P = {}) {
    this.layout = name; this.P = P; if (!this.area) return; // resize() applies it once the canvas has a size
    this.L = LAYOUT[name](this, this.area, P) || []; this.fade = 0;
    if (reduce) { this.x.set(this.tx); this.y.set(this.ty); }
    this.kick();
  }
  kick() { if (!this.raf && this.live) this.raf = requestAnimationFrame(() => this.frame()); }
  frame() {
    this.raf = 0; const { x, y, tx, ty, k } = this; let moving = 0;
    const p = this.ptr && performance.now() - this.ptrT < 1200 ? this.ptr : null, R = this.W < 600 ? 46 : 70, R2 = R * R;
    for (let i = 0; i < N; i++) {
      const dx = tx[i] - x[i], dy = ty[i] - y[i]; x[i] += dx * k[i]; y[i] += dy * k[i];
      if (dx * dx + dy * dy > .04) moving++;
      if (p) { const ex = x[i] - p[0], ey = y[i] - p[1], d2 = ex * ex + ey * ey; if (d2 < R2 && d2 > .01) { const d = Math.sqrt(d2), f = (R - d) / R * 7; x[i] += ex / d * f; y[i] += ey / d * f; } }
    }
    this.fade = Math.min(1, this.fade + .04);
    this.draw();
    if (moving > 30 || p || this.fade < 1) this.kick();
  }
  draw() {
    const { ctx, x, y, c, s } = this, h = s / 2; ctx.clearRect(0, 0, this.W, this.H);
    for (let col = 0; col < 3; col++) { ctx.fillStyle = COL[col]; for (let i = 0; i < N; i++) if (c[i] === col) ctx.fillRect(x[i] - h, y[i] - h, s, s); }
    ctx.globalAlpha = this.fade;
    for (const l of this.L) {
      const colr = LBL[l.col || 'muted'];
      if (l.line) { ctx.strokeStyle = colr; ctx.lineWidth = l.lw || 1; ctx.setLineDash(l.dash ? [4, 4] : []); ctx.beginPath(); ctx.moveTo(l.line[0], l.line[1]); ctx.lineTo(l.line[2], l.line[3]); ctx.stroke(); ctx.setLineDash([]); continue; }
      if (!l.t) continue;
      ctx.font = font(l.sz || 12, l.w || 400); ctx.fillStyle = colr; ctx.textAlign = l.al || 'left'; ctx.fillText(l.t, l.x, l.y);
      if (l.strike) { const w = ctx.measureText(l.t).width, x0 = l.al === 'center' ? l.x - w / 2 : l.x; ctx.strokeStyle = colr; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x0, l.y - 4); ctx.lineTo(x0 + w, l.y - 4); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }
}

// ---- shared state for the interactive steps
const S = { walks: [walk(135), walk(135)], with: true, z: 0, draws: 0, fooled: 0 };
const params = name => name === 'walks' ? { walks: S.walks } : name === 'decoy' ? { with: S.with } : name === 'curve' ? { z: S.z } : {};
