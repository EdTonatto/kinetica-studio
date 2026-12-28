const CoreUI = (() => {
  const A = CoreArena,
    el = (id) => document.getElementById(id),
    panel = el("corePanel");
  let c = structuredClone(A.defaults),
    page = 0,
    history = [],
    redo = [],
    selection = -1,
    drag,
    tool = "Parede",
    dirty = true;
  const dialog = document.createElement("dialog");
  document.body.append(dialog);
  dialog.id = "coreEdit";
  dialog.innerHTML =
    '<button id="cbClose">Concluir edição</button> <select id="cbTool"></select><canvas width="640" height="640"></canvas><div id="cbActions"></div><small></small>';
  for (const t of [
    "Parede",
    "Corredor",
    "Entrada",
    "Contorno",
    "Mover",
    "Ponto",
    "Apagar",
  ])
    el("cbTool").add(new Option(t, t));
  el("cbTool").onchange = (e) => (tool = e.target.value);
  el("cbClose").onclick = () => dialog.close();
  const board = dialog.querySelector("canvas");
  function checkpoint() {
    history.push(structuredClone(c));
    if (history.length > 35) history.shift();
    redo = [];
  }
  function button(host, title, fn) {
    const b = document.createElement("button");
    b.textContent = title;
    b.onclick = () => {
      try {
        fn();
      } catch (e) {
        alert(e.message);
      }
    };
    host.append(b);
    return b;
  }
  function raster(draw) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const g = canvas.getContext("2d");
    draw(g);
    const pixels = g.getImageData(0, 0, 256, 256).data;
    if (c.shape === "Imagem")
      c.imageColors = Array.from({ length: 256 }, (_, y) =>
        Array.from({ length: 256 }, (_, x) => {
          const p = (y * 256 + x) * 4;
          return (
            (1 << 24) +
            (pixels[p] << 16) +
            (pixels[p + 1] << 8) +
            pixels[p + 2]
          )
            .toString(16)
            .slice(1);
        }).join(""),
      );
    else delete c.imageColors;
    c.mask = Array.from({ length: 256 }, (_, y) =>
      Array.from({ length: 256 }, (_, x) =>
        pixels[(256 * y + x) * 4 + 3] > 120 ? 1 : 0,
      ).join(""),
    );
  }
  function textMask() {
    raster((g) => {
      g.font = c.weight + " 180px " + c.font;
      g.letterSpacing = c.spacing + "px";
      const m = g.measureText(c.text),
        height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      g.translate(128, 128);
      g.rotate((c.angle * Math.PI) / 180);
      const scale = (c.scale * 2.5) / Math.max(1, m.width, height);
      g.scale(scale, scale);
      g.fillText(
        c.text,
        -m.width / 2,
        (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
      );
    });
  }
  const dropNames = ["W", "+3", "+10", "×2", "×3", "S", "P", "B", "M"];
  const hidden = new Set();
  function paint(g, a, c, x, y, side, editing = false) {
    const z = side / a.w;
    g.save();
    g.translate(x, y);
    g.scale(z, z);
    for (let i = 0; i < a.grid.length; i++) {
      const b = a.grid[i],
        row = Math.floor(i / a.w);
      if (!b && !a.bad.has(i)) continue;
      if (
        editing &&
        hidden.has(b > 0 ? "Blocos" : b === -1 ? "Borda" : "Paredes")
      )
        continue;
      g.fillStyle = a.bad.has(i)
        ? "#ff254a"
        : b < 0
          ? "#c1d3e6"
          : c.palette === "Imagem" && c.imageColors
            ? "#" +
              c.imageColors[
                Math.max(0, Math.min(255, Math.floor(((row - 3) * 256) / a.n)))
              ].slice(
                6 * Math.floor((((i % a.w) - 3) * 256) / a.n),
                6 * Math.floor((((i % a.w) - 3) * 256) / a.n) + 6,
              )
            : c.palette === "Sólida"
              ? c.color
              : c.palette === "Aleatória"
                ? "hsl(" +
                  (Kinetica.hash(A.seed(c, "color") + i) % 360) +
                  " 74% 70%)"
                : "hsl(" +
                  ((15 +
                    (row * 28) / a.w +
                    (Kinetica.hash(A.seed(c, "color")) % 360)) %
                    360) +
                  " 85% 69%)";
      g.fillRect(i % a.w, row, b < 0 ? 1.02 : 0.89, b < 0 ? 1.02 : 0.89);
    }
    g.restore();
  }
  function preview() {
    const hint = el("cbHint");
    try {
      const a = A.build(A.options(c));
      for (const cv of [board, el("cbMini")]) {
        const g = cv.getContext("2d");
        g.fillStyle = "#08111b";
        g.fillRect(0, 0, 640, 640);
        if(cv!==board && c.entryChallenge) {
          const z=620/Math.max(a.w,a.h);
          paint(g,a,c,(640-z*a.w)/2,10,a.w*z);
          const state={...a,config:{core:c},clock:0,orbs:[],obstacles:new Set()};
          KineticaCore.updateObstacles(state);
          g.fillStyle="#f6bd62";
          for(const i of state.obstacles)g.fillRect((640-z*a.w)/2+(i%a.w)*z,10+Math.floor(i/a.w)*z,z,z);
          continue;
        }
        paint(
          g,
          a,
          c,
          -1920 / a.n,
          -1920 / a.n,
          (640 * a.w) / a.n,
          cv === board,
        );
        for (const p of a.gates) {
          g.fillStyle = "#65efb6";
          g.fillRect(
            (((p % a.w) - 4) * 640) / a.n,
            ((Math.floor(p / a.w) - 3) * 640) / a.n,
            1920 / a.n,
            4,
          );
        }
        if (cv === board)
          for (const [x, y] of c.objects[selection]?.points || []) {
            g.fillStyle = "#55c9ff";
            g.fillRect(x * 640 - 3, y * 640 - 3, 6, 6);
          }
      }
      hint.textContent = a.valid
        ? a.total +
          " blocos · " +
          a.gates.length +
          " entrada(s) · acesso validado"
        : "Obstrução ou entrada inválida · " +
          a.bad.size +
          " células em vermelho";
      hint.style.color = a.valid ? "#65efb6" : "#ff7373";
    } catch (e) {
      hint.textContent = e.message;
    }
    dialog.querySelector("small").textContent = hint.textContent;
  }
  function refresh() {
    dirty = true;
    delete c.frames;
    delete c.output;
    show();
  }
  const layer = document.createElement("select");
  for (const name of ["Todas as camadas", "Parede", "Corredor", "Entrada"])
    layer.add(new Option(name, name));
  el("cbActions").append(layer);
  for (const name of ["Borda", "Paredes", "Blocos"]) {
    const label = document.createElement("label"),
      box = document.createElement("input");
    box.type = "checkbox";
    box.checked = true;
    box.onchange = () => {
      if (box.checked) hidden.delete(name);
      else hidden.add(name);
      preview();
    };
    label.append(box, name);
    el("cbActions").append(label);
  }
  function action(title, fn) {
    button(el("cbActions"), title, () => {
      fn();
      refresh();
    });
  }
  action("Desfazer", () => {
    if (history.length) {
      redo.push(c);
      c = history.pop();
    }
  });
  action("Refazer", () => {
    if (redo.length) {
      history.push(c);
      c = redo.pop();
    }
  });
  action("Editar gerados", () => {
    checkpoint();
    c.objects.push(...A.structures(c));
    c.walls = c.branches = 0;
  });
  action("Duplicar", () => {
    if (c.objects[selection]) {
      checkpoint();
      c.objects.push(structuredClone(c.objects[selection]));
      selection = c.objects.length - 1;
    }
  });
  for (const [title, a, z] of [
    ["Girar", 0.26, 1],
    ["Maior", 0, 1.1],
    ["Menor", 0, 0.9],
  ])
    action(title, () => {
      const obj = c.objects[selection];
      if (!obj) return;
      checkpoint();
      const [u, v] = obj.points[0];
      obj.points = obj.points.map(([x, y]) => [
        u + z * ((x - u) * Math.cos(a) - (y - v) * Math.sin(a)),
        v + z * ((y - v) * Math.cos(a) + (x - u) * Math.sin(a)),
      ]);
    });
  action("Dividir traço", () => {
    const obj = c.objects[selection];
    if (!obj || obj.points.length < 2) return;
    checkpoint();
    const mid = Math.floor(obj.points.length / 2);
    const a = obj.points[mid - 1],
      b = obj.points[mid];
    c.objects.splice(
      selection,
      1,
      {
        kind: obj.kind,
        points: [
          ...obj.points.slice(0, mid),
          a.map((v, j) => v * 0.65 + b[j] * 0.35),
        ],
      },
      {
        kind: obj.kind,
        points: [
          b.map((v, j) => v * 0.65 + a[j] * 0.35),
          ...obj.points.slice(mid),
        ],
      },
    );
  });
  action("Limpar desenhos", () => {
    checkpoint();
    c.objects = [];
    selection = -1;
  });
  function point(e) {
    const r = board.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(
      (v) => Math.max(0, Math.min(1, v)),
    );
  }
  board.onpointerdown = (e) => {
    checkpoint();
    board.setPointerCapture(e.pointerId);
    const p = point(e);
    drag = { p, path: [p] };
    if (["Mover", "Ponto", "Apagar"].includes(tool)) {
      let d = Infinity;
      selection = -1;
      c.objects.forEach((o, i) =>
        o.points.forEach(([x, y], j) => {
          if (layer.selectedIndex && layer.value !== o.kind) return;
          const t = Math.hypot(x - p[0], y - p[1]);
          if (t < d) {
            selection = i;
            drag.j = j;
            d = t;
          }
        }),
      );
      if (tool === "Apagar" && selection >= 0) {
        c.objects.splice(selection, 1);
        selection = -1;
      }
    }
  };
  board.onpointermove = (e) => {
    if (!drag) return;
    const p = point(e),
      obj = c.objects[selection];
    if (obj && tool === "Mover")
      obj.points = obj.points.map((q) => q.map((v, j) => v + p[j] - drag.p[j]));
    if (obj && tool === "Ponto") obj.points[drag.j] = p;
    if (tool === "Mover" || tool === "Ponto") preview();
    const g = board.getContext("2d");
    g.strokeStyle = "#67ddff";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(...drag.p.map((v) => v * 640));
    g.lineTo(...p.map((v) => v * 640));
    g.stroke();
    drag.path.push(p);
    drag.p = p;
  };
  board.onpointercancel = () => {
    drag = null;
  };
  board.onpointerup = (e) => {
    if (!drag) return;
    if (tool === "Contorno") {
      c.shape = "Livre";
      raster((g) => {
        g.beginPath();
        for (const [x, y] of drag.path) g.lineTo(x * 256, y * 256);
        g.closePath();
        g.fill();
      });
    } else if (["Parede", "Corredor", "Entrada"].includes(tool)) {
      c.objects.push({
        kind: tool,
        points:
          tool === "Entrada"
            ? [drag.p]
            : e.shiftKey
              ? [drag.path[0], drag.p]
              : drag.path,
      });
      selection = c.objects.length - 1;
    }
    drag = null;
    refresh();
  };
  const names = [
    "Arena",
    "Estruturas",
    "Blocos",
    "Power-ups",
    "AutoPlay",
    "Visual e áudio",
    "Exportação",
  ];
  function show() {
    panel.replaceChildren();
    const nav = document.createElement("select");
    names.forEach((t, i) => nav.add(new Option(i + 1 + " / 7 · " + t, i)));
    nav.value = page;
    nav.onchange = () => {
      page = +nav.value;
      show();
    };
    panel.append(nav);
    panel.insertAdjacentHTML(
      "beforeend",
      '<canvas id="cbMini" width="640" height="640"></canvas><small id="cbHint"></small>',
    );
    button(panel, "Editar desenho", () => {
      dialog.showModal();
      preview();
    });
    function field(k, name, opts, lo, hi, obj = c) {
      const label = document.createElement("label");
      label.textContent = name;
      const input = document.createElement(
        Array.isArray(opts) ? "select" : "input",
      );
      if (Array.isArray(opts))
        for (const v of opts) input.add(new Option(v, v));
      else input.type = opts || "number";
      if (lo != null) {
        input.min = lo;
        input.max = hi;
        input.step = k === "entryWidth" ? 0.1 : k === "rate" || obj === c.drops ? 0.01 : 1;
      }
      if (input.type === "checkbox") input.checked = obj[k];
      else input.value = obj[k] ?? "";
      input.onchange = () => {
        checkpoint();
        if (obj === c.locks && input.checked) c[k + "Seed"] = A.seed(c, k);
        obj[k] =
          input.type === "checkbox"
            ? input.checked
            : input.type === "number"
              ? Math.max(lo, Math.min(hi, +input.value))
              : input.value;
        if (
          c.shape === "Texto" &&
          [
            "text",
            "font",
            "spacing",
            "weight",
            "angle",
            "scale",
            "shape",
          ].includes(k)
        )
          textMask();
        refresh();
      };
      label.append(input);
      panel.append(label);
    }
    if (page === 0) {
      field("shape", "Formato", [
        "Círculo",
        "Quadrado",
        "Triângulo",
        "Hexágono",
        "Retângulo",
        "Pentágono",
        "Octógono",
        "Losango",
        "Cruz",
        "Irregular",
        "Vertical (9:16)",
        "Procedural",
        "Aleatório",
        "Estrela",
        "Espiral",
        "Coração",
        "Orgânica",
        "Texto",
        "Livre",
        "Imagem",
      ]);
      if (c.shape === "Texto") {
        field("text", "Texto", "text");
        field("font", "Fonte", ["Arial", "Georgia", "monospace", "Impact"]);
        field("weight", "Peso", null, 100, 900);
        field("angle", "Rotação", null, -180, 180);
        field("spacing", "Espaçamento", null, 0, 100);
        field("scale", "Escala %", null, 30, 100);
      }
      field("entries", "Entradas inferiores", null, 1, 10);
      field("entryChallenge", "Entry Challenge", "checkbox");
      if(c.entryChallenge){
        field("entryType","Formato da entrada",["Estreita","Longa","Curva","Zigue-zague","Deslocada"]);
        field("entryWidth","Largura (× diâmetro)",null,1.2,6);
        field("entryGate","Portão deslizante","checkbox");
        field("entryRing","Anel móvel na entrada","checkbox");
        field("entryBarriers","Barreiras móveis","checkbox");
        field("entryStatic","Defletores fixos","checkbox");
        panel.append("A largura é arredondada à grade física.");
        field("entrySeed","Seed da entrada","text");
      }
      const file = document.createElement("input");
      file.type = "file";
      file.accept = "image/png,image/svg+xml,application/json";
      panel.append(file);
      file.onchange = async () => {
        try {
          const f = file.files[0];
          if (!f) return;
          if (f.name.endsWith(".json")) {
            const data = A.options(JSON.parse(await f.text()));
            A.build(data);
            checkpoint();
            c = data;
          } else {
            const img = new Image();
            img.src = URL.createObjectURL(f);
            await img.decode();
            checkpoint();
            c.shape = "Imagem";
            raster((g) => g.drawImage(img, 0, 0, 256, 256));
            URL.revokeObjectURL(img.src);
          }
          refresh();
        } catch (e) {
          alert(e.message);
        }
      };
      panel.append("PNG/SVG com fundo transparente ou projeto JSON");
      field("master", "Seed global", "text");
      const details = document.createElement("details");
      details.innerHTML = "<summary>Seeds independentes</summary>";
      panel.append(details);
      for (const k of A.keys) {
        field(k + "Seed", k, "text");
        field(k, "Fixar " + k, "checkbox", 0, 0, c.locks);
        details.append(
          panel.children[panel.children.length - 2],
          panel.lastChild,
        );
      }
      button(panel, "Sortear seeds livres", () => {
        checkpoint();
        for (const k of A.keys)
          if (!c.locks[k])
            c[k + "Seed"] = crypto
              .getRandomValues(new Uint32Array(1))[0]
              .toString(36);
        refresh();
      });
    }
    if (page === 1) {
      panel.append(
        "Use Shift para retas. Para alterar uma seed isolada, abra Arena → Seeds independentes.",
      );
      field("walls", "Paredes", null, 0, 40);
      field("wallStyle", "Traçado", ["Retas", "Curvas", "Mistas"]);
      field("thickness", "Espessura", null, 1, 4);
      field("branches", "Ramos (0 desliga)", null, 0, 15);
      field("layout", "Rede", [
        "Árvore",
        "Ortogonal",
        "Curvo",
        "Radial",
        "Labirinto",
      ]);
      field("width", "Largura", null, 1, 15);
      field("depth", "Profundidade %", null, 20, 95);
      field("material", "Corredor", ["Protegido", "Aberto", "Híbrido"]);
      button(panel, "Buscar estrutura acessível", () => {
        for (let i = 1; i <= 100; i++) {
          const trial = structuredClone(c);
          for (const k of ["wall", "maze", "corridor"])
            if (!trial.locks[k]) trial[k + "Seed"] = A.seed(c, k) + "-" + i;
          if (A.build(trial).valid) {
            checkpoint();
            c = trial;
            refresh();
            return;
          }
        }
        alert("Revise as paredes e entradas manuais");
      });
    }
    if (page === 2) {
      field("goal", "Blocos (aprox.)", null, 50, 10000);
      field("hp", "Resistência", null, 1, 10);
      field("palette", "Paleta", [
        "Gradiente",
        "Sólida",
        "Aleatória",
        ...(c.imageColors ? ["Imagem"] : []),
      ]);
      field("color", "Cor sólida", "color");
    }
    if (page === 3) {
      field("activation", "Ativação", ["Captura", "Instantâneo", "Colisão"]);
      [
        "Plataforma",
        "+3",
        "+10",
        "×2",
        "×3",
        "Velocidade",
        "Perfuração",
        "Bomba",
        "Ímã",
      ].forEach((t, i) => field(i, t + " %", null, 0, 100, c.drops));
    }
    if (page === 4) {
      field("auto", "Estratégia", ["Natural", "Adaptive", "Cinematic"]);
      if(c.entryChallenge){
        field("entryDifficulty","Dificuldade inicial %",null,0,100);
        field("entryMin","Primeira entrada mínima (s)",null,0,25);
        field("entryMax","Primeira entrada máxima (s)",null,0,25);
        field("entryAssist","Assistência progressiva","checkbox");
      }
      for (const [k, t] of [
        ["min", "Mínimo (s)"],
        ["target", "Preferido (s)"],
        ["max", "Máximo (s)"],
      ])
        field(k, t, null, 30, 100);
      field("tries", "Tentativas", null, 1, 200);
      field("rate", "Velocidade", null, 0.2, 3);
      field("precision", "Precisão %", null, 1, 100);
      field("initial", "Bolas iniciais", null, 1, 20);
      field("limit", "Limite", null, 1, 2000);
      field("collide", "Colisão entre bolas", "checkbox");
      field("respawn", "Relançar", "checkbox");
    }
    if (page === 5) {
      for (const [k, t] of [
        ["hud", "Contadores"],
        ["trails", "Rastros"],
        ["particles", "Partículas"],
        ["zoom", "Zoom suave"],
      ])
        field(k, t, "checkbox");
      panel.append("Use os controles globais de áudio do Studio.");
    }
    if (page === 6) {
      panel.append("Gere a partida e use Exportação no Studio.");
      button(panel, "Salvar preset JSON", () => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([JSON.stringify(c)]));
        a.download = "CoreBreak.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      });
    }
    panel.append(document.createElement("br"));
    if (page)
      button(panel, "Anterior", () => {
        page--;
        show();
      });
    if (page < 6)
      button(panel, "Próxima →", () => {
        page++;
        show();
      });
    button(panel, "Gerar partida", () => el("findSeeds").click());
    preview();
  }
  function render(g, w, h, s, theme, only) {
    const c = s.config.core,
      z = (c.entryChallenge?Math.min(w / s.w,h/(s.h+s.w*.32)):w/s.w) * (c.zoom ? 0.9 + (0.1 * s.totalCuts) / s.total : 0.97);
    g.save();
    g.fillStyle = theme.background;
    g.fillRect(0, 0, w, h);
    g.translate((w - z * s.w) / 2, (h - z * s.h) / 2);
    paint(g, s, c, 0, 0, z * s.w);
    g.scale(z, z);
    if(s.obstacles){
      g.fillStyle="#f6bd62";
      for(const i of s.obstacles)g.fillRect(i%s.w,Math.floor(i/s.w),1,1);
    }
    const label = (t, x, y, size, color) => {
      g.fillStyle =
        KineticaThemes.luminance(theme.background) > 145 && y < 0
          ? "#112233"
          : color;
      g.textAlign = "center";
      g.font = "bold " + size + "px system-ui";
      g.fillText(t, x, y);
    };
    for (const b of s.orbs) {
      if (c.trails) {
        g.strokeStyle = "#dcecff65";
        g.lineWidth = 0.38;
        g.beginPath();
        g.moveTo(b.x, b.y);
        g.lineTo(b.x - b.v * 1.4, b.y - b.u * 1.4);
        g.stroke();
      }
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(b.x, b.y, 0.32, 0, 7);
      g.fill();
    }
    if (c.particles)
      for (const [i, t] of s.fx) {
        const d = (s.clock - t) / 12;
        g.fillStyle = "#ffc690";
        g.fillRect(
          (i % s.w) + d,
          Math.floor(i / s.w) - d,
          0.4 * (1 - d),
          0.4 * (1 - d),
        );
      }
    if (!s.done)
      for (const f of s.falls) {
        g.fillStyle = "#113c40";
        g.fillRect(f.x - 2, f.y - 1.6, 4, 2.4);
        label(dropNames[f.k - 1], f.x, f.y, 1.7, "#80fdd2");
      }
    g.fillStyle = "#ffa267";
    g.fillRect(s.paddle - s.span / 2, s.h - 3, s.span, 0.7);
    if (s.done && !only) {
      g.fillStyle = "rgba(8,17,27,.85)";
      g.fillRect(s.w * 0.17, s.h / 2 - s.w * 0.063, s.w * 0.66, s.w * 0.102);
      label("CORE CLEARED", s.w / 2, s.h / 2, s.w * 0.048, "#75efcb");
    }
    if (c.hud && !only) {
      label("CORE BREAK", s.w / 2, -s.w * 0.16, s.w * 0.058, "#ecf5ff");
      label(
        s.total - s.totalCuts + " BLOCKS     /     " + s.orbs.length + " BALLS",
        s.w / 2,
        -s.w * 0.085,
        s.w * 0.031,
        "#90e6d7",
      );
      g.fillStyle = "#69dabc";
      g.fillRect(0, -s.w * 0.05, (s.w * s.totalCuts) / s.total, 0.25);
    }
    g.restore();
  }
  return {
    render,
    rasterizeText(v) {
      const previous=c;
      try { c=structuredClone(v);textMask();return structuredClone(c); }
      finally { c=previous; }
    },
    get: () => c,
    set(v) {
      c = structuredClone(v);
      show();
      dirty = false;
    },
    get dirty() {
      return dirty;
    },
  };
})();
