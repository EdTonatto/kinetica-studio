const assert = require("node:assert/strict");
const A = require("../core/arena"),
  G = require("../core/game"),
  K = require("../simulations"),
  audio = require("../audio");
const arena = (c) => A.build(A.options(c));
for (const shape of [
  "Círculo",
  "Quadrado",
  "Hexágono",
  "Triângulo",
  "Estrela",
  "Coração",
  "Orgânica",
  "Espiral",
])
  assert.ok(arena({ shape }).valid, shape);
for (const layout of ["Árvore", "Labirinto", "Radial", "Curvo", "Ortogonal"])
  assert.ok(arena({ layout, branches: 4 }).valid, layout);
const wall = (points) => ({ kind: "Parede", points });
for (const objects of [
  [
    wall([
      [0, 0.5],
      [1, 0.5],
    ]),
  ],
  [
    wall([
      [0.3, 0.3],
      [0.7, 0.3],
      [0.7, 0.7],
      [0.3, 0.7],
      [0.3, 0.3],
    ]),
  ],
  [
    {
      kind: "Corredor",
      points: [
        [0.5, 0.2],
        [0.5, 0.5],
      ],
    },
  ],
])
  assert.equal(arena({ objects }).valid, false);
assert.throws(() =>
  G.create("bad", {
    core: A.options({
      objects: [
        wall([
          [0, 0.5],
          [1, 0.5],
        ]),
      ],
    }),
  }),
);
assert.throws(() => A.options({ frames: Infinity, output: 1 }));
assert.deepEqual(
  G.contact({ x: 2, y: 3.5, u: 0, v: 1 }, 10, 3, 100),
  [7.68, -1, 0],
);
assert.deepEqual(
  arena({ walls: 3 }).grid,
  arena({ walls: 3, powerSeed: "foo" }).grid,
);
for (const core of [
  {},
  { branches: 4 },
  { walls: 4 },
  { branches: 4, layout: "Labirinto" },
]) {
  const c = { mode: "core", core },
    a = K.evaluate("K-1", c);
  assert.ok(a.valid);
  assert.deepEqual(K.evaluate("K-1", c), a);
  const s = K.seek(a.seed, c, a.battleTime);
  assert.equal(s.total, s.totalCuts);
  assert.equal(audio.eventTimeline(K, a).totals.cut, a.cuts);
  const initial = arena(core);
  s.grid.forEach((v, i) => assert.equal(v, Math.min(0, initial.grid[i])));
  for (const t of [30, 60, 100]) {
    const replay = {
      mode: "core",
      core: { ...core, frames: s.clock, output: (t - 3.5) * 60 },
    };
    const result = K.evaluate(a.seed, replay);
    assert.equal(result.duration, t);
    assert.deepEqual(K.seek(a.seed, replay, t - 3.5).orbs, s.orbs);
  }
}
console.log(
  "Core Break: geometry, completed games, audio, deterministic replay at 30/60/100 s",
);
const pair = [
  { x: 1, y: 1, v: 1, u: 0 },
  { x: 1.4, y: 1.3, v: -1, u: 0 },
];
G.collide(pair);
assert.ok(pair[0].u < 0 && pair[1].u > 0);
assert.ok(Math.abs(pair.reduce((a, b) => a + b.speed ** 2, 0) - 2) < 1e-9);

// Every interior cell outside the entrance is a brick before the first hit.
for (const shape of ["Círculo", "Quadrado", "Hexágono"]) {
  for (const goal of [500, 3000, 10000]) {
    const a = arena({ shape, goal, hp: 2 });
    let count = 0;
    a.grid.forEach((v, i) => {
      if (!a.mask[i] || v < 0 || a.gates.some(g => Math.abs(g - i) <= 1)) return;
      assert.equal(v, 2, shape + " empty cell " + i);
      count++;
    });
    assert.equal(a.total, count);
  }
}

// The entry planner must accept only complete physical replays in both windows.
const fs = require("node:fs"), vm = require("node:vm");
function plan(core) {
  let result;
  const ctx = {
    importScripts() {}, KineticaModes: K, CoreArena: A,
    postMessage(m) { if (m.found || m.error) result = m; },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(require.resolve("../core/worker.js"),"utf8"),ctx);
  ctx.onmessage({data:{config:K.options({mode:"core",core:{entryChallenge:true,...core}})}});
  return result;
}
for(const core of [
  ...["Estreita","Longa","Curva","Zigue-zague","Deslocada"].map(entryType=>({entryType})),
  {entryGate:true},{entryRing:true},{entryBarriers:true},{entryStatic:true},
]) {
  const result = plan(core);
  assert.ok(result.found?.length, JSON.stringify(core));
  for(const a of result.found) {
    assert.ok(a.firstEntryTime>=4 && a.firstEntryTime<=10);
    assert.ok(a.duration>=30 && a.duration<=100);
    const s=K.seek(a.seed,a.config,a.battleTime);
    assert.ok(s.done && s.totalCuts===s.total);
    assert.equal(K.INTRO+s.firstEntryTick*K.DT,a.firstEntryTime);
    assert.equal(K.evaluate(a.seed,a.config).firstEntryTime,a.firstEntryTime);
  }
}
assert.equal(plan({entryMin:0,entryMax:0,tries:2}).found.length,0);
const challengeArena=arena({entryChallenge:true,entryType:"Curva"});
assert.ok(challengeArena.valid);
assert.equal(challengeArena.total,arena({}).total);
console.log("Entry Challenge: five geometries, four obstacles, selected completed replays and entry window");
