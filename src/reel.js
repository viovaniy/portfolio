// Spinning counter from transitions.dev (Jakub Antalik, MIT), adapted:
// every digit rolls, the color starts pink and turns black, the motion is posterized to 15 fps,
// and the target can change while the drums are still spinning.
export const makeReel = (el) => {
  const FPS = 15, STEP = (50 * Math.PI) / 180, FADE_END = 1.8, LAND_AT = 0.6, ARRIVE_AT = 0.29, ENTER = 120, CLEAR = 200, TINT = 330;
  const T = { step: 90, stagger: 90, offset: 0.52, sideScale: 0.7, sideBlur: 0.075, sideOpacity: 0.17, midScale: 0.9, midBlur: 0.042, antic: 100, anticScale: 0.94, lift: 0.125, land: 740, peak: 1.03 };
  const PINK = [236, 112, 124], INK = [22, 22, 23];
  const bez = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  const ease = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x; for (let i = 0; i < 16; i++) { if (bez(0.35, 0.43, t) < x) lo = t; else hi = t; t = (lo + hi) / 2; } return bez(-0.02, 1, t); };
  const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const wave = (s) => (s >= 1 ? 0 : Math.exp(-3 * s) * Math.cos(3 * Math.PI * s) * (1 - s));
  const TROUGH = -Math.min(...Array.from({ length: 400 }, (_, i) => wave(i / 400)));
  let cols = [], shape = '', raf = 0, t0 = 0, frame = -1, px = 20;
  const span = (name, text) => { const s = document.createElement('span'); s.className = name; s.textContent = text; return s; };
  const build = (text) => {
    el.replaceChildren(); cols = []; shape = text.replace(/\d/g, '0');
    if (!/\d/.test(text)) { el.textContent = text; return; }
    for (const ch of text) {
      if (!/\d/.test(ch)) { el.append(span('reel-sep', ch)); continue; }
      const col = span('reel-col', ''), cells = Array.from({ length: 10 }, (_, d) => span('reel-digit', String(d)));
      col.append(span('reel-size', '0'), ...cells); el.append(col); cols.push({ cells, digit: +ch, pos: +ch, done: true });
    }
  };
  const rest = (c) => { c.done = true; c.pos = c.digit; c.cells.forEach((cell, d) => { cell.style.cssText = `opacity:${d === c.digit ? 1 : 0}`; }); };
  const look = (dist, mid) => {
    const angle = Math.min(dist * STEP, Math.PI / 2), face = (Math.cos(angle) - Math.cos(STEP)) / (1 - Math.cos(STEP));
    return { angle, scale: T.sideScale + (mid - T.sideScale) * face, back: dist <= 1 ? 1 + (T.sideOpacity - 1) * dist : T.sideOpacity * (1 - (dist - 1) / (FADE_END - 1)) };
  };
  const place = (c, spread, mid, land) => c.cells.forEach((cell, d) => {
    let p = (((d - c.pos) % 10) + 10) % 10; if (p > 5) p -= 10;
    const dist = Math.abs(p); if (dist >= FADE_END) { cell.style.cssText = 'opacity:0'; return; }
    const l = look(dist, mid), blur = (T.midBlur + (T.sideBlur - T.midBlur) * Math.min(dist, 1)) * spread * px;
    let y = ((p < 0 ? 1 : -1) * T.offset * px * Math.sin(l.angle)) / Math.sin(STEP), scale = l.scale, z = 100 - Math.round(dist * 10);
    let opacity = l.back * (1 - (1 - spread) * Math.max(0, Math.min(1, (dist - 0.3) / 0.5)));
    if (land && d === c.digit) { y = y * land.arrive + land.lift; scale = land.scale; opacity = land.opacity; z = 200; }
    cell.style.cssText = `transform:translateY(${y.toFixed(2)}px) scale(${scale.toFixed(3)});filter:${blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none'};opacity:${opacity.toFixed(3)};z-index:${z}`;
  });
  const draw = (t) => {
    const mix = Math.min(1, t / TINT), lift = T.lift * px; let busy = mix < 1;
    el.style.color = mix < 1 ? `rgb(${PINK.map((v, i) => Math.round(v + (INK[i] - v) * mix)).join()})` : '';
    cols.forEach((c, i) => {
      if (c.done) return;
      busy = true; const local = t - i * T.stagger; if (local <= 0) return;
      c.pos = c.from + c.total * ease(local / (c.total * T.step));
      const enter = Math.min(1, local / ENTER), mid = 1 + (T.midScale - 1) * enter, left = c.from + c.total - c.pos;
      if (c.landAt === undefined && left < LAND_AT) c.landAt = t;
      const since = c.landAt === undefined ? -1 : t - c.landAt; let spread = enter, land = null;
      if (since >= T.antic + T.land) return rest(c);
      if (since >= 0) {
        c.look = c.look || look(Math.max(0, left), mid); const arrive = 1 - smooth(since / (T.antic + T.land * ARRIVE_AT));
        if (since < T.antic) { const a = smooth(since / T.antic); land = { scale: c.look.scale + (T.anticScale - c.look.scale) * a, lift: -lift * a, opacity: c.look.back + (1 - c.look.back) * a, arrive }; }
        else { const sn = (since - T.antic) / T.land, w = wave(sn); land = { scale: sn < 1 / 6 ? 1 + (T.anticScale - 1) * w : 1 - ((T.peak - 1) * w) / TROUGH, lift: -lift * w, opacity: 1, arrive }; spread = 1 - Math.min(1, (since - T.antic) / CLEAR); }
      }
      place(c, spread, mid, land);
    });
    return busy;
  };
  const tick = (now) => { const f = Math.floor(((now - t0) / 1000) * FPS); if (f !== frame) { frame = f; if (!draw((f * 1000) / FPS)) { raf = 0; return; } } raf = requestAnimationFrame(tick); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; el.style.color = ''; };
  return {
    stop,
    set(text, spin) {
      const old = cols, same = text.replace(/\d/g, '0') === shape, digits = (text.match(/\d/g) || []).map(Number);
      if (spin && digits.length && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        // новый рубеж: все барабаны крутятся с того места, где стоят
        const from = old.map((c) => c.pos); stop(); build(text); px = parseFloat(getComputedStyle(el).fontSize) || 20;
        cols.forEach((c, i) => { const at = from[i - cols.length + from.length] || 0; c.from = ((at % 10) + 10) % 10; c.total = (c.digit - c.from + 10) % 10; if (c.total < 3) c.total += 10; c.pos = c.from; c.done = false; place(c, 0, 1); });
        t0 = performance.now(); frame = -1; tick(t0); return;
      }
      if (!same || !digits.length) { stop(); build(text); cols.forEach(rest); return; }
      // обычный шаг: цифра просто сменяется, а если барабан ещё крутится, он доезжает до новой
      cols.forEach((c, i) => { let by = digits[i] - c.digit; if (!by) return; c.digit = digits[i]; if (c.done) return rest(c); if (by > 5) by -= 10; if (by < -5) by += 10; c.total += by; if (c.total < 1) c.total += 10; });
    },
  };
};
