/**
 * The speaker view at /speaker: this screen and the next, the speaker notes,
 * a timer, and the clock. It follows the same screen as every other window
 * through the dev server, and its keys move them all. B and E change the
 * bit depth and the e-ink look in every preview window, as they do in the
 * preview itself.
 */
export function speakerPageDocument(config: { title: string }): string {
  const json = JSON.stringify(config).replace(/</gu, "\\u003c");
  return `<!doctype html>
<html lang="en" data-status="connecting">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>Speaker view - ${escapeHtml(config.title)}</title>
<style>${PAGE_CSS}</style>
</head>
<body>
<header class="bar">
  <strong class="position" id="position">1 / 1</strong>
  <span class="slide-title" id="slide-title"></span>
  <span class="panel" id="panel" title="The panel every preview window draws. B switches the bit depth, E the e-ink look."></span>
  <button type="button" class="timer" id="timer" title="Time since the first move, or since you pressed T. Click or press T to restart it.">0:00</button>
  <span class="clock" id="clock"></span>
  <span class="dot" id="dot" title="Connection to still dev"></span>
</header>
<main class="main">
  <section class="slides" aria-label="Screens">
    <div class="slide" id="current-slide"><iframe id="current" src="/__still/screen" title="This screen" tabindex="-1"></iframe></div>
    <div class="label">Next</div>
    <div class="slide next" id="next-slide"><iframe id="next" src="/__still/screen" title="Next screen" tabindex="-1"></iframe><div class="end" id="end" hidden>End</div></div>
  </section>
  <section class="side" aria-label="Notes">
    <div class="label">Notes</div>
    <div class="notes" id="notes"></div>
  </section>
</main>
<script id="still-config" type="application/json">${json}</script>
<script>${CLIENT_SCRIPT}</script>
</body>
</html>
`;
}

function escapeHtml(value: string): string {
  return value.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");
}

const PAGE_CSS = `
:root { --bg: #0b0c0e; --panel: #15161a; --line: #25272d; --text: #ecebe7; --muted: #9b9ca3; --ok: #5ad48a; --warn: #f3c15a; color-scheme: dark; }
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; }
body { display: flex; flex-direction: column; background: var(--bg); color: var(--text); font: 15px/1.45 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; -webkit-font-smoothing: antialiased; overflow: hidden; }
.bar { flex: none; display: flex; align-items: center; gap: 18px; padding: 10px 20px; border-bottom: 1px solid var(--line); }
.position { font-size: 22px; font-variant-numeric: tabular-nums; }
.slide-title { flex: 1; min-width: 0; color: var(--muted); font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.timer { font: 600 28px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-variant-numeric: tabular-nums; color: var(--text); background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 6px 12px; cursor: pointer; }
.timer.is-idle { color: var(--muted); }
.panel { color: var(--muted); font-size: 15px; white-space: nowrap; }
.clock { font: 600 22px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: var(--muted); font-variant-numeric: tabular-nums; }
.dot { width: 9px; height: 9px; border-radius: 50%; background: var(--warn); }
[data-status="live"] .dot { background: var(--ok); }
.main { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 28px; padding: 20px; }
.slides { min-width: 0; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.side { min-width: 0; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.label { color: var(--muted); font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.slide { position: relative; width: 100%; aspect-ratio: 5 / 3; overflow: hidden; background: #fff; border-radius: 6px; box-shadow: 0 0 0 1px var(--line); }
.slide iframe { position: absolute; left: 0; top: 0; width: 800px; height: 480px; border: 0; transform-origin: 0 0; transform: scale(var(--k, 1)); }
.next { flex: none; width: 60%; }
.end { position: absolute; inset: 0; display: grid; place-items: center; background: var(--panel); color: var(--muted); font-size: 18px; }
.end[hidden] { display: none; }
.notes { flex: 1; min-height: 0; overflow: auto; padding: 4px 2px 20px; font-size: 22px; line-height: 1.5; }
.notes p { margin: 0 0 .7em; }
.notes .cue { color: var(--warn); font-style: italic; }
.notes code { font: .9em ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: var(--panel); padding: 1px 5px; border-radius: 4px; }
.notes ul { margin: 0 0 .7em; padding-left: 1.2em; }
.notes .empty { color: var(--muted); font-size: 16px; }
@media (max-width: 760px) { .main { grid-template-columns: 1fr; overflow: auto; } }
`;

