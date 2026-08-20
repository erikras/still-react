# react-trmnl — Framework HTML roadmap

This is the **live** engineering spec. Follow this file.

The previous 2400-line Yoga -> SVG -> PNG -> Alias document is obsolete. Do not preserve those milestones. Do not reintroduce Yoga, SVG, PNG, fontkit, a rasterizer, or Alias.

OSS talk-piece for a talk next year about unusual React render targets. MIT, not necessarily maintained. Snapshot pattern: erikras/react-html-to-markdown (fat HTML snapshots).

---

## 1. Goal and pipeline

Custom React host components in, TRMNL Framework 3.2 HTML out. Nothing else.

```text
JSX (Screen / Box / Row / Column / Text / Image / Divider)
  -> react-reconciler host tree (no DOM)
  -> renderToMarkup(element): string
  -> one Private Plugin inner `.layout` template
  -> react-trmnl dev optionally posts it as webhook merge_variables.html
```

`renderToMarkup` is the product. Preview is `usetrmnl/trmnlp`. The live device path is a Private Plugin webhook whose Full-tab Markup is `{{ html }}`; pasting the generated markup still works as a fallback. Alias is PNG-only and is not the path.

One `.layout` per render. Never nested layouts. Nested `Row` / `Column` emit `flex`.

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

- `renderToMarkup(element): string` — Framework HTML; the product
- `renderToTree(element): ScreenNode` — serializable host tree for tests

### CLI — `@react-trmnl/cli`

`react-trmnl render` writes Framework HTML. `react-trmnl dev` watches JSX and updates the plugin Liquid file, and optionally posts the primary Full markup to a Private Plugin webhook when `TRMNL_PLUGIN_UUID` is set.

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

Device: the Private Plugin webhook is the live path. When `TRMNL_PLUGIN_UUID` is set, `react-trmnl dev` posts the primary Full markup as `merge_variables.html` after writing the Liquid files. The plugin's Full-tab Markup is `{{ html }}`. Pasting the generated markup remains a fallback. This is not Alias, PNG, or BYOS/direct-device HTTP.

TRMNL+ only lowers the refresh floor. Same HTML, same architecture.

The four starter entries generate full, half-horizontal, half-vertical, and quadrant inner `.layout` templates from the same host primitives. Mashup chrome remains platform-owned and is never emitted.

---

## 6. Testing

Fat HTML snapshots, not screenshot goldens. Same idea as react-html-to-markdown.

- Assert the exact Framework HTML string from renderToMarkup.
- Compiler throws on illegal trees; one unit test per refusal (`illegal-tree.test.ts`).
- Later: full unit coverage of serializer, prop hatches, invert, Image pass-through, CLI, and the compiler.
- No SVG snapshots, no PNG goldens, no Yoga layout tests.

---

## 7. Milestones

### Done — already on origin/main

Do not re-implement these. They are the live system.

- Host tree + reconciler (pre-d76acc5): Screen, Box, Row, Column, Text, Image, Divider build a serializable tree.
- renderToMarkup (d76acc5): JSX to one .layout of Framework HTML. Nested Row/Column to flex.
- Drop SVG/PNG (9d6150a): HTML is the only backend.
- trmnlp plugin preview (92fc44b): react-trmnl dev writes examples/plugin/src/full.liquid; trmnlp serve reloads.
- ASCII-only Liquid (8126320): serializer and starter dashboard stay 7-bit.
- Named tokens + exact-px hatch (b0ff6b5, 87f607e): token names or exact pixels. Never nearest-token snap.
- Leftover numeric pass (30e6b77): grow/flex/shrink boolean (0/1 hatch); margin = Gap; borderRadius names+px; weight regular or bold plus 100-900. Number-only: maxLines, lineHeight, letterSpacing, top/left/right/bottom.
- Invert (bc07920): Screen invert flips inks at serialize and emits inverse.
- Illegal-tree compiler: refuse nested layouts, Screen not at the root, title_bar inside the layout, and leaking view / mashup wrappers. Nested Row/Column stay flex.
- Mashup sizes (this commit): named half-horizontal, half-vertical, and quadrant React entries generate the extra plugin Liquid templates; dev writes all four sizes while each render still emits one inner `.layout`.
- Title bar (this commit): optional Screen title, subtitle, and titleIcon props emit legal host-owned title_bar markup as a sibling after the single layout. There is no public TitleBar tag.
- Private Plugin webhook push (this commit): react-trmnl dev optionally posts the primary Full layout as merge_variables.html when TRMNL_PLUGIN_UUID is set, with a two-minute trailing debounce. Unset keeps local-only behavior.

Also done in practice: render scripts write starter HTML; CLI render and dev exist; fat HTML tests live under packages/core/src/__tests__/markup.test.ts.

### Next

Full unit test coverage. Serializer, every token/hatch/boolean path, invert, Image, CLI parse/render. Keep fat HTML snapshots as the source of truth.

### Later

Liquid {{ vars }}. Only when a plugin actually needs them. Default emit remains static Framework HTML.

### Human

Enable Private Plugin Debug Logs while iterating and allow about five minutes for a physical TRMNL refresh. Pasting a real screen remains the manual fallback. Agents cannot do this.

---

## 8. How agents work this repo

- After each completed slice: commit and push to origin/main. Do not leave a finished slice unpushed.
- Do not launch Cursor cloud agents.
- Prefer Codex on Erik's Mac. Use `codex exec -C /Users/erik/projects/react-trmnl --approve-for-me`. Do not pass --sandbox with that flag. Stdin closed. If a codex exec is already running, do not start another; wait or edit the files yourself.
- Never commit .agent/, out/, node_modules, dist, .render, or generated watcher output (examples/plugin/src/*.liquid, local Dashboard tweaks) unless the slice is specifically about those templates.
- Follow this file. Ignore any cached Yoga / SVG / PNG / Alias plan.
