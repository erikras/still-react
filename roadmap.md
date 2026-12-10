# Still — OSS roadmap

This is the live engineering spec for the public Still repository as of 21 August 2026.

> **Still — React for displays that do not move.**

Still is the framework. React is a frontend. TRMNL is the first target.

The open-source repository must remain useful without a hosted account. A later commercial product may be called Still Cloud, but it belongs in a separate private repository. Do not scaffold or implement Cloud here.

The previous Yoga -> SVG -> PNG -> Alias direction is obsolete. Do not reintroduce Yoga, SVG/PNG emitters, rasterization, Alias, extra device packages, or speculative hardware support.

---

## 1. Product boundary

This repository provides everything needed to author, reconcile, preview, compile, build, validate, and self-host a Still application.

TRMNL is the only implemented target today. Future hardware support is a direction enabled by the target boundary, not a current promise and not work for this phase.

Still Cloud is later work in a private repository. It may eventually add managed builds, deployments, hosting, secrets, integrations, scheduling, logs, monitoring, teams, and billing. OSS packages must not depend on it.

---

## 2. Architecture and pipeline

The internal representation is target-agnostic. Liquid is the first compilation target, not the core abstraction.

```text
React JSX
  -> @still-react/react (Screen / Box / Row / Column / Text / Image / Divider)
  -> @still-react/core (react-reconciler + serializable host tree IR)
  -> @still-react/trmnl (Framework HTML emitter)
  -> TRMNL plugin Liquid files
  -> still dev creates plugin.zip
  -> POST /api/plugin_settings/$TRMNL_PLUGIN_ID/archive
  -> the device shows the last uploaded markup
```

`renderToTree` is the product IR API and stays in `@still-react/core`. `renderToMarkup` is the first target backend and stays in `@still-react/trmnl`. The host tree must not contain Liquid tags, `{{ }}`, or TRMNL Framework classes.

One `.layout` is emitted per render. A top-level `Row` or `Column` supplies its direction; nested rows and columns emit `flex`.

TRMNL never calls the renderer. Still renders and uploads; the device displays the last generated HTML.

---

## 3. Package boundaries

Keep exactly these four packages until real code earns another boundary:

- `@still-react/core` — target-independent IR, reconciler, host types, and `renderToTree`
- `@still-react/react` — `Screen`, `Box`, `Row`, `Column`, `Text`, `Image`, and `Divider`
- `@still-react/trmnl` — `renderToMarkup`, Framework HTML serialization/validation, and archive upload
- `@still-react/cli` — the `still` executable and its commands

Do not add `@still-react/testing`, `@still-react/image`, or unused packages. Do not revive `byos` or `device-trmnl` remnants.

The shipped primitives remain stable. `Stack` and `Metric` may be considered after a real display use case defines them; do not create empty APIs now.

TRMNL layout names remain `full`, `half-horizontal`, `half-vertical`, and `quadrant`.

---

## 4. CLI and config

The executable is `still`. The old executable and command names have no compatibility aliases because the scoped packages were not published.

Shipped commands:

- `still preview` — print or write Framework HTML; never upload
- `still dev` — live browser preview of the entry and its layouts; with `--output`, also write plugin Liquid and optionally upload the archive
- `still build` — write an immutable artifact directory plus `manifest.json`; never upload
- `still validate` — validate config and configured layouts without writing or uploading
- `still doctor` — check Node, packages, config, environment, zip, and trmnlp without uploading

Still discovers `still.config.ts`, `still.config.mts`, `still.config.js`, or `still.config.mjs`. The public config names are `StillConfig`, `loadStillConfig`, and `parseStillConfig`.

Completed:

- [x] Audit and close leftover rename seams (21 August 2026).
- [x] Implement useful `still doctor` checks (21 August 2026).
- [x] Verify a clean-machine quickstart (21 August 2026).
- [x] Add CI that typechecks, tests, builds, and packs (21 August 2026).
- [x] Serve a live browser preview from `still dev` with TRMNL's own Framework CSS and JS, rendered by one long-lived worker (1 December 2026).

Next work:

