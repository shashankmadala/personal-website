/* ============================================================
   shashankmadala.com
   The clock, the desk you can push around, the viewer, favicons
   for outlets and orgs, the honors fold, keyboard jumps, copy.
   No dependencies.
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var wide = window.matchMedia("(min-width: 981px)");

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

  /* ---------- bar hairline once scrolled ---------- */
  (function bar() {
    var bar = $(".bar");
    if (!bar) return;
    function onScroll() { bar.classList.toggle("scrolled", (window.scrollY || 0) > 8); }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  })();

  /* ---------- favicons for outlets and organizations ----------
     Google's favicon service, with the serif initial as the fallback. */
  (function favicons() {
    $$("img.fav[data-domain]").forEach(function (img) {
      img.addEventListener("error", function () { img.classList.add("x"); });
      img.src = "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(img.getAttribute("data-domain")) + "&sz=64";
    });
  })();

  /* ---------- viewer ---------- */
  var viewer = (function () {
    var lb = $("#lb"), img = $("#lbImg"), cap = $("#lbCap"), close = $("#lbClose");
    if (!lb || !img) return null;
    var lastFocus = null;
    function open(src, text) {
      lastFocus = document.activeElement;
      img.src = src;
      img.alt = text || "";
      cap.textContent = text || "";
      lb.hidden = false;
      document.body.style.overflow = "hidden";
      close.focus();
    }
    function hide() {
      lb.hidden = true;
      img.src = "";
      document.body.style.overflow = "";
      if (lastFocus && lastFocus.focus) lastFocus.focus();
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
    if (src && viewer) viewer.open(src, el.getAttribute("data-cap") || "");
  }

  $$(".th, .doc").forEach(function (b) {
    b.addEventListener("click", function () { openThing(b); });
  });

  /* ---------- the desk ----------
     Objects sit at percentage positions. On a wide screen with a mouse they
     become draggable; a press without movement opens the viewer. On small
     screens the desk is a strip and a tap opens. */
  (function desk() {
    var desk = $("#desk");
    if (!desk) return;
    var objs = $$(".obj", desk);
    var reset = $("#deskReset");
    var z = 10;
    var moved = {};

    function place(o) {
      var r = desk.getBoundingClientRect();
      var x = parseFloat(o.style.getPropertyValue("--x")) || 0;
      var y = parseFloat(o.style.getPropertyValue("--y")) || 0;
      var w = parseFloat(o.style.getPropertyValue("--w")) || 180;
      o.style.left = Math.round((r.width - w) * x / 100) + "px";
      o.style.top = Math.round((r.height - o.offsetHeight) * y / 100) + "px";
    }
    function placeAll() { objs.forEach(place); }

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
          if (!start) return;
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
      desk.classList.add("settling");
      moved = {};
      placeAll();
      objs.forEach(function (o) { o.style.zIndex = ""; });
      setTimeout(function () { desk.classList.remove("settling"); }, 700);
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
      rows.forEach(function (r) { r.hidden = !open; });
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

  /* ---------- quiet reveals ---------- */
  (function reveals() {
    var items = $$(".entry, .hn, .pr, .doc, .sec-head, .also, .deck-more, .ct-mail, .ct-links");
    if (reduceMotion || !("IntersectionObserver" in window)) return;
    items.forEach(function (el) { el.classList.add("reveal"); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        io.unobserve(en.target);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });
    items.forEach(function (el) { io.observe(el); });
  })();

})();
