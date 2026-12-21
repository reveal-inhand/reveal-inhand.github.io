"use strict";
const $ = (s) => document.querySelector(s);
const all = (s) => Array.from(document.querySelectorAll(s));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const nav = $("#nav");
function menu(open) {
  nav.classList.toggle("open", open);
  $("#menu").setAttribute("aria-expanded", String(open));
}
$("#menu").onclick = () => menu(!nav.classList.contains("open"));
document.addEventListener("click", (e) => {
  if (!e.target.closest("#menu")) menu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    menu(false);
    $("#menu").focus();
  }
});
const links = all("#links a");
function scrollState() {
  nav.classList.toggle("scrolled", scrollY > 38);
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
  const current = atEnd
    ? links.at(-1)
    : links.filter((a) => $(a.hash).getBoundingClientRect().top < innerHeight * 0.38).pop();
  links.forEach((a) => a.classList.toggle("active", current === a));
}
addEventListener("scroll", scrollState, { passive: true });
addEventListener("resize", scrollState);
scrollState();

// First frame of each new instruction in the 30 fps project recordings.
// Asterisks mark the words that distinguish one instruction from the next.
const objects = {
  duck: {
    name: "Duck",
    score: 15,
    duration: 12,
    lines: [
      [0, "Let the duck show its *belly.*", "让小黄鸭*露出腹部*。"],
      [179, "The duck’s *beak should point right.*", "*鸭嘴*朝向右侧。"],
    ],
  },
  cube: {
    name: "Letter cube",
    score: 18,
    duration: 12.6,
    lines: [
      [0, "Bring the *B* face into view.", "把字母 *B* 面翻出来。"],
      [186, "Switch the cube to *C*.", "切换到字母 *C* 面。"],
    ],
  },
  dice: {
    name: "Die",
    score: 18,
    duration: 4.933,
    lines: [[0, "Find the *four-dot* face.", "请找出骰子的*四点面*。"]],
  },
  ball: {
    name: "Marked ball",
    score: 19,
    duration: 26.067,
    lines: [
      [0, "Locate the blue *triangle*.", "找出球面上的蓝色*三角形*。"],
      [593, "Show the blue *circle*.", "让蓝色*圆形*出现在上方。"],
    ],
  },
};
const sample = $("#sample"),
  seek = $("#timeline"),
  dialog = $("#cinema");
let key = "duck",
  language = 1,
  displayed = -1,
  inView = false,
  wantsPlay = !reduced.matches;
const mark = (buttons, i) => buttons.forEach((b, n) => b.setAttribute("aria-pressed", String(i === n)));
const clock = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
function playback() {
  if (inView && wantsPlay && !document.hidden && !dialog.open) {
    sample.play().catch((error) => {
      if (error.name !== "AbortError") playerState();
    });
  } else sample.pause();
}
function playerState() {
  const label = sample.paused ? "Play" : "Pause";
  $("#player").setAttribute("aria-label", label + " trial");
  $("#player use").setAttribute("href", sample.paused ? "#play" : "#pause");
}
function progress() {
  const t = sample.currentTime;
  const lines = objects[key].lines;
  const i = lines.length === 2 && t >= lines[1][0] / 30 - 0.0001 ? 1 : 0;
  if (i !== displayed) {
    mark(all("#commands button"), i);
    displayed = i;
  }
  seek.value = t;
  $("#now").textContent = clock(t);
}
function commands() {
  const list = $("#commands");
  list.replaceChildren();
  list.lang = language === 1 ? "en" : "zh-Hans";
  objects[key].lines.forEach((line) => {
    const button = document.createElement("button");
    const text = document.createElement("span");
    text.innerHTML = line[language].replace(/\*([^*]+)\*/g, "<b>$1</b>");
    button.append(text);
    button.onclick = () => {
      sample.currentTime = line[0] / 30;
      if (!inView) sample.scrollIntoView({ block: "center" });
      wantsPlay = true;
      progress();
      playback();
    };
    list.append(button);
  });
  $("#translation").textContent =
    language === 1
      ? "Select a line to replay that part of the recording."
      : "中文为指令译文。点击任一句，回放对应的真机片段。";
  displayed = -1;
  progress();
}
function loadObject(id, userAction) {
  key = id;
  const obj = objects[key];
  mark(all("#objects button"), Object.keys(objects).indexOf(key));
  sample.poster = "media/" + id + ".jpg";
  sample.src = "media/" + id + ".mp4";
  sample.setAttribute("aria-label", "Physical Revo3 demonstration · " + obj.name);
  sample.load();
  seek.max = obj.duration;
  $("#duration").textContent = clock(obj.duration);
  $("#rate").textContent = obj.score * 5 + "%";
  $("#count").textContent = obj.name + " · " + obj.score + " of 20";
  commands();
  if (userAction) {
    wantsPlay = true;
    if (!inView) sample.scrollIntoView({ block: "center" });
  }
  playback();
}
Object.entries(objects).forEach(([id, obj]) => {
  const btn = document.createElement("button");
  btn.innerHTML = '<img src="media/' + id + '.jpg" alt=""><span>' + obj.name + "</span>";
  btn.onclick = () => loadObject(id, true);
  $("#objects").append(btn);
});
all("#lang button").forEach(
  (btn, i) =>
    (btn.onclick = () => {
      mark(all("#lang button"), i);
      language = i + 1;
      commands();
    }),
);
sample.onloadedmetadata = () => {
  seek.max = sample.duration;
  progress();
};
sample.ontimeupdate = progress;
sample.onplay = sample.onpause = playerState;
sample.onended = () => {
  wantsPlay = false;
  playerState();
};
seek.oninput = () => {
  sample.currentTime = Number(seek.value);
  progress();
};
sample.onclick = $("#player").onclick = () => {
  wantsPlay = sample.paused;
  if (sample.ended) sample.currentTime = 0;
  playback();
};
loadObject("duck", false);
new IntersectionObserver(
  (entries) => {
    inView = entries[0].intersectionRatio >= 0.45;
    playback();
  },
  { threshold: 0.45 },
).observe(sample);
document.addEventListener("visibilitychange", playback);