Consumer docs, package READMEs, the changelog, and pack CI are complete. The only
remaining M3 work is for Erik to publish the `@still-react` packages. Agents
cannot do that, so the keep-working loop should pause.

Do not add a release workflow or registry credentials. Registry upload waits on
Erik.

---

## 5. TRMNL target rules

The TRMNL-specific surface intentionally keeps these names and behaviors:

- `TRMNL_PLUGIN_ID` and `TRMNL_API_KEY`
- `plugin.zip`
- the Private Plugin archive URL
- webhook strategy
- Liquid filenames and layouts
- TRMNL Framework class emission
- `trmnlp`
- the existing TRMNL archive helper filename

`still dev` reads credentials from the environment or the gitignored repository-root `.env`. Never log or commit the API key, webhook UUID, or numeric plugin id.

The archive endpoint is `https://trmnl.com/api/plugin_settings/<id>/archive`. `TRMNL_PLUGIN_ID` must be the numeric `plugin_settings` id, not the webhook UUID. The plugin must stay `strategy: webhook`; a static upload degrades it.

`still dev` is the preview: it serves the emitted Framework HTML inside TRMNL's screen, mashup, and view markup with TRMNL's own `plugins.css` and `plugins.js`, cached locally for offline use. `usetrmnl/trmnlp` still works against the written plugin directory. The uploaded `full.liquid` is the Full markup; do not replace it with `merge_variables.html` or a `{{ html }}` yield.

The four starter entries generate full, half-horizontal, half-vertical, and quadrant inner layouts from the same host primitives. Mashup chrome remains platform-owned.

---

## 6. Framework emit contract

1. Emit one layout root: `layout layout--row` or `layout layout--col`.
2. Unwrap one top-level `Row`/`Column`; nested rows and columns become flex containers.
3. `Screen invert={true}` emits `inverse` and flips supported ink classes during serialization.
4. Named props map to Framework tokens; numeric hatches remain exact pixels. A hatch compiles to the Framework class of exactly that size (Framework 3.4 has no bracket classes for padding, margin, or text size; padding and margin use its 4 px scale) and fails with the nearest valid values when no such class exists.
5. `grow`/`flex` true emit `grow`; `shrink` false emits `shrink-0`.
6. `Image` is a pass-through `<img>` with contain/cover classes; never load or transform it.
7. Output remains ASCII-safe for Liquid.
8. Optional title, subtitle, and title icon emit one sibling `title_bar` after the layout.
9. Unknown props must not leak platform wrapper or arbitrary class names, and every emitted class must exist in the Framework CSS. Props the Framework cannot express are reported through `renderToMarkup`'s `onWarning`, never dropped silently.

The compiler rejects a missing or non-root `Screen`, nested `Screen` nodes, nested layouts, a title bar inside the layout, illegal host children, and emitted platform wrappers.

---

## 7. Non-goals

