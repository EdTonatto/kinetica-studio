(function (root) {
  "use strict";
  const K = typeof module === "object" ? require("../engine") : root.Kinetica;
  const defaults = {
    shape: "Círculo",
    text: "A",
    font: "Arial",
    weight: 900,
    angle: 0,
    spacing: 0,
    scale: 95,
    goal: 3000,
    hp: 1,
    color: "#ed9978",
    palette: "Gradiente",
    walls: 0,
    wallStyle: "Mistas",
    thickness: 1,
    branches: 0,
    layout: "Árvore",
    width: 3,
    material: "Protegido",
    entries: 1,
    depth: 75,
    objects: [],
    locks: {},
    master: "Oddly",
    initial: 1,
    limit: 500,
    collide: false,
    activation: "Captura",
    drops: [2.5, 1.5, 0.5, 0.5, 0.15, 1, 0.25, 0.3, 0.3],
    auto: "Cinematic",
    precision: 90,
    tries: 50,
    min: 30,
    max: 100,
    target: 60,
    rate: 1,
    hud: true,
    trails: true,
    particles: true,
    zoom: false,
    respawn: true,
    entryChallenge: false,
    entryType: "Curva",
    entryDifficulty: 25,
    entryWidth: 2.5,
    entryMin: 4,
    entryMax: 10,
    entryAssist: true,
    entryGate: false,
    entryRing: false,
    entryBarriers: false,
    entryStatic: false,
  };
  const keys = [
    "arena",
    "wall",
    "corridor",
    "maze",
    "color",
    "power",
    "simulation",
    "entry",
  ];
  function options(input = {}) {
    const c = { ...defaults, ...input };
    if (!["Estreita", "Longa", "Curva", "Zigue-zague", "Deslocada"].includes(c.entryType) ||
        !Number.isFinite(c.entryWidth) || c.entryWidth < 1.2 || c.entryWidth > 6 ||
        !Number.isFinite(c.entryDifficulty) || c.entryDifficulty < 0 || c.entryDifficulty > 100 ||
        !Number.isFinite(c.entryMin) || !Number.isFinite(c.entryMax) ||
        c.entryMin < 0 || c.entryMax > 25 || c.entryMin > c.entryMax)
      throw Error("Confira a dificuldade e a janela de entrada");
    if (
      typeof c.master !== "string" ||
      !c.locks ||
      typeof c.locks !== "object" ||
      typeof c.text !== "string" ||
      c.text.length > 128 ||
      !Array.isArray(c.drops)
    )
      throw Error("Configuração inválida");
    if (
      c.mask &&
      (!Array.isArray(c.mask) ||
        c.mask.length !== 256 ||
        c.mask.some(
          (row) => typeof row !== "string" || !/^[01]{256}$/.test(row),
        ))
    )
      throw Error("Máscara inválida");
    if (
      c.imageColors &&
      (!Array.isArray(c.imageColors) ||
        c.imageColors.length !== 256 ||
        c.imageColors.some(
          (row) => typeof row !== "string" || !/^[0-9a-f]{1536}$/.test(row),
        ))
    )
      throw Error("Cores inválidas");
    for (const [key, low, high] of [
      ["thickness", 1, 5],
      ["branches", 0, 25],
      ["walls", 0, 50],
      ["depth", 1, 100],
      ["precision", 0, 100],
      ["hp", 1, 100],
      ["entries", 1, 10],
      ["goal", 50, 10000],
      ["limit", 1, 2000],
      ["initial", 1, 2000],
      ["tries", 1, 200],
      ["width", 1, 15],
      ["min", 30, 100],
      ["max", 30, 100],
    ]) {
      if (!Number.isInteger(c[key]) || c[key] < low || c[key] > high)
        throw Error("Parâmetro inválido: " + key);
    }
    if (
      (c.frames != null || c.output != null) &&
      (!Number.isInteger(c.frames) ||
        c.frames < 1 ||
        c.frames > 15000 ||
        !Number.isInteger(c.output) ||
        c.output < 1590 ||
        c.output > 5790)
    )
      throw Error("Duração de replay inválida");
    if (
      !Array.isArray(c.objects) ||
      !Array.isArray(c.drops) ||
      c.objects.some((o) => !Array.isArray(o.points) || o.points.length > 5000)
    )
      throw Error("Projeto inválido");
    for (const k in defaults)
      if (typeof defaults[k] === "number" && !Number.isFinite(c[k]))
        throw Error("Número inválido");
    if (
      c.goal < 50 ||
      c.goal > 10000 ||
      c.limit > 2000 ||
      c.initial < 1 ||
      c.initial > c.limit ||
      c.min < 30 ||
      c.max > 100 ||
      c.min > c.max ||
      c.width < 1 ||
      c.width > 15 ||
      c.hp < 1 ||
      c.entries < 1 ||
      c.entries > 10 ||
      c.rate < 0.1 ||
      c.rate > 10 ||
      c.tries < 1 ||
      c.tries > 200 ||
      c.objects.length > 500 ||
      c.drops.length !== 9 ||
      c.drops.some((x) => !Number.isFinite(x) || x < 0) ||
      c.drops.reduce((a, b) => a + b, 0) > 100.0001
    )
      throw Error("Confira limites, duração e probabilidades");
    return c;
  }
  function seed(c, k) {
    return c[k + "Seed"] || c.master + "/" + k;
  }
  const sharedShapes = {"Retângulo":"rectangle","Pentágono":"pentagon","Octógono":"octagon","Losango":"diamond","Cruz":"cross","Irregular":"irregular","Vertical (9:16)":"fullscreen","Procedural":"procedural","Aleatório":"random"};
  function inside(c, x, y, phase, geometry) {
    if (geometry) return K.G.contains(geometry,x,y);
    const r = Math.hypot(x, y),
      a = Math.atan2(y, x);
    switch (c.shape) {
      case "Quadrado":
        return true;
      case "Triângulo":
        return Math.abs(x) < (y + 1) / 2;
      case "Hexágono":
        return Math.abs(x) + 0.55 * Math.abs(y) < 1.05;
      case "Estrela":
        return r < 0.75 + 0.23 * Math.sin(5 * a);
      case "Coração":
        y = -y * 1.2 + 0.25;
        x *= 1.2;
        return (x * x + y * y - 1) ** 3 < x * x * y ** 3;
      case "Orgânica":
        return (
          r <
          0.8 + 0.12 * Math.sin(4 * a + phase) + 0.07 * Math.cos(7 * a - phase)
        );
      case "Espiral": {
        const t = (a + Math.PI) / 6.283;
        return (
          Math.min(
            Math.abs(r - 0.45 * t),
            Math.abs(r - 0.45 * (t + 1)),
            Math.hypot(x + 0.9, y),
            r,
          ) < 0.1
        );
      }
      case "Texto":
      case "Imagem":
      case "Livre":
        return !!c.mask?.[Math.floor((y + 1) * 128)]?.[
          Math.floor((x + 1) * 128)
        ]?.match(/1/);
      default:
        return r < 1;
    }
  }
  function structures(c) {
    const out = [],
      wall = K.random(seed(c, "wall")),
      cor = K.random(seed(c, "corridor")),
      maze = K.random(seed(c, "maze"));
    for (let i = 0; i < c.walls; i++) {
      const x = 0.25 + wall() * 0.5,
        y = 0.25 + wall() * 0.5,
        a = wall() * 6.28;
      out.push({
        kind: "Parede",
        points: Array.from({ length: 17 }, (_, j) => {
          let t = (j - 8) / 65,
            d =
              c.wallStyle === "Retas" || (c.wallStyle === "Mistas" && i % 2)
                ? 0
                : 3 * t * t;
          return [
            x + t * Math.cos(a) - d * Math.sin(a),
            y + t * Math.sin(a) + d * Math.cos(a),
          ];
        }),
      });
    }
    if (c.branches) {
      const top = 1 - c.depth / 100;
      out.push({
        kind: "Corredor",
        points: [
          [0.5, 1],
          [0.5, top],
        ],
      });
      for (let i = 0; i < c.branches; i++) {
        let y = 0.85 - ((0.85 - top) * (i + 1)) / (c.branches + 1),
          x = 0.5 + (i % 2 ? -1 : 1) * (0.13 + cor() * 0.16),
          p = [
            [0.5, y],
            [x, y - 0.09],
          ];
        if (c.layout === "Ortogonal")
          p = [
            [0.5, y],
            [x, y],
            [x, y - 0.1],
          ];
        if (c.layout === "Radial") {
          let a = (i * 6.283) / c.branches;
          p = [
            [0.5, 0.55],
            [0.5 + 0.32 * Math.cos(a), 0.55 + 0.32 * Math.sin(a)],
          ];
        }
        if (c.layout === "Labirinto") {
          p = [[0.5, y]];
          for (let j = 0; j < 4; j++) {
            x = 0.5 + (i % 2 ? -1 : 1) * (0.08 + j * 0.064);
            p.push([x, y]);
            y += (maze() - 0.5) * 0.2;
            p.push([x, y]);
          }
        }
        if (c.layout === "Curvo")
          p = Array.from({ length: 24 }, (_, j) => [
            0.5 + (x - 0.5) * Math.sin(j / 15),
            y - 0.13 * (1 - Math.cos(j / 15)),
          ]);
        out.push({ kind: "Corredor", points: p });
      }
    }
    return out;
  }
  // One lattice cell is a collider. The ball diameter is smaller than a cell.
  // Four-neighbour paths leave clearance even next to diagonal corners.
  function build(c) {
    const phase = K.random(seed(c, "arena"))() * 6.28, geometry = sharedShapes[c.shape] ? K.G.make(sharedShapes[c.shape],seed(c,"arena")) : null;
    let count = 0;
    for (let i = 0; i < 10000; i++)
      count += +inside(
        c,
        ((i % 100) - 49.5) / 50,
        (Math.floor(i / 100) - 49.5) / 50,
        phase, geometry,
      );
    if (!count) throw Error("Desenhe ou importe um contorno");
    const n = Math.min(210, Math.ceil(Math.sqrt((c.goal * 10000) / count)) + 4),
      w = n + 6,
      h = w + 10 + (c.entryChallenge ? Math.max(16, Math.round(w * .25)) : 0),
      size = w * h;
    const grid = new Int16Array(size),
      mask = new Uint8Array(size),
      bad = new Set(),
      gates = [],
      points = [],
      routes = new Set(),
      sides = new Set(),
      tips = [];
    for (let y = 3; y < 3 + n; y++)
      for (let x = 3; x < 3 + n; x++) {
        const i = y * w + x;
        if (inside(c, ((x - 2.5) * 2) / n - 1, ((y - 2.5) * 2) / n - 1, phase, geometry))
          mask[i] = 1;
      }
    // Detached accents/dots get a narrow vertical link to the glyph below.
    if (c.shape === "Texto") {
      const marked = new Set();
      for (let i = 0; i < size; i++)
        if (mask[i] && !marked.has(i)) {
          const q = [i];
          marked.add(i);
          for (const p of q)
            for (const d of [1, -1, w, -w])
              if (mask[p + d] && !marked.has(p + d)) {
                q.push(p + d);
                marked.add(p + d);
              }
          let best = Infinity,
            link;
          for (const p of q)
            if (!mask[p + w]) {
              let j = p + w;
              while (j < size && !mask[j]) j += w;
              if (j < size && !marked.has(j) && j - p < best) {
                best = j - p;
                link = p;
              }
            }
          if (link)
            for (let j = link; j <= link + best; j += w)
              for (let d = -2; d <= 2; d++) mask[j + d] = 1;
        }
    }
    const dirs = [1, -1, w, -w];
    for (let i = 0; i < size; i++)
      if (mask[i]) grid[i] = dirs.some((d) => !mask[i + d]) ? -1 : c.hp;
    const pos = ([x, y]) =>
      Math.min(n + 2, 3 + Math.floor(x * n)) +
      w * Math.min(n + 2, 3 + Math.floor(y * n));
    const objects = [...structures(c), ...c.objects];
    for (const o of objects) {
      if (
        !o.points.length ||
        o.points.some(
          (p) =>
            p.length !== 2 ||
            p.some((v) => !Number.isFinite(v) || v < 0 || v > 1),
        )
      )
        throw Error("Estrutura fora do desenho");
      if (o.kind === "Entrada") {
        points.push(o.points[0][0]);
        continue;
      }
      const path = o.points.map(pos),
        corr = o.kind === "Corredor",
        r = corr ? Math.floor(c.width / 2) : c.thickness - 1;
      if (corr) {
        tips.push(path[0], path.at(-1));
        if (o.points.length < 2 || new Set(path).size === 1) bad.add(path[0]);
      }
      for (let j = 0; j < path.length; j++) {
        const a = path[j],
          b = path[j + 1] ?? a,
          dx = (b % w) - (a % w),
          dy = Math.floor(b / w) - Math.floor(a / w),
          len = Math.max(1, Math.abs(dx), Math.abs(dy));
        for (let t = 0; t <= len; t++) {
          const p =
            a + Math.round((dx * t) / len) + w * Math.round((dy * t) / len);
          for (let v = -r - 1; v <= r + 1; v++)
            for (let u = -r - 1; u <= r + 1; u++) {
              const q = p + v * w + u;
              if (
                !mask[q] ||
                grid[q] === -1 ||
                Math.abs((q % w) - (p % w)) > r + 1
              )
                continue;
              if (Math.max(Math.abs(u), Math.abs(v)) <= r) {
                if (corr) routes.add(q);
                else grid[q] = -2;
              } else if (
                corr &&
                c.material !== "Aberto" &&
                (c.material !== "Híbrido" ||
                  (Math.floor(p / w) + (p % w)) % 16 < 10)
              )
                sides.add(q);
            }
        }
      }
    }
    for (const q of sides)
      if (
        !routes.has(q) &&
        !tips.some(
          (p) =>
            Math.max(
              Math.abs((p % w) - (q % w)),
              Math.abs(Math.floor(p / w) - Math.floor(q / w)),
            ) <=
            Math.floor(c.width / 2) + 1,
        )
      )
        grid[q] = -2;
    for (const q of routes)
      if (grid[q] === -2) bad.add(q);
      else grid[q] = 0;
    // Open from below, at a reachable exterior edge of each component.
    const seen = new Set();
    function flood(start, set, test) {
      const q = [start];
      set.add(start);
      for (const p of q)
        for (const d of dirs)
          if (!set.has(p + d) && test(p + d)) {
            set.add(p + d);
            q.push(p + d);
          }
      return q;
    }
    const components = [];
    for (let i = 0; i < size; i++)
      if (mask[i] && !seen.has(i))
        components.push(flood(i, seen, (p) => mask[p]));
    const cols = new Set();
    for (const comp of components) {
      const choices = comp.filter(
        (i) =>
          grid[i] === -1 &&
          !mask[i + w] &&
          grid[i - w] >= 0 &&
          !cols.has(i % w),
      );
      if (!choices.length) continue;
      const center = comp.reduce((a, i) => a + (i % w), 0) / comp.length;
      if (!c.objects.some((o) => o.kind === "Entrada"))
        points.push(
          ((choices.sort(
            (a, b) => Math.abs((a % w) - center) - Math.abs((b % w) - center),
          )[0] %
            w) -
            2.5) /
            n,
        );
      for (const i of comp) cols.add(i % w);
    }
    if (
      !c.objects.some((o) => o.kind === "Entrada") &&
      components.length === 1 &&
      (c.entries > 1 || !points.length)
    )
      points.splice(
        0,
        points.length,
        ...Array.from(
          { length: c.entries },
          (_, j) => 0.5 + 0.68 * ((j + 0.5) / c.entries - 0.5),
        ),
      );
    const entrances = [], entryRandom = K.random(seed(c, "entry"));
    if (c.entryChallenge && c.entryType === "Deslocada" &&
        components.length === 1 && points.length === 1 &&
        !c.objects.some(o => o.kind === "Entrada") && !c.branches) {
      const opts = components[0].filter(i => grid[i] === -1 && !mask[i+w] && grid[i-w] >= 0 &&
        Math.abs(i%w-w/2)>w*.14 && Math.abs(i%w-w/2)<w*.35);
      if (opts.length) points[0] = ((opts[Math.floor(entryRandom()*opts.length)]%w)-2.5)/n;
    }
    for (const f of points) {
      const x = pos([f, 0]) % w;
      let p = x + (w - 1) * w;
      while (p > w && !mask[p]) p -= w;
      if (p <= w || grid[p - w] < 0) {
        bad.add(p);
        continue;
      }
      gates.push(p);
      const width = c.entryChallenge ? Math.max(1, Math.round(c.entryWidth * .64)) : 3;
      const lo = -Math.floor((width-1)/2), hi = lo+width-1;
      for (let j = lo; j <= hi; j++)
        if (mask[p+j] && grid[p+j] === -1) grid[p+j] = 0;
      if (!c.entryChallenge) continue;
      const gx=p%w, gy=Math.floor(p/w), length=c.entryType==="Estreita"||c.entryType==="Deslocada"?0:
        Math.max(5,Math.min(Math.round(w*.17),h-gy-12));
      const sign=entryRandom()<.5?-1:1, path=new Set(), rim=new Set();
      let prev=gx, end=gx;
      for(let t=0;t<=length;t++){
        let offset=0;
        if(c.entryType==="Curva")offset=Math.round(sign*length*.11*Math.sin(t/Math.max(1,length)*Math.PI));
        if(c.entryType==="Zigue-zague")offset=Math.round(sign*length*.12*Math.sin(t/Math.max(1,length)*2*Math.PI));
        end=Math.max(2-lo,Math.min(w-3-hi,gx+offset));
        for(let xx=Math.min(prev,end)+lo;xx<=Math.max(prev,end)+hi;xx++){
          const i=(gy+t)*w+xx;
          path.add(i);
        }
        prev=end;
      }
      for(const i of path)for(const d of [-1,1,-w,w]){
        const j=i+d;
        if(!path.has(j)&&!mask[j]&&Math.floor(j/w)>gy&&Math.floor(j/w)<=gy+length)rim.add(j);
      }
      for(const i of rim) if(grid[i]===0)grid[i]=-2;
      for(const i of path) if(!mask[i]&&grid[i]<0)bad.add(i);
      entrances.push({gate:p,x:end+(lo+hi+1)/2,y:gy+length+1,width});
    }
    if(c.entryChallenge){
      if(c.entryStatic)for(const e of entrances){
        // Keep an open central approach and use two offset deflectors.
        for(const side of [-1,1])for(let j=0;j<4;j++){
          const x=Math.round(e.x+side*(e.width+3+j)),y=e.y+3+Math.floor(j/2);
          const p=y*w+x;
          if(x>0&&x<w-1&&y<h-5&&!mask[p]&&grid[p]===0)grid[p]=-2;
        }
      }
      // Exterior passages must be navigable from the paddle with all bricks solid.
      const outside=new Set();
      flood((h-4)*w+Math.floor(w/2),outside,i=>i>=0&&i<size&&
        i%w>0&&i%w<w-1&&grid[i]===0);
      for(const e of entrances)if(!outside.has(e.gate))bad.add(e.gate);
    }
    // Every carved passage must connect to an entry before any brick breaks.
    const open = new Set();
    for (const p of gates) flood(p, open, (i) => mask[i] && grid[i] === 0);
    for (const q of routes) if (!open.has(q)) bad.add(q);
    const reach = new Set();
    for (const p of gates) flood(p, reach, (i) => mask[i] && grid[i] >= 0);
    for (let i = 0; i < size; i++)
      if (mask[i] && grid[i] >= 0 && !reach.has(i)) bad.add(i);
    // A terminal must meet a brick face, an entrance or another branch.
    for (const p of tips) {
      if (!mask[p] || grid[p] === -1) {
        if (!gates.some((g) => Math.abs((g % w) - (p % w)) <= 1 && g <= p + w))
          bad.add(p);
        continue;
      }
      const reachTip = Math.floor(c.width / 2) + 1;
      const faces = dirs.map((d) => grid[p + reachTip * d]);
      if (
        grid[p] === -2 ||
        (!faces.some((v) => v > 0) && faces.filter((v) => v === 0).length < 2)
      )
        bad.add(p);
    }
    // The target sets grid density. Only the geometry may carve empty cells.
    let total = 0;
    for (const cell of grid) if (cell > 0) total++;
    return {
      grid,
      n,
      w,
      h,
      gates,
      entrances,
      bad,
      mask,
      total,
      valid: !!gates.length && total > 0 && !bad.size,
    };
  }
  const api = { options, build, structures, keys, seed, defaults };
  if (typeof module === "object") module.exports = api;
  else root.CoreArena = api;
})(globalThis);
