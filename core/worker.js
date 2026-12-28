importScripts(
  "../engine.js",
  "../modes/common.js",
  ...["territory", "ring", "race", "poly", "tiles", "mega"].map(
    (n) => "../modes/" + n + ".js",
  ),
  "arena.js",
  "game.js",
  "../simulations.js",
);
onmessage = ({ data: { config, seed } }) => {
  try {
    const K = KineticaModes,
      c = config.core,
      found = [];
    const target = Math.min(c.max, Math.max(c.min, c.target));
    for (let i = 0; i < (seed ? 1 : c.tries); i++) {
      const id =
        seed ||
        "CB-" + K.hash(CoreArena.seed(c, "simulation") + "/" + i).toString(36);
      const s = K.create(id, config),
        milestones = [];
      while (!s.done && s.tick < 9000) {
        K.step(s);
        if (s.totalCuts > s.total * [0.01, 0.25, 0.75, 0.99][milestones.length])
          milestones.push(s.tick);
        if (!s.orbs.length && !s.falls.length) break;
      }
      postMessage({ progress: i + 1 });
      if (!s.done) continue;
      let duration = 3.5 + s.time,
        core = c;
      if (!c.frames && c.auto !== "Natural") {
        const factor = c.auto === "Adaptive" ? 1.35 : 2;
        const lo = Math.max(c.min, 3.5 + s.time / factor),
          hi = Math.min(c.max, 3.5 + s.time * factor);
        if (lo > hi) continue;
        duration = Math.max(lo, Math.min(hi, target));
        core = {
          ...c,
          frames: s.clock,
          output: Math.round((duration - 3.5) * 60),
        };
      }
      if (duration < c.min || duration > c.max) continue;
      const a = K.evaluate(id, { ...config, core });
      if (!a.valid || a.duration < c.min || a.duration > c.max) continue;
      a.penalty =
        Math.abs(a.duration - target) +
        Math.abs(duration - s.time - 3.5) * 0.15 +
        milestones.reduce(
          (v, t, j) =>
            v + 10 * Math.abs(t / s.tick - [0.1, 0.35, 0.7, 0.94][j]),
          0,
        );
      found.push(a);
      if (found.length >= 5) break;
    }
    postMessage({ found: found.sort((a, b) => a.penalty - b.penalty) });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
