(function (root) {
  "use strict";
  const node = typeof module === "object",
    A = node ? require("./arena") : root.CoreArena,
    K = node ? require("../engine") : root.Kinetica;
  const R = 0.32;
  function create(seed, config) {
    const c = config.core,
      a = A.build(c);
    if (!a.valid)
      throw Error(
        "Arena obstruída ou sem entrada. Revise as áreas em vermelho.",
      );
    const rnd = K.random(A.seed(c, "power")),
      drops = new Uint8Array(a.grid.length);
    for (let i = 0; i < drops.length; i++) {
      let v = rnd() * 100;
      for (let k = 0; k < 9; k++)
        if ((v -= c.drops[k]) < 0) {
          drops[i] = k + 1;
          break;
        }
    }
    const s = {
      ...a,
      config,
      seed,
      tick: 0,
      time: 0,
      clock: 0,
      balls: [{ id: 0, alive: true, cut: 0 }],
      orbs: [],
      falls: [],
      events: [],
      drops,
      fx: [],
      totalCuts: 0,
      totalHits: 0,
      done: false,
      winner: null,
      paddle: (a.gates[0] % a.w) + 0.5,
      span: a.w * 0.22,
      serial: 0,
      speed: 0,
      magnet: 0,
      pierce: 0,
      bomb: 0,
      last: 0,
      entrySerial: 0,
      firstEntry: null,
      firstEntryTick: null,
      obstacles: new Set(),
    };
    if(c.entryChallenge) updateObstacles(s);
    for (let i = 0; i < c.initial; i++) launch(s);
    return s;
  }
  function random(s) {
    return K.random(
      s.seed + "/" + A.seed(s.config.core, "simulation") + "/" + s.serial++,
    )();
  }
  function entryRandom(s) {
    return K.random(s.seed + "/" + A.seed(s.config.core, "entry") + "/" + s.entrySerial++)();
  }
  function aimEntry(s,gate,x,y,base) {
    const c=s.config.core;
    if(!c.entryChallenge) return base;
    const e=s.entrances.find(e=>e.gate===gate);
    const target=Math.atan2(e.x-x,y-e.y);
    const assist=c.entryAssist?Math.max(.04,1-s.clock/(60*Math.max(5,c.entryMax))):1;
    const error=s.firstEntry!==null ? .10 : (.10+c.entryDifficulty*.009)*assist;
    return Math.max(-1.35,Math.min(1.35,target+(entryRandom(s)-.5)*error));
  }
  function recordEntry(s,b,d) {
    if(!s.config.core.entryChallenge||s.firstEntry!==null)return;
    const steps=Math.max(1,Math.ceil(d/.2));
    for(let i=0;i<=steps;i++){
      const x=Math.floor(b.x+b.v*d*i/steps), y=Math.floor(b.y+b.u*d*i/steps),p=y*s.w+x;
      if(x>=0&&x<s.w&&s.mask[p]&&s.grid[p]===0){
        s.firstEntry=s.clock;s.firstEntryTick=s.tick;return;
      }
    }
  }
  // Moving indestructible obstacles occupy the same collision grid as walls.
  // If a moving obstacle would overlap a ball, hold its previous position.
  function updateObstacles(s) {
    const c=s.config.core;
    if(!c.entryChallenge||!(c.entryGate||c.entryRing||c.entryBarriers))return;
    const next=new Set(), phase=K.random(A.seed(c,"entry"))()*Math.PI*2, t=s.clock/60;
    const put=(x,y)=>{
      x=Math.round(x);y=Math.round(y);
      const p=y*s.w+x;
      if(x>0&&x<s.w-1&&y>0&&y<s.h-5&&!s.mask[p]&&s.grid[p]===0)next.add(p);
    };
    for(const e of s.entrances){
      const available=s.h-5-e.y;
      if(c.entryGate){
        const center=e.x+5*Math.sin(t*2.4+phase);
        for(let j=-2;j<=2;j++)put(center+j,e.y+2);
      }
      if(c.entryRing&&available>=9){
        const r=Math.min(4,Math.floor((available-1)/2));
        const cy=e.y+r+1, gap=t*1.8+phase;
        for(let j=0;j<96;j++){
          const a=j*Math.PI/48;
          if(Math.abs(Math.atan2(Math.sin(a-gap),Math.cos(a-gap)))>.65)
            put(e.x+r*Math.cos(a),cy+r*Math.sin(a));
        }
      }
      if(c.entryBarriers){
        for(let j=0;j<2;j++){
          const center=e.x+(j?1:-1)*(5+3*Math.sin(t*1.5+j+phase));
          for(let i=-2;i<=2;i++)put(center+i,e.y+4+j*4);
        }
      }
    }
    for(const b of s.orbs){
      for(let y=Math.floor(b.y-R);y<=Math.floor(b.y+R);y++)
        for(let x=Math.floor(b.x-R);x<=Math.floor(b.x+R);x++)
          if(next.has(y*s.w+x))return;
    }
    s.obstacles=next;
  }
  function launch(s) {
    const g = s.gates[s.serial % s.gates.length],
      x = (g % s.w) + 0.5,
      y = s.h - 3;
    let theta =
      Math.atan2(x - s.paddle, y - Math.floor(g / s.w)) +
      (random(s) - 0.5) * 0.05;
    theta=aimEntry(s,g,s.paddle,y,theta);
    s.orbs.push({
      x: s.paddle,
      y: y - 0.5,
      v: Math.sin(theta),
      u: -Math.cos(theta),
    });
  }
  function activate(s, k, b) {
    if (k === 1) s.span = Math.min(s.w, s.span + s.w * 0.08);
    if (k >= 2 && k <= 5) {
      const count = Math.min(
        s.config.core.limit - s.orbs.length,
        [0, 0, 3, 10, s.orbs.length, 2 * s.orbs.length][k],
      );
      for (let i = 0; i < count; i++) {
        const src = k >= 4 ? s.orbs[i % s.orbs.length] : b || s.orbs[0];
        if (!src) {
          launch(s);
          continue;
        }
        const a = random(s) * Math.PI * 2;
        s.orbs.push({ x: src.x, y: src.y, v: Math.sin(a), u: Math.cos(a) });
      }
    }
    if (k >= 6)
      s[["", "", "", "", "", "", "speed", "pierce", "bomb", "magnet"][k]] =
        s.clock + 120;
  }
  function hit(s, p, b, blast = false) {
    if (s.grid[p] <= 0 || --s.grid[p]) return;
    s.balls[0].cut = ++s.totalCuts;
    s.last = s.clock;
    if (s.totalCuts === s.total) ((s.done = true), (s.winner = 0));
    if (s.config.core.particles) s.fx.push([p, s.clock]);
    const d = s.drops[p];
    if (d) {
      if (s.config.core.activation === "Instantâneo") activate(s, d, b);
      else
        s.falls.push({
          x: (p % s.w) + 0.5,
          y: Math.floor(p / s.w) + 0.5,
          k: d,
        });
    }
    if (!blast && s.clock < s.bomb)
      for (const q of [p + 1, p - 1, p + s.w, p - s.w]) hit(s, q, b, true);
  }
  // Earliest swept disk contact against a unit square, including its rounded offset corners.
  function contact(b, x, y, best) {
    let t,
      nx = 0,
      ny = 0;
    const dx = b.x - x,
      dy = b.y - y;
    if (b.v !== 0) {
      t = ((b.v > 0 ? -R : 1 + R) - dx) / b.v;
      if (t >= -1e-8 && t <= best && dy + t * b.u >= 0 && dy + t * b.u <= 1)
        return [t, -Math.sign(b.v), 0];
    }
    if (b.u !== 0) {
      t = ((b.u > 0 ? -R : 1 + R) - dy) / b.u;
      if (t >= -1e-8 && t <= best && dx + t * b.v >= 0 && dx + t * b.v <= 1)
        return [t, 0, -Math.sign(b.u)];
    }
    for (let i = 0; i < 4; i++) {
      const a = dx - (i & 1),
        d = dy - (i >> 1),
        dot = a * b.v + d * b.u,
        disc = R * R - (a * a + d * d - dot * dot);
      if (dot >= 0 || disc <= 0) continue;
      t = -dot - Math.sqrt(disc);
      if (t >= -1e-8 && t <= best) {
        nx = (a + t * b.v) / R;
        ny = (d + t * b.u) / R;
        return [t, nx, ny];
      }
    }
  }
  // Equal masses exchange the normal component. Store speed separately
  // because contact() takes a unit vector and a distance.
  function collide(orbs) {
    const bins = new Map();
    for (const a of orbs) {
      const x = Math.floor(a.x),
        y = Math.floor(a.y);
      for (let i = x - 1; i <= x + 1; i++)
        for (let j = y - 1; j <= y + 1; j++) {
          const list = bins.get(i + 1024 * j);
          if (!list) continue;
          for (const b of list) {
            const dx = a.x - b.x,
              dy = a.y - b.y,
              d2 = dx * dx + dy * dy;
            if (!d2 || d2 >= 4 * R * R) continue;
            const av = a.v * (a.speed ?? 1),
              au = a.u * (a.speed ?? 1),
              bv = b.v * (b.speed ?? 1),
              bu = b.u * (b.speed ?? 1);
            const k = ((av - bv) * dx + (au - bu) * dy) / d2;
            if (k >= 0) continue;
            function set(o, v, u) {
              o.speed = Math.hypot(v, u);
              if (o.speed) {
                o.v = v / o.speed;
                o.u = u / o.speed;
              }
            }
            set(a, av - k * dx, au - k * dy);
            set(b, bv + k * dx, bu + k * dy);
          }
        }
      const key = x + 1024 * y;
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(a);
    }
  }
  function move(s, b, dist) {
    const { grid, w, h } = s;
    for (let j = 0; j < 16 && dist > 1e-7; j++) {
      let best = dist,
        nx = 0,
        ny = 0,
        p = -1;
      const endX = b.x + dist * b.v,
        endY = b.y + dist * b.u;
      for (
        let y = Math.floor(Math.min(b.y, endY) - R);
        y <= Math.max(b.y, endY) + R;
        y++
      )
        for (
          let x = Math.floor(Math.min(b.x, endX) - R);
          x <= Math.max(b.x, endX) + R;
          x++
        ) {
          const i = y * w + x;
          if (x >= 0 && x < w && y >= 0 && !grid[i] && !s.obstacles.has(i)) continue;
          const z = contact(b, x, y, best);
          if (z) {
            [best, nx, ny] = z;
            p = i;
          }
        }
      const tp = (h - 3 - R - b.y) / b.u;
      if (
        b.u > 0 &&
        tp >= 0 &&
        tp <= best &&
        Math.abs(b.x + tp * b.v - s.paddle) <= s.span / 2
      ) {
        recordEntry(s,b,tp);
        b.x += tp * b.v;
        b.y = h - 3 - R;
        let gate = s.gates[Math.floor(random(s) * s.gates.length)];
        if (s.gates.length > 1 && s.totalCuts > s.total * 0.8) {
          const brick = s.grid.findIndex((v) => v > 0);
          if (brick >= 0)
            for (const g of s.gates)
              if (
                Math.abs((g % w) - (brick % w)) <
                Math.abs((gate % w) - (brick % w))
              )
                gate = g;
        }
        const target = Math.atan2(
          (gate % w) + 0.5 - b.x,
          b.y - Math.floor(gate / w),
        );
        let a =
          target +
          (random(s) - 0.5) * 0.12 +
          ((b.x - s.paddle) / s.span) * 0.08;
        a=aimEntry(s,gate,b.x,b.y,a);
        b.u = -Math.cos(a);
        b.v = Math.sin(a);
        dist -= tp;
        continue;
      }
      recordEntry(s,b,best);
      b.x += best * b.v;
      b.y += best * b.u;
      dist -= best;
      if (!nx && !ny) break;
      if (grid[p] > 0) {
        hit(s, p, b);
        if (s.pierce > s.clock && !grid[p]) continue;
      } else if (!s.events.length) s.events.push({ type: "wall", id: 0 });
      s.totalHits++;
      const dot = 2 * (nx * b.v + ny * b.u);
      b.v -= dot * nx;
      b.u -= dot * ny;
      const len = Math.hypot(b.v, b.u);
      b.v /= len;
      b.u /= len;
      b.x += nx * 0.000001;
      b.y += ny * 0.000001;
    }
  }
  function frame(s) {
    const c = s.config.core,
      { w, h } = s;
    s.clock++;
    updateObstacles(s);
    const dist = (w * (s.speed > s.clock ? 1.5 : 1)) / 300;
    let min = Infinity,
      aim = s.paddle;
    for (const b of s.orbs)
      if (b.u > 0 && b.y < h - 3) {
        const t = (h - 3 - b.y) / b.u;
        if (t < min) {
          min = t;
          aim = w - Math.abs(((b.x + b.v * t + 2 * w) % (2 * w)) - w);
        }
      }
    if (s.falls.length && (min > w * 0.25 || s.orbs.length > 5))
      aim = s.falls[0].x;
    s.paddle = Math.max(
      s.span / 2,
      Math.min(
        w - s.span / 2,
        s.paddle +
          (Math.max(-w / 30, Math.min(w / 30, aim - s.paddle)) * c.precision) /
            100,
      ),
    );
    for (let i = s.orbs.length - 1; i >= 0 && !s.done; i--) {
      const b = s.orbs[i];
      move(s, b, dist * (b.speed ?? 1));
      if (b.y > h) s.orbs.splice(i, 1);
    }
    if (c.collide) collide(s.orbs);
    s.falls = s.falls.filter((f) => {
      f.y += w / 330;
      if (s.magnet > s.clock) f.x += (s.paddle - f.x) * 0.12;
      const b =
        c.activation === "Colisão"
          ? s.orbs.find((b) => Math.hypot(b.x - f.x, b.y - f.y) < 1)
          : null;
      if (
        b ||
        (c.activation === "Captura" &&
          Math.abs(f.y - h + 3) < 1 &&
          Math.abs(s.paddle - f.x) < s.span / 2)
      ) {
        activate(s, f.k, b);
        return false;
      }
      return f.y < h;
    });
    if (!s.orbs.length && c.respawn && !s.done) {
      if(c.entryChallenge) {
        const e=s.entrances[s.serial%s.entrances.length];
        const delta=(e.x-s.paddle);
        s.paddle+=Math.max(-w/30,Math.min(w/30,delta));
        launch(s);
      }else launch(s);
    }
    // Stagnation recovery uses a physical serve from the paddle, never a brick edit.
    if (
      (!c.entryChallenge || s.firstEntry!==null) &&
      s.clock - s.last > 240 &&
      c.auto !== "Natural" &&
      c.respawn &&
      s.orbs.length < c.limit
    ) {
      launch(s);
      s.last = s.clock;
    }
    s.fx = s.fx.filter((f) => s.clock - f[1] < 12);
  }
  function step(s) {
    const c = s.config.core,
      end = c.frames
        ? Math.floor((s.tick * c.frames) / c.output)
        : Math.floor(s.tick * c.rate);
    while (!s.done && s.clock < end) frame(s);
  }
  const api = {
    id: "core",
    title: "Core Break",
    metric: "Blocos",
    rule: "Destrua todos os blocos",
    complexity: "Blocos",
    variation: "Abertura",
    create,
    step,
    contact,
    updateObstacles,
    collide,
    score: (s) => s.totalCuts,
    label: (s) => String(s.total - s.totalCuts),
    max: (s) => s.total,
  };
  if (node) module.exports = api;
  else root.KineticaCore = api;
})(globalThis);
