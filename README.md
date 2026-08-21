# react-trmnl

A custom React renderer that turns JSX host primitives into TRMNL Framework 3.2 HTML. `react-reconciler` builds a browserless host tree, then `renderToMarkup` serializes it for a Private Plugin's `.layout` template.

```tsx
import { renderToMarkup } from "@react-trmnl/core";
import { Screen, Text } from "@react-trmnl/primitives";

const html = renderToMarkup(
  <Screen>
    <Text>Hello TRMNL</Text>
  </Screen>,
);
```

The render path is deliberately small:

```text
React JSX → react-reconciler host tree → TRMNL Framework HTML
```

There is no DOM, browser runtime, Yoga layout pass, SVG backend, or PNG backend. MIT licensed, not necessarily maintained.

See [roadmap.md](./roadmap.md) for the live engineering spec.

## Start

```bash
pnpm install
pnpm render
```

`pnpm render` writes `out/starter-dashboard.html` for local inspection. Use `pnpm dev` with the TRMNL credentials described below to update a Private Plugin directly from the generated Liquid files.

## Local preview

The included `trmnlp` plugin turns JSX edits into a live Framework HTML preview. Install the preview server with Ruby 3.4 or newer:

```bash
gem install trmnl_preview
```

Then run two terminals. In the first, from the repository root:

```bash
pnpm dev
```

In the second, start `trmnlp` from the plugin directory:

```bash
cd examples/plugin
trmnlp serve
```

Open <http://localhost:4567>. The `react-trmnl dev` watcher renders changes from the starter dashboard entries into the four Liquid templates under `examples/plugin/src`; `trmnlp` watches that plugin source and reloads the page.

As a Ruby-free alternative, run the preview server through Docker from `examples/plugin`:

```bash
docker run \
  --pull always \
  --publish 4567:4567 \
  --volume "$(pwd):/plugin" \
  trmnl/trmnlp serve \
  --bind 0.0.0.0
```

All four plugin sizes are generated from named React entries using the same host primitives:

- `Dashboard.tsx` -> `full.liquid`
- `HalfHorizontal.tsx` -> `half_horizontal.liquid`
- `HalfVertical.tsx` -> `half_vertical.liquid`
- `Quadrant.tsx` -> `quadrant.liquid`

The entries live in `examples/starter-dashboard`, and their generated templates live in `examples/plugin/src`.

## CLI

The package provides `react-trmnl render` for one-off HTML generation and `react-trmnl dev` for watched output:

```bash
# Print Framework HTML to stdout
pnpm exec react-trmnl render examples/starter-dashboard/Dashboard.tsx

# Write Framework HTML to a file
pnpm exec react-trmnl render examples/starter-dashboard/Dashboard.tsx \
  --output dashboard.html

# Watch source changes and keep a Liquid template updated
pnpm exec react-trmnl dev examples/starter-dashboard/Dashboard.tsx \
  --output examples/plugin/src/full.liquid
```

The entry module must default-export a React component or React element. Output files may use `.html` or `.liquid`; both contain Framework HTML. The `dev` command requires `--output`, watches the entry file and JavaScript or TypeScript files within its directory, and keeps using a fresh render worker after each change. When the entry is `Dashboard.tsx` and the three named mashup siblings exist, `dev` also writes `half_horizontal.liquid`, `half_vertical.liquid`, and `quadrant.liquid` beside the requested output. `render` always writes only its requested output.

`react-trmnl build` writes an immutable `dist/` artifact plus `manifest.json`; it never uploads to TRMNL.

To make `dev` upload the generated Liquid as a Private Plugin's real markup, set both variables in the environment or the gitignored repository-root `.env`:

```dotenv
TRMNL_PLUGIN_ID=your_numeric_plugin_settings_id
TRMNL_API_KEY=user_your_api_key
```

`TRMNL_PLUGIN_ID` is the numeric `plugin_settings` id, not the webhook UUID. Create the User API key at [trmnl.com/account](https://trmnl.com/account); it starts with `user_`.

After each successful dev render, `react-trmnl` uploads a flat ZIP containing `settings.yml`, `full.liquid`, the three mashup templates, and `shared.liquid` from the plugin source directory. The first upload in a dev session starts immediately; later renders are coalesced to at most one upload every two minutes, with the latest files winning. The Private Plugin reads these files directly, so its Full markup does not need pasted HTML or a Liquid `html` yield. `render` remains local and never uploads.

Convenience scripts target the included dashboards:

```bash
pnpm dev             # watches JSX and writes all four plugin Liquid files
pnpm preview         # one-off write of all four plugin Liquid files
pnpm render          # writes out/starter-dashboard.html
pnpm render:desk     # writes out/desk-dashboard.html
pnpm test
pnpm typecheck
```

## Renderer behavior

The public primitives are `Screen`, `Box`, `Row`, `Column`, `Text`, `Image`, and `Divider`. Container, spacing, alignment, typography, border, and ink props are translated to TRMNL Framework utility classes where supported.

`Screen`'s `invert` prop maps to the Framework `inverse` class. Visual colors use the named `Ink` values `"black"`, `"dark"`, `"light"`, and `"white"`; border and divider widths use the `Thickness` values `1`, `2`, and `4`. Text size, gap, padding, margin, and `borderRadius` accept Framework token names or a numeric pixel hatch. `grow`, `shrink`, and `flex` are booleans (with a `0` | `1` hatch). Text `weight` is `"regular"` | `"bold"` or `100`–`900`.

Optional `Screen` `title`, `subtitle`, and `titleIcon` props emit a Framework `.title_bar` after the single `.layout` as its sibling, never inside it.

`Image` passes its `src` through to the generated `<img>` element. The renderer does not load, embed, rasterize, or otherwise transform image files.

Use `renderToTree(element)` when you need the serializable reconciler host tree and `renderToMarkup(element)` for the final Framework HTML.

Illegal Framework trees throw during rendering instead of emitting markup the device would ignore.

## Packages

- `@react-trmnl/core` — custom reconciler host tree and Framework HTML serializer
- `@react-trmnl/primitives` — Screen, Box, Row, Column, Text, Image, and Divider components
- `@react-trmnl/cli` — HTML-only `render` and `dev` commands
- `examples/*` — JSX dashboards that compile to Framework HTML

## License

[MIT](./LICENSE)
