# react-trmnl — Framework HTML roadmap

This is the **live** engineering spec. Follow this file.

The previous Yoga -> SVG -> PNG -> Alias document is obsolete. Do not reintroduce Yoga, SVG, PNG, fontkit, a rasterizer, or Alias.

OSS talk-piece for a talk next year about unusual React render targets. MIT, not necessarily maintained. Snapshot pattern: erikras/react-html-to-markdown (fat HTML snapshots).

The physical TRMNL OG already shows compiled JSX. Do not rebuild that path.

---

## 1. Goal and pipeline

Custom React host components in, TRMNL Framework 3.2 HTML out. Nothing else.

```text
JSX (Screen / Box / Row / Column / Text / Image / Divider)
  -> react-reconciler host tree (no DOM)
  -> renderToMarkup(element): string
  -> plugin Liquid files (one .layout per size)
  -> react-trmnl dev zips examples/plugin/src
  -> POST /api/plugin_settings/$TRMNL_PLUGIN_ID/archive
  -> device shows the last uploaded markup
```

`renderToMarkup` is the product. Preview is `usetrmnl/trmnlp`. The live device path is an archive upload of the compiled Liquid, not `merge_variables.html` and not a Full tab of `{{ html }}`. Alias is PNG-only and is not the path.

One `.layout` per render. Never nested layouts. Nested `Row` / `Column` emit `flex`.

TRMNL never calls this renderer. Something on our side wakes, renders, and pushes. The device just displays the last HTML.

---

## 2. Non-goals

Do not build, restore, or "complete" any of this:

- Yoga, CSS layout engines, or a local box-model solver
- SVG or PNG backends, fontkit, harfbuzz, e-paper dithering, 1-bit/2-bit pipelines
- Alias plugins or Alias device HTTP push, BYOS adapters, marketplace packaging
- `react-dom`, a browser, Playwright, or any DOM in the core render path
- Framework tags (`View`, `Layout`, `TitleBar`) as the public React API
- Nested `.layout` roots
- Nearest-token snapping for numeric sizes (numbers are exact pixels)
- Spawning `trmnlp` to push markup (fish PATH is unreliable; the CLI posts the archive itself)
- Using the webhook UUID as the archive plugin id (that 404s; use numeric `TRMNL_PLUGIN_ID`)

TRMNL+ only lowers the device refresh floor. It does not change this architecture.

Leftover `packages/byos` and `packages/device-trmnl` trees are discarded raster/Alias remnants (no package.json). Do not revive them.

---

## 3. Public API

### Host primitives — `@react-trmnl/primitives`

- `Screen`: required root. Maps to the single `.layout`. `invert` maps to the `inverse` class and flipped inks. Optional `title`, `subtitle`, and `titleIcon` props emit host-owned title chrome after the layout.
- `Box`: generic flex item / visual container.
- `Row`: horizontal. Top-level unwraps into `layout--row`; nested emits `flex flex--row`.
- `Column`: vertical. Top-level unwraps into `layout--col`; nested emits `flex flex--col`.
- `Text`: typography. Size ladder `small` through `peta` (plus px hatch).
- `Image`: pass-through img tag. Do not fetch, embed, or rasterize.
- `Divider`: hairline. `Ink` plus `Thickness`.

These are our host tags, not TRMNL Framework component names.

### Render — `@react-trmnl/core`

- `renderToMarkup(element): string | Promise<string>` — Framework HTML; async roots return a Promise while sync trees stay sync.
- `renderToTree(element): ScreenNode` — serializable host tree for tests

### CLI — `@react-trmnl/cli`

`react-trmnl render` writes Framework HTML. `react-trmnl dev` watches JSX, writes plugin Liquid, and when `TRMNL_PLUGIN_ID` plus `TRMNL_API_KEY` are set, zips the plugin `src` directory and POSTs it to `https://trmnl.com/api/plugin_settings/<id>/archive`. First render uploads immediately; later uploads debounce to at most once per 2 minutes. `render` never uploads.

Read those values from the environment or the gitignored repo-root `.env`. Never log or commit the key, the webhook UUID, or the numeric plugin id.

The entry default-exports a React component or element. html and liquid outputs both contain Framework HTML.

### Prop conventions

