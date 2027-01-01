// Button hover: a small ASCII sunset spreads from the point where the cursor came in and leaves where it went out.
// One listener for the whole page, mouse only; each button gets its canvas on the first hover.
export const lightButtons = () => {
  if (document.glowing) return; document.glowing = true;
  const CW = 6, CH = 8, IN = 380, OUT = 300, SIGNS = '.:-=+*%#', lit = new WeakMap(), calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const rnd = (x, y, t) => { const s = Math.sin(x * 127.1 + y * 311.7 + t * 74.7) * 43758.5453; return s - Math.floor(s); };
  const spot = (o, e) => { const r = o.el.getBoundingClientRect(), k = o.el.offsetWidth / r.width || 1; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
  const draw = (o, now) => {
    const { c, w, h } = o, dpr = Math.min(3, window.devicePixelRatio || 1), g = c.getContext('2d');
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.font = '700 8px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#be2c46'); sky.addColorStop(0.55, '#d84260'); sky.addColorStop(1, '#f27490');
    const far = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - o.from[0], y - o.from[1]))) + 44, R = o.p * (2 - o.p) * far, full = new Path2D(), chars = [];
    for (let y = 0; y * CH < h; y++) for (let x = 0; x * CW < w; x++) {
      const px = x * CW + CW / 2, py = y * CH + CH / 2, d = R - Math.hypot(px - o.from[0], py - o.from[1]) - rnd(x, y, 0) * 24; if (d <= 0) continue;
      const m = rnd(x, y, Math.floor(now / 130 + rnd(x, y, 1) * 9)), near = Math.max(0, 1 - Math.hypot(px - o.at[0], py - o.at[1]) / 46), edge = d < 16;
      // на краю волны сначала символы, за ними сплошной цвет
      if (!edge) full.rect(x * CW, y * CH, CW, CH);
      chars.push([SIGNS[Math.floor(m * 8)], px, py, edge, 0.1 + m * 0.1 + near * 0.26]);
    }
    g.fillStyle = sky; g.fill(full);
    for (const [s, x, y, edge, a] of chars) { g.fillStyle = edge ? '#e8506c' : `rgba(255,236,226,${a.toFixed(2)})`; g.fillText(s, x, y + 0.5); }
  };
  const run = (o) => {
    let was = performance.now(); cancelAnimationFrame(o.raf);
    const step = (now) => {
      const d = Math.min(50, Math.max(0, now - was)); was = now; o.p = calm.matches ? (o.on ? 1 : 0) : o.on ? Math.min(1, o.p + d / IN) : Math.max(0, o.p - d / OUT);
      if (!o.el.isConnected) return o.c.remove();
      draw(o, calm.matches ? 0 : now); if ((o.on && !calm.matches) || (!o.on && o.p)) o.raf = requestAnimationFrame(step);
    };
    step(was);
  };
  const button = (e) => e.pointerType === 'mouse' && e.composedPath()[0].closest?.('.btn');
  document.addEventListener('pointerover', (e) => {
    const el = button(e); if (!el || el.getAttribute('aria-disabled') === 'true') return;
    let o = lit.get(el); if (!o) { o = { el, c: document.createElement('canvas'), p: 0 }; o.c.className = 'sun'; o.c.setAttribute('aria-hidden', 'true'); lit.set(el, o); }
    if (o.on) return; if (!o.c.isConnected) el.append(o.c);
    o.w = el.offsetWidth; o.h = el.offsetHeight; o.at = spot(o, e); if (!o.p) o.from = o.at; o.on = true; el.classList.add('lit'); run(o);
  });
  document.addEventListener('pointermove', (e) => { const el = button(e), o = el && lit.get(el); if (o && o.on) o.at = spot(o, e); }, { passive: true });
  document.addEventListener('pointerout', (e) => {
    const el = button(e), o = el && lit.get(el); if (!o || !o.on || el.contains(e.relatedTarget)) return;
    o.on = false; if (o.p === 1) o.from = spot(o, e); el.classList.remove('lit'); run(o);
  });
};
