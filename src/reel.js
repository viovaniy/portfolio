// The budget as one line of text: plain while the slider moves, one quick turn of the drum when it settles.
// Motion idea from the Spinning counter at transitions.dev (MIT). 0.6 s, posterized to 15 fps, pink to black.
export const makeReel = (el) => {
  const FPS = 15, TIME = 600, TURN = 400, TINT = 340, PINK = [236, 112, 124], INK = [22, 22, 23];
  const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const now = document.createElement('span'), old = document.createElement('span');
  now.className = 'reel-now'; old.className = 'reel-old'; el.replaceChildren(now, old);
  let raf = 0;
  const pose = (s, off, scale) => {
    const d = Math.min(1, Math.abs(off));
    s.style.cssText = `transform:translateY(${(off * 0.95).toFixed(3)}em) scale(${(scale - 0.22 * d).toFixed(3)});opacity:${(1 - d).toFixed(3)};filter:${d > 0.02 ? `blur(${(d * 0.14).toFixed(3)}em)` : 'none'}`;
  };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; el.style.color = ''; now.style.cssText = ''; old.textContent = ''; };
  return {
    stop,
    set(text) { stop(); now.textContent = text; },
    spin() {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      stop(); old.textContent = now.textContent;
      const t0 = performance.now(); let frame = -1;
      const tick = (at) => {
        const f = Math.max(0, Math.floor(((at - t0) / 1000) * FPS)), t = (f * 1000) / FPS;
        if (t >= TIME) return stop();
        if (f !== frame) {
          frame = f; const p = smooth(t / TURN), mix = Math.min(1, t / TINT), land = t > TURN ? Math.sin(((t - TURN) / (TIME - TURN)) * Math.PI) : 0;
          pose(old, -p, 1); pose(now, 1 - p - 0.07 * land, 1 + 0.03 * land);
          el.style.color = `rgb(${PINK.map((v, i) => Math.round(v + (INK[i] - v) * mix)).join()})`;
        }
        raf = requestAnimationFrame(tick);
      };
      tick(t0);
    },
  };
};
