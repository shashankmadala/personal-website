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
     Nine cards in a stack. Next sends the top card off to the right and
     under the rest; previous brings the bottom card back in from the
     left. Arrows, the keyboard, a swipe, or just waiting all turn it. */
  (function pile() {
    var stage = $("#pileStage");
    if (!stage) return;
    var cards = $$(".card", stage);
    var n = cards.length;
    if (!n) return;
    var order = cards.slice();
    var cap = $("#pileCap"), num = $("#pileN");
    var rots = [-3, 2.5, -2, 3.5, -4, 1.5, -1, 4, -2.5];
    var busy = false, touched = false, hover = false;
    cards.forEach(function (c, i) { c.style.setProperty("--rr", rots[i % rots.length]); });

    function fanSpots() {
      var w = stage.clientWidth;
      var step = Math.max(14, Math.min(34, w / 22));
      order.forEach(function (c, k) {
        var j = Math.ceil(k / 2), side = k % 2 ? -1 : 1;
        c.style.setProperty("--j", j);
        c.style.setProperty("--fx", (side * j * step * (side < 0 ? 0.6 : 1.15)).toFixed(1) + "px");
        c.style.setProperty("--fy", (j * j * 2 - 34) + "px");
        c.style.setProperty("--fr", (side * j * 7) + "deg");
      });
    }
    function layout() {
      fanSpots();
      order.forEach(function (c, k) {
        c.style.setProperty("--k", k);
        c.style.zIndex = n - k;
        c.classList.toggle("top", k === 0);
        c.tabIndex = k === 0 ? 0 : -1;
        c.setAttribute("aria-hidden", k === 0 ? "false" : "true");
      });
      var top = order[0];
      if (cap) cap.textContent = top.getAttribute("data-cap") || top.textContent.trim().slice(0, 80);
      if (num) num.textContent = (cards.indexOf(top) + 1) + " of " + n;
    }
    function next() {
      if (busy) return;
      busy = true;
      var c = order.shift();
      c.style.setProperty("--tx", "0deg"); c.style.setProperty("--ty", "0deg");
      c.classList.add("leave");
      setTimeout(function () {
        order.push(c);
        c.classList.remove("leave");
        layout();
        setTimeout(function () { busy = false; }, 420);
      }, reduceMotion ? 0 : 300);
    }
    function prev() {
      if (busy) return;
      busy = true;
      var c = order.pop();
      order.unshift(c);
      c.classList.add("enter");
      layout();
      void c.offsetWidth;
      c.classList.remove("enter");
      setTimeout(function () { busy = false; }, 520);
    }
    layout();

    var nextBtn = $("#pileNext"), prevBtn = $("#pilePrev");
    if (nextBtn) nextBtn.addEventListener("click", function () { touched = true; next(); });
    if (prevBtn) prevBtn.addEventListener("click", function () { touched = true; prev(); });
    document.addEventListener("keydown", function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var t = e.target && e.target.tagName;
      if (t === "INPUT" || t === "TEXTAREA") return;
      var r = stage.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      if (e.key === "ArrowRight") { touched = true; next(); e.preventDefault(); }
      if (e.key === "ArrowLeft") { touched = true; prev(); e.preventDefault(); }
    });

    /* swipe, and a tilt toward the pointer on the top card */
    var start = null, swiped = false;
    stage.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      start = { x: e.clientX, y: e.clientY };
      swiped = false;
    });
    stage.addEventListener("pointermove", function (e) {
      var top = order[0];
      if (start) {
        var dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (!swiped && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          swiped = true; touched = true;
          if (dx < 0) next(); else prev();
        }
        return;
      }
      if (!finePointer || reduceMotion || e.target.closest(".card") !== top) return;
      var r = top.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      top.style.setProperty("--tx", (px * 12).toFixed(2) + "deg");
      top.style.setProperty("--ty", (-py * 12).toFixed(2) + "deg");
    });
    function endPointer() { start = null; }
    stage.addEventListener("pointerup", endPointer);
    stage.addEventListener("pointercancel", endPointer);
    stage.addEventListener("pointerleave", function () {
      start = null; hover = false;
      order[0].style.setProperty("--tx", "0deg"); order[0].style.setProperty("--ty", "0deg");
    });
    stage.addEventListener("pointerenter", function (e) {
      hover = true;
      if (finePointer && !reduceMotion && e.pointerType !== "touch") { fanSpots(); stage.classList.add("fan"); }
    });
    stage.addEventListener("pointerleave", function () { stage.classList.remove("fan"); });
    window.addEventListener("resize", fanSpots);
    stage.addEventListener("click", function (e) {
      if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false; }
    }, true);

    /* turns itself until someone touches it */
    if (!reduceMotion) setInterval(function () {
      if (touched || hover || document.hidden) return;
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
