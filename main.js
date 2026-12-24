/* ============================================================
   shashankmadala.com
   The visit count, the bar that knows where you are, the pile of
   photos you flick through, a viewer that grows out of the thing
   you clicked, favicons for outlets and orgs, keyboard jumps, copy,
   and the toys: sparks and the things that tilt toward the pointer.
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

  /* ---------- viewer: the image grows out of what you clicked ---------- */
  var viewer = (function () {
    var lb = $("#lb"), img = $("#lbImg"), cap = $("#lbCap"), close = $("#lbClose");
    if (!lb || !img) return null;
    var lastFocus = null, fromRect = null, closing = false;

    function delta(rect) {
      var to = img.getBoundingClientRect();
      if (!to.width || !to.height) return null;
      return {
        dx: (rect.left + rect.width / 2) - (to.left + to.width / 2),
        dy: (rect.top + rect.height / 2) - (to.top + to.height / 2),
        sx: rect.width / to.width,
        sy: rect.height / to.height
      };
    }
    function grow() {
      if (reduceMotion || !img.animate) return;
      lb.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
      var d = fromRect ? delta(fromRect) : null;
      if (!d) {
        img.animate([{ transform: "scale(0.9)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 340, easing: EASE });
        return;
      }
      img.animate([
        { transform: "translate(" + d.dx + "px, " + d.dy + "px) scale(" + d.sx + ", " + d.sy + ")", borderRadius: "2px" },
        { transform: "none", borderRadius: "6px" }
      ], { duration: 480, easing: EASE });
      cap.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 400, delay: 220, easing: EASE, fill: "backwards" });
    }
    function open(src, text, fromEl) {
      lastFocus = document.activeElement;
      fromRect = fromEl && fromEl.getBoundingClientRect ? fromEl.getBoundingClientRect() : null;
      closing = false;
      img.alt = text || "";
      cap.textContent = text || "";
      img.style.visibility = "hidden";
      lb.hidden = false;
      document.body.style.overflow = "hidden";
      var done = false;
      function ready() {
        if (done) return;
        done = true;
        img.style.visibility = "";
        grow();
      }
      img.onload = ready;
      img.onerror = ready;
      img.src = src;
      if (img.complete && img.naturalWidth) ready();
      setTimeout(ready, 1500);
      close.focus();
    }
    var guard = null;
    function finish() {
      if (guard) { clearTimeout(guard); guard = null; }
      if (lb.hidden) return;
      lb.hidden = true;
      img.src = "";
      if (lb.getAnimations) lb.getAnimations().forEach(function (a) { a.cancel(); });
      document.body.style.overflow = "";
      closing = false;
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    function hide() {
      if (lb.hidden || closing) return;
      closing = true;
      var d = (!reduceMotion && img.animate && fromRect) ? delta(fromRect) : null;
      if (!d) { finish(); return; }
      guard = setTimeout(finish, 500);
      lb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: "ease-in", fill: "forwards" });
      var a = img.animate([
        { transform: "none", opacity: 1 },
        { transform: "translate(" + d.dx + "px, " + d.dy + "px) scale(" + d.sx + ", " + d.sy + ")", opacity: 0.3 }
      ], { duration: 300, easing: "cubic-bezier(0.4, 0, 0.6, 1)" });
      a.onfinish = finish;
      a.oncancel = finish;
    }
    close.addEventListener("click", hide);
    lb.addEventListener("click", function (e) { if (e.target === lb) hide(); });
    document.addEventListener("keydown", function (e) { if (!lb.hidden && e.key === "Escape") hide(); });
    return { open: open };
  })();

  function openThing(el) {
    var href = el.getAttribute("data-href");
    if (href) { window.open(href, "_blank", "noopener"); return; }
    var src = el.getAttribute("data-src");
    if (src && viewer) viewer.open(src, el.getAttribute("data-cap") || "", el.querySelector("img") || el);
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
  (function pile() {
    var stage = $("#pileStage");
    if (!stage) return;
    var cards = $$(".card", stage);
    var n = cards.length;
    if (!n) return;
    var order = cards.slice();
    var cap = $("#pileCap"), num = $("#pileN");
    var rots = [-3, 2.5, -2, 3.5, -4, 1.5, -1, 4, -2.5];
    var KEYS = ["x", "y", "r", "s", "o"];
    var touched = false, hover = false;
    var fan = false, focus = 0, want = 0, stepAt = 0, seq = 0;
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
          var side = s.phase === "out" ? 1 : -1;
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
        var speed = s.phase ? 15 : fan ? 11.5 : 12.5;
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
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    function next() {
      if (fan) { want = Math.min(maxSlot, want + 1); run(); return; }
      var c = order.shift(), s = stateOf(c);
      order.push(c);
      s.phase = "out"; s.seq = seq++;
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

    var nextBtn = $("#pileNext"), prevBtn = $("#pilePrev");
    if (nextBtn) nextBtn.addEventListener("click", function () { touched = true; closeFan(); next(); });
    if (prevBtn) prevBtn.addEventListener("click", function () { touched = true; closeFan(); prev(); });
    document.addEventListener("keydown", function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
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
      if (!start || swiped) return;
      var dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        swiped = true; touched = true;
        if (dx < 0) next(); else prev();
      }
    });
    function endPointer() { start = null; }
    stage.addEventListener("pointerup", endPointer);
    stage.addEventListener("pointercancel", endPointer);
    stage.addEventListener("pointerenter", function (e) {
      hover = true;
      if (finePointer && !reduceMotion && e.pointerType !== "touch") { track(e); openFan(); }
    });
    stage.addEventListener("pointerleave", function () {
      start = null; hover = false;
      clearTimeout(closing);
      closing = setTimeout(closeFan, 160);
    });
    window.addEventListener("resize", function () { measure(); run(); });
    stage.addEventListener("click", function (e) {
      if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false; }
    }, true);

    /* turns itself until someone touches it */
    if (!reduceMotion) setInterval(function () {
      if (touched || hover || fan || document.hidden) return;
      var r = stage.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      next();
    }, 4800);
  })();

  /* ---------- the toys ---------- */
  /* the phone and the ticket lean toward the pointer */
  (function lean() {
    if (!finePointer || reduceMotion) return;
    $$(".phone, .ticket3d").forEach(function (el) {
      var t = el.querySelector(".phone-tilt, .ticket-tilt");
      if (!t) return;
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - r.left) / r.width - 0.5;
        var dy = (e.clientY - r.top) / r.height - 0.5;
        t.style.transform = "rotateX(" + (-dy * 22).toFixed(2) + "deg) rotateY(" + (dx * 22).toFixed(2) + "deg)";
      });
      el.addEventListener("pointerleave", function () { t.style.transform = ""; });
    });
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
      if (e.metaKey || e.ctrlKey || e.altKey) return;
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

  /* ---------- reveals, dealt in a few at a time ---------- */
  (function reveals() {
    var items = $$(".sec-head, .entry, .sub, .doc, .hn, .pr, .ct-mail, .ct-links");
    if (reduceMotion || !("IntersectionObserver" in window)) return;
    items.forEach(function (el) { el.classList.add("reveal"); });
    var io = new IntersectionObserver(function (entries) {
      var k = 0;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.style.transitionDelay = (Math.min(k, 9) * 65) + "ms";
        k++;
        el.classList.add("in");
        el.addEventListener("transitionend", function clear() { el.style.transitionDelay = ""; el.removeEventListener("transitionend", clear); });
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });
    items.forEach(function (el) { io.observe(el); });
  })();

})();
