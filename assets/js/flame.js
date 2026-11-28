/*
  Interactive ASCII flames for RafaX
  ------------------------------------------------------------
  Grid-based fire simulation ("doom fire" style), drawn with
  characters on a <canvas>. Colours come from the CSS variables --flame-1..6,
  so they follow the light/dark theme.

  Interaction:
    - the cursor is a torch: flames start wherever the mouse passes
    - moving the mouse sideways creates wind and the flames lean
    - click (or tap) releases a burst of sparks

  Every .flame-canvas on the page gets its own fire. Add data-size="small"
  for smaller characters (used by the band above the footer).
*/
(function () {
  "use strict";

  var canvases = document.querySelectorAll(".flame-canvas");
  Array.prototype.forEach.call(canvases, function (canvas) {
    if (canvas.getContext) createFire(canvas);
  });

  function createFire(canvas) {
  var hero = canvas.closest(".hero, .flame-band") || canvas.parentElement;
  var ctx = canvas.getContext("2d", { alpha: true });
  var small = canvas.getAttribute("data-size") === "small";

  var CHARS = " .,:;-~=+*x%#@";
  var SPARK_CHARS = ["'", ".", "*", "+", "x"];
  var STEP_MS = 1000 / 30;            // simulation at 30 steps/s
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var cols = 0, rows = 0, cw = 8, lh = 13, fontPx = 13, dpr = 1;
  var cssW = 0, cssH = 0;
  var heat = new Float32Array(0);
  var cool = new Float32Array(0);
  var palette = [];
  var sparks = [];
  var wind = 0, windTarget = 0;
  var t = 0;
  var running = false, visible = true, last = 0, acc = 0;

  var pointer = { x: 0, y: 0, inside: false, lastX: 0, lastT: 0, speed: 0 };

  /* ---------- theme ---------- */
  function readPalette() {
    var cs = getComputedStyle(document.documentElement);
    palette = [];
    for (var i = 1; i <= 6; i++) palette.push(cs.getPropertyValue("--flame-" + i).trim() || "#888");
  }

  /* ---------- size ---------- */
  function resize() {
    var r = hero.getBoundingClientRect();
    cssW = Math.max(1, Math.round(r.width));
    cssH = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fontPx = small ? (cssW < 640 ? 9 : 10) : (cssW < 640 ? 11 : 13);
    ctx.font = "500 " + fontPx + "px 'IBM Plex Mono', ui-monospace, Menlo, Consolas, monospace";
    ctx.textBaseline = "top";
    cw = ctx.measureText("M").width || fontPx * 0.6;
    lh = Math.round(fontPx * 1.02);

    var newCols = Math.ceil(cssW / cw) + 1;
    var newRows = Math.ceil(cssH / lh) + 1;
    if (newCols !== cols || newRows !== rows) {
      var old = heat, oc = cols, or = rows;
      cols = newCols; rows = newRows;
      heat = new Float32Array(cols * rows);
      // keep the existing fire aligned to the bottom when resizing
      if (old.length) {
        for (var y = 0; y < Math.min(rows, or); y++) {
          for (var x = 0; x < Math.min(cols, oc); x++) {
            heat[(rows - 1 - y) * cols + x] = old[(or - 1 - y) * oc + x];
          }
        }
      }
    }
  }

  /* ---------- simulation ---------- */
  function fuel(x) {
    // uneven, living base: two slow waves + noise
    var a = Math.sin(x * 0.115 + t * 1.6) * Math.sin(x * 0.043 - t * 0.7);
    var b = Math.sin(x * 0.31 - t * 2.3) * 0.25;
    return Math.min(1, Math.max(0, 0.78 + a * 0.2 + b * 0.12 + Math.random() * 0.12));
  }

  function step() {
    t += STEP_MS / 1000;

    // wind: follows mouse movement and slowly settles back, with a light ambient breeze
    windTarget *= 0.92;
    var ambient = Math.sin(t * 0.35) * 0.18;
    wind += (windTarget + ambient - wind) * 0.12;

    var decay = 1.0 / (rows * 0.5);
    var W = cols, H = rows, h = heat;

    // per-column cooling map: "hot" columns cool slowly and become tall tongues
    if (cool.length !== W) cool = new Float32Array(W);
    for (var cx = 0; cx < W; cx++) {
      var n = 0.5 + 0.5 * Math.sin(cx * 0.085 + t * 0.9) * Math.sin(cx * 0.031 - t * 0.43 + 1.3);
      n = Math.min(1, Math.max(0, n + Math.sin(cx * 0.21 + t * 1.7) * 0.12));
      var k = 1 - n;
      cool[cx] = decay * (0.55 + 1.25 * k * k);
    }

    // each cell pulls heat from the row below, with random sideways drift + wind
    for (var y = 0; y < H - 1; y++) {
      var row = y * W, below = (y + 1) * W;
      for (var x = 0; x < W; x++) {
        var r = Math.random();
        var sx = x + Math.round(r * 2.4 - 1.2 - wind);
        if (sx < 0) sx = 0; else if (sx >= W) sx = W - 1;
        var v = h[below + sx] - r * cool[sx] * 2;
        h[row + x] = v > 0 ? v : 0;
      }
    }

    var base = (H - 1) * W;
    for (var bx = 0; bx < W; bx++) h[base + bx] = fuel(bx);

    // torch: the cursor injects heat around it
    if (pointer.inside) {
      var R = 34 + Math.min(40, pointer.speed * 0.06);
      heatDisk(pointer.x, pointer.y, R, 1.0);
    }
    pointer.speed *= 0.85;

    // sparks
    for (var i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i];
      s.vx += wind * 0.06 + (Math.random() - 0.5) * 0.35;
      s.vy -= 0.06;
      s.vx *= 0.97; s.vy *= 0.985;
      s.x += s.vx; s.y += s.vy;
      s.life -= s.fade;
      if (s.life <= 0 || s.y < -20 || s.x < -20 || s.x > cssW + 20) sparks.splice(i, 1);
    }

    // spontaneous sparks rising from the hottest tips
    if (Math.random() < 0.35 && sparks.length < 160) {
      var rx = (Math.random() * W) | 0;
      for (var ry = 0; ry < H; ry++) {
        if (h[ry * W + rx] > 0.55) {
          spawnSpark(rx * cw, ry * lh, (Math.random() - 0.5) * 1.2, -1 - Math.random() * 1.5, 0.012 + Math.random() * 0.02);
          break;
        }
      }
    }
  }

  function heatDisk(px, py, R, power) {
    var cx = px / cw, cy = py / lh;
    var rx = R / cw, ry = R / lh;
    var x0 = Math.max(0, Math.floor(cx - rx)), x1 = Math.min(cols - 1, Math.ceil(cx + rx));
    var y0 = Math.max(0, Math.floor(cy - ry)), y1 = Math.min(rows - 1, Math.ceil(cy + ry));
    for (var y = y0; y <= y1; y++) {
      for (var x = x0; x <= x1; x++) {
        var dx = (x - cx) * cw, dy = (y - cy) * lh;
        var d = Math.sqrt(dx * dx + dy * dy) / R;
        if (d < 1) {
          var v = (1 - d) * power * (0.8 + Math.random() * 0.25);
          var k = y * cols + x;
          if (v > heat[k]) heat[k] = Math.min(1, v);
        }
      }
    }
  }

  function spawnSpark(x, y, vx, vy, fade) {
    sparks.push({ x: x, y: y, vx: vx, vy: vy, life: 1, fade: fade });
  }

  function burst(px, py) {
    heatDisk(px, py, 90, 1.15);
    var n = 46;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 1.5 + Math.random() * 5.5;
      spawnSpark(px, py, Math.cos(a) * sp, Math.sin(a) * sp - 2.2, 0.01 + Math.random() * 0.02);
    }
    windTarget += (Math.random() - 0.5) * 1.2;
  }

  /* ---------- drawing ---------- */
  var lines = [];
  function render() {
    ctx.clearRect(0, 0, cssW, cssH);
    var P = palette.length, nC = CHARS.length - 1;
    var W = cols, H = rows;
    var yOff = cssH - H * lh; // the fire's base touches the bottom of the hero

    // one string per row per colour band: few fillText calls
    for (var b = 0; b < P; b++) {
      ctx.fillStyle = palette[b];
      for (var y = 0; y < H; y++) {
        var row = y * W, any = false;
        lines.length = W;
        for (var x = 0; x < W; x++) {
          var v = heat[row + x];
          var bucket = v < 0.06 ? -1 : Math.min(P - 1, (v * P) | 0);
          if (bucket === b) {
            lines[x] = CHARS.charAt(Math.min(nC, 1 + ((v * nC) | 0)));
            any = true;
          } else lines[x] = " ";
        }
        if (any) ctx.fillText(lines.join(""), 0, y * lh + yOff);
      }
    }

    // sparks on top, in the hottest colour
    ctx.fillStyle = palette[P - 1];
    for (var i = 0; i < sparks.length; i++) {
      var s = sparks[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 1.4));
      var c = SPARK_CHARS[Math.min(SPARK_CHARS.length - 1, (s.life * SPARK_CHARS.length) | 0)];
      ctx.fillText(c, s.x, s.y + yOff);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- loop ---------- */
  function frame(now) {
    if (!running) return;
    if (!last) last = now;
    acc += Math.min(250, now - last);
    last = now;
    var stepped = false;
    while (acc >= STEP_MS) { step(); acc -= STEP_MS; stepped = true; }
    if (stepped) render();
    requestAnimationFrame(frame);
  }
  function start() {
    if (running || reduceMotion || !visible || document.hidden) return;
    running = true; last = 0; acc = 0;
    requestAnimationFrame(frame);
  }
  function stop() { running = false; }

  /* ---------- events ---------- */
  function localPos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top - (cssH - rows * lh) };
  }
  hero.addEventListener("pointermove", function (e) {
    var p = localPos(e);
    var now = performance.now();
    var dt = Math.max(8, now - (pointer.lastT || now - 16));
    var vx = (p.x - pointer.lastX) / dt * 16;          // px per frame
    if (pointer.inside) {
      windTarget = Math.max(-1.8, Math.min(1.8, windTarget + vx * 0.012));
      pointer.speed = Math.min(800, pointer.speed + Math.abs(vx) * 6);
    }
    pointer.x = p.x; pointer.y = p.y; pointer.lastX = p.x; pointer.lastT = now;
    pointer.inside = true;
    if (reduceMotion) { heatDisk(p.x, p.y, 34, 1); render(); }
  }, { passive: true });
  hero.addEventListener("pointerleave", function () { pointer.inside = false; });
  hero.addEventListener("pointerdown", function (e) {
    var p = localPos(e);
    pointer.x = p.x; pointer.y = p.y; pointer.lastX = p.x;
    if (e.pointerType !== "mouse") pointer.inside = true;
    burst(p.x, p.y);
    if (reduceMotion) { for (var i = 0; i < 6; i++) step(); render(); }
  });
  hero.addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") pointer.inside = false; });
  hero.addEventListener("pointercancel", function () { pointer.inside = false; });

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      visible ? start() : stop();
    });
    io.observe(hero);
  }
  document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { resize(); render(); }, 120);
  });

  document.addEventListener("rafax:themechange", function () { readPalette(); render(); });

  /* ---------- start ---------- */
  function init() {
    readPalette();
    resize();
    for (var i = 0; i < rows * 2; i++) step();   // start already lit
    render();
    start();
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { resize(); render(); });
  }
  init();
  }
})();
