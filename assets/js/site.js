(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const PAUSE_PATH = "M4 2.5h3.4v13H4zM10.6 2.5H14v13h-3.4z";
  const PLAY_PATH = "M5 2.5v13l11-6.5z";
  const PAUSE_SM = "M3 2h2.8v10H3zM8.2 2H11v10H8.2z";
  const PLAY_SM = "M3 1.5v11l9.5-5.5z";

  /* 1. Scroll reveal */
  const rvs = $$(".rv");
  if ("IntersectionObserver" in window && !reduced) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      }
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });
    rvs.forEach((el) => io.observe(el));
  } else {
    rvs.forEach((el) => el.classList.add("in"));
  }

  /* 2. Explore dropdown menu */
  const exploreBtn = $("#exploreBtn");
  const exploreMenu = $("#exploreMenu");
  if (exploreBtn && exploreMenu) {
    const closeMenu = () => {
      exploreMenu.hidden = true;
      exploreBtn.setAttribute("aria-expanded", "false");
    };
    exploreBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = exploreMenu.hidden;
      exploreMenu.hidden = !open;
      exploreBtn.setAttribute("aria-expanded", String(open));
    });
    exploreMenu.addEventListener("click", (e) => {
      if (e.target.closest("a")) closeMenu();
    });
    document.addEventListener("click", (e) => {
      if (!exploreMenu.hidden && !e.target.closest(".explore")) closeMenu();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !exploreMenu.hidden) closeMenu();
    });
  }

  /* 3. Hero video with smooth loop seam & play/pause */
  const heroV = $("#heroV");
  const heroBtn = $("#heroBtn");
  if (heroV && heroBtn) {
    const icon = $("path", heroBtn);
    const setHeroBtn = (playing) => {
      icon.setAttribute("d", playing ? PAUSE_PATH : PLAY_PATH);
      heroBtn.setAttribute("aria-label", playing ? "Pause the video" : "Play the video");
    };
    heroV.addEventListener("timeupdate", () => {
      if (heroV.duration && heroV.currentTime > heroV.duration - 0.35) {
        heroV.classList.add("seam");
      } else {
        heroV.classList.remove("seam");
      }
    });
    if (!reduced) {
      heroV.play().then(() => setHeroBtn(true)).catch(() => setHeroBtn(false));
    } else {
      setHeroBtn(false);
    }
    heroBtn.addEventListener("click", () => {
      if (heroV.paused) {
        heroV.play().then(() => setHeroBtn(true)).catch(() => {});
      } else {
        heroV.pause();
        setHeroBtn(false);
      }
    });
  }

  /* 4. Highlights carousel with progress dots */
  const hlTrack = $("#hlTrack");
  const hlPager = $("#hlPager");
  const hlPlay = $("#hlPlay");
  const hlPlayIcon = $("#hlPlayIcon");
  if (hlTrack && hlPager && hlPlay && hlPlayIcon) {
    const cards = $$(".hcard", hlTrack);
    const videos = cards.map((card) => $("video", card));
    let idx = 0;
    let wantsPlayback = !reduced;
    let inView = false;

    const dots = cards.map((card, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "dot" + (i === 0 ? " on" : "");
      b.setAttribute("aria-current", String(i === idx));
      b.textContent = card.dataset.label;
      b.append(document.createElement("i"));
      b.addEventListener("click", () => goTo(i, true));
      hlPager.appendChild(b);
      return b;
    });

    const updatePlayButton = () => {
      hlPlayIcon.setAttribute("d", wantsPlayback ? PAUSE_PATH : PLAY_PATH);
      hlPlay.setAttribute("aria-label", wantsPlayback ? "Pause highlights" : "Play highlights");
    };

    const syncPlayback = () => {
      const video = videos[idx];
      if (!video) return;
      if (wantsPlayback && inView && !document.hidden) {
        video.play().catch((error) => {
          if (error.name !== "AbortError" && video === videos[idx] && inView && !document.hidden) {
            wantsPlayback = false;
            updatePlayButton();
          }
        });
      } else {
        video.pause();
      }
    };

    const goTo = (next, scrollToCard) => {
      if (next !== idx) {
        videos[idx].pause();
        idx = next;
        videos[idx].currentTime = 0;
        dots.forEach((dot, i) => {
          dot.classList.toggle("on", i === idx);
          dot.setAttribute("aria-current", String(i === idx));
          dot.style.setProperty("--p", i < idx ? "1" : "0");
        });
        syncPlayback();
      }
      if (scrollToCard) {
        hlTrack.scrollTo({ left: cards[idx].offsetLeft - cards[0].offsetLeft, behavior: reduced ? "auto" : "smooth" });
      }
    };

    videos.forEach((video, i) => {
      video.addEventListener("timeupdate", () => {
        if (i === idx && video.duration > 0) {
          dots[i].style.setProperty("--p", String(video.currentTime / video.duration));
        }
      });
      video.addEventListener("ended", () => {
        if (i === idx && wantsPlayback && inView && !document.hidden) {
          goTo((i + 1) % cards.length, true);
        }
      });
    });

    hlPlay.addEventListener("click", () => {
      wantsPlayback = !wantsPlayback;
      updatePlayButton();
      syncPlayback();
    });

    let scrollTimer = 0;
    hlTrack.addEventListener("scroll", () => {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        const base = cards[0].offsetLeft;
        let best = 0, bestD = Infinity;
        cards.forEach((c, i) => {
          const d = Math.abs((c.offsetLeft - base) - hlTrack.scrollLeft);
          if (d < bestD) { bestD = d; best = i; }
        });
        if (best !== idx) goTo(best, false);
      }, 120);
    }, { passive: true });

    const setInView = (visible) => {
      if (inView === visible) return;
      inView = visible;
      syncPlayback();
    };
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1];
        setInView(entry.intersectionRatio >= 0.25);
      }, { threshold: 0.25 });
      observer.observe(hlTrack);
    } else {
      const checkVisibility = () => {
        const rect = hlTrack.getBoundingClientRect();
        const visibleHeight = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
        setInView(visibleHeight >= rect.height * 0.25);
      };
      window.addEventListener("scroll", checkVisibility, { passive: true });
      window.addEventListener("resize", checkVisibility);
      checkVisibility();
    }
    document.addEventListener("visibilitychange", syncPlayback);
    updatePlayButton();
  }

  /* 5. Real-hand interactive viewer (4 objects + scrubber) */
  const chipsWrap = $("#chips");
  const vwDesc = $("#vwDesc");
  const scrub = $("#scrub");
  const scrubOut = $("#scrubOut");
  const scrubPlay = $("#scrubPlay");
  const scrubIcon = $("#scrubIcon");
  const rtrackFill = $("#rtrackFill");
  const stageRead = $("#stageRead");
  const stageTask = $("#stageTask");
  const stageVids = $$("#robotStage video");

  if (chipsWrap && stageVids.length) {
    const chips = $$(".chip", chipsWrap);
    let activeKey = "dice";
    let activeVid = stageVids[0];
    let seeking = false;

    const META = {
      dice: { name: "Die", task: "Turn the four-dot face up.", score: "18/20 (90%) vs. 14/20 fine-tuned" },
      cube: { name: "Letter cube", task: "Turn the B face up.", nextTask: "Turn the C face up.", switchAt: 186 / 30, score: "18/20 (90%) vs. 15/20 fine-tuned" },
      ball: { name: "Marked ball", task: "Turn the blue triangle up.", nextTask: "Turn the blue circle up.", switchAt: 593 / 30, score: "19/20 (95%) vs. 13/20 fine-tuned" },
      duck: { name: "Duck", task: "Turn the duck belly up.", nextTask: "Point the duck’s beak to the right.", switchAt: 179 / 30, score: "15/20 (75%) vs. 11/20 fine-tuned" }
    };

    const setPlayIcon = (isPlaying) => {
      scrubIcon.setAttribute("d", isPlaying ? PAUSE_SM : PLAY_SM);
      scrubPlay.setAttribute("aria-label", isPlaying ? "Pause clip" : "Play clip");
    };

    const updateReadout = () => {
      if (!activeVid) return;
      const dur = activeVid.duration || parseFloat(activeVid.dataset.dur || "10");
      const t = activeVid.currentTime || 0;
      const frac = dur > 0 ? Math.min(1, t / dur) : 0;
      if (!seeking) {
        scrub.max = dur.toFixed(2);
        scrub.value = t.toFixed(2);
      }
      rtrackFill.style.setProperty("--f", frac.toFixed(4));
      scrubOut.innerHTML = `<span class="so-m">${META[activeKey].name}</span> ${t.toFixed(1)} s / ${dur.toFixed(1)} s`;
      const demo = META[activeKey];
      const instruction = demo.nextTask && t >= demo.switchAt ? demo.nextTask : demo.task;
      if (stageTask.textContent !== instruction) stageTask.textContent = instruction;
    };

    const selectLayer = (key, autoplay = true) => {
      activeKey = key;
      stageRead.textContent = META[key].score;
      chips.forEach((c) => {
        const open = c.dataset.layer === key;
        c.toggleAttribute("data-open", open);
        $("button", c).setAttribute("aria-pressed", String(open));
        if (open && vwDesc) vwDesc.innerHTML = $("p", c).innerHTML;
      });
      stageVids.forEach((v) => {
        const isMatch = v.dataset.layer === key;
        v.classList.toggle("on", isMatch);
        v.setAttribute("aria-hidden", String(!isMatch));
        if (!isMatch) v.pause();
        else activeVid = v;
      });
      if (activeVid) {
        activeVid.currentTime = 0;
        updateReadout();
        if (autoplay && !reduced) {
          activeVid.play().then(() => setPlayIcon(true)).catch(() => setPlayIcon(false));
        } else {
          setPlayIcon(false);
        }
      }
    };

    chips.forEach((c) => {
      $("button", c).addEventListener("click", () => selectLayer(c.dataset.layer, true));
    });

    stageVids.forEach((v) => {
      v.addEventListener("timeupdate", () => { if (v === activeVid) updateReadout(); });
      v.addEventListener("loadedmetadata", () => { if (v === activeVid) updateReadout(); });
      v.addEventListener("play", () => { if (v === activeVid) setPlayIcon(true); });
      v.addEventListener("pause", () => { if (v === activeVid) setPlayIcon(false); });
    });

    scrubPlay.addEventListener("click", () => {
      if (!activeVid) return;
      if (activeVid.paused) activeVid.play().catch(() => {});
      else activeVid.pause();
    });

    scrub.addEventListener("input", () => {
      seeking = true;
      if (activeVid) {
        activeVid.currentTime = parseFloat(scrub.value);
        updateReadout();
      }
    });
    scrub.addEventListener("change", () => { seeking = false; });

    // Start playing when section enters viewport
    selectLayer("dice", false);
    if ("IntersectionObserver" in window && !reduced) {
      const rio = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting && activeVid && activeVid.paused) {
            activeVid.play().catch(() => {});
          } else if (!e.isIntersecting && activeVid && !activeVid.paused) {
            activeVid.pause();
          }
        }
      }, { threshold: 0.25 });
      rio.observe($("#robotStage"));
    }
  }

  /* 6. Sticky expanding "How it works" loop */
  const lp = $("#loop");
  const lpCard = $("#lpCard");
  if (lp && lpCard && !reduced) {
    const nodesH = $$(".lp-svg.h .lp-nd", lpCard);
    const nodesV = $$(".lp-svg.v .lp-nd", lpCard);
    const fastLabels = $$(".lp-bl", lpCard);
    const updateLoop = () => {
      if (matchMedia("(max-width:734px)").matches) {
        nodesV.forEach((n) => n.classList.add("on"));
        fastLabels.forEach((b) => b.classList.add("on"));
        return;
      }
      const r = lp.getBoundingClientRect();
      const span = Math.max(1, lp.offsetHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, -r.top / span));
      const grow = Math.min(1, p / 0.35);
      lpCard.style.setProperty("--iy", `${((1 - grow) * 10).toFixed(2)}%`);
      lpCard.style.setProperty("--ix", `${((1 - grow) * 12).toFixed(2)}%`);
      lpCard.style.setProperty("--ir", `${((1 - grow) * 28).toFixed(1)}px`);
      lpCard.style.setProperty("--ho", Math.min(1, p / 0.28).toFixed(3));
      const step = p < 0.22 ? 0 : p < 0.42 ? 1 : p < 0.62 ? 2 : p < 0.80 ? 3 : 4;
      nodesH.forEach((n, i) => n.classList.toggle("on", i < step));
      fastLabels.forEach((b) => b.classList.toggle("on", step >= 4));
    };
    window.addEventListener("scroll", updateLoop, { passive: true });
    window.addEventListener("resize", updateLoop, { passive: true });
    updateLoop();
  }

  /* 7. Carousel arrows for "Why it works" */
  $$(".arrows").forEach((wrap) => {
    const track = document.getElementById(wrap.dataset.for);
    if (!track) return;
    const prev = $('[data-dir="-1"]', wrap);
    const next = $('[data-dir="1"]', wrap);
    const sync = () => {
      prev.disabled = track.scrollLeft <= 4;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    };
    const stepBy = (dir) => {
      const card = track.firstElementChild;
      const w = card ? card.getBoundingClientRect().width + 20 : 380;
      track.scrollBy({ left: dir * w, behavior: reduced ? "auto" : "smooth" });
    };
    prev.addEventListener("click", () => stepBy(-1));
    next.addEventListener("click", () => stepBy(1));
    track.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync, { passive: true });
    sync();
  });

  /* 8. Inline SVG Charts (exact verified paper numbers) */
  const renderQ3Chart = () => {
    const el = $('[data-chart="q3"]');
    if (!el) return;
    const rows = [
      { label: "Continued feedback (cube)", aName: "One plan", a: 15.4, bName: "Feedback", b: 84.6 },
      { label: "Fresh visual evidence (cube)", aName: "Repeat frame", a: 22.5, bName: "Fresh view", b: 80.0 },
      { label: "Inspection choice (cube)", aName: "Fixed", a: 77.5, bName: "Adaptive", b: 95.0 },
      { label: "Inspection choice (ball)", aName: "Fixed", a: 72.5, bName: "Adaptive", b: 92.5 }
    ];
    const W = 560, H = 264, padL = 8, padR = 96, barH = 14, rowH = 62;
    let svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
    rows.forEach((r, i) => {
      const y0 = 14 + i * rowH;
      const maxW = W - padL - padR;
      const wA = (r.a / 100) * maxW;
      const wB = (r.b / 100) * maxW;
      svg += `<text x="${padL}" y="${y0}" style="font:600 12.5px var(--text);fill:var(--ink)">${r.label}</text>`;
      svg += `<rect x="${padL}" y="${y0 + 7}" width="${maxW}" height="${barH}" rx="4" fill="#e8e8ed"/>`;
      svg += `<rect x="${padL}" y="${y0 + 7}" width="${wA.toFixed(1)}" height="${barH}" rx="4" fill="#aeaeb2"/>`;
      svg += `<text x="${(padL + wA + 6).toFixed(1)}" y="${y0 + 18}" style="font:500 11px var(--mono);fill:#6e6e73">${r.a.toFixed(1)}% · ${r.aName}</text>`;
      svg += `<rect x="${padL}" y="${y0 + 25}" width="${maxW}" height="${barH}" rx="4" fill="#e8e8ed"/>`;
      svg += `<rect x="${padL}" y="${y0 + 25}" width="${wB.toFixed(1)}" height="${barH}" rx="4" fill="#1b5e72"/>`;
      svg += `<text x="${(padL + wB + 6).toFixed(1)}" y="${y0 + 36}" style="font:600 11px var(--mono);fill:#1b5e72">${r.b.toFixed(1)}%</text>`;
    });
    svg += `</svg>`;
    el.innerHTML = svg;
  };

  const renderQ2Chart = () => {
    const el = $('[data-chart="q2"]');
    if (!el) return;
    // Exact Table 2 counts out of 120 trials
    const rows = [
      { name: "Continue student", ok: 73, wd: 24, ed: 14, oth: 9, pct: "60.8%" },
      { name: "Fixed slowing", ok: 88, wd: 13, ed: 8, oth: 11, pct: "73.3%" },
      { name: "Learned slowing", ok: 82, wd: 7, ed: 14, oth: 17, pct: "68.3%" },
      { name: "Slowing + correction", ok: 104, wd: 5, ed: 4, oth: 7, pct: "86.7%", hi: true }
    ];
    const W = 360, H = 250, padL = 6, maxW = 296, barH = 18, rowH = 54;
    let svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
    // Legend
    svg += `<g style="font:500 10.5px var(--text);fill:#6e6e73">
      <rect x="6" y="4" width="9" height="9" rx="2" fill="#1b5e72"/><text x="19" y="12">Success</text>
      <rect x="74" y="4" width="9" height="9" rx="2" fill="#c65d4f"/><text x="87" y="12">Wait drop</text>
      <rect x="148" y="4" width="9" height="9" rx="2" fill="#d99b52"/><text x="161" y="12">Exec drop</text>
      <rect x="222" y="4" width="9" height="9" rx="2" fill="#d2d2d7"/><text x="235" y="12">Other</text>
    </g>`;
    rows.forEach((r, i) => {
      const y = 36 + i * rowH;
      const wOk = (r.ok / 120) * maxW;
      const wWd = (r.wd / 120) * maxW;
      const wEd = (r.ed / 120) * maxW;
      const wOth = (r.oth / 120) * maxW;
      svg += `<text x="${padL}" y="${y}" style="font:${r.hi ? 600 : 500} 12px var(--text);fill:${r.hi ? '#1b5e72' : '#1d1d1f'}">${r.name}</text>`;
      svg += `<text x="${padL + maxW + 8}" y="${y + 21}" style="font:600 11.5px var(--mono);fill:${r.hi ? '#1b5e72' : '#6e6e73'}">${r.pct}</text>`;
      let x = padL;
      svg += `<rect x="${x.toFixed(1)}" y="${y + 8}" width="${wOk.toFixed(1)}" height="${barH}" rx="3" fill="${r.hi ? '#1b5e72' : '#4a8599'}"/>`; x += wOk;
      svg += `<rect x="${x.toFixed(1)}" y="${y + 8}" width="${wWd.toFixed(1)}" height="${barH}" fill="#c65d4f"/>`; x += wWd;
      svg += `<rect x="${x.toFixed(1)}" y="${y + 8}" width="${wEd.toFixed(1)}" height="${barH}" fill="#d99b52"/>`; x += wEd;
      svg += `<rect x="${x.toFixed(1)}" y="${y + 8}" width="${wOth.toFixed(1)}" height="${barH}" rx="2" fill="#d2d2d7"/>`;
    });
    svg += `</svg>`;
    el.innerHTML = svg;
  };

  const renderQ4Chart = () => {
    const el = $('[data-chart="q4"]');
    if (!el) return;
    // Exact Table 4 pose recall (%)
    const groups = [
      { label: "Sim 10mm/10°", rgb: 37.53, rgbd: 64.73 },
      { label: "Sim 5mm/5°", rgb: 14.63, rgbd: 47.56 },
      { label: "Real 10mm/10°", rgb: 40.7, rgbd: 87.3 }
    ];
    const W = 360, H = 250, baseY = 212, topY = 36, chartH = baseY - topY;
    let svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
    svg += `<g style="font:500 11px var(--text);fill:#6e6e73">
      <rect x="10" y="4" width="10" height="10" rx="2" fill="#aeaeb2"/><text x="25" y="13">RGB-only (ViserDex-style)</text>
      <rect x="176" y="4" width="10" height="10" rx="2" fill="#1b5e72"/><text x="191" y="13">RGB-D (Ours)</text>
    </g>`;
    [0, 50, 100].forEach((v) => {
      const y = baseY - (v / 100) * chartH;
      svg += `<line x1="28" y1="${y}" x2="${W - 8}" y2="${y}" stroke="#d2d2d7" stroke-dasharray="${v === 0 ? '' : '2 3'}"/>`;
      svg += `<text x="22" y="${y + 3}" text-anchor="end" style="font:500 10px var(--mono);fill:#6e6e73">${v}%</text>`;
    });
    groups.forEach((g, i) => {
      const cx = 86 + i * 108;
      const h1 = (g.rgb / 100) * chartH;
      const h2 = (g.rgbd / 100) * chartH;
      svg += `<rect x="${cx - 32}" y="${(baseY - h1).toFixed(1)}" width="28" height="${h1.toFixed(1)}" rx="5" fill="#aeaeb2"/>`;
      svg += `<text x="${cx - 18}" y="${(baseY - h1 - 6).toFixed(1)}" text-anchor="middle" style="font:500 10.5px var(--mono);fill:#6e6e73">${g.rgb.toFixed(1)}</text>`;
      svg += `<rect x="${cx + 4}" y="${(baseY - h2).toFixed(1)}" width="28" height="${h2.toFixed(1)}" rx="5" fill="#1b5e72"/>`;
      svg += `<text x="${cx + 18}" y="${(baseY - h2 - 6).toFixed(1)}" text-anchor="middle" style="font:600 10.5px var(--mono);fill:#1b5e72">${g.rgbd.toFixed(1)}</text>`;
      svg += `<text x="${cx}" y="${baseY + 20}" text-anchor="middle" style="font:500 11px var(--text);fill:#1d1d1f">${g.label}</text>`;
    });
    svg += `</svg>`;
    el.innerHTML = svg;
  };

  /* 9. Interactive Q1 6-object chart with Original / Changed mapping toggle */
  const q1El = $("#q1Chart");
  const q1Seg = $("#q1Seg");
  const Q1_DATA = {
    orig: [
      { obj: "Cube", rule: 57.5, ft: 75.0, ftc: 72.5, rev: 80.0 },
      { obj: "Dice", rule: 32.5, ft: 57.5, ftc: 55.0, rev: 70.0 },
      { obj: "Duck", rule: 39.5, ft: 36.8, ftc: 34.2, rev: 65.8 },
      { obj: "Hedgehog", rule: 43.6, ft: 33.3, ftc: 25.6, rev: 71.8 },
      { obj: "Ball", rule: 52.5, ft: 40.0, ftc: 40.0, rev: 92.5 },
      { obj: "Milk carton", rule: 32.5, ft: 22.5, ftc: 15.0, rev: 42.5 },
      { obj: "Mean", rule: 43.0, ft: 44.2, ftc: 40.4, rev: 70.4, mean: true }
    ],
    changed: [
      { obj: "Cube", rule: 57.5, ft: 40.0, ftc: 47.5, rev: 80.0 },
      { obj: "Dice", rule: 2.5, ft: 0.0, ftc: 0.0, rev: 65.0 },
      { obj: "Duck", rule: 22.5, ft: 5.0, ftc: 12.5, rev: 60.0 },
      { obj: "Hedgehog", rule: 25.0, ft: 5.0, ftc: 2.5, rev: 80.0 },
      { obj: "Ball", rule: 37.5, ft: 7.5, ftc: 0.0, rev: 82.5 },
      { obj: "Milk carton", rule: 7.5, ft: 2.5, ftc: 2.5, rev: 27.5 },
      { obj: "Mean", rule: 25.4, ft: 10.0, ftc: 10.8, rev: 65.8, mean: true }
    ]
  };

  const renderQ1 = (mode) => {
    if (!q1El) return;
    const data = Q1_DATA[mode];
    const W = 960, H = 330, padL = 44, padR = 16, baseY = 282, topY = 26, chartH = baseY - topY;
    const colW = (W - padL - padR) / data.length;
    let svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
    [0, 25, 50, 75, 100].forEach((v) => {
      const y = baseY - (v / 100) * chartH;
      svg += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${v === 0 ? '#1d1d1f' : '#e5e5ea'}" stroke-width="${v === 0 ? 1.2 : 1}"/>`;
      svg += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" style="font:500 11px var(--mono);fill:#6e6e73">${v}%</text>`;
    });
    const series = [
      { key: "rule", label: "Rule VLM", color: "#c7c7cc" },
      { key: "ft", label: "Fine-tuned VLM", color: "#8e8e93" },
      { key: "ftc", label: "Fine-tuned + ctrl.", color: "#7ab0c2" },
      { key: "rev", label: "REVEAL", color: "#1b5e72" }
    ];
    const bw = 20, gap = 4, grpW = series.length * bw + (series.length - 1) * gap;
    data.forEach((d, i) => {
      const cx = padL + i * colW + colW / 2;
      if (d.mean) {
        svg += `<rect x="${(cx - colW / 2 + 4).toFixed(1)}" y="${topY - 8}" width="${(colW - 8).toFixed(1)}" height="${(chartH + 14).toFixed(1)}" rx="10" fill="#f5f5f7"/>`;
      }
      const x0 = cx - grpW / 2;
      series.forEach((s, si) => {
        const val = d[s.key];
        const h = Math.max(val > 0 ? 2 : 0, (val / 100) * chartH);
        const x = x0 + si * (bw + gap);
        const y = baseY - h;
        svg += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="4" fill="${s.color}"/>`;
        if (s.key === "rev") {
          svg += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 7).toFixed(1)}" text-anchor="middle" style="font:600 11.5px var(--mono);fill:#1b5e72">${val.toFixed(1)}</text>`;
        }
      });
      svg += `<text x="${cx.toFixed(1)}" y="${baseY + 24}" text-anchor="middle" style="font:${d.mean ? 700 : 500} 13px var(--text);fill:#1d1d1f">${d.obj}</text>`;
    });
    svg += `</svg>`;
    const mapping = mode === "orig" ? "Original mapping" : "Changed mapping";
    const columns = series.map(({ label }) => `<th scope="col">${label}</th>`).join("");
    const rows = data.map((row) => {
      const cells = series.map(({ key }) => `<td>${row[key].toFixed(1)}</td>`).join("");
      return `<tr><th scope="row">${row.obj}</th>${cells}</tr>`;
    }).join("");
    q1El.innerHTML = `${svg}
      <div class="q1-table-wrap">
        <table class="q1-table">
          <caption class="sr">${mapping}. Completion rate in percent.</caption>
          <thead><tr><th scope="col">Object</th>${columns}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  };

  if (q1Seg) {
    $$("button", q1Seg).forEach((btn) => {
      btn.addEventListener("click", () => {
        $$("button", q1Seg).forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        renderQ1(btn.dataset.mode);
      });
    });
    renderQ1("orig");
  }

  renderQ3Chart();
  renderQ2Chart();
  renderQ4Chart();

  /* 10. FAQ Expand all */
  const faqAll = $("#faqAll");
  const faqList = $("#faqList");
  if (faqAll && faqList) {
    const items = $$("details", faqList);
    const syncFaq = () => {
      const allOpen = items.every((d) => d.open);
      faqAll.setAttribute("aria-expanded", String(allOpen));
      faqAll.firstChild.nodeValue = allOpen ? "Collapse all " : "Expand all ";
    };
    faqAll.addEventListener("click", () => {
      const open = !items.every((d) => d.open);
      items.forEach((d) => { d.open = open; });
      syncFaq();
    });
    items.forEach((d) => d.addEventListener("toggle", syncFaq));
  }

  /* 11. Film lightbox dialog */
  const filmDlg = $("#film");
  const filmV = $("#filmV");
  const filmX = $("#filmX");
  if (filmDlg && filmV && filmX) {
    const openFilm = (e) => {
      e.preventDefault();
      if (!filmV.getAttribute("src")) filmV.setAttribute("src", filmV.dataset.src);
      filmDlg.showModal();
      filmV.play().catch(() => {});
    };
    const closeFilm = () => {
      filmV.pause();
      if (filmDlg.open) filmDlg.close();
    };
    $$("[data-film]").forEach((el) => el.addEventListener("click", openFilm));
    filmX.addEventListener("click", closeFilm);
    filmDlg.addEventListener("click", (e) => { if (e.target === filmDlg) closeFilm(); });
    filmDlg.addEventListener("close", () => filmV.pause());
  }

  /* 12. BibTeX copy button */
  const bibCopy = $("#bibCopy");
  const bibText = $("#bibText");
  if (bibCopy && bibText) {
    bibCopy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(bibText.textContent.trim());
        bibCopy.textContent = "Copied";
        setTimeout(() => { bibCopy.textContent = "Copy"; }, 1800);
      } catch {
        const r = document.createRange();
        r.selectNodeContents(bibText);
        const s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
        bibCopy.textContent = "Selected";
        setTimeout(() => { bibCopy.textContent = "Copy"; }, 1800);
      }
    });
  }
})();