- Yoga, a browser, `react-dom`, Playwright, or a DOM in the core render path
- SVG/PNG/image backends, fontkit, HarfBuzz, dithering, or raster pipelines (the dev preview's "e-ink look" is a browser-side CSS/SVG filter over the live screen, labeled as an approximation; it never produces or changes output)
- extra device adapters or capability implementations during this rename
- Alias/BYOS/device packages or marketplace packaging
- Framework tags such as `View`, `Layout`, or `TitleBar` as public React components
- Liquid-shaped nodes in the core IR
- nearest-token snapping for numeric values
- spawning `trmnlp` to upload markup
- using the webhook UUID as the archive plugin id
- Still Cloud, hosted control-plane code, or Cloudflare resources in this repository
- a visual editor, marketplace, or AI dashboard generator

---

## 8. Testing

Use exact Framework HTML snapshots, not screenshot goldens.

- Cover `renderToTree` independently from the TRMNL emitter seam.
- Assert exact `renderToMarkup` output in `@still-react/trmnl` and the examples.
- Keep illegal-tree, async rendering, prop hatch, invert, image, CLI, config, build, validate, and archive upload coverage.
- Keep output ASCII-safe and assert one layout root.
- Keep build artifacts deterministic for identical inputs.
- Do not add SVG snapshots, PNG goldens, or Yoga layout tests.

---

## 9. Milestones

### M0 — contract spike: done

One TSX screen renders through the real TRMNL path. A physical TRMNL OG has shown the compiled JSX. Do not rebuild that path.

### M1 — Still IR and first target: done

The stable host tree is target-independent. The reconciler and `renderToTree` live in `@still-react/core`; React primitives live in `@still-react/react`; TRMNL Framework HTML emission lives in `@still-react/trmnl`.

Do not invent a second IR unless a future target cannot express itself from the host tree.

### M2 — CLI loop: done

Shipped: config, dev, preview, local `trmnlp`, archive upload, build, validate,
doctor, and a clean-machine quickstart verified with an empty dependency store.

### M3 — publishable packages: in progress

Publishable-package preparation is done except for publishing. The four packages
are packable and documented, and CI typechecks, tests, builds, and checks their
archives. They remain private at `0.1.0`; no version has been published. Registry
upload waits on Erik.

### Later OSS work

Add primitives or testing helpers only when real usage earns them. Typed runtime-variable nodes are allowed only if a TRMNL plugin needs server-side merge behavior; default output remains finished Framework HTML.

### Later private work

Still Cloud lives in a separate private repository. Do not scaffold it here.

---

## 10. Done history on origin/main

Do not reimplement these; they are the live foundation, rewritten here in Still terms.

- Host tree + reconciler (pre-d76acc5): `Screen`, `Box`, `Row`, `Column`, `Text`, `Image`, and `Divider` build a serializable IR.
- TRMNL markup emit (d76acc5): JSX becomes one `.layout` of Framework HTML; nested rows/columns become flex.
- Drop SVG/PNG (9d6150a): Framework HTML is the only backend.
- `trmnlp` plugin preview (92fc44b): `still dev` writes `examples/plugin/src/*.liquid`; `trmnlp serve` reloads.
- ASCII-only Liquid (8126320): the serializer and starter dashboard stay 7-bit.
- Named tokens + exact-px hatch (b0ff6b5, 87f607e): token names or exact pixels, never nearest-token snapping.
- Leftover numeric pass (30e6b77): boolean grow/flex/shrink with 0/1 hatch; margin uses `Gap`; border radius supports names and px; weight supports regular/bold and 100–900.
- Invert (bc07920): `Screen` invert flips supported inks during serialization and emits `inverse`.
- Illegal-tree compiler (61c156d): refuses nested layouts, non-root `Screen`, title bars inside layouts, and leaked view/mashup wrappers.
- Mashup sizes (49f411a): named half-horizontal, half-vertical, and quadrant React entries.
- Title bar (0c8d824): optional title, subtitle, and title icon as a sibling after the layout.
- 100% unit coverage (6927271 and follow-ups).
- Archive upload from `dev` (9a3dc8e): flat plugin archive upload with no paste step. The plugin stays webhook (9482969), and a physical TRMNL OG has shown the markup.
- Nested async components (2dffef1 / 25fbf3c): async function children resolve inside `Screen`/`Column`; sync trees remain sync.
- Starter Dashboard fetch example (4235ff0): nested async public GitHub JSON for stars/pushed time with a timeout fallback and the same archive upload.

### Human device notes

Force Refresh, or wait for the plugin interval, after an upload. If the plugin degrades, Reset Health and confirm `strategy: webhook`. A short click on the TRMNL OG back button skips playlist items; do not hold it during an OTA. A failed firmware update that says it will restart may need the power switch off for 15 seconds, then on.

---

## 11. Agent rules

- Do not launch cloud agents. Use Codex on Erik's Mac or edit the files directly.
- Follow the active task's commit/push instructions. Never commit secrets or generated watcher output.
- Never commit `.agent/`, `out/`, `node_modules/`, `dist/`, `.render/`, `.env`, credentials, or `examples/plugin/src/*.liquid` unless a task explicitly targets those templates.
- The only in-repo dashboard is the teaching starter under `docs/starter-dashboard/`. Do not add personal desk dashboards to this repository.
- The host tree is target-independent IR. Liquid is the first compilation target.
- Do not start Still Cloud or add extra devices from this repository.