// All tables report completion, not pose recall. Preserve the precision of the paper.
const systemNames = ["Object", "Rule VLM", "Fine-tuned", "Fine-tuned + ctrl.", "REVEAL"];
const studies = [
  {
    title: "87.5% on the real hand",
    text: "REVEAL completed 70 of 80 trials across four objects, 20 trials each. Success requires an autonomous stop within 15° of the requested orientation without dropping the object. The strongest baseline completed 53 trials.",
    cols: systemNames,
    page: 8,
    ref: "Table 5",
    rows: [
      ["Duck", 30, 55, 50, 75],
      ["Letter cube", 45, 75, 70, 90],
      ["Die", 40, 70, 70, 90],
      ["Ball", 45, 65, 60, 95],
      ["Total", 40, 66.25, 62.5, 87.5],
    ],
  },
  {
    title: "Six objects in simulation",
    text: "We changed which mark each motor skill presents, keeping the six reference orientations fixed. Each object contributes equally to the mean. Three service failures were excluded across all methods, leaving 477 matched cases per system over both mappings.",
    cols: systemNames,
    page: 6,
    ref: "Figure 4",
    rows: [
      ["Cube", 57.5, 75, 72.5, 80],
      ["Die", 32.5, 57.5, 55, 70],
      ["Duck", 39.5, 36.8, 34.2, 65.8],
      ["Hedgehog", 43.6, 33.3, 25.6, 71.8],
      ["Ball", 52.5, 40, 40, 92.5],
      ["Milk carton", 32.5, 22.5, 15, 42.5],
      ["Mean", 43, 44.2, 40.4, 70.4],
    ],
    changed: [
      ["Cube", 57.5, 40, 47.5, 80],
      ["Die", 2.5, 0, 0, 65],
      ["Duck", 22.5, 5, 12.5, 60],
      ["Hedgehog", 25, 5, 2.5, 80],
      ["Ball", 37.5, 7.5, 0, 82.5],
      ["Milk carton", 7.5, 2.5, 2.5, 27.5],
      ["Mean", 25.4, 10, 10.8, 65.8],
    ],
  },
  {
    title: "Two languages, two ways to ask",
    text: "In simulation, we tested standard and reworded English and Chinese instructions without retraining for Chinese. REVEAL showed no statistically significant effect of language or wording in these tests. Each condition includes 52 to 60 matched trials.",
    cols: ["Object", "English", "English rewrite", "Chinese", "Chinese rewrite"],
    page: 6,
    ref: "Table 1",
    rows: [
      ["Cube", 75, 79.7, 84.2, 67.9],
      ["Duck", 68.3, 67.8, 68.3, 76.7],
      ["Hedgehog", 73.3, 76.7, 75, 76.7],
    ],
  },
];
function results(index) {
  const d = studies[index];
  mark(all("#studies button"), index);
  $("#result").innerHTML =
    '<div class="table-header"><h3>' +
    d.title +
    "</h3></div><p>" +
    d.text +
    '</p><table></table><a class="source" href="paper/REVEAL.pdf#page=' +
    d.page +
    '" target="_blank" rel="noopener">' +
    d.ref +
    " · Task completion ↗</a>";
  function table(changed) {
    const rows = changed ? d.changed : d.rows;
    const el = $("#result table");
    el.setAttribute(
      "aria-label",
      d.title +
        (d.changed ? (changed ? ", changed mapping" : ", original mapping") : "") +
        ", completion rates",
    );
    el.innerHTML =
      "<thead><tr>" +
      d.cols
        .map(
          (c, i) =>
            '<th scope="col" class="' + (i === 4 && index !== 2 ? "highlight" : "") + '">' + c + "</th>",
        )
        .join("") +
      "</tr></thead><tbody>" +
      rows
        .map(
          ([name, ...vals]) =>
            '<tr class="' +
            (name === "Total" || name === "Mean" ? "summary" : "") +
            '"><th scope="row">' +
            name +
            "</th>" +
            vals
              .map(
                (v, i) =>
                  '<td class="' +
                  (index !== 2 && i === 3 ? "highlight" : "") +
                  '" style="--strength:' +
                  (0.06 + (0.34 * v) / 100) +
                  '">' +
                  v +
                  "%</td>",
              )
              .join("") +
            "</tr>",
        )
        .join("") +
      "</tbody>";
  }
  if (d.changed) {
    $(".table-header").insertAdjacentHTML(
      "beforeend",
      '<div class="toggle" role="group" aria-label="Mark mapping"><button aria-pressed="true">Original</button><button aria-pressed="false">Changed</button></div>',
    );
    const btns = all(".table-header button");
    btns.forEach(
      (b, i) =>
        (b.onclick = () => {
          mark(btns, i);
          table(i === 1);
        }),
    );
  }
  table(false);
}
all("#studies button").forEach((btn, i) => (btn.onclick = () => results(i)));
results(0);
all(".dots").forEach((el) => {
  el.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 40; i++)
    el.appendChild(document.createElement("i")).className = i < Number(el.dataset.n) ? "ok" : "";
});