// Plain ES2017 so it runs as-is in any current browser. No template
// literals: this file embeds it in one.
const CLIENT_SCRIPT = `
(function () {
  "use strict";
  var config = JSON.parse(document.getElementById("still-config").textContent);
  var root = document.documentElement;
  var clientId = Math.random().toString(36).slice(2, 10);
  var state = null;
  var notes = null;
  var screenIndex = readHash();
  // Whether the server has said hello since this page loaded.
  var greeted = false;
  var startedAt = 0;
  var painted = { current: null, next: null };
  var frames = { current: byId("current"), next: byId("next") };
  var ready = Promise.all([frameReady(frames.current), frameReady(frames.next)]);

  function byId(id) { return document.getElementById(id); }
  function readHash() {
    var number = parseInt(location.hash.slice(1), 10);
    return number > 0 ? number - 1 : 0;
  }
  function hasHash() { return parseInt(location.hash.slice(1), 10) > 0; }
  // The preview's own settings, so every window draws the same panel.
  var STORAGE_KEY = "still-preview:v1";
  function stored() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {}; } catch (error) { return {}; }
  }
  function depth() { return stored().depth === 2 ? 2 : 1; }
  function eink() { return stored().eink === true; }
  // The preview windows hear this through the storage event.
  function setPanel(change) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.assign(stored(), change))); } catch (error) { return; }
    render();
  }
  function screenClass() {
    return depth() === 2
      ? "screen screen--ogv2 screen--md screen--2bit"
      : "screen screen--og screen--md screen--1bit";
  }
  function frameReady(frame) {
    return new Promise(function (resolve) {
      function check() {
        var view = frame.contentWindow;
        if (view && view.document.readyState === "complete" && typeof view.stillShow === "function") resolve();
        else frame.addEventListener("load", check, { once: true });
      }
      check();
    });
  }
  function count() { return state && state.screens ? state.screens.length : 1; }
  function at() { return Math.min(screenIndex, count() - 1); }
  function html(index) {
    if (!state || state.html === undefined) return null;
    return state.screens ? state.screens[index] : index === 0 ? state.html : null;
  }

  function render() {
    var index = at();
    byId("position").textContent = (index + 1) + " / " + count();
    var entry = notes && notes.screens[index + 1];
    byId("slide-title").textContent = entry ? entry.title : "";
    byId("panel").textContent = depth() + "-bit" + (eink() ? ", e-ink" : "");
    renderNotes(entry, index);
    ready.then(function () {
      paint("current", html(index));
      var next = index + 1 < count() ? html(index + 1) : null;
      byId("end").hidden = next !== null;
      paint("next", next);
    });
  }
  function paint(name, markup) {
    var key = markup === null ? null : screenClass() + "|" + markup;
    if (key === painted[name]) return;
    painted[name] = key;
    var view = frames[name].contentWindow;
    view.stillShow(screenClass(), markup === null ? "" : markup);
    view.stillSettle();
  }
  function renderNotes(entry, index) {
    var panel = byId("notes");
    if (entry) { panel.innerHTML = entry.html; panel.scrollTop = 0; return; }
    panel.textContent = "";
    var empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = notes
      ? "No notes for screen " + (index + 1) + ". A \\u201c## " + (index + 1) + ".\\u201d heading in " + notes.file + " adds them."
      : "No notes file. Start still dev with --notes NOTES.md, where a \\u201c## 1.\\u201d heading holds screen 1's notes.";
    panel.appendChild(empty);
  }

  // Before the first render the count is unknown, so keep the number as is.
  function go(index, share) {
    var next = Math.max(0, state ? Math.min(count() - 1, index) : index);
    if (share && next !== screenIndex && !startedAt) startedAt = Date.now();
    screenIndex = next;
    history.replaceState(null, "", location.pathname + location.search + "#" + (screenIndex + 1));
    render();
    if (share) postSlide();
  }
  function postSlide() {
    fetch("/__still/slide", { method: "POST", body: JSON.stringify({ client: clientId, index: screenIndex }) }).catch(function () {});
  }

  function tick() {
    var timer = byId("timer");
    var seconds = startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0;
    var minutes = Math.floor(seconds / 60);
    timer.textContent = minutes + ":" + String(seconds % 60).padStart(2, "0");
    timer.classList.toggle("is-idle", !startedAt);
    byId("clock").textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  function restartTimer() { startedAt = Date.now(); tick(); }

  function fit() {
    ["current-slide", "next-slide"].forEach(function (id) {
      var box = byId(id);
      box.style.setProperty("--k", String(box.clientWidth / 800));
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    var key = event.key.toLowerCase();
    if (key === "arrowright" || key === "arrowdown" || key === "pagedown" || (key === " " && !event.shiftKey)) go(at() + 1, true);
    else if (key === "arrowleft" || key === "arrowup" || key === "pageup" || key === " ") go(at() - 1, true);
    else if (key === "home") go(0, true);
    else if (key === "end") go(count() - 1, true);
    else if (key === "t") restartTimer();
    else if (key === "b") setPanel({ depth: depth() === 2 ? 1 : 2 });
    else if (key === "e") setPanel({ eink: !eink() });
    else return;
    event.preventDefault();
  });
  byId("timer").addEventListener("click", restartTimer);
  window.addEventListener("resize", fit);
  if (typeof ResizeObserver === "function") new ResizeObserver(fit).observe(byId("current-slide"));
  window.addEventListener("hashchange", function () { if (readHash() !== screenIndex) go(readHash(), true); });
  // B or E in a preview window.
  window.addEventListener("storage", function (event) { if (event.key === STORAGE_KEY) render(); });

  function connect() {
    var source = new EventSource("/__still/events?client=" + clientId + "&layout=full");
    source.addEventListener("open", function () { root.dataset.status = "live"; });
    source.addEventListener("error", function () { root.dataset.status = "connecting"; });
    source.addEventListener("hello", function (event) {
      var hello = JSON.parse(event.data);
      state = (hello.layouts || {}).full || null;
      notes = hello.notes || null;
      root.dataset.status = "live";
      // On load a screen number in the URL wins; after that, and without
      // one, follow the other windows.
      if (typeof hello.slide !== "number" || (!greeted && hasHash())) go(screenIndex, true);
      else go(hello.slide, false);
      greeted = true;
    });
    source.addEventListener("layout", function (event) {
      var payload = JSON.parse(event.data);
      if (payload.layout !== "full") return;
      state = payload;
      render();
    });
    source.addEventListener("slide", function (event) {
      var payload = JSON.parse(event.data);
      if (payload.client !== clientId) go(payload.index, false);
    });
    source.addEventListener("notes", function (event) {
      notes = JSON.parse(event.data);
      render();
    });
  }

  document.title = "Speaker view - " + config.title;
  fit();
  tick();
  setInterval(tick, 1000);
  render();
  connect();
})();
`;
