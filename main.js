/* ============================================================
   shashankmadala.com
   The visit count, the bar that knows where you are, the pile of
   photos you flick through, a viewer that grows out of the thing
   you clicked, favicons for outlets and orgs, keyboard jumps, copy,
   the press search, documents you can drag along, and the toys:
   sparks and the things that lean, spin and settle.
   No dependencies.
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var wide = window.matchMedia("(min-width: 981px)");
  var EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------- visits, counted by a tiny public counter ---------- */
  (function views() {
    var el = $("#views");
    if (!el || !window.fetch) return;
    var prod = /(^|\.)shashankmadala\.com$/.test(location.hostname);
    var url = "https://abacus.jasoncameron.dev/" + (prod ? "hit" : "get") + "/shashankmadala-com/home";
    fetch(url, { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || typeof j.value !== "number") return;
      el.textContent = j.value.toLocaleString("en-US");
      el.parentNode.hidden = false;
    }).catch(function () {});
  })();

  /* ---------- the bar: hairline, progress line, current section ---------- */
  (function bar() {
    var bar = $(".bar");
    if (!bar) return;
    var root = document.documentElement;
    var links = $$(".bar-nav a");
    var secs = $$("main section.sec[id]");
    var ticking = false;

    function paint() {
      ticking = false;
      var max = root.scrollHeight - root.clientHeight;
      var y = window.scrollY || root.scrollTop || 0;
      bar.style.setProperty("--p", (max > 0 ? (y / max) * 100 : 0).toFixed(2) + "%");
      bar.classList.toggle("scrolled", y > 8);
    }
    function onScroll() { if (!ticking) { ticking = true; window.requestAnimationFrame(paint); } }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    paint();

    /* one pill that slides from link to link */
    var nav = $(".bar-nav"), pill = document.createElement("i");
    pill.className = "nav-pill";
    if (nav) nav.insertBefore(pill, nav.firstChild);
    function movePill() {
      var on = $(".bar-nav a.on");
      if (!on) { pill.classList.remove("show"); return; }
      var fresh = !pill.classList.contains("show");
      if (fresh) pill.style.transition = "opacity 0.25s"; /* appear in place, then slide */
      pill.style.width = on.offsetWidth + "px";
      pill.style.transform = "translateX(" + on.offsetLeft + "px)";
      pill.classList.add("show");
      if (fresh) { void pill.offsetWidth; pill.style.transition = ""; }
    }
    window.addEventListener("resize", movePill);

    var current = null;
    function setCurrent(sec) {
      if (sec === current) return;
      current = sec;
      var c = "", soft = "";
      if (sec) {
        var cs = getComputedStyle(sec);
        c = cs.getPropertyValue("--c").trim();
        soft = sec.classList.contains("sec-contact") ? "var(--line)" : cs.getPropertyValue("--c-soft").trim();
      }
      root.style.setProperty("--c-on", c || "var(--blue)");
      root.style.setProperty("--c-on-soft", soft || "var(--desk)");
      links.forEach(function (a) { a.classList.toggle("on", !!sec && a.getAttribute("href") === "#" + sec.id); });
      bar.classList.toggle("past", !!sec);
      movePill();
    }
    if (!("IntersectionObserver" in window) || !secs.length) return;
    var live = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { live[en.target.id] = en.isIntersecting; });
      var found = null;
      secs.forEach(function (s) { if (live[s.id] && !found) found = s; });
      setCurrent(found);
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    secs.forEach(function (s) { io.observe(s); });
  })();

  /* ---------- favicons for outlets and organizations ----------
     Google's favicon service, with the initial as the fallback. */
  (function favicons() {
    $$("img.fav[data-domain]").forEach(function (img) {
      img.addEventListener("error", function () { img.classList.add("x"); });
      img.src = "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(img.getAttribute("data-domain")) + "&sz=64";
    });
  })();

  /* ---------- viewer: the image grows out of what you clicked,
     and the arrows or a swipe carry on to the ones beside it ---------- */
  var viewer = (function () {
    var lb = $("#lb"), img = $("#lbImg"), cap = $("#lbCap"), close = $("#lbClose");
    var prevB = $("#lbPrev"), nextB = $("#lbNext");
    if (!lb || !img) return null;
    var lastFocus = null, closing = false, guard = null, load = 0;
    var set = [], at = 0, opened = null;

    function thumb(el) { return el.querySelector("img") || el; }
    /* where the picture lives on the page, if it can be seen right now */
    function home() {
      var el = set[at];
      if (!el || (el.classList.contains("card") && el !== opened)) return null;
      var r = thumb(el).getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return null;
      return r;
    }
    function delta(rect) {
      var to = img.getBoundingClientRect();
      if (!rect || !to.width || !to.height) return null;
      return "translate(" + ((rect.left + rect.width / 2) - (to.left + to.width / 2)) + "px, " +
        ((rect.top + rect.height / 2) - (to.top + to.height / 2)) + "px) scale(" +
        rect.width / to.width + ", " + rect.height / to.height + ")";
    }
    /* put a picture up, then call back once it can be drawn */
    function put(then) {
      var el = set[at], text = el.getAttribute("data-cap") || "", mine = ++load, done = false;
      function ready() {
        if (done || mine !== load) return;
        done = true;
        img.style.visibility = "";
        then();
      }
      img.style.visibility = "hidden";
      img.alt = text;
      cap.textContent = text + (set.length > 1 ? " (" + (at + 1) + " of " + set.length + ")" : "");
      img.onload = ready;
      img.onerror = ready;
      img.src = el.getAttribute("data-src");
      if (img.complete && img.naturalWidth) ready();
      setTimeout(ready, 1500);
      [at - 1, at + 1].forEach(function (i) {
        var near = set[(i + set.length) % set.length];
        if (near !== el) new Image().src = near.getAttribute("data-src");
      });
    }
    function open(el, siblings) {
      lastFocus = document.activeElement;
      opened = el; set = siblings; at = Math.max(0, set.indexOf(el));
      closing = false;
      prevB.hidden = nextB.hidden = set.length < 2;
      /* hold the page still, without the width of the scrollbar making it jump */
      var gap = window.innerWidth - document.documentElement.clientWidth;
      lb.hidden = false;
      document.body.style.overflow = "hidden";
      if (gap > 0) document.body.style.paddingRight = gap + "px";
      if (!reduceMotion && lb.animate) lb.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
      put(function () {
        if (reduceMotion || !img.animate) return;
        var d = delta(home());
        img.animate([d ? { transform: d } : { transform: "scale(0.92)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: EASE });
        cap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 160, easing: "ease-out", fill: "backwards" });
      });
      close.focus({ preventScroll: true });
    }
    function go(dir, from) {
      if (set.length < 2 || closing) return;
      at = (at + dir + set.length) % set.length;
      function enter() {
        put(function () {
          /* keep the strip on the page in step, so closing lands on the right one */
          var el = set[at], deck = el.closest(".deck");
          if (deck) deck.scrollLeft = el.offsetLeft - deck.offsetLeft - (deck.clientWidth - el.offsetWidth) / 2;
          if (reduceMotion || !img.animate) return;
          img.animate([{ transform: "translateX(" + dir * 70 + "px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: EASE });
        });
      }
      if (reduceMotion || !img.animate) { enter(); return; }
      var mine = ++load;
      var a = img.animate([{ transform: "translateX(" + (from || 0) + "px)", opacity: 1 }, { transform: "translateX(" + ((from || 0) - dir * 70) + "px)", opacity: 0 }], { duration: 120, easing: "ease-in", fill: "forwards" });
      setTimeout(function () { a.cancel(); if (mine === load && !lb.hidden) enter(); }, 125);
    }
    function finish() {
      if (guard) { clearTimeout(guard); guard = null; }
      if (lb.hidden) return;
      load++;
      lb.hidden = true;
      img.removeAttribute("src");
      [lb, img].forEach(function (n) { if (n.getAnimations) n.getAnimations().forEach(function (a) { a.cancel(); }); });
      document.body.style.overflow = "";
      document.body.style.paddingRight = "";
      closing = false;
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }
    function hide() {
      if (lb.hidden || closing) return;
      closing = true;
      if (reduceMotion || !img.animate) { finish(); return; }
      var d = delta(home());
      guard = setTimeout(finish, 280);
      lb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: "ease-in", fill: "forwards" });
      img.animate([{ transform: "none" }, { transform: d || "scale(0.94)" }], { duration: 260, easing: "cubic-bezier(0.4, 0, 0.6, 1)", fill: "forwards" });
    }
    close.addEventListener("click", hide);
    prevB.addEventListener("click", function () { go(-1); });
    nextB.addEventListener("click", function () { go(1); });

    /* swipe sideways for the next one, pull down to put it back */
    var s = null, moved = false;
    lb.addEventListener("pointerdown", function (e) {
      moved = false;
      if (e.button !== 0 || closing || (e.target.closest && e.target.closest("button"))) return;
      s = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    });
    lb.addEventListener("pointermove", function (e) {
      if (!s) return;
      s.dx = e.clientX - s.x; s.dy = e.clientY - s.y;
      if (Math.abs(s.dx) + Math.abs(s.dy) > 6) moved = true;
      if (!moved) return;
      if (Math.abs(s.dx) > Math.abs(s.dy)) img.style.transform = "translateX(" + s.dx * (set.length > 1 ? 1 : 0.2) + "px)";
      else img.style.transform = "translateY(" + Math.max(0, s.dy) + "px)";
    });
    function drop() {
      if (!s) return;
      var dx = s.dx, dy = s.dy, was = img.style.transform;
      s = null;
      img.style.transform = "";
      if (!moved) return;
      if (set.length > 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1, dx);
      else if (dy > 90 && dy > Math.abs(dx)) hide();
      else if (img.animate && was) img.animate([{ transform: was }, { transform: "none" }], { duration: 260, easing: EASE });
    }
    lb.addEventListener("pointerup", drop);
    lb.addEventListener("pointercancel", drop);
    lb.addEventListener("dragstart", function (e) { e.preventDefault(); });
    lb.addEventListener("click", function (e) { if (!moved && (e.target === lb || e.target.classList.contains("lb-fig"))) hide(); });

    document.addEventListener("keydown", function (e) {
      if (lb.hidden) return;
      if (e.key === "Escape") hide();
      if (e.key === "ArrowRight") { go(1); e.preventDefault(); }
      if (e.key === "ArrowLeft") { go(-1); e.preventDefault(); }
      if (e.key === "Tab") {
        var stops = [close, prevB, nextB].filter(function (b) { return !b.hidden; });
        var i = stops.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
        stops[(i + stops.length) % stops.length].focus();
        e.preventDefault();
      }
    });
    return { open: open, isOpen: function () { return !lb.hidden; } };
  })();
  function viewing() { return !!viewer && viewer.isOpen(); }

  function openThing(el) {
    var href = el.getAttribute("data-href");
    if (href) { window.open(href, "_blank", "noopener"); return; }
    if (!el.getAttribute("data-src") || !viewer) return;
    var group = el.closest(".deck, .e-thumbs, .pile-stage");
    viewer.open(el, group ? $$("[data-src]", group) : [el]);
  }

  $$(".th, .doc, .ticket3d, .card").forEach(function (b) {
    b.addEventListener("click", function () { openThing(b); });
  });

  /* ---------- the pile ----------
     Nine cards in a stack that open into a hand when the pointer is over
     them. Every card is a spring chasing a target, so any move can be
     interrupted without a jump. The card in focus is picked from where the
     pointer is along the fan, never from which moving card is under it,
     so a card can't slide out from under the cursor and flicker. */
  var pile = (function () {
    var stage = $("#pileStage");
    if (!stage) return null;
    var cards = $$(".card", stage);
    var n = cards.length;
    if (!n) return null;
    var order = cards.slice();
    var cap = $("#pileCap"), num = $("#pileN");
    var rots = [-3, 2.5, -2, 3.5, -4, 1.5, -1, 4, -2.5];
    var KEYS = ["x", "y", "r", "s", "o"];
    var touched = false, hover = false, held = false;
    var fan = false, focus = 0, want = 0, stepAt = 0, seq = 0;
    var drag = null, dealing = 0;
    var raf = 0, last = 0, stageW = 0, step = 60, shift = 0, maxW = 0;

    var st = cards.map(function (c, i) {
      return { el: c, rot: rots[i % rots.length], w: 0, phase: "", seq: 0, z: null,
        p: { x: 0, y: 0, r: 0, s: 1, o: 1 }, v: { x: 0, y: 0, r: 0, s: 0, o: 0 }, t: {} };
    });
    function stateOf(c) { return st[cards.indexOf(c)]; }
    /* place in the hand: 0 is the middle, then left, right, left, right */
    function slotOf(k) { return Math.ceil(k / 2) * (k % 2 ? -1 : 1); }
    function kOf(slot) { return slot < 0 ? -slot * 2 - 1 : slot * 2; }
    var minSlot = -Math.floor(n / 2), maxSlot = Math.floor((n - 1) / 2);

    function measure() {
      stageW = stage.clientWidth;
      step = Math.min(72, stageW * 0.1);
      shift = stageW * 0.015;
      maxW = 0;
      st.forEach(function (s) { s.w = s.el.offsetWidth; maxW = Math.max(maxW, s.w); });
    }

    function aim() {
      order.forEach(function (c, k) {
        var s = stateOf(c), t = s.t, slot = slotOf(k), d = slot - focus, z;
        if (s.phase) {
          /* dealt clear of the pile first, so changing depth is never seen */
          var side = s.phase === "out" ? s.side || 1 : -1;
          t.x = side * ((s.w + maxW) / 2 + 24); t.y = -14; t.r = side * 9; t.s = 1; t.o = 1;
          z = s.phase === "out" ? 300 - s.seq % 100 : 0;
        } else if (fan) {
          var push = d ? (d < 0 ? -1 : 1) * 26 / Math.abs(d) : 0;
          t.x = shift + slot * step + push;
          t.y = slot * slot * 4.5 - 22 - (d ? 0 : 22);
          t.r = slot * 6 * (d ? 1 : 0.35);
          t.s = d ? 0.86 : 0.98;
          t.o = 1;
          z = 100 - Math.abs(d) * 2 + (d < 0 ? 1 : 0);
        } else {
          t.x = k * 7; t.y = k * -9; t.r = s.rot; t.s = 1 - k * 0.04;
          t.o = k < 4 ? 1 : 0; /* photos are solid; the deep ones just drop out of sight */
          z = 100 - Math.abs(d) * 2 + (d < 0 ? 1 : 0);
        }
        if (s.z !== z) { s.z = z; c.style.zIndex = z; }
      });
    }

    function label() {
      var on = order[fan ? kOf(focus) : 0];
      order.forEach(function (c) {
        var is = c === on;
        c.classList.toggle("top", is);
        c.tabIndex = is ? 0 : -1;
        c.setAttribute("aria-hidden", is ? "false" : "true");
      });
      if (cap) cap.textContent = on.getAttribute("data-cap") || on.textContent.trim().slice(0, 80);
      if (num) num.textContent = (cards.indexOf(on) + 1) + " of " + n;
    }

    function paint(s) {
      var p = s.p;
      s.el.style.transform = "translate3d(" + p.x.toFixed(2) + "px," + p.y.toFixed(2) + "px,0) rotate(" + p.r.toFixed(3) + "deg) scale(" + p.s.toFixed(4) + ")";
      s.el.style.opacity = p.o.toFixed(3);
    }
    function snap() {
      st.forEach(function (s) { s.phase = ""; });
      aim();
      st.forEach(function (s) {
        KEYS.forEach(function (q) { s.p[q] = s.t[q]; s.v[q] = 0; });
        paint(s);
      });
    }

    function frame(now) {
      var dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000));
      last = now;
      /* the focus walks one card at a time, so depth only ever trades between neighbors */
      if (focus !== want && now >= stepAt) {
        focus += want > focus ? 1 : -1;
        stepAt = now + 50;
        label();
      }
      aim();
      var moving = focus !== want;
      st.forEach(function (s) {
        if (s === drag) { moving = true; return; } /* the finger has it */
        if (s.wake > now) { moving = true; return; }
        var speed = s.wake ? 10 : s.phase ? 15 : fan ? 11.5 : 12.5;
        KEYS.forEach(function (q) {
          var w = q === "o" ? 26 : speed, e = Math.exp(-w * dt);
          var d = s.p[q] - s.t[q], c = s.v[q] + w * d;
          s.p[q] = s.t[q] + (d + c * dt) * e;
          s.v[q] = (s.v[q] - w * c * dt) * e;
          var fine = q === "s" || q === "o" ? 0.0005 : 0.03;
          if (Math.abs(s.p[q] - s.t[q]) > fine || Math.abs(s.v[q]) > fine * 10) moving = true;
        });
        if (s.phase) {
          moving = true;
          if (Math.abs(s.p.x) > Math.abs(s.t.x) * 0.9 && s.p.x * s.t.x > 0) s.phase = "";
        }
        paint(s);
      });
      if (moving) raf = requestAnimationFrame(frame);
      else { raf = 0; snap(); }
    }
    function run() {
      if (reduceMotion) { focus = want; snap(); label(); return; }
      if (dealing && performance.now() > dealing) { dealing = 0; st.forEach(function (s) { s.wake = 0; }); }
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    function next(side) {
      if (fan) { want = Math.min(maxSlot, want + 1); run(); return; }
      var c = order.shift(), s = stateOf(c);
      order.push(c);
      s.phase = "out"; s.seq = seq++; s.side = side < 0 ? -1 : 1;
      label(); run();
    }
    function prev() {
      if (fan) { want = Math.max(minSlot, want - 1); run(); return; }
      var c = order.pop();
      order.unshift(c);
      stateOf(c).phase = "in";
      label(); run();
    }
    measure(); snap(); label();

    /* first look: the visible cards drop onto the desk, bottom one first */
    if (!reduceMotion && window.scrollY < 200) {
      var t0 = performance.now() + 60;
      order.slice(0, 4).forEach(function (c, k) {
        var s = stateOf(c);
        s.p.r = s.rot * 7;
        /* on a phone the list sits above the pile, so there they come in from the sides */
        if (wide.matches) { s.p.y = -window.innerHeight; s.p.x = (k % 2 ? -1 : 1) * 120; }
        else s.p.x = (k % 2 ? -1 : 1) * window.innerWidth * 1.1;
        s.wake = t0 + (3 - k) * 130;
        paint(s);
      });
      dealing = t0 + 1300;
      run();
    }

    var nextBtn = $("#pileNext"), prevBtn = $("#pilePrev");
    if (nextBtn) nextBtn.addEventListener("click", function () { touched = true; closeFan(); next(); });
    if (prevBtn) prevBtn.addEventListener("click", function () { touched = true; closeFan(); prev(); });
    document.addEventListener("keydown", function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey || viewing()) return;
      var t = e.target && e.target.tagName;
      if (t === "INPUT" || t === "TEXTAREA") return;
      var r = stage.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      if (e.key === "ArrowRight") { touched = true; next(); e.preventDefault(); }
      if (e.key === "ArrowLeft") { touched = true; prev(); e.preventDefault(); }
    });

    /* the hand opens on hover and closes a beat after the pointer goes */
    var closing = 0, openedAt = 0, px = 0, settle = 0;
    function pick() {
      if (!fan) return;
      var at = (px - shift) / step;
      /* a little stickiness, so resting on a boundary never flips back and forth */
      if (Math.abs(at - want) < 0.65) return;
      want = Math.max(minSlot, Math.min(maxSlot, Math.round(at)));
      if (want !== focus) run();
    }
    function track(e) {
      var r = stage.getBoundingClientRect();
      px = e.clientX - r.left - r.width / 2;
    }
    function openFan() {
      clearTimeout(closing);
      if (fan) return;
      fan = true; openedAt = performance.now();
      label(); run();
      clearTimeout(settle);
      settle = setTimeout(pick, 230);
    }
    function closeFan() {
      clearTimeout(closing); clearTimeout(settle);
      if (!fan) return;
      fan = false; want = 0;
      label(); run();
    }

    /* swipe */
    var start = null, swiped = false;
    stage.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      start = { x: e.clientX, y: e.clientY };
      swiped = false;
    });
    stage.addEventListener("pointermove", function (e) {
      if (fan) {
        track(e);
        if (performance.now() - openedAt > 230) pick();
        return;
      }
      if (!start || swiped && !drag) return;
      var dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!drag) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
        swiped = true; touched = true;
        drag = stateOf(order[0]);
        drag.phase = ""; drag.wake = 0;
        start.px = e.clientX; start.pt = e.timeStamp; start.v = 0;
      }
      /* the top card goes where the finger goes */
      var gap = Math.max(1, e.timeStamp - start.pt);
      start.v = start.v * 0.5 + (e.clientX - start.px) / gap * 500;
      start.px = e.clientX; start.pt = e.timeStamp;
      if (reduceMotion) return;
      drag.p.x = dx; drag.p.y = -Math.abs(dx) * 0.06; drag.p.r = drag.rot + dx * 0.05;
      paint(drag);
    });
    function endPointer(e) {
      var s = drag, from = start;
      drag = null; start = null;
      if (!s || !from) return;
      var dx = e.clientX - from.x, v = e.timeStamp - from.pt > 80 ? 0 : from.v;
      if (e.type === "pointercancel") { dx = 0; v = 0; }
      s.v.x = v;
      /* far enough or fast enough and it leaves that way, otherwise it falls back */
      if (Math.abs(dx + v * 0.15) > 80) next(dx + v * 0.15); else run();
    }
    stage.addEventListener("pointerup", endPointer);
    stage.addEventListener("pointercancel", endPointer);
    stage.addEventListener("pointerenter", function (e) {
      hover = true;
      if (finePointer && !reduceMotion && e.pointerType !== "touch") { track(e); openFan(); }
    });
    stage.addEventListener("pointerleave", function (e) {
      endPointer(e); hover = false;
      clearTimeout(closing);
      closing = setTimeout(closeFan, 160);
    });
    window.addEventListener("resize", function () { measure(); run(); });
    stage.addEventListener("click", function (e) {
      if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false; }
    }, true);

    /* turns itself until someone touches it */
    if (!reduceMotion) setInterval(function () {
      if (touched || hover || held || fan || document.hidden || viewing()) return;
      var r = stage.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      next();
    }, 4800);

    /* pull one card out of the pile and lay it on top */
    function show(c) {
      closeFan();
      if (order[0] === c) return;
      order.splice(order.indexOf(c), 1);
      order.unshift(c);
      stateOf(c).phase = "in";
      label(); run();
    }
    return { show: show, hold: function (on) { held = on; } };
  })();

  /* ---------- the hero list: each section pulls its own card up ---------- */
  (function peek() {
    if (!pile) return;
    var list = $(".index"), t = 0;
    if (!list) return;
    $$("a", list).forEach(function (a) {
      var card = $('.card[data-for="' + a.getAttribute("href").slice(1) + '"]');
      if (!card) return;
      function soon() { clearTimeout(t); t = setTimeout(function () { pile.show(card); }, 110); }
      if (finePointer) a.addEventListener("pointerenter", soon);
      a.addEventListener("focus", function () { if (a.matches(":focus-visible")) soon(); });
    });
    list.addEventListener("pointerenter", function () { pile.hold(true); });
    list.addEventListener("pointerleave", function () { clearTimeout(t); pile.hold(false); });
  })();

  /* ---------- the documents: drag the strip, let go and it glides ---------- */
  (function deck() {
    $$(".deck").forEach(function (d) {
      var s = null, dragged = false, v = 0, raf = 0, docs = $$(".doc", d);
      function edges() {
        var max = d.scrollWidth - d.clientWidth;
        d.classList.toggle("more-l", d.scrollLeft > 4);
        d.classList.toggle("more-r", d.scrollLeft < max - 4);
        if (reduceMotion || !d.clientWidth) return;
        /* each paper turns to face the middle of the strip as it goes by */
        var mid = d.scrollLeft + d.clientWidth / 2;
        docs.forEach(function (c) {
          var f = (c.offsetLeft - d.offsetLeft + c.offsetWidth / 2 - mid) / (d.clientWidth / 2);
          f = Math.max(-1.2, Math.min(1.2, f));
          c.style.transform = "perspective(800px) rotateY(" + (f * -24).toFixed(2) + "deg) scale(" + (1.03 - Math.abs(f) * 0.09).toFixed(3) + ")";
        });
      }
      d.addEventListener("scroll", edges, { passive: true });
      window.addEventListener("resize", edges);
      edges();
      d.addEventListener("dragstart", function (e) { e.preventDefault(); });
      d.addEventListener("pointerdown", function (e) {
        cancelAnimationFrame(raf);
        dragged = false;
        if (e.pointerType !== "mouse" || e.button !== 0) return; /* touch already scrolls well */
        s = { x: e.clientX, left: d.scrollLeft, px: e.clientX, pt: e.timeStamp };
        v = 0;
      });
      window.addEventListener("pointermove", function (e) {
        if (!s) return;
        var dx = e.clientX - s.x;
        if (!dragged && Math.abs(dx) < 6) return;
        dragged = true;
        d.classList.add("dragging");
        d.scrollLeft = s.left - dx;
        var dt = Math.max(1, e.timeStamp - s.pt);
        v = v * 0.6 + ((s.px - e.clientX) / dt) * 0.4;
        s.px = e.clientX; s.pt = e.timeStamp;
      });
      function up(e) {
        if (!s) return;
        if (e.timeStamp - s.pt > 80) v = 0;
        s = null;
        d.classList.remove("dragging");
        if (!dragged || reduceMotion) return;
        var last = performance.now(), pos = d.scrollLeft;
        (function glide(now) {
          var dt = Math.min(34, Math.max(0, now - last)); last = now;
          pos += v * dt; v *= Math.exp(-dt / 300);
          d.scrollLeft = pos;
          if (Math.abs(v) > 0.02) raf = requestAnimationFrame(glide);
        })(last);
      }
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
      d.addEventListener("click", function (e) {
        if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; }
      }, true);
    });
  })();

  /* ---------- press: narrow the long list down ----------
     The kind comes from the link and the wording, so new rows need nothing extra. */
  (function find() {
    var box = $("#find"), list = $("#pressList"), q = $("#findQ"), none = $("#findNone"), n = $("#findN");
    if (!box || !list || !q) return;
    var SOCIAL = /^(facebook|instagram|x|linkedin|tiktok|threads)\.com$/;
    var WATCH = /^(youtube\.com|podcasts\.apple\.com)$/;
    function plain(t) { return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
    var rows = $$("li", list).map(function (li) {
      var f = $(".fav", li), dom = f ? f.getAttribute("data-domain") : "", d = $(".pr-d", li).textContent;
      return { li: li, a: $(".pr", li), text: plain($$(".pr-o, .pr-d, .pr-w", li).map(function (s) { return s.textContent; }).join(" ")),
        kind: WATCH.test(dom) || /\(video\)|news bulletin/i.test(d) ? "watch" : SOCIAL.test(dom) ? "social" : "article" };
    });
    var chips = $$(".chip", box), kind = "all";
    chips.forEach(function (c) {
      var k = c.getAttribute("data-kind"), b = document.createElement("b");
      b.textContent = rows.filter(function (r) { return k === "all" || r.kind === k; }).length;
      c.appendChild(b);
      c.addEventListener("click", function () { kind = k; apply(); });
    });
    function onScreen(r) { return r.height && r.bottom > -100 && r.top < window.innerHeight + 100; }
    function apply() {
      var words = plain(q.value).split(/\s+/).filter(Boolean), shown = 0;
      var move = !reduceMotion && !!list.animate;
      rows.forEach(function (r) {
        r.a.classList.add("in"); r.a.style.transitionDelay = "";
        r.was = move && !r.li.hidden ? r.li.getBoundingClientRect() : null;
      });
      chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c.getAttribute("data-kind") === kind)); });
      rows.forEach(function (r) {
        var ok = (kind === "all" || r.kind === kind) && words.every(function (w) { return r.text.indexOf(w) > -1; });
        r.li.hidden = !ok;
        r.li.classList.toggle("first", ok && shown === 0);
        r.li.classList.toggle("second", ok && shown === 1);
        if (ok) shown++;
      });
      list.hidden = !shown;
      none.hidden = !!shown;
      n.textContent = shown + " of " + rows.length + " shown";
      if (!move) return;
      /* rows that stay glide to their new place, new ones fade in */
      rows.forEach(function (r) { if (r.li.getAnimations) r.li.getAnimations().forEach(function (a) { a.cancel(); }); });
      var now = rows.map(function (r) { return r.li.hidden ? null : r.li.getBoundingClientRect(); });
      rows.forEach(function (r, i) {
        var to = now[i], was = r.was;
        if (!to || !onScreen(to)) return;
        if (was && onScreen(was)) {
          var dx = was.left - to.left, dy = was.top - to.top;
          if (dx || dy) r.li.animate([{ transform: "translate(" + dx + "px, " + dy + "px)" }, { transform: "none" }], { duration: 380, easing: EASE });
        } else r.li.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: EASE });
      });
    }
    var first = rows.slice(0, 2);
    if (first[0]) first[0].li.classList.add("first");
    if (first[1]) first[1].li.classList.add("second");
    q.addEventListener("input", apply);
    q.addEventListener("keydown", function (e) { if (e.key === "Escape" && q.value) { q.value = ""; apply(); e.preventDefault(); } });
    $("#findClear").addEventListener("click", function () { q.value = ""; kind = "all"; apply(); q.focus({ preventScroll: true }); });
    box.hidden = false;
  })();

  /* ---------- the toys ---------- */
  /* give them a real thickness: a stack of thin slices, two side walls and a back */
  (function solids() {
    if (reduceMotion) return;
    function add(to, cls, z) {
      var i = document.createElement("i");
      i.className = cls;
      if (z !== undefined) i.style.transform = "translateZ(" + z + "px)";
      to.appendChild(i);
      return i;
    }
    $$(".phone-body, .tile-body").forEach(function (b) {
      var phone = b.classList.contains("phone-body"), half = phone ? 6 : 8;
      b.parentNode.parentNode.classList.add("solid");
      for (var z = -half; z <= half; z += 2) if (z) add(b, "slab", z);
      add(b, "side side-l"); add(b, "side side-r");
      add(b, "glare");
      var back = add(b, "rear");
      if (phone) add(back, "lens");
      else { var im = $("img", b).cloneNode(); im.loading = "eager"; back.appendChild(im); }
    });
    $$(".ticket-body").forEach(function (b) {
      var face = $("img", b);
      b.parentNode.parentNode.classList.add("solid");
      [-2, -1, 0, 1, 2].forEach(function (z) {
        var im = face.cloneNode();
        im.alt = ""; im.className = z === -2 ? "t-back" : "t-edge";
        im.style.transform = "translateZ(" + z + "px)" + (z === -2 ? " rotateY(180deg)" : "");
        b.appendChild(im);
      });
    });
  })();

  /* the phone, the ticket and the logo tiles lean toward the pointer.
     Drag one and it turns with you; flick or tap it and it spins, then settles.
     Each does one full turn when you first reach it, and scrolling past swings it. */
  (function spin() {
    if (reduceMotion) return;
    $$(".phone, .ticket3d, .tile").forEach(function (el) {
      var t = el.querySelector(".phone-tilt, .ticket-tilt, .tile-tilt");
      if (!t) return;
      var y = 0, x = 0, vy = 0, vx = 0, base = 0, leanY = 0, leanX = 0;
      var hold = null, dragged = false, raf = 0, last = 0;
      function paint() {
        t.style.transform = "rotateX(" + x.toFixed(2) + "deg) rotateY(" + y.toFixed(2) + "deg)";
        var a = y * Math.PI / 180;
        el.style.setProperty("--gx", (50 - Math.sin(a) * 130).toFixed(1) + "%");
        el.style.setProperty("--go", Math.min(1, Math.abs(Math.sin(a)) * 2.4).toFixed(2));
      }
      function frame(now) {
        var left = Math.min(0.05, Math.max(0.001, (now - last) / 1000)), ty = base + leanY;
        last = now;
        /* small fixed steps, so a slow frame never makes the spring overshoot */
        while (left > 0) {
          var dt = Math.min(0.008, left); left -= dt;
          if (!hold) { vy += (-70 * (y - ty) - 11 * vy) * dt; y += vy * dt; }
          vx += (-90 * (x - leanX) - 15 * vx) * dt; x += vx * dt;
        }
        var busy = hold || Math.abs(y - ty) + Math.abs(x - leanX) > 0.05 || Math.abs(vy) + Math.abs(vx) > 0.5;
        if (!busy) { y = leanY; x = leanX; base = 0; vy = vx = 0; }
        paint();
        raf = busy ? requestAnimationFrame(frame) : 0;
      }
      function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
      if ("IntersectionObserver" in window) {
        var seen = false, near = false;
        new IntersectionObserver(function (en) {
          near = en[en.length - 1].isIntersecting;
          if (near && !seen) { seen = true; y -= 360; run(); }
        }, { threshold: 0.35 }).observe(el);
        var was = window.scrollY;
        window.addEventListener("scroll", function () {
          var d = window.scrollY - was; was = window.scrollY;
          if (!near || hold) return;
          vy += Math.max(-40, Math.min(40, d)) * 0.9;
          run();
        }, { passive: true });
      }
      el.addEventListener("pointerdown", function (e) {
        if (e.button !== 0) return;
        dragged = false;
        hold = { x0: e.clientX, x: e.clientX, t: e.timeStamp };
        vy = 0;
        run();
      });
      el.addEventListener("pointermove", function (e) {
        if (hold) {
          if (!dragged && Math.abs(e.clientX - hold.x0) > 5) {
            dragged = true;
            el.classList.add("held");
            if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
          }
          if (dragged) {
            var turn = (e.clientX - hold.x) * 0.9, dt = Math.max(1, e.timeStamp - hold.t) / 1000;
            y += turn; vy = vy * 0.5 + (turn / dt) * 0.5;
          }
          hold.x = e.clientX; hold.t = e.timeStamp;
          return;
        }
        if (!finePointer || e.pointerType === "touch") return;
        var r = el.getBoundingClientRect();
        leanY = ((e.clientX - r.left) / r.width - 0.5) * 24;
        leanX = -((e.clientY - r.top) / r.height - 0.5) * 24;
        run();
      });
      function release(e) {
        if (!hold) return;
        if (e.timeStamp - hold.t > 80) vy = 0;
        hold = null;
        el.classList.remove("held");
        if (dragged) {
          vy = Math.max(-1600, Math.min(1600, vy));
          leanX = leanY = 0;
          base = Math.round((y + vy * 0.3) / 360) * 360; /* always lands face up */
        } else if (e.type === "pointerup" && !el.classList.contains("ticket3d")) base += 360;
        run();
      }
      el.addEventListener("pointerup", release);
      el.addEventListener("pointercancel", release);
      el.addEventListener("pointerleave", function () { if (!hold) { leanX = leanY = 0; run(); } else if (!dragged) hold = null; });
      el.addEventListener("dragstart", function (e) { e.preventDefault(); });
      el.addEventListener("click", function (e) {
        if (dragged) { e.preventDefault(); e.stopImmediatePropagation(); dragged = false; }
      }, true);
    });
  })();

  /* nothing keeps moving once its section is off screen */
  (function rest() {
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.target.classList.toggle("away", !en.isIntersecting); });
    }, { rootMargin: "150px 0px" });
    $$(".sec, .e-toy").forEach(function (s) { io.observe(s); });
  })();

  /* sparks off the Lumin logo */
  (function sparks() {
    if (reduceMotion || !document.body.animate) return;
    $$(".spark").forEach(function (el) {
      var last = 0;
      function burst() {
        var now = Date.now();
        if (now - last < 350) return;
        last = now;
        for (var i = 0; i < 12; i++) {
          var s = document.createElement("i");
          s.className = "sp";
          var size = 5 + Math.random() * 7;
          s.style.width = s.style.height = size.toFixed(1) + "px";
          s.style.margin = (-size / 2).toFixed(1) + "px 0 0 " + (-size / 2).toFixed(1) + "px";
          if (i % 3 === 0) s.style.background = "#2a5be3";
          el.appendChild(s);
          var ang = Math.random() * Math.PI * 2, dist = 30 + Math.random() * 46;
          var dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - 10;
          var a = s.animate([
            { transform: "translate(0, 0) scale(0) rotate(0deg)", opacity: 1 },
            { transform: "translate(" + (dx * 0.6).toFixed(1) + "px, " + (dy * 0.6).toFixed(1) + "px) scale(1.1) rotate(90deg)", opacity: 1, offset: 0.45 },
            { transform: "translate(" + dx.toFixed(1) + "px, " + (dy + 14).toFixed(1) + "px) scale(0) rotate(180deg)", opacity: 0 }
          ], { duration: 650 + Math.random() * 400, easing: EASE });
          a.onfinish = (function (node) { return function () { node.remove(); }; })(s);
        }
      }
      el.addEventListener("pointerenter", burst);
      el.addEventListener("click", burst);
      el.addEventListener("touchstart", burst, { passive: true });
    });
  })();

  /* ---------- keys 1 to 5 jump to sections ---------- */
  (function keys() {
    var ids = ["work", "education", "recognition", "press", "contact"];
    document.addEventListener("keydown", function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey || viewing()) return;
      var t = e.target && e.target.tagName;
      if (t === "INPUT" || t === "TEXTAREA") return;
      var i = parseInt(e.key, 10);
      if (!(i >= 1 && i <= 5)) return;
      var el = document.getElementById(ids[i - 1]);
      if (el) el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
  })();

  /* ---------- copy the address ---------- */
  (function copy() {
    var btn = $("#ctCopy");
    if (!btn) return;
    var t = null;
    btn.addEventListener("click", function () {
      function done(label) {
        btn.textContent = label;
        if (t) clearTimeout(t);
        t = setTimeout(function () { btn.textContent = "Copy"; }, 1500);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText("shashankmadala09@gmail.com").then(function () { done("Copied"); }, function () { done("Failed"); });
      } else { done("Select it"); }
    });
  })();

  /* ---------- the big words, set letter by letter ---------- */
  (function letters() {
    if (reduceMotion || !document.body.animate) return;
    /* the whole word stays readable to a screen reader; the pieces are only for show */
    function split(h, text) {
      var show = document.createElement("span"), out = [];
      show.className = "ltrs"; show.setAttribute("aria-hidden", "true");
      text.split(" ").forEach(function (w, i) {
        if (i) show.appendChild(document.createTextNode(" "));
        var word = document.createElement("span");
        word.className = "word";
        w.split("").forEach(function (ch) {
          var l = document.createElement("span");
          l.className = "ltr"; l.textContent = ch;
          word.appendChild(l); out.push(l);
        });
        show.appendChild(word);
      });
      h.replaceChild(show, h.firstChild);
      return out;
    }
    var SPRING = "cubic-bezier(0.2, 1.35, 0.4, 1)";
    function rise(ls, gap, wait) {
      ls.forEach(function (l, i) {
        l.animate([{ transform: "translateY(0.7em) rotate(" + (i % 2 ? 9 : -9) + "deg)", opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: "none", opacity: 1 }],
          { duration: 620, delay: wait + i * gap, easing: SPRING, fill: "backwards" });
      });
    }

    /* the name: letters rise in, then lift when the pointer passes over them */
    var name = $(".name");
    if (name) {
      name.setAttribute("aria-label", name.textContent);
      var ls = split(name, name.textContent);
      rise(ls, 26, 80);
      if (finePointer) {
        var st = ls.map(function (l) { return { el: l, y: 0, v: 0, t: 0 }; }), raf = 0, last = 0;
        var frame = function (now) {
          var left = Math.min(0.05, (now - last) / 1000), busy = false; last = now;
          while (left > 0) {
            var dt = Math.min(0.008, left); left -= dt;
            st.forEach(function (s) { s.v += (-260 * (s.y - s.t) - 15 * s.v) * dt; s.y += s.v * dt; });
          }
          st.forEach(function (s) {
            if (Math.abs(s.y - s.t) > 0.05 || Math.abs(s.v) > 0.5) busy = true; else { s.y = s.t; s.v = 0; }
            s.el.style.translate = "0 " + s.y.toFixed(2) + "px";
          });
          raf = busy ? requestAnimationFrame(frame) : 0;
        };
        var go = function () { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
        name.addEventListener("pointermove", function (e) {
          var box = name.getBoundingClientRect();
          st.forEach(function (s) {
            var x = box.left + s.el.offsetLeft - name.offsetLeft + s.el.offsetWidth / 2, y = box.top + s.el.offsetTop - name.offsetTop + s.el.offsetHeight / 2;
            var d = Math.hypot(e.clientX - x, (e.clientY - y) * 0.8) / s.el.offsetHeight;
            s.t = -0.2 * s.el.offsetHeight * Math.exp(-d * d * 2.2);
          });
          go();
        });
        name.addEventListener("pointerleave", function () { st.forEach(function (s) { s.t = 0; }); go(); });
      }
    }

    /* section words do the same when you reach them, and the count runs up */
    if (!("IntersectionObserver" in window)) return;
    var heads = [];
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var h = heads.filter(function (x) { return x.el === en.target; })[0];
        h.el.classList.add("in");
        rise(h.ls, 34, 0);
        if (h.n) count(h.n, h.ls.length * 34);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    function count(n, wait) {
      var end = parseInt(n.textContent, 10), t0 = performance.now() + wait;
      n.style.minWidth = n.offsetWidth + "px";
      n.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 480, delay: wait, easing: SPRING, fill: "backwards" });
      setTimeout(function () { n.textContent = end; }, wait + 1000); /* always ends on the real number */
      (function tick(now) {
        var k = Math.max(0, Math.min(1, (now - t0) / 800));
        n.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      })(performance.now());
    }
    $$(".sec-head").forEach(function (el) {
      var h = $("h2", el), n = $(".sec-n", h), word = h.firstChild.textContent;
      h.setAttribute("aria-label", word + (n ? ", " + n.textContent : ""));
      heads.push({ el: el, ls: split(h, word), n: n });
      el.classList.add("head");
      io.observe(el);
    });
  })();
  document.documentElement.classList.add("ready");

  /* ---------- reveals, dealt in a few at a time ---------- */
  (function reveals() {
    var items = $$(".entry, .sub, .doc, .hn, .find, .pr, .ct-mail, .ct-links");
    if (reduceMotion || !("IntersectionObserver" in window)) return;
    items.forEach(function (el) { el.classList.add("reveal"); });
    var io = new IntersectionObserver(function (entries) {
      var k = 0;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.style.transitionDelay = (Math.min(k, 6) * 40) + "ms";
        k++;
        el.classList.add("in");
        el.addEventListener("transitionend", function clear() { el.style.transitionDelay = ""; el.removeEventListener("transitionend", clear); });
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -3% 0px", threshold: 0 });
    items.forEach(function (el) { io.observe(el); });
  })();

})();
