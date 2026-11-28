/* RafaX: theme, code copy buttons, scrollable tables and heading anchors */
(function () {
  "use strict";
  var root = document.documentElement;

  /* ---------- theme ---------- */
  var toggle = document.querySelector(".theme-toggle");
  function setTheme(t) {
    root.setAttribute("data-theme", t);
    try { localStorage.setItem("rafax-theme", t); } catch (e) {}
    if (toggle) toggle.setAttribute("aria-pressed", t === "dark" ? "true" : "false");
    document.dispatchEvent(new CustomEvent("rafax:themechange", { detail: t }));
  }
  if (toggle) {
    toggle.setAttribute("aria-pressed", root.getAttribute("data-theme") === "dark" ? "true" : "false");
    toggle.addEventListener("click", function () {
      setTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
    });
  }
  // if the system theme changes and the visitor never picked one, follow the system
  if (window.matchMedia) {
    var mq = window.matchMedia("(prefers-color-scheme: light)");
    var onChange = function (e) {
      var saved = null;
      try { saved = localStorage.getItem("rafax-theme"); } catch (err) {}
      if (!saved) {
        root.setAttribute("data-theme", e.matches ? "light" : "dark");
        document.dispatchEvent(new CustomEvent("rafax:themechange"));
      }
    };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
  }

  var prose = document.querySelector(".prose");
  if (!prose) return;

  /* ---------- code blocks: language + copy ---------- */
  var blocks = prose.querySelectorAll("div.highlighter-rouge, figure.highlight");
  Array.prototype.forEach.call(blocks, function (block) {
    if (block.closest(".code-block")) return;
    var pre = block.querySelector("pre");
    if (!pre) return;
    var lang = "";
    var m = (block.className || "").match(/language-([\w+#-]+)/);
    if (m) lang = m[1];
    if (lang === "plaintext" || lang === "text") lang = "text";

    var wrap = document.createElement("div");
    wrap.className = "code-block";
    block.parentNode.insertBefore(wrap, block);
    wrap.appendChild(block);

    var bar = document.createElement("div");
    bar.className = "code-bar";
    var label = document.createElement("span");
    label.className = "code-lang";
    label.textContent = lang || "code";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "code-copy";
    btn.textContent = "copy";
    btn.addEventListener("click", function () {
      var text = (pre.querySelector("code") || pre).innerText.replace(/\n$/, "");
      var done = function () {
        btn.textContent = "copied";
        btn.setAttribute("data-state", "done");
        setTimeout(function () { btn.textContent = "copy"; btn.removeAttribute("data-state"); }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { btn.textContent = "copy failed"; });
      } else {
        var ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); done(); } catch (e) { btn.textContent = "copy failed"; }
        document.body.removeChild(ta);
      }
    });
    bar.appendChild(label);
    bar.appendChild(btn);
    wrap.appendChild(bar);
  });

  /* ---------- scrollable tables on mobile ---------- */
  Array.prototype.forEach.call(prose.querySelectorAll("table"), function (table) {
    if (table.parentNode.classList.contains("table-scroll")) return;
    var div = document.createElement("div");
    div.className = "table-scroll";
    table.parentNode.insertBefore(div, table);
    div.appendChild(table);
  });

  /* ---------- heading anchors ---------- */
  Array.prototype.forEach.call(prose.querySelectorAll("h2[id], h3[id]"), function (h) {
    var a = document.createElement("a");
    a.className = "anchor";
    a.href = "#" + h.id;
    a.setAttribute("aria-label", "Link to this section");
    a.textContent = "#";
    h.appendChild(a);
  });
})();