// The simulation reel is a single continuous film. Cue points use seconds from its cut.
const sim = $("#simulationFilm"),
  simSeek = $("#simSeek"),
  cues = all("#cues button");
const feature = $("#feature");
let simVisible = false,
  simWanted = !reduced.matches,
  simCue = -1;
function simPlayback() {
  if (simVisible && simWanted && !document.hidden && !dialog.open) {
    sim.play().catch(() => syncSimPlayer());
  } else sim.pause();
}
function syncSimPlayer() {
  $("#simPlay").setAttribute("aria-label", sim.paused ? "Play simulation" : "Pause simulation");
  $("#simPlay use").setAttribute("href", sim.paused ? "#play" : "#pause");
}
function progressSim() {
  const t = sim.currentTime;
  simSeek.value = t;
  $("#simNow").textContent = clock(t);
  const active = t >= 20.3 ? -1 : cues.findLastIndex((btn) => t >= Number(btn.dataset.at) - 0.001);
  if (simCue !== active) {
    simCue = active;
    mark(cues, active);
  }
}
sim.onloadedmetadata = () => {
  simSeek.max = sim.duration;
  progressSim();
};
sim.ontimeupdate = sim.onseeked = progressSim;
sim.onplay = sim.onpause = syncSimPlayer;
sim.onended = () => {
  simWanted = false;
  syncSimPlayer();
};
sim.onclick = $("#simPlay").onclick = () => {
  simWanted = sim.paused;
  if (sim.ended) sim.currentTime = 0;
  simPlayback();
};
simSeek.oninput = () => {
  sim.currentTime = Number(simSeek.value);
  progressSim();
};
cues.forEach(
  (btn) =>
    (btn.onclick = () => {
      sim.currentTime = Number(btn.dataset.at);
      simWanted = true;
      if (!simVisible)
        sim.scrollIntoView({ block: "center", behavior: reduced.matches ? "instant" : "smooth" });
      progressSim();
      simPlayback();
    }),
);
all("#simLang button").forEach(
  (btn, i) =>
    (btn.onclick = () => {
      mark(all("#simLang button"), i);
      const lang = i ? "zh-Hans" : "en";
      $("#cues").lang = $("#simHint").lang = lang;
      for (const cue of cues) cue.querySelector("span").textContent = i ? cue.dataset.cn : cue.dataset.en;
      $("#simHint").textContent = i
        ? "中文为指令译文。点击任一句，跳到对应动作。"
        : "Select a line to jump to that turn.";
    }),
);
new IntersectionObserver(
  ([entry]) => {
    simVisible = entry.intersectionRatio >= 0.45;
    simPlayback();
  },
  { threshold: 0.45 },
).observe(sim);
document.addEventListener("visibilitychange", simPlayback);
$(".demos").addEventListener("click", () => {
  simWanted = true;
  if (sim.ended) sim.currentTime = 0;
  simPlayback();
});
$("#expand").onclick = () => {
  const t = sim.ended ? 0 : sim.currentTime;
  feature.src = sim.currentSrc || sim.src;
  feature.poster = sim.poster;
  feature.currentTime = t;
  dialog.showModal();
  simPlayback();
  playback();
  feature.play().catch(() => {});
};
$("#close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
dialog.onclose = () => {
  if (feature.readyState) {
    sim.currentTime = feature.currentTime;
    simWanted = !feature.paused && !feature.ended;
  }
  feature.pause();
  feature.removeAttribute("src");
  feature.load();
  progressSim();
  simPlayback();
  playback();
};
progressSim();
let resetCopy;
$("#copy").onclick = async function () {
  try {
    await navigator.clipboard.writeText($("#bib").innerText);
    this.textContent = "Copied ✓";
  } catch {
    const range = document.createRange();
    range.selectNodeContents($("#bib"));
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    this.textContent = document.execCommand("copy") ? "Copied ✓" : "Press Ctrl / ⌘ + C";
  }
  clearTimeout(resetCopy);
  resetCopy = setTimeout(() => (this.textContent = "Copy BibTeX"), 2200);
};
