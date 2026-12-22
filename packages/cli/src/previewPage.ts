import type { StillLayoutName } from "./config.js";

export interface PreviewPageLayout {
  name: StillLayoutName;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  available: boolean;
  /** Entry path relative to the project, for tooltips. */
  file: string;
}

export interface PreviewPageConfig {
  title: string;
  layouts: PreviewPageLayout[];
  framework: {
    source: string;
    version?: string;
    warning?: string;
    cssHref?: string;
    jsHref?: string;
  };
}

const BEZEL_PX = 22;

/** 4x4 Bayer matrix; each cell holds its threshold as a gray level. */
const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

/** Paper and ink tones for the e-ink look, as sRGB fractions. */
const PAPER = [0.91, 0.9, 0.87] as const;
const INK = [0.16, 0.16, 0.17] as const;

/**
 * The iframe document: exactly one .screen, TRMNL's CSS and runtime, and a
 * hook the preview page calls to swap the screen and re-run the runtime.
 */
export function screenDocument(framework: PreviewPageConfig["framework"]): string {
  const stylesheet =
    framework.cssHref === undefined
      ? `<style>.screen{font:16px/1.3 system-ui,sans-serif;color:#000}.layout{display:flex;flex-direction:column;gap:8px;padding:16px}.layout--row{flex-direction:row}.flex{display:flex}.flex--col{flex-direction:column}.grow{flex:1}</style>`
      : `<link rel="stylesheet" href="${escapeAttribute(framework.cssHref)}">`;
  const script =
    framework.jsHref === undefined
      ? ""
      : `\n<script src="${escapeAttribute(framework.jsHref)}"></script>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=800,height=480">
<title>Still screen</title>
${stylesheet}${script}
<style>
html, body.environment { margin: 0; width: 800px; height: 480px; overflow: hidden; background: #fff; }
.still-slot { position: relative; }
.still-slot::after {
  content: "Other plugin";
  position: absolute; inset: 8px;
  display: flex; align-items: center; justify-content: center;
  border: 2px dashed #8c8c8c; border-radius: 6px;
  color: #6f6f6f; font: 600 14px/1 system-ui, sans-serif; letter-spacing: .04em;
}
</style>
</head>
<body class="environment trmnl">
<div id="still-root"></div>
<script>
// Replace the one .screen. The preview page decides when to run TRMNL's
// runtime: before the swap when it changes things, after it when it does not.
window.stillShow = function (screenClass, html) {
  document.getElementById("still-root").innerHTML =
    '<div class="' + screenClass + '">' + html + "</div>";
};
window.stillSettle = function () {
  var started = performance.now();
  if (typeof window.terminalize !== "function") return Promise.resolve({ ms: 0, effects: 0 });
  var effects = 0;
  function onStats(event) { effects += (event.detail && event.detail.engines || []).length; }
  window.addEventListener("trmnl:terminalize:stats", onStats);
  return Promise.resolve().then(function () { return window.terminalize(); })
    .catch(function (error) { console.error(error); })
    .then(function () {
      window.removeEventListener("trmnl:terminalize:stats", onStats);
      return { ms: performance.now() - started, effects: effects };
    });
};
</script>
</body>
</html>
`;
}

