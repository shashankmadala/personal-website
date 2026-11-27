/* ============================================================
   shashankmadala.com
   The clock, the bar that knows where you are, the desk you can
   push around, a viewer that grows out of the thing you clicked,
   favicons for outlets and orgs, the honors fold, keyboard jumps,
   copy, and the toys: sparks, a flag, and two things that tilt
   toward the pointer. No dependencies.
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var wide = window.matchMedia("(min-width: 981px)");
  var EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------- the clock, Robbinsville time ---------- */
  (function clock() {
    var el = $("#clock");
    if (!el || !window.Intl) return;
    var fmt;
    try {
      fmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true, timeZoneName: "short" });
    } catch (e) { return; }
    function tick() { el.textContent = fmt.format(new Date()); }
    tick();
    setInterval(tick, 1000);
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

  $$(".th, .doc, .ticket3d").forEach(function (b) {
    b.addEventListener("click", function () { openThing(b); });
  });

  /* ---------- the desk ----------
     Objects sit at percentage positions. On a wide screen with a mouse they
     become draggable and tilt toward the pointer; a press without movement
     opens the viewer. On small screens the desk is a strip and a tap opens. */
  (function desk() {
    var desk = $("#desk");
    if (!desk) return;
    var objs = $$(".obj", desk);
    var reset = $("#deskReset");
    var shuffle = $("#deskShuffle");
    var z = 10;
    var moved = {};
    var home = objs.map(function (o) {
      return { x: o.style.getPropertyValue("--x"), y: o.style.getPropertyValue("--y"), r: o.style.getPropertyValue("--r") };
    });

    function place(o) {
      var r = desk.getBoundingClientRect();
      var x = parseFloat(o.style.getPropertyValue("--x")) || 0;
      var y = parseFloat(o.style.getPropertyValue("--y")) || 0;
      var w = parseFloat(o.style.getPropertyValue("--w")) || 180;
      o.style.left = Math.round((r.width - w) * x / 100) + "px";
      o.style.top = Math.round((r.height - o.offsetHeight) * y / 100) + "px";
    }
    function placeAll() { objs.forEach(place); }
    function tilt(o, e) {
      if (reduceMotion) return;
      var r = o.getBoundingClientRect();
      var dx = (e.clientX - r.left) / r.width - 0.5;
      var dy = (e.clientY - r.top) / r.height - 0.5;
      o.style.transform = "perspective(700px) rotateX(" + (-dy * 10).toFixed(2) + "deg) rotateY(" + (dx * 10).toFixed(2) + "deg)";
    }
    function settle(fn) {
      desk.classList.add("settling");
      moved = {};
      fn();
      placeAll();
      objs.forEach(function (o) { o.style.zIndex = ""; });
      setTimeout(function () { desk.classList.remove("settling"); }, 750);
    }

    function enableDrag() {
      objs.forEach(function (o) {
        var start = null, dragged = false;
        o.addEventListener("pointerdown", function (e) {
          if (e.button !== 0 || !wide.matches) return;
          start = { x: e.clientX, y: e.clientY, l: o.offsetLeft, t: o.offsetTop };
          dragged = false;
          o.setPointerCapture(e.pointerId);
          o.style.zIndex = ++z;
          o.classList.add("grab");
          desk.classList.remove("settling");
        });
        o.addEventListener("pointermove", function (e) {
          if (!start) { tilt(o, e); return; }
          var dx = e.clientX - start.x, dy = e.clientY - start.y;
          if (!dragged && Math.abs(dx) + Math.abs(dy) > 4) dragged = true;
          if (!dragged) return;
          var r = desk.getBoundingClientRect();
          var nl = Math.max(-o.offsetWidth * 0.4, Math.min(r.width - o.offsetWidth * 0.6, start.l + dx));
          var nt = Math.max(-o.offsetHeight * 0.3, Math.min(r.height - o.offsetHeight * 0.5, start.t + dy));
          o.style.left = nl + "px";
          o.style.top = nt + "px";
          moved[objs.indexOf(o)] = true;
        });
        o.addEventListener("pointerleave", function () { o.style.transform = ""; });
        function end(e) {
          if (!start) return;
          start = null;
          o.classList.remove("grab");
          try { o.releasePointerCapture(e.pointerId); } catch (err) {}
        }
        o.addEventListener("pointerup", end);
        o.addEventListener("pointercancel", end);
        o.addEventListener("click", function (e) {
          if (dragged) { e.preventDefault(); dragged = false; return; }
          openThing(o);
        });
      });
    }

    if (wide.matches && finePointer) {
      placeAll();
      enableDrag();
      window.addEventListener("resize", function () {
        if (!wide.matches) return;
        objs.forEach(function (o, i) { if (!moved[i]) place(o); });
      });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeAll);
      window.addEventListener("load", function () { objs.forEach(function (o, i) { if (!moved[i]) place(o); }); });
    } else {
      objs.forEach(function (o) { o.addEventListener("click", function () { openThing(o); }); });
    }

    if (reset) reset.addEventListener("click", function () {
      settle(function () {
        objs.forEach(function (o, i) {
          o.style.setProperty("--x", home[i].x);
          o.style.setProperty("--y", home[i].y);
          o.style.setProperty("--r", home[i].r);
        });
      });
    });
    if (shuffle) shuffle.addEventListener("click", function () {
      settle(function () {
        objs.forEach(function (o) {
          o.style.setProperty("--x", Math.round(Math.random() * 100) + "%");
          o.style.setProperty("--y", Math.round(Math.random() * 100) + "%");
          o.style.setProperty("--r", (Math.random() * 18 - 9).toFixed(1) + "deg");
        });
      });
    });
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

  /* the flag is fourteen strips of one picture, each a little out of phase */
  (function flag() {
    $$(".flag-cloth").forEach(function (cloth) {
      for (var i = 0; i < 14; i++) {
        var b = document.createElement("b");
        b.style.setProperty("--i", i);
        cloth.appendChild(b);
      }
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

  /* ---------- honors fold ---------- */
  (function fold() {
    var btn = $("#moreHonors");
    var list = $("#honors");
    if (!btn || !list) return;
    var rows = $$(".hn[hidden]", list);
    var open = false;
    btn.addEventListener("click", function () {
      open = !open;
      rows.forEach(function (r, i) {
        r.hidden = !open;
        if (open && !reduceMotion && r.animate) {
          r.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 400, delay: i * 40, easing: EASE, fill: "backwards" });
        }
      });
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.textContent = open ? "Show fewer" : "See " + rows.length + " more";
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
    var items = $$(".sec-head, .entry, .sub, .doc, .hn, .more, .pr, .ct-mail, .ct-links");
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
