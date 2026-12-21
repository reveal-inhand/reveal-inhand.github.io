(() => {
  "use strict";
  const byId = (id) => document.getElementById(id);
  const canvas = byId("scene"),
    g = canvas.getContext("2d"),
    focus = byId("focus"),
    rail = document.querySelector(".rail");
  const stops = Array.from(document.querySelectorAll(".stops button")),
    anchors = stops.map((b) => Number(b.dataset.frame));
  const slider = byId("scrub"),
    playButton = byId("running"),
    quiet = matchMedia("(prefers-reduced-motion:reduce)");
  const last = Number(slider.max),
    fps = 60,
    hold = 780,
    fade = 320,
    duration = (last * 1000) / fps;
  const positions = window.dieProjection;
  let playing = !quiet.matches,
    visible = false,
    zh = false,
    detail = false;
  let clock = playing ? 0 : duration,
    frame = playing ? 0 : last,
    readout = -1,
    zoom = 0,
    prev = 0,
    raf = 0,
    revision = 0;
  const frames = new Map();
  // Keep the four selectable poses, plus a short rolling window of decoded frames.
  function load(i) {
    if (frames.has(i)) return frames.get(i);
    const img = new Image();
    frames.set(i, img);
    img.decoding = "async";
    const ready = () => {
      img.ready = true;
      if (i === frame || (i === 0 && clock >= duration)) sync();
    };
    img.onload = () => (img.decode ? img.decode().then(ready, ready) : ready());
    img.onerror = () => {
      img.failed = true;
      if (frame === i) sync();
    };
    img.src = "die/" + i + ".webp?v=walnut6";
    return img;
  }
  function buffer() {
    load(frame);
    if (playing && visible) for (let j = 1; j <= 10; j++) load((frame + j) % (last + 1));
    if (frames.size > 19)
      for (const i of frames.keys()) {
        if (anchors.includes(i)) continue;
        const gap = (i - frame + last + 1) % (last + 1);
        if (gap > 11 && gap < last - 1) frames.delete(i);
      }
  }
  const captions = [
    [0, "Four dots up. Look for six.", "现在是四点，寻找六点。"],
    [39, "Turn to the next face.", "翻到下一面。"],
    [85, "One dot up. Keep turning.", "现在是一点，继续翻。"],
    [133, "Shift the grip and turn.", "调整指位，继续翻转。"],
    [178, "Three dots up. One more turn.", "三点朝上，再翻一次。"],
    [236, "Roll the six into view.", "把六点转到上面。"],
    [277, "Six dots up. Hold the pose.", "六点朝上，保持不动。"],
  ];
  function update() {
    if (readout === frame) return;
    readout = frame;
    const p = frame / last,
      elapsed = (frame / fps).toFixed(2);
    const current = anchors.reduce(
      (v, k, i) => (Math.abs(frame - k) < Math.abs(frame - anchors[v]) ? i : v),
      0,
    );
    for (const [j, b] of stops.entries()) {
      if (j === current) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
      b.classList.toggle("past", anchors[j] <= frame);
    }
    byId("elapsed").textContent = elapsed;
    slider.value = frame;
    rail.style.setProperty("--ratio", p * 100 + "%");
    byId("arc").setAttribute("stroke-dasharray", p + " 1");
    byId("needle").setAttribute("transform", "rotate(" + p * 360 + " 300 300)");
    const message = captions.filter((c) => c[0] <= frame).at(-1)[zh ? 2 : 1];
    const status = byId("status");
    if (status.textContent !== message) status.textContent = message;
    status.parentElement.classList.toggle("done", frame >= 277);
    slider.setAttribute("aria-valuetext", elapsed + " seconds. " + message);
    buffer();
  }
  function smooth(x) {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
  }
  function drawPose(i, alpha) {
    if (!alpha) return;
    const img = load(i);
    const [x, y] = positions[i],
      k = smooth(zoom),
      magnification = 1.37,
      scale = 1 + (magnification - 1) * k;
    // The detail view tracks the die center projected by the Blender camera.
    g.globalAlpha = alpha;
    g.drawImage(
      img,
      canvas.width * (0.45 - x * magnification) * k,
      canvas.height * (0.5 - y * magnification) * k,
      canvas.width * scale,
      canvas.height * scale,
    );
  }
  function draw() {
    if (!load(frame).ready) return;
    const alpha = clock > duration + hold && load(0).ready ? smooth((clock - duration - hold) / fade) : 0;
    g.clearRect(0, 0, canvas.width, canvas.height);
    drawPose(frame, 1 - alpha);
    if (alpha) {
      g.globalCompositeOperation = "lighter";
      drawPose(0, alpha);
      g.globalCompositeOperation = "source-over";
    }
    g.globalAlpha = 1;
  }
  const active = () => visible && !document.hidden && !byId("cinema").open;
  function sync() {
    revision++;
    if (active() && !raf) raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    raf = 0;
    if (!active()) {
      prev = 0;
      return;
    }
    const dt = prev ? Math.min(50, now - prev) : 0;
    prev = now;
    const oldZoom = zoom;
    zoom = quiet.matches
      ? Number(detail)
      : detail
        ? Math.min(1, zoom + dt / 420)
        : Math.max(0, zoom - dt / 420);
    if (playing) {
      const next = (clock + dt) % (duration + hold + fade),
        idx = Math.min(last, Math.round((next * fps) / 1000)),
        img = load(idx);
      if (img.ready || img.failed) {
        clock = next;
        if (!img.failed) frame = idx;
      }
    }
    if (revision || frame !== readout || zoom !== oldZoom || clock > duration + hold) {
      update();
      draw();
      revision = 0;
    }
    if (playing || zoom !== Number(detail)) raf = requestAnimationFrame(tick);
    else prev = 0;
  }
  function setPlay(value) {
    playing = value;
    if (value && frame === last) {
      clock = 0;
      frame = 0;
    }
    if (!value) clock = (frame * 1000) / fps;
    playButton.setAttribute(
      "aria-label",
      playing ? "Pause motion" : frame === last ? "Replay motion" : "Play motion",
    );
    playButton.querySelector("use").setAttribute("href", playing ? "#pause" : "#play");
    prev = 0;
    buffer();
    sync();
  }
  function seek(i) {
    frame = i;
    setPlay(false);
    update();
  }
  playButton.onclick = () => setPlay(!playing);
  slider.oninput = () => seek(+slider.value);
  stops.forEach((b, i) => (b.onclick = () => seek(anchors[i])));
  focus.onclick = () => {
    detail = !detail;
    focus.setAttribute("aria-pressed", String(detail));
    focus.setAttribute("aria-label", detail ? "Return to full hand" : "Zoom in on the die");
    focus.querySelector(".lens span").textContent = detail ? "Full hand" : "Close-up";
    sync();
  };
  byId("translate").onclick = () => {
    zh = !zh;
    const el = byId("translate");
    el.textContent = zh ? "EN" : "中文";
    el.lang = zh ? "en" : "zh-Hans";
    el.title = zh ? "Show English" : "Show Chinese translation";
    el.setAttribute("aria-label", el.title);
    byId("languageTitle").textContent = zh ? "语言指令 · 译文" : "Language instruction";
    byId("request").innerHTML = zh
      ? "“把<strong>六点</strong>转到上面。”"
      : "“Show me <strong>six dots</strong>.”";
    for (const id of ["request", "languageTitle", "status"]) byId(id).lang = zh ? "zh-Hans" : "en";
    readout = -1;
    update();
  };
  function wake() {
    prev = 0;
    sync();
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) buffer();
    wake();
  }).observe(byId("top"));
  document.addEventListener("visibilitychange", wake);
  new MutationObserver(wake).observe(byId("cinema"), { attributes: true, attributeFilter: ["open"] });
  quiet.addEventListener("change", (e) => {
    if (e.matches) setPlay(false);
  });
  load(frame);
  anchors.forEach(load);
  update();
  setPlay(playing);
})();
(() => {
  const button = document.querySelector(".simulation"),
    panel = document.getElementById("aboutScene");
  function show(open) {
    panel.hidden = !open;
    button.setAttribute("aria-expanded", open);
    if (open) document.getElementById("explainClose").focus({ preventScroll: true });
  }
  button.onclick = () => show(panel.hidden);
  document.getElementById("explainClose").onclick = () => {
    show(false);
    button.focus({ preventScroll: true });
  };
  document.addEventListener("click", (e) => {
    if (!panel.hidden && !button.contains(e.target) && !panel.contains(e.target)) show(false);
  });
  document.addEventListener("keydown", (e) => {
    if (!panel.hidden && e.key === "Escape") {
      show(false);
      button.focus({ preventScroll: true });
    }
  });
})();