export function previewPageDocument(config: PreviewPageConfig): string {
  const layoutButtons = config.layouts
    .map((layout, index) => {
      const title = layout.available
        ? `${layout.label}: ${layout.file} (${index + 1})`
        : `${layout.label}: no ${layout.file}`;
      return `<button type="button" role="radio" data-layout="${layout.name}" title="${escapeAttribute(title)}"${layout.available ? "" : " disabled"}>${escapeHtml(layout.shortLabel)}</button>`;
    })
    .join("");
  const json = JSON.stringify(config).replace(/</gu, "\\u003c");

  return `<!doctype html>
<html lang="en" data-present="false" data-eink="false" data-depth="1" data-scale="fit" data-status="connecting">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>Still preview - ${escapeHtml(config.title)}</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="3" y="7" width="26" height="18" rx="3" fill="#e8e5dc"/><rect x="7" y="11" width="10" height="2" fill="#222"/><rect x="7" y="15" width="18" height="2" fill="#222"/><rect x="7" y="19" width="14" height="2" fill="#222"/></svg>`)}">
<style>${PAGE_CSS}</style>
</head>
<body>
<header class="bar" id="bar">
  <div class="brand">
    <span class="mark" aria-hidden="true"></span>
    <strong>Still</strong>
    <span class="entry" title="${escapeAttribute(config.title)}">${escapeHtml(config.title)}</span>
  </div>
  <div class="controls">
    <div class="seg" role="radiogroup" aria-label="Layout" id="layouts">${layoutButtons}</div>
    <div class="seg" role="radiogroup" aria-label="Bit depth" id="depths">
      <button type="button" role="radio" data-depth="1" title="1-bit panel: screen--og screen--1bit (B)">1-bit</button><button type="button" role="radio" data-depth="2" title="2-bit panel: screen--ogv2 screen--2bit (B)">2-bit</button>
    </div>
    <button type="button" class="toggle" id="eink" aria-pressed="false" title="Approximate the e-ink glass: grayscale plus ordered dither. A preview approximation, not device output. (E)">E-ink look</button>
    <div class="seg" role="radiogroup" aria-label="Scale" id="scales">
      <button type="button" role="radio" data-scale="fit" title="Fit to window (S)">Fit</button><button type="button" role="radio" data-scale="pixel" title="Whole-number scale for crisp pixels (S)">Pixel</button>
    </div>
  </div>
  <div class="status">
    <span class="pill" id="status" title="Connection to still dev"><span class="dot" aria-hidden="true"></span><span id="status-text">Connecting</span></span>
    <span class="latency" id="latency" title="Wall-clock time from the file's save to the browser painting the new screen"></span>
    <button type="button" class="present" id="speaker" hidden title="Open the speaker view: this screen, the next one, speaker notes, and a timer. Every window follows the same screen.">Speaker view</button>
    <button type="button" class="present" id="present" title="Presentation mode: hide the chrome (P, F for fullscreen, Esc to leave). Arrow keys step through the screens an entry exports as an array.">Present</button>
  </div>
</header>
<main class="stage" id="stage">
  <div class="banner" id="banner" hidden></div>
  <figure class="device" id="device">
    <div class="bezel">
      <div class="glass" id="glass">
        <div class="screens" id="screens">
          <iframe id="frame-a" class="is-front" src="/__still/screen" title="TRMNL screen" tabindex="-1"></iframe>
          <iframe id="frame-b" src="/__still/screen" title="TRMNL screen (buffer)" tabindex="-1" aria-hidden="true"></iframe>
        </div>
      </div>
    </div>
    <figcaption class="caption" id="caption"></figcaption>
    <p class="data-notes" id="data-notes" hidden></p>
    <details class="ignored" id="ignored" hidden><summary id="ignored-summary"></summary><ul id="ignored-list"></ul></details>
  </figure>
  <div class="approx" id="approx">E-ink look: preview approximation, not device output</div>
  <section class="overlay" id="overlay" role="alert" hidden>
    <div class="overlay-head"><span class="overlay-kind">Render error</span><span class="overlay-where" id="error-where"></span></div>
    <p class="overlay-message" id="error-message"></p>
    <div class="overlay-frame" id="error-frame" hidden></div>
    <p class="overlay-hint" id="error-hint" hidden></p>
    <details class="overlay-detail" id="error-detail-wrap" hidden><summary>Stack and output</summary><pre id="error-detail"></pre></details>
    <p class="overlay-foot" id="error-foot"></p>
  </section>
  <div class="hud" id="hud" aria-live="polite"></div>
</main>
<svg class="defs" aria-hidden="true" focusable="false" width="0" height="0">${einkFilter(1)}${einkFilter(2)}</svg>
<script id="still-config" type="application/json">${json}</script>
<script>${CLIENT_SCRIPT.replace("__BEZEL__", String(BEZEL_PX))}</script>
</body>
</html>
`;
}

/**
 * Ordered dither in an SVG filter so it runs on the live DOM: luminance,
 * plus a tiled Bayer threshold, quantized to 2 or 4 levels, then mapped from
 * ink to paper. One Bayer cell is one CSS pixel of the 800x480 screen.
 */
export function einkFilter(depth: 1 | 2): string {
  const levels = depth === 1 ? 2 : 4;
  const cells = BAYER_4.flatMap((row, y) =>
    row.map((value, x) => {
      const gray = Math.round(((value + 0.5) / 16) * 255);
      return `<rect x='${x}' y='${y}' width='1' height='1' fill='rgb(${gray},${gray},${gray})'/>`;
    }),
  ).join("");
  const tile = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='4' height='4' shape-rendering='crispEdges'>${cells}</svg>`)}`;
  const table = (channel: 0 | 1 | 2): string =>
    Array.from({ length: levels }, (_, level) => {
      const t = level / (levels - 1);
      return (INK[channel] + (PAPER[channel] - INK[channel]) * t).toFixed(3);
    }).join(" ");
  // index = floor(gray * (levels - 1) + threshold); discrete transfer of
  // (gray * (levels - 1) + threshold) / levels picks exactly that level.
  const k2 = ((levels - 1) / levels).toFixed(4);
  const k3 = (1 / levels).toFixed(4);
  return `<filter id="still-eink-${depth}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB" primitiveUnits="userSpaceOnUse">
