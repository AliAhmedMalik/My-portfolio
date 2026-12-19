const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>*+#';

/**
 * Scrambles an element's text and resolves it left→right back to the original.
 * Returns a cancel function. Uses requestAnimationFrame; no-op if the element is gone.
 */
export function scramble(el, { duration = 450 } = {}) {
  if (!el) return () => {};
  const original = el.dataset.text ?? el.textContent;
  el.dataset.text = original;
  const start = performance.now();
  let raf = 0;
  const tick = (now) => {
    const p = Math.min(1, (now - start) / duration);
    const revealed = Math.floor(p * original.length);
    let out = '';
    for (let i = 0; i < original.length; i++) {
      const c = original[i];
      out += i < revealed || c === ' ' ? c : CHARS[(Math.random() * CHARS.length) | 0];
    }
    el.textContent = out;
    if (p < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    el.textContent = original;
  };
}