Named Framework tokens or a number meaning exact pixels. Never snap a number to the nearest token.

- size / gap / padding / margin: named tokens or number = exact pixels. Example: gap={12} becomes gap--[12px].
- Text size ladder: small, base, large, xlarge, xxlarge, xxxlarge, mega, giga, tera, peta (plus px hatch).
- Gap: none, xsmall, small, base, medium, large, xlarge, xxlarge (plus integer 0-50 px hatch).
- grow / flex / shrink: boolean, with 0 or 1 hatch. true/1 grow emits grow; false/0 shrink emits shrink-0.
- margin uses the Gap type (same as padding).
- borderRadius: named tokens or exact px.
- FontWeight: regular or bold, or 100-900.
- Number-only: maxLines, lineHeight, letterSpacing, top, left, right, bottom.
- Ink: black, dark, light, white.
- Thickness: 1, 2, 4.
- Screen invert flips paints at serialize and emits the inverse class.

Serializer must emit ASCII only (Liquid encoding).

### Example emit

A Screen wrapping a Column with a nested Row of two Texts becomes one layout
(Column unwrapped) plus a nested flex row. Named gap="xsmall" emits gap--xsmall.
Numeric gap={12} emits gap--[12px]. Text size="large" emits text--large; default
text is text--base.

Named padding/margin tokens map to Framework numeric size classes
(none=0, xsmall=1, small=2, base=3, medium=4, large=5, xlarge=8, xxlarge=10),
e.g. padding="small" becomes p--2. Numeric padding stays exact: padding={8}
becomes p--[8px].

### Packages