<feColorMatrix in="SourceGraphic" type="matrix" values="0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0 0 0 1 0" result="gray"/>
<feImage href="${tile}" x="0" y="0" width="4" height="4" preserveAspectRatio="none" result="cell"/>
<feTile in="cell" result="threshold"/>
<feComposite in="gray" in2="threshold" operator="arithmetic" k1="0" k2="${k2}" k3="${k3}" k4="0" result="mixed"/>
<feComponentTransfer in="mixed">
<feFuncR type="discrete" tableValues="${table(0)}"/>
<feFuncG type="discrete" tableValues="${table(1)}"/>
<feFuncB type="discrete" tableValues="${table(2)}"/>
<feFuncA type="linear" slope="0" intercept="1"/>
</feComponentTransfer>
</filter>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;");
}

function escapeAttribute(value: string): string {
  return escapeHtml(value).replace(/"/gu, "&quot;");
}

const PAGE_CSS = `
:root {
  --s: 1;
  --bg: #0b0c0e;
  --bar: rgba(16, 17, 20, 0.86);
  --line: #25272d;
  --text: #ecebe7;
  --muted: #9b9ca3;
  --paper: #e8e5dc;
  --ok: #5ad48a;
  --warn: #f3c15a;
  --bad: #ff7a72;
  color-scheme: dark;
}
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; }
body {
  display: flex; flex-direction: column; overflow: hidden;
  background: radial-gradient(120% 90% at 50% 42%, #1b1d22 0%, #101114 48%, var(--bg) 100%);
  color: var(--text);
  font: 13px/1.4 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  -webkit-font-smoothing: antialiased;
}
button { font: inherit; color: inherit; }
.bar {
  flex: none; display: flex; align-items: center; gap: 16px; min-height: 52px;
  padding: 8px 16px; background: var(--bar); border-bottom: 1px solid var(--line);
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); flex-wrap: wrap;
}
.brand { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1 1 180px; }
.brand strong { font-size: 15px; letter-spacing: 0.01em; }
.mark { width: 18px; height: 13px; border-radius: 3px; background: var(--paper); box-shadow: inset 3px 3px 0 -1px var(--paper), inset 0 0 0 2px #2b2c30; }
.entry { color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; }
.controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.seg { display: inline-flex; padding: 2px; border-radius: 9px; background: #17181c; border: 1px solid var(--line); }
.seg button, .toggle, .present {
  height: 28px; padding: 0 11px; border: 0; border-radius: 7px; background: transparent;
  color: var(--muted); cursor: pointer; white-space: nowrap; transition: background .12s, color .12s;
}
.seg button:hover:not(:disabled), .toggle:hover, .present:hover { color: var(--text); background: #22242a; }
.seg button[aria-checked="true"] { background: var(--paper); color: #141414; font-weight: 600; }
.seg button:disabled { opacity: .35; cursor: not-allowed; }
.toggle { border: 1px solid var(--line); background: #17181c; height: 34px; }
.toggle[aria-pressed="true"] { background: var(--paper); color: #141414; border-color: var(--paper); font-weight: 600; }
.status { display: flex; align-items: center; gap: 10px; justify-content: flex-end; flex: 1 1 180px; }
.pill { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border-radius: 13px; background: #17181c; border: 1px solid var(--line); color: var(--muted); }
.dot { width: 7px; height: 7px; border-radius: 50%; background: var(--muted); }
[data-status="live"] .dot { background: var(--ok); box-shadow: 0 0 0 3px rgba(90,212,138,.16); }
[data-status="rendering"] .dot { background: var(--warn); }
[data-status="reconnecting"] .dot, [data-status="connecting"] .dot { background: var(--warn); animation: pulse 1s infinite; }
[data-status="error"] .dot { background: var(--bad); }
@keyframes pulse { 50% { opacity: .3; } }
.latency { color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
.latency b { color: var(--text); font-weight: 600; }
.present { border: 1px solid var(--line); background: #17181c; height: 34px; }
.stage { position: relative; flex: 1; min-height: 0; display: grid; place-items: center; overflow: hidden; }
.device { margin: 0; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.bezel {
  padding: calc(${BEZEL_PX}px * var(--s));
  border-radius: calc(18px * var(--s));
  background: linear-gradient(155deg, #2c2d31 0%, #1d1e21 55%, #17181a 100%);
  box-shadow: 0 calc(24px * var(--s)) calc(70px * var(--s)) rgba(0,0,0,.6), 0 2px 6px rgba(0,0,0,.5),
    inset 0 1px 0 rgba(255,255,255,.07), inset 0 0 0 1px rgba(255,255,255,.035);
}
.glass {
  position: relative; overflow: hidden; background: #fff;
  width: calc(800px * var(--s)); height: calc(480px * var(--s));
  border-radius: calc(2px * var(--s));
  box-shadow: 0 0 0 1px rgba(0,0,0,.7);
  transition: opacity .2s;
}
.glass::after { content: ""; position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 calc(6px * var(--s)) rgba(0,0,0,.28); }
.screens { position: absolute; left: 0; top: 0; width: 800px; height: 480px; transform: scale(var(--s)); transform-origin: 0 0; }
.screens iframe { position: absolute; inset: 0; width: 800px; height: 480px; border: 0; background: #fff; visibility: hidden; }
.screens iframe.is-front { visibility: visible; }
[data-eink="true"][data-depth="1"] .screens { filter: url(#still-eink-1); }
[data-eink="true"][data-depth="2"] .screens { filter: url(#still-eink-2); }
.caption { color: var(--muted); font-size: 12px; letter-spacing: .01em; font-variant-numeric: tabular-nums; text-align: center; }
.caption b { color: var(--text); font-weight: 600; }
.data-notes { max-width: min(92vw, 820px); margin: 0; color: #a9adb3; font-size: 12px; text-align: center; white-space: pre-line; }
.ignored { max-width: min(92vw, 820px); color: #e9cf8f; font-size: 12px; }
.ignored summary { cursor: pointer; text-align: center; list-style-position: inside; }
.ignored ul { margin: 8px 0 0; padding: 10px 14px 10px 28px; border-radius: 8px; background: rgba(243,193,90,.07); border: 1px solid rgba(243,193,90,.22); color: #dccfae; }
.ignored li + li { margin-top: 4px; }
.approx {
  position: absolute; right: 16px; bottom: 14px; padding: 5px 10px; border-radius: 6px;
  background: rgba(232,229,220,.08); border: 1px solid rgba(232,229,220,.18); color: var(--paper);
  font-size: 12px; display: none;
}
[data-eink="true"] .approx { display: block; }
.banner { position: absolute; top: 12px; left: 50%; transform: translateX(-50%); max-width: min(92vw, 760px); padding: 8px 14px; border-radius: 8px; background: #2a2210; border: 1px solid #5c4a1c; color: #f6dfa4; z-index: 3; }
[data-error="true"] .glass { opacity: .28; }
.overlay {
  position: absolute; z-index: 4; left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: min(94vw, 980px); max-height: 86%; overflow: auto;
  padding: 22px 26px; border-radius: 14px;
  background: rgba(24, 14, 15, .96); border: 1px solid #5d2a2c; border-left: 4px solid var(--bad);
  box-shadow: 0 30px 80px rgba(0,0,0,.6);
  font-size: clamp(14px, 1.15vw, 20px);
}
.overlay-head { display: flex; align-items: baseline; gap: 14px; flex-wrap: wrap; }
.overlay-kind { color: var(--bad); font-weight: 700; text-transform: uppercase; letter-spacing: .08em; font-size: .78em; }
.overlay-where { color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .85em; }
.overlay-message { margin: 10px 0 14px; font-size: 1.3em; line-height: 1.35; font-weight: 600; white-space: pre-wrap; overflow-wrap: anywhere; }
.overlay-frame { margin: 0 0 14px; padding: 12px 0; border-radius: 8px; background: #0f0b0c; border: 1px solid #3a2224; font: .92em/1.55 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; overflow-x: auto; }
.overlay-frame .line { display: flex; padding: 0 14px; white-space: pre; }
.overlay-frame .num { flex: none; width: 3.2em; color: #6f6062; text-align: right; padding-right: 1.2em; user-select: none; }
.overlay-frame .is-error { background: rgba(255,122,114,.13); }
.overlay-frame .is-error .num { color: var(--bad); }
.overlay-frame .caret { color: var(--bad); }
.overlay-hint { margin: 0 0 12px; color: #f6dfa4; }
.overlay-detail summary { cursor: pointer; color: var(--muted); }
.overlay-detail pre { margin: 8px 0 0; max-height: 30vh; overflow: auto; color: #c9c3c3; font: .8em/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: pre-wrap; }
.overlay-foot { margin: 12px 0 0; color: var(--muted); font-size: .85em; }
.hud { position: absolute; left: 18px; bottom: 14px; padding: 6px 10px; border-radius: 6px; background: rgba(0,0,0,.45); color: var(--muted); font-variant-numeric: tabular-nums; opacity: 0; transition: opacity .4s; pointer-events: none; }
.hud b { color: var(--text); }
[data-present="true"] .bar, [data-present="true"] .caption, [data-present="true"] .data-notes, [data-present="true"] .ignored { display: none; }
[data-present="true"] .hud.is-visible { opacity: 1; }
[data-present="true"] body, [data-present="true"] .stage { cursor: none; }
.defs { position: absolute; width: 0; height: 0; overflow: hidden; }
@media (max-width: 720px) {
  .bar { gap: 8px; }
  .status { justify-content: flex-start; }
}
`;

// Plain ES2017 so it runs as-is in any current browser. No template
// literals: this file embeds it in one.
const CLIENT_SCRIPT = `
(function () {
  "use strict";
  var config = JSON.parse(document.getElementById("still-config").textContent);
  var BEZEL = __BEZEL__;
  var STORAGE_KEY = "still-preview:v1";
  var root = document.documentElement;
  var byName = {};
  config.layouts.forEach(function (layout) { byName[layout.name] = layout; });
  var settings = Object.assign(
    { layout: "full", depth: 1, eink: false, scale: "fit", present: false },
    readStorage(), readQuery()
  );
  if (!byName[settings.layout] || !byName[settings.layout].available) settings.layout = "full";
  if (settings.depth !== 2) settings.depth = 1;
  var clientId = Math.random().toString(36).slice(2, 10);
  var states = {};
  var frames = [byId("frame-a"), byId("frame-b")];
  var front = 0;
  var shownKey = null;
  var wanted = null;
  var queue = Promise.resolve();
  var connected = false;
  var hudTimer = 0;
  var framesReady = Promise.all(frames.map(frameReady));
  // Recent swaps, for anyone poking at window.stillPreview in devtools.
  var timings = [];
  var settleFirst = {};
  // Zero-based; the URL hash holds it one-based so a reload keeps the place.
  var screenIndex = readHash();
  // Whether the server has said hello since this page loaded.
  var greeted = false;
  window.stillPreview = { timings: timings, settings: settings, settleFirst: settleFirst };

  function byId(id) { return document.getElementById(id); }
  function readStorage() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {}; } catch (error) { return {}; }
  }
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        layout: settings.layout, depth: settings.depth, eink: settings.eink, scale: settings.scale
      }));
    } catch (error) { /* storage is a convenience */ }
  }
  function readQuery() {
    var query = new URLSearchParams(location.search);
    var out = {};
    if (query.has("layout")) out.layout = query.get("layout");
    if (query.has("depth")) out.depth = Number(query.get("depth"));
    if (query.has("eink")) out.eink = query.get("eink") !== "0";
    if (query.has("scale")) out.scale = query.get("scale") === "pixel" ? "pixel" : "fit";
    if (query.has("present")) out.present = query.get("present") !== "0";
    return out;
  }
  function readHash() {
    var number = parseInt(location.hash.slice(1), 10);
    return number > 0 ? number - 1 : 0;
  }
  function hasHash() { return parseInt(location.hash.slice(1), 10) > 0; }
  // An entry that default-exports an array sends one HTML per screen.
  function screenCount(state) { return state && state.screens ? state.screens.length : 1; }
  function shownIndex(state) { return Math.min(screenIndex, screenCount(state) - 1); }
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
  function screenClass(depth) {
    return depth === 2
      ? "screen screen--ogv2 screen--md screen--2bit"
      : "screen screen--og screen--md screen--1bit";
  }

  // Draw into the hidden iframe, let TRMNL's runtime settle, then flip.
  function show(update) {
    var state = states[settings.layout];
    renderOverlay(state);
    renderDataNotes(state);
    renderIgnored(state);
    renderStatus();
    renderCaption();
    if (!state || state.html === undefined) return;
    var index = shownIndex(state);
    var key = settings.layout + "|" + state.htmlGeneration + "|" + index + "|" + settings.depth;
    if (key === shownKey || (wanted && wanted.key === key)) return;
    wanted = {
      key: key,
      html: state.screens ? state.screens[index] : state.html,
      screenClass: screenClass(settings.depth),
      report: update && state.timing && state.htmlGeneration === state.generation
        ? { layout: settings.layout, generation: state.generation, receivedAt: update.receivedAt }
        : null
    };
    queue = queue.then(function () { return framesReady; }).then(flip).catch(function (error) {
      console.error("[still] Could not show the screen", error);
    });
  }
  function flip() {
    var job = wanted;
    wanted = null;
    if (!job || job.key === shownKey) return;
    var back = frames[1 - front];
    var layout = job.key.split("|")[0];
    var entry = { key: job.key, startedAt: performance.now(), settleFirst: !!settleFirst[layout] };
    timings.push(entry);
    if (timings.length > 50) timings.shift();
    back.contentWindow.stillShow(job.screenClass, job.html);
    if (entry.settleFirst) {
      return back.contentWindow.stillSettle().then(function (settled) {
        entry.runtimeMs = Math.round(settled.ms);
        swap(back, job, entry);
      });
    }
    // TRMNL's runtime has changed nothing on this layout so far, so show the
    // markup now and let the runtime settle on the visible screen. If it ever
    // does change something, this layout waits for it from then on.
    swap(back, job, entry);
    back.contentWindow.stillSettle().then(function (settled) {
      entry.runtimeMs = Math.round(settled.ms);
      if (settled.effects > 0) settleFirst[layout] = true;
    });
  }
  function swap(back, job, entry) {
    back.classList.add("is-front");
    back.removeAttribute("aria-hidden");
    frames[front].classList.remove("is-front");
    frames[front].setAttribute("aria-hidden", "true");
    front = 1 - front;
    shownKey = job.key;
    entry.swappedAt = performance.now();
    if (job.report) {
      if (entry.settleFirst) job.report.runtimeMs = entry.runtimeMs;
      afterPaint(function () { entry.paintedAt = performance.now(); reportPaint(job.report); });
    }
  }
  function afterPaint(callback) {
    requestAnimationFrame(function () { setTimeout(callback, 0); });
  }
  function reportPaint(report) {
    var body = JSON.stringify({
      client: clientId, layout: report.layout, generation: report.generation,
      clientMs: Math.round(performance.now() - report.receivedAt),
      runtimeMs: report.runtimeMs
    });
    if (!(navigator.sendBeacon && navigator.sendBeacon("/__still/painted", body))) {
      fetch("/__still/painted", { method: "POST", body: body, keepalive: true }).catch(function () {});
    }
  }

  function renderOverlay(state) {
    var error = state && state.error;
    root.dataset.error = error ? "true" : "false";
    var overlay = byId("overlay");
    if (!error) { overlay.hidden = true; return; }
    overlay.hidden = false;
    var frame = error.frame;
    byId("error-where").textContent = frame
      ? frame.file + ":" + frame.line + (frame.column ? ":" + frame.column : "")
      : (byName[settings.layout] ? byName[settings.layout].file : "");
    byId("error-message").textContent = error.message;
    var frameEl = byId("error-frame");
    frameEl.textContent = "";
    frameEl.hidden = !frame;
    if (frame) {
      frame.lines.forEach(function (line) {
        frameEl.appendChild(codeLine(line.number, line.text, line.number === frame.line));
        if (line.number === frame.line && frame.column) {
          frameEl.appendChild(codeLine("", new Array(frame.column).join(" ") + "^", true, "caret"));
        }
      });
    }
    byId("error-hint").hidden = !error.hint;
    byId("error-hint").textContent = error.hint ? "Hint: " + error.hint : "";
    byId("error-detail-wrap").hidden = !error.detail;
    byId("error-detail").textContent = error.detail || "";
    byId("error-foot").textContent = state.html !== undefined
      ? "The last good render is underneath. Save a fix and the preview updates by itself."
      : "Nothing has rendered yet. Save a fix and the preview updates by itself.";
  }
  function renderDataNotes(state) {
    var notes = (state && state.dataNotes) || [];
    byId("data-notes").hidden = notes.length === 0;
    byId("data-notes").textContent = notes.join("\\n");
  }
  function renderIgnored(state) {
    var warnings = (state && state.warnings) || [];
    var panel = byId("ignored");
    panel.hidden = warnings.length === 0;
    byId("ignored-summary").textContent = warnings.length === 1
      ? "1 prop is ignored on TRMNL"
      : warnings.length + " props are ignored on TRMNL";
    var list = byId("ignored-list");
    list.textContent = "";
    warnings.forEach(function (warning) {
      var item = document.createElement("li");
      item.textContent = warning;
      list.appendChild(item);
    });
  }
  function codeLine(number, text, isError, extraClass) {
    var row = document.createElement("div");
    row.className = "line" + (isError ? " is-error" : "") + (extraClass ? " " + extraClass : "");
    var num = document.createElement("span");
    num.className = "num";
    num.textContent = String(number);
    var code = document.createElement("span");
    code.textContent = text;
    row.appendChild(num);
    row.appendChild(code);
    return row;
  }

  function renderStatus(rendering) {
    var state = states[settings.layout];
    var status = !connected ? (root.dataset.status === "connecting" ? "connecting" : "reconnecting")
      : rendering ? "rendering"
      : state && state.error ? "error"
      : "live";
    root.dataset.status = status;
    byId("status-text").textContent = {
      connecting: "Connecting", reconnecting: "Reconnecting", rendering: "Rendering",
      error: "Render error", live: "Live"
    }[status];
  }
  function renderControls() {
    root.dataset.depth = String(settings.depth);
    root.dataset.eink = String(settings.eink);
    root.dataset.scale = settings.scale;
    root.dataset.present = String(settings.present);
    document.querySelectorAll("[data-layout]").forEach(function (button) {
      button.setAttribute("aria-checked", String(button.dataset.layout === settings.layout));
    });
    document.querySelectorAll("#depths [data-depth]").forEach(function (button) {
      button.setAttribute("aria-checked", String(Number(button.dataset.depth) === settings.depth));
    });
    document.querySelectorAll("[data-scale]").forEach(function (button) {
      button.setAttribute("aria-checked", String(button.dataset.scale === settings.scale));
    });
    byId("eink").setAttribute("aria-pressed", String(settings.eink));
    renderCaption();
  }
  function renderCaption() {
    var layout = byName[settings.layout];
    var state = states[settings.layout];
    var framework = config.framework.version
      ? "TRMNL Framework " + config.framework.version
      : config.framework.cssHref ? "TRMNL Framework" : "no Framework CSS";
    var caption = byId("caption");
    caption.textContent = "";
    var strong = document.createElement("b");
    strong.textContent = layout.label;
    caption.appendChild(strong);
    caption.appendChild(document.createTextNode(
      " \\u00b7 " + layout.width + " \\u00d7 " + layout.height +
      (layout.name === "full" ? "" : " of 800 \\u00d7 480") +
      " \\u00b7 " + settings.depth + "-bit \\u00b7 " + framework +
      (settings.eink ? " \\u00b7 e-ink look (approximation)" : "") +
      (state && state.screens ? " \\u00b7 screen " + (shownIndex(state) + 1) + " of " + state.screens.length : "")
    ));
    byId("speaker").hidden = !(state && state.screens);
    document.title = "Still preview - " + layout.label + " - " + config.title;
  }
  function fit() {
    var stage = byId("stage").getBoundingClientRect();
    var margin = settings.present ? 0.03 : 0.05;
    var caption = settings.present ? 0 : 34;
    var width = 800 + BEZEL * 2;
    var height = 480 + BEZEL * 2;
    var scale = Math.min(
      (stage.width * (1 - margin * 2)) / width,
      (stage.height * (1 - margin * 2) - caption) / height
    );
    if (settings.scale === "pixel" && scale >= 1) scale = Math.floor(scale);
    root.style.setProperty("--s", String(Math.max(scale, 0.1)));
  }
  function showLatency(report) {
    if (report.layout !== settings.layout) return;
    var text = "Save \\u2192 repaint ";
    var latency = byId("latency");
    latency.textContent = text;
    var value = document.createElement("b");
    value.textContent = report.totalMs + " ms";
    latency.appendChild(value);
    latency.title = report.breakdown;
    var content = document.createDocumentFragment();
    content.appendChild(document.createTextNode(text));
    content.appendChild(value.cloneNode(true));
    flashHud(content, 2500);
  }
  function flashHud(content, ms) {
    var hud = byId("hud");
    hud.textContent = "";
    hud.appendChild(content);
    hud.classList.add("is-visible");
    clearTimeout(hudTimer);
    hudTimer = setTimeout(function () { hud.classList.remove("is-visible"); }, ms);
  }

  function setLayout(name) {
    if (!byName[name] || !byName[name].available || name === settings.layout) return;
    settings.layout = name;
    save();
    renderControls();
    fetch("/__still/view", { method: "POST", body: JSON.stringify({ client: clientId, layout: name }) }).catch(function () {});
    show();
  }
  function setDepth(depth) { settings.depth = depth; save(); renderControls(); show(); }
  function setEink(on) { settings.eink = on; save(); renderControls(); }
  function setScale(scale) { settings.scale = scale; save(); renderControls(); fit(); }
  function setPresent(on) { settings.present = on; renderControls(); fit(); }
  // False when the entry has one screen, so the key does its usual job.
  function goToScreen(index) {
    var count = screenCount(states[settings.layout]);
    if (count < 2) return false;
    followScreen(Math.max(0, Math.min(count - 1, index)));
    shareScreen();
    flashHud(document.createTextNode((screenIndex + 1) + " / " + count), 1200);
    return true;
  }
  function followScreen(index) {
    screenIndex = index;
    history.replaceState(null, "", location.pathname + location.search + "#" + (screenIndex + 1));
    show();
  }
  // Every window, the speaker view included, follows the same screen.
  function shareScreen() {
    fetch("/__still/slide", { method: "POST", body: JSON.stringify({ client: clientId, index: screenIndex }) }).catch(function () {});
  }

  document.querySelectorAll("[data-layout]").forEach(function (button) {
    button.addEventListener("click", function () { setLayout(button.dataset.layout); });
  });
  document.querySelectorAll("#depths [data-depth]").forEach(function (button) {
    button.addEventListener("click", function () { setDepth(Number(button.dataset.depth)); });
  });
  document.querySelectorAll("[data-scale]").forEach(function (button) {
    button.addEventListener("click", function () { setScale(button.dataset.scale); });
  });
  byId("eink").addEventListener("click", function () { setEink(!settings.eink); });
  byId("present").addEventListener("click", function () { setPresent(true); });
  byId("speaker").addEventListener("click", function () {
    window.open("/speaker#" + (screenIndex + 1), "still-speaker");
  });
  byId("stage").addEventListener("dblclick", function () { setPresent(!settings.present); });
  document.addEventListener("keydown", function (event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    var key = event.key.toLowerCase();
    var index = "1234".indexOf(key);
    var at = shownIndex(states[settings.layout]);
    if (index >= 0 && config.layouts[index]) setLayout(config.layouts[index].name);
    else if (key === "b") setDepth(settings.depth === 1 ? 2 : 1);
    else if (key === "e") setEink(!settings.eink);
    else if (key === "s") setScale(settings.scale === "fit" ? "pixel" : "fit");
    else if (key === "p") setPresent(!settings.present);
    else if (key === "f") {
      setPresent(true);
      if (!document.fullscreenElement && root.requestFullscreen) root.requestFullscreen().catch(function () {});
    } else if (key === "escape" && settings.present) setPresent(false);
    else if (key === "arrowright" || key === "arrowdown" || key === "pagedown" || (key === " " && !event.shiftKey)) {
      if (!goToScreen(at + 1)) return;
    } else if (key === "arrowleft" || key === "arrowup" || key === "pageup" || key === " ") {
      if (!goToScreen(at - 1)) return;
    } else if (key === "home") {
      if (!goToScreen(0)) return;
    } else if (key === "end") {
      if (!goToScreen(screenCount(states[settings.layout]) - 1)) return;
    } else return;
    event.preventDefault();
  });
  document.addEventListener("fullscreenchange", function () {
    if (!document.fullscreenElement && settings.present) setPresent(false);
  });
  window.addEventListener("resize", fit);
  window.addEventListener("hashchange", function () { screenIndex = readHash(); show(); shareScreen(); });
  // B or E in another window, the speaker view included: draw the same panel.
  window.addEventListener("storage", function (event) {
    if (event.key !== STORAGE_KEY) return;
    var stored = readStorage();
    var depth = stored.depth === 2 ? 2 : 1;
    var eink = stored.eink === true;
    if (depth === settings.depth && eink === settings.eink) return;
    settings.depth = depth;
    settings.eink = eink;
    renderControls();
    show();
  });

  if (config.framework.warning) {
    var banner = byId("banner");
    banner.textContent = config.framework.warning;
    banner.hidden = false;
  }

  function connect() {
    var source = new EventSource("/__still/events?client=" + clientId + "&layout=" + encodeURIComponent(settings.layout));
    source.addEventListener("open", function () { connected = true; renderStatus(); });
    source.addEventListener("error", function () { connected = false; renderStatus(); });
    source.addEventListener("hello", function (event) {
      var hello = JSON.parse(event.data);
      states = hello.layouts || {};
      connected = true;
      // On load a screen number in the URL wins; after that, and without
      // one, follow the other windows.
      if (typeof hello.slide !== "number" || (!greeted && hasHash())) { show(); shareScreen(); }
      else followScreen(hello.slide);
      greeted = true;
    });
    source.addEventListener("slide", function (event) {
      var payload = JSON.parse(event.data);
      if (payload.client !== clientId && payload.index !== screenIndex) followScreen(payload.index);
    });
    source.addEventListener("rendering", function () { renderStatus(true); });
    source.addEventListener("layout", function (event) {
      var payload = JSON.parse(event.data);
      states[payload.layout] = payload;
      if (payload.layout === settings.layout) show({ receivedAt: performance.now() });
    });
    source.addEventListener("latency", function (event) { showLatency(JSON.parse(event.data)); });
  }

  renderControls();
  fit();
  connect();
})();
`;
