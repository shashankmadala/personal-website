/* ============================================================
   shashankmadala.com
   One small script: theme, nav, hero (typewriter, spotlight,
   ribbon), reveals, statement scrub, counters, the sticky work
   stack, carousels + lightbox, filters with live counts, the
   drawn timeline path, the stats wave, magnetic buttons.
   No dependencies.
   ============================================================ */
(function () {
  "use strict";

  var docEl = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* a single scroll loop that everything else subscribes to */
  var scrollFns = [];
  var scrollTicking = false;
  function onScroll() {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(function () {
      for (var i = 0; i < scrollFns.length; i++) scrollFns[i]();
      scrollTicking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  /* ---------- theme ---------- */
  (function theme() {
    var btn = $("#themeBtn");
    if (!btn) return;
    var meta = $('meta[name="theme-color"]');

    function apply(mode) {
      docEl.setAttribute("data-theme", mode);
      if (meta) meta.setAttribute("content", mode === "light" ? "#f5f6fb" : "#06080f");
      btn.setAttribute("aria-pressed", mode === "light" ? "true" : "false");
      btn.setAttribute("aria-label", mode === "light" ? "Dark theme" : "Light theme");
    }
    apply(docEl.getAttribute("data-theme") === "light" ? "light" : "dark");

    btn.addEventListener("click", function () {
      var next = docEl.getAttribute("data-theme") === "light" ? "dark" : "light";
      apply(next);
      try { localStorage.setItem("sm-theme", next); } catch (e) {}
    });
  })();

  /* ---------- nav + scroll progress ---------- */
  (function chrome() {
    var nav = $("#nav");
    var bar = $("#progress");
    scrollFns.push(function () {
      var y = window.scrollY || 0;
      if (nav) nav.classList.toggle("scrolled", y > 8);
      if (bar) {
        var max = docEl.scrollHeight - window.innerHeight;
        bar.style.transform = "scaleX(" + (max > 0 ? Math.min(1, y / max) : 0) + ")";
      }
    });
  })();

  /* ---------- hero: pointer spotlight ---------- */
  (function spotlight() {
    var hero = $("#hero");
    if (!hero || !finePointer || reduceMotion) return;
    hero.addEventListener("mousemove", function (e) {
      var r = hero.getBoundingClientRect();
      hero.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100).toFixed(2) + "%");
      hero.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100).toFixed(2) + "%");
    });
  })();

  /* ---------- ribbon: duplicate the set so the loop is seamless ---------- */
  (function ribbon() {
    var track = $("#ribbonTrack");
    if (!track) return;
    var set = $(".rb-set", track);
    if (set) track.appendChild(set.cloneNode(true));
  })();

  /* ---------- hero typewriter: the role loop ---------- */
  (function typewriter() {
    var out = $("#typeRole");
    if (!out) return;
    var roles = [
      "I build AI that reads emotion.",
      "I research autism at Yale.",
      "I presented at IEEE MIT URTC.",
      "I represented Team USA.",
      "I teach ML to 15,000+ students.",
      "I run a 52-chapter nonprofit."
    ];
    if (reduceMotion) { out.textContent = roles[0]; return; }

    var ri = 0, ci = 0, deleting = false;
    function tick() {
      var word = roles[ri];
      if (!deleting) {
        ci++;
        out.textContent = word.slice(0, ci);
        if (ci === word.length) { deleting = true; setTimeout(tick, 2000); return; }
        setTimeout(tick, 40 + Math.random() * 46);
      } else {
        ci--;
        out.textContent = word.slice(0, ci);
        if (ci === 0) { deleting = false; ri = (ri + 1) % roles.length; setTimeout(tick, 300); return; }
        setTimeout(tick, 20);
      }
    }
    setTimeout(tick, 1300);
  })();

  /* ---------- reveals ----------
     Everything that crosses the threshold in the same frame is treated as
     one group and cascades, so a row of cards arrives as a wave instead of
     all at once. Elements with an explicit d1/d2/d3 keep their own delay. */
  (function reveals() {
    var items = $$(".reveal");
    if (!items.length) return;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var STEP = 0.07, MAX = 0.42;
    var io = new IntersectionObserver(function (entries) {
      var arrived = entries.filter(function (en) { return en.isIntersecting; });
      if (!arrived.length) return;
      arrived.sort(function (a, b) {
        return a.boundingClientRect.top - b.boundingClientRect.top ||
               a.boundingClientRect.left - b.boundingClientRect.left;
      });
      arrived.forEach(function (en, i) {
        var el = en.target;
        if (!/\bd[123]\b/.test(el.className)) {
          el.style.setProperty("--reveal-delay", Math.min(i * STEP, MAX).toFixed(2) + "s");
        }
        el.classList.add("in");
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    items.forEach(function (el) { io.observe(el); });
  })();

  /* ---------- re-run a short entry animation on a set of elements ---------- */
  function playRows(els) {
    if (reduceMotion) return;
    els.forEach(function (el, i) {
      el.classList.remove("anim-row");
      void el.offsetWidth; /* restart the animation */
      el.style.animationDelay = Math.min(i * 0.022, 0.2).toFixed(3) + "s";
      el.classList.add("anim-row");
    });
  }

  /* ---------- count-up stats ---------- */
  (function counters() {
    var nums = $$("[data-count]");
    if (!nums.length) return;

    function fmt(n) { return Math.round(n).toLocaleString("en-US"); }

    function animate(el) {
      var target = parseFloat(el.getAttribute("data-count"));
      if (reduceMotion) { el.textContent = fmt(target); return; }
      var t0 = null, dur = 1500;
      function frame(t) {
        if (!t0) t0 = t;
        var p = Math.min(1, (t - t0) / dur);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(target * eased);
        if (p < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }

    if (!("IntersectionObserver" in window)) { nums.forEach(animate); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { animate(en.target); io.unobserve(en.target); }
      });
    }, { threshold: 0.5 });
    nums.forEach(function (el) { io.observe(el); });
  })();

  /* ---------- statement scrub ---------- */
  (function statement() {
    var section = $("#statement");
    var text = $("#statementText");
    if (!section || !text) return;

    var raw = text.textContent.trim().split(/\s+/);
    text.innerHTML = raw.map(function (w) {
      var key = /understand|emotional|anxiety|free/i.test(w);
      return '<span class="w' + (key ? " key" : "") + '">' + w + "</span>";
    }).join(" ");
    var words = $$(".w", text);

    if (reduceMotion) { words.forEach(function (w) { w.classList.add("lit"); }); return; }

    scrollFns.push(function () {
      var rect = section.getBoundingClientRect();
      var total = rect.height - window.innerHeight;
      var p = total > 0 ? clamp(-rect.top / total, 0, 1) : 1;
      var lit = Math.round(p * words.length);
      words.forEach(function (w, i) { w.classList.toggle("lit", i < lit); });
    });
  })();

  /* ---------- stats wave: drawn as the section comes into view ---------- */
  (function statsWave() {
    var path = $("#statWavePath");
    var section = path && path.closest(".stats");
    if (!path || !section) return;
    var len = 0;
    try { len = path.getTotalLength(); } catch (e) { return; }
    path.style.strokeDasharray = len;
    path.style.strokeDashoffset = reduceMotion ? 0 : len;
    if (reduceMotion) return;
    scrollFns.push(function () {
      var r = section.getBoundingClientRect();
      var p = clamp((window.innerHeight - r.top) / (window.innerHeight * 0.9), 0, 1);
      path.style.strokeDashoffset = len * (1 - p);
    });
  })();

  /* ---------- work: the sticky stack ----------
     Each card sticks under the nav. As the next card rises over it, the one
     underneath scales down and dims, so the pile reads as a pile. */
  (function stack() {
    var cards = $$(".wk-card", $("#stack"));
    if (cards.length < 2 || reduceMotion) return;
    var mq = window.matchMedia("(max-width: 900px)");

    function update() {
      if (mq.matches) {
        cards.forEach(function (c) { c.style.scale = ""; c.style.filter = ""; });
        return;
      }
      var vh = window.innerHeight;
      for (var i = 0; i < cards.length - 1; i++) {
        var card = cards[i], next = cards[i + 1];
        var stickTop = parseFloat(getComputedStyle(next).top) || 90;
        var nextTop = next.getBoundingClientRect().top;
        var p = clamp((vh - nextTop) / (vh - stickTop), 0, 1);
        card.style.scale = (1 - 0.07 * p).toFixed(4);
        card.style.filter = "brightness(" + (1 - 0.38 * p).toFixed(3) + ")";
      }
    }
    scrollFns.push(update);
  })();

  /* ---------- yale visual: a bar field that breathes ---------- */
  (function wave() {
    var el = $("#wave");
    if (!el) return;
    var n = 44, html = "";
    for (var i = 0; i < n; i++) {
      var h = 0.25 + 0.75 * Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.21));
      html += '<i style="--h:' + h.toFixed(3) + ';--d:' + (-(i * 0.09) % 1.4).toFixed(2) + 's;--spd:' + (1.1 + (i % 5) * 0.18).toFixed(2) + 's"></i>';
    }
    el.innerHTML = html;
  })();

  /* ---------- carousels (classroom photos + recognition documents) ---------- */
  var lightbox = (function () {
    var lb = $("#lb"), lbImg = $("#lbImg"), lbCap = $("#lbCap");
    var lbClose = $("#lbClose"), lbPrev = $("#lbPrev"), lbNext = $("#lbNext");
    if (!lb || !lbImg) return null;
    var slides = [], lbIndex = 0, lastFocus = null;

    function show(i) {
      lbIndex = (i + slides.length) % slides.length;
      var img = $("img", slides[lbIndex]);
      var cap = $(".cr-cap", slides[lbIndex]);
      lbImg.src = img.currentSrc || img.src;
      lbImg.alt = img.alt;
      lbCap.textContent = cap ? cap.textContent.replace(/^(\d+)/, "$1 · ") : "";
    }
    function open(list, i) {
      slides = list;
      lastFocus = document.activeElement;
      show(i);
      lb.hidden = false;
      document.body.style.overflow = "hidden";
      lbClose.focus();
    }
    function hide() {
      lb.hidden = true;
      document.body.style.overflow = "";
      if (lastFocus) lastFocus.focus();
    }

    lbClose.addEventListener("click", hide);
    if (lbPrev) lbPrev.addEventListener("click", function () { show(lbIndex - 1); });
    if (lbNext) lbNext.addEventListener("click", function () { show(lbIndex + 1); });
    lb.addEventListener("click", function (e) { if (e.target === lb) hide(); });
    document.addEventListener("keydown", function (e) {
      if (lb.hidden) return;
      if (e.key === "Escape") hide();
      if (e.key === "ArrowLeft") show(lbIndex - 1);
      if (e.key === "ArrowRight") show(lbIndex + 1);
    });
    return { open: open };
  })();

  function setupCarousel(ids) {
    var track = $(ids.track);
    if (!track) return;
    var slides = $$(".cr-slide", track);
    var dots = ids.dots ? $$(".cr-dot", $(ids.dots)) : [];
    var count = $(ids.count);
    var current = 0;

    function pad(n) { return (n < 9 ? "0" : "") + (n + 1); }

    function setCurrent(i) {
      if (i === current) return;
      current = i;
      dots.forEach(function (d, j) {
        if (i === j) d.setAttribute("aria-current", "true");
        else d.removeAttribute("aria-current");
      });
      if (count) count.innerHTML = "<b>" + pad(i) + "</b> / " + pad(slides.length - 1);
    }

    function goTo(i) {
      i = clamp(i, 0, slides.length - 1);
      var s = slides[i];
      track.scrollTo({
        left: s.offsetLeft - (track.clientWidth - s.clientWidth) / 2,
        behavior: reduceMotion ? "auto" : "smooth"
      });
      setCurrent(i);
    }

    var prev = $(ids.prev), next = $(ids.next);
    if (prev) prev.addEventListener("click", function () { goTo(current - 1); });
    if (next) next.addEventListener("click", function () { goTo(current + 1); });
    dots.forEach(function (d) {
      d.addEventListener("click", function () { goTo(parseInt(d.getAttribute("data-i"), 10)); });
    });

    var scrollT = null;
    track.addEventListener("scroll", function () {
      if (scrollT) clearTimeout(scrollT);
      scrollT = setTimeout(function () {
        var mid = track.scrollLeft + track.clientWidth / 2;
        var best = 0, bestD = Infinity;
        slides.forEach(function (s, i) {
          var d = Math.abs(s.offsetLeft + s.clientWidth / 2 - mid);
          if (d < bestD) { bestD = d; best = i; }
        });
        setCurrent(best);
      }, 90);
    }, { passive: true });

    slides.forEach(function (s, i) {
      var hit = $(".cr-hit", s);
      if (hit && lightbox) hit.addEventListener("click", function () { lightbox.open(slides, i); });
    });
  }

  setupCarousel({ track: "#crTrack", prev: "#crPrev", next: "#crNext", dots: "#crDots", count: "#crCount" });
  setupCarousel({ track: "#rcrTrack", prev: "#rcrPrev", next: "#rcrNext", dots: "#rcrDots", count: "#rcrCount" });

  /* ---------- contact: copy the address ---------- */
  (function copyEmail() {
    var btn = $("#ctCopy");
    var addr = $("#ctAddr");
    if (!btn || !addr) return;
    var t = null;
    btn.addEventListener("click", function () {
      var text = addr.textContent.trim();
      function done(label) {
        btn.textContent = label;
        if (t) clearTimeout(t);
        t = setTimeout(function () { btn.textContent = "COPY"; }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done("COPIED"); }, function () { done("FAILED"); });
      } else {
        var r = document.createRange();
        r.selectNodeContents(addr);
        var sel = window.getSelection();
        sel.removeAllRanges(); sel.addRange(r);
        done(document.execCommand("copy") ? "COPIED" : "SELECT");
        sel.removeAllRanges();
      }
    });
  })();

  /* ---------- filters (honors + press), counts read from the DOM ----------
     A cell lists its tags in data-hb / data-pf; the chips count themselves. */
  function setupFilter(opts) {
    var chips = $$(".fchip[" + opts.attr + "]");
    if (!chips.length) return;
    var cells = $$(opts.cell);
    var tally = $(opts.tally);
    var empty = opts.empty ? $(opts.empty) : null;

    function tagsOf(cell) { return (cell.getAttribute(opts.attr) || "").split(/\s+/); }
    function matches(cell, key) { return key === "all" || tagsOf(cell).indexOf(key) !== -1; }

    chips.forEach(function (chip) {
      var key = chip.getAttribute(opts.attr);
      var n = cells.filter(function (c) { return matches(c, key); }).length;
      var badge = $(".fchip-n", chip);
      if (badge) badge.textContent = n;
    });
    if (tally) tally.textContent = opts.label(cells.length, "all");

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        var key = chip.getAttribute(opts.attr);
        chips.forEach(function (c) { c.setAttribute("aria-checked", c === chip ? "true" : "false"); });
        var shown = 0, visible = [];
        cells.forEach(function (cell) {
          var hit = matches(cell, key);
          cell.classList.toggle("is-hidden", !hit);
          if (hit) { shown++; visible.push(cell); }
        });
        playRows(visible);
        if (tally) tally.textContent = opts.label(shown, key);
        if (empty) empty.hidden = shown !== 0;
      });
    });
  }

  setupFilter({
    attr: "data-hb", cell: ".hn-cell", tally: "#hbTally",
    label: function (n, key) {
      var all = $$(".hn-cell");
      if (key === "all") {
        var c = { INTL: 0, NATL: 0, STATE: 0 };
        all.forEach(function (x) { var k = x.getAttribute("data-hb"); if (c[k] !== undefined) c[k]++; });
        return n + " HONORS · " + c.INTL + " INTL · " + c.NATL + " NATL · " + c.STATE + " STATE";
      }
      return n + (n === 1 ? " HONOR · " : " HONORS · ") + key;
    }
  });
  setupFilter({
    attr: "data-pf", cell: ".press-cell", tally: "#pressCount", empty: "#pressEmpty",
    label: function (n) { return n + (n === 1 ? " PIECE" : " PIECES") + " OF COVERAGE"; }
  });

  /* ---------- timeline: a path that snakes through the dots and draws on scroll ---------- */
  (function timeline() {
    var wrap = $("#tlWrap");
    var svg = $("#tlSvg");
    var path = $("#tlPath");
    var bg = $("#tlPathBg");
    if (!wrap || !svg || !path) return;
    var items = $$(".tl-item", wrap);
    var dots = items.map(function (it) { return $(".tl-dot", it); });
    var len = 0;

    function build() {
      var w = wrap.getBoundingClientRect();
      svg.setAttribute("viewBox", "0 0 " + w.width + " " + w.height);
      svg.setAttribute("width", w.width);
      svg.setAttribute("height", w.height);
      var pts = dots.map(function (d) {
        var r = d.getBoundingClientRect();
        return { x: r.left - w.left + r.width / 2, y: r.top - w.top + r.height / 2 };
      });
      if (pts.length < 2) return;
      var d = "M" + pts[0].x.toFixed(1) + " " + pts[0].y.toFixed(1);
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i];
        var dy = (b.y - a.y) * 0.55;
        d += " C" + a.x.toFixed(1) + " " + (a.y + dy).toFixed(1) + " " + b.x.toFixed(1) + " " + (b.y - dy).toFixed(1) + " " + b.x.toFixed(1) + " " + b.y.toFixed(1);
      }
      path.setAttribute("d", d);
      if (bg) bg.setAttribute("d", d);
      len = path.getTotalLength();
      path.style.strokeDasharray = len;
      if (reduceMotion) path.style.strokeDashoffset = 0;
    }

    function update() {
      if (!len) return;
      var anchor = window.innerHeight * 0.72;
      var r = wrap.getBoundingClientRect();
      var p = clamp((anchor - r.top) / r.height, 0, 1);
      path.style.strokeDashoffset = len * (1 - p);
      items.forEach(function (it) {
        it.classList.toggle("lit", it.getBoundingClientRect().top < anchor);
      });
    }

    build();
    if (reduceMotion) { items.forEach(function (it) { it.classList.add("lit"); }); return; }
    scrollFns.push(update);
    window.addEventListener("resize", build);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { build(); update(); });
    window.addEventListener("load", function () { build(); update(); });
  })();

  /* ---------- magnetic buttons ---------- */
  (function magnet() {
    if (!finePointer || reduceMotion) return;
    $$(".magnet").forEach(function (el) {
      el.addEventListener("mousemove", function (e) {
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        el.style.transform = "translate(" + (dx * 10).toFixed(1) + "px," + (dy * 8).toFixed(1) + "px)";
      });
      el.addEventListener("mouseleave", function () { el.style.transform = ""; });
    });
  })();

  onScroll();
})();