- @react-trmnl/core: reconciler host tree and Framework HTML serializer
- @react-trmnl/primitives: Screen, Box, Row, Column, Text, Image, Divider
- @react-trmnl/cli: HTML-only render and dev commands
- examples/*: JSX dashboards that compile to Framework HTML
- examples/starter-dashboard/status.ts: source of truth for the device status screen

---

## 4. Framework emit rules

1. One layout. Content is always a single div with class layout plus layout--row or layout--col. Never a second .layout.
2. Unwrap the first Row/Column. A lone top-level Row or Column under Screen becomes the layout direction. Deeper Row/Column become flex flex--row or flex flex--col.
3. Inverse. Screen invert={true} adds inverse and flips Ink paints at serialize (bc07920).
4. Token classes. Named props become Framework utilities (gap--xsmall, text--mega, rounded--full, bg-black, border--h-black).
5. Exact-px hatch. Numeric size/gap/padding/margin/radius emit bracket classes (gap--[12px], p--[8px], rounded--[4px], text--[18px]).
6. Flex flags. grow/flex true emit grow; shrink false emits shrink-0.
7. Image is a pass-through img with class image image--contain or image--cover. No loading or transforming files.
8. ASCII. Output is 7-bit. Tests should catch regressions.
9. Title bar. Optional Screen title, subtitle, and titleIcon emit one title_bar sibling after the layout, with title, instance, and image image--adaptive children as set. Never emit a view wrapper or a public TitleBar tag.

The compiler throws on illegal trees:

- nested layouts
- Screen not the root passed to renderToMarkup / renderToTree
- title bar inside the layout; only a sibling title_bar after the single layout is legal
- wrong-size mashup views if/when that API exists

---

## 5. Preview and device

Preview: usetrmnl/trmnlp. `react-trmnl dev` writes examples/plugin/src/full.liquid plus half_horizontal.liquid, half_vertical.liquid, and quadrant.liquid when the named starter-dashboard siblings exist. From examples/plugin run `trmnlp serve` (gem install trmnl_preview, Ruby 3.4+) or the trmnl/trmnlp Docker image. Preview is served at localhost port 4567.

Device: `react-trmnl dev` uploads the plugin src zip to the Private Plugin archive API when `TRMNL_PLUGIN_ID` (numeric plugin_settings id) and `TRMNL_API_KEY` (user_ key from trmnl.com/account) are set. The plugin **must stay `strategy: webhook`**. A `static` upload degrades the plugin. Do not put `{{ html }}` in the Full tab; the uploaded `full.liquid` **is** the Full markup.

Webhook `merge_variables` can still carry JSON data later. It cannot replace the layout.

TRMNL+ only lowers the refresh floor (about 5 minutes). Same HTML, same architecture. Force Refresh on the plugin page bakes a screen before the e-ink catches up.

The four starter entries generate full, half-horizontal, half-vertical, and quadrant inner `.layout` templates from the same host primitives. Mashup chrome remains platform-owned and is never emitted.

The device status screen reads `examples/starter-dashboard/status.ts`. When current work changes, update that file (and the dashboard if the layout needs it) so the e-ink stays honest.

---

## 6. Testing

Fat HTML snapshots, not screenshot goldens. Same idea as react-html-to-markdown.

- Assert the exact Framework HTML string from renderToMarkup.
- Compiler throws on illegal trees; one unit test per refusal (`illegal-tree.test.ts`).
- Unit coverage of serializer, prop hatches, invert, Image, CLI, compiler, and archive upload is already at 100%. Keep it there.
- No SVG snapshots, no PNG goldens, no Yoga layout tests.

---

## 7. Milestones

### Done — already on origin/main

Do not re-implement these. They are the live system.

- Host tree + reconciler (pre-d76acc5): Screen, Box, Row, Column, Text, Image, Divider build a serializable tree.
- renderToMarkup (d76acc5): JSX to one .layout of Framework HTML. Nested Row/Column to flex.
- Drop SVG/PNG (9d6150a): HTML is the only backend.
- trmnlp plugin preview (92fc44b): react-trmnl dev writes examples/plugin/src/*.liquid; trmnlp serve reloads.
- ASCII-only Liquid (8126320): serializer and starter dashboard stay 7-bit.
- Named tokens + exact-px hatch (b0ff6b5, 87f607e): token names or exact pixels. Never nearest-token snap.
- Leftover numeric pass (30e6b77): grow/flex/shrink boolean (0/1 hatch); margin = Gap; borderRadius names+px; weight regular or bold plus 100-900.
- Invert (bc07920): Screen invert flips inks at serialize and emits inverse.
- Illegal-tree compiler (61c156d): refuse nested layouts, Screen not at the root, title_bar inside the layout, leaking view / mashup wrappers.
- Mashup sizes (49f411a): named half-horizontal, half-vertical, and quadrant React entries.
- Title bar (0c8d824): optional Screen title, subtitle, and titleIcon as a sibling after the single layout.
- 100% unit coverage (6927271 and follow-ups).
- Archive upload from `dev` (9a3dc8e): zip plugin src, POST archive, no paste. Plugin stays webhook (9482969). Physical OG has shown this markup.

### Next

Async server-component-style fetches on each render. `renderToMarkup` is sync today. The e-ink has no client JS, so the whole tree is already a server tree: `async function Dashboard() { const data = await fetch(...); return <Screen>...`. Then the same archive upload. TRMNL still never calls us.

Do not implement the React Flight protocol unless we need it. Async function components that await before returning host elements are enough for the talk.

Do not start Liquid `{{ vars }}` as the data layer. Fetches belong in React.

### Later

Liquid `{{ vars }}` only if a plugin actually needs TRMNL-side merge without a re-render from us. Default emit remains finished Framework HTML.

### Human

Force Refresh (or wait the plugin interval) after an upload. If the plugin degrades, Reset Health and confirm strategy is webhook. Short click on the OG back button skips playlist items; do not hold it during an OTA. A failed firmware update that "will restart" often needs the power switch off 15 seconds, then on.

---

## 8. How agents work this repo

- After each completed slice: commit and push to origin/main. Do not leave a finished slice unpushed.
- Do not launch Cursor cloud agents.
- Prefer Codex on Erik's Mac. Use `codex exec -C /Users/erik/projects/react-trmnl --approve-for-me`. Do not pass --sandbox with that flag. Stdin closed. If a codex exec is already running, do not start another; wait or edit the files yourself.
- Never commit .agent/, out/, node_modules, dist, .render, `.env`, secrets, or generated watcher output (examples/plugin/src/*.liquid) unless the slice is specifically about those templates.
- When the current task changes, update `examples/starter-dashboard/status.ts` so the device status screen stays true.
- Follow this file. Ignore any cached Yoga / SVG / PNG / Alias plan.
