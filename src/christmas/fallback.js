/** Stands in for the 3D world when WebGL is missing: same methods, short waits. */
export function createFallbackWorld() {
  const pause = (s) => new Promise((r) => setTimeout(r, s * 1000));
  const methods = {
    flat: true,
    wait: pause,
    async intro({ onBlast }) {
      await pause(0.8);
      onBlast();
    },
    reveal: () => pause(1),
    openGift: () => pause(0.3),
    async wish(_, onFly) {
      onFly();
      await pause(1);
    },
  };
  return new Proxy(methods, { get: (t, k) => t[k] ?? (() => Promise.resolve()) });
}
