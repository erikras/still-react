# Still

> **Still — React for displays that do not move.**

Still is an open-source framework for writing ambient-display applications with React and TypeScript. React is the frontend, Still's serializable host tree is the target-independent intermediate representation (IR), and TRMNL is the first and currently implemented target.

```tsx
import { Screen, Text } from "@still-react/react";
import { renderToMarkup } from "@still-react/trmnl";

const html = renderToMarkup(
  <Screen>
    <Text>Hello from Still</Text>
  </Screen>,
);
```

The current pipeline is:

```text
React + TypeScript
  -> @still-react/react host primitives
  -> @still-react/core target-independent tree
  -> @still-react/trmnl
  -> TRMNL Framework HTML / plugin Liquid
```

Future display targets are an architectural direction, not a promise of supported hardware. This repository does not include extra device adapters, image backends, a Yoga layout engine, or Still Cloud.

See [roadmap.md](./roadmap.md) for the live engineering plan.

## Start

You need Node.js 20 or newer, and pnpm 9.15.9. The pnpm version is
pinned in `package.json`; if it is not already installed, install that exact
version with npm:

```bash
npm install --global pnpm@9.15.9
```

From the repository root:

```bash
pnpm install
pnpm demo
pnpm exec still doctor
```

`pnpm demo` opens a live browser preview of the starter dashboard, rendered
through TRMNL's own Framework CSS at 800x480. Edit a file in
`docs/starter-dashboard/` and the screen updates on save. The preview needs no
device, API key, Ruby, or trmnlp; the first run downloads TRMNL's CSS once and
later runs work offline. `pnpm preview:html` writes the raw markup to
`out/starter-dashboard.html` instead.

Doctor may warn about missing keys or trmnlp; that is ok, and it never uploads.

The current GitHub repo is erikras/react-trmnl. A teaching starter lives in docs/starter-dashboard/; see docs/starter-dashboard.md. Those files are React
components and do not need a DOM or browser runtime to compile.

## Install from the public registry

The intended consumer install commands are:

```bash
pnpm add @still-react/react @still-react/trmnl
pnpm add --save-dev @still-react/cli
```

```tsx
import { Screen, Text } from "@still-react/react";
import { renderToMarkup } from "@still-react/trmnl";

const html = renderToMarkup(
  <Screen>
    <Text>Hello from Still</Text>
  </Screen>,
);
```

## Packages

- `@still-react/core` — the host tree IR, reconciler, host types, and `renderToTree`
- `@still-react/react` — `Screen`, `Box`, `Row`, `Column`, `Text`, `Image`, `Divider`, and [charts](docs/charts.md)
- `@still-react/trmnl` — `renderToMarkup`, TRMNL Framework HTML emission, and Private Plugin archive upload
- `@still-react/cli` — the `still` command-line interface

`renderToMarkup` is intentionally not exported from `@still-react/core`:

```tsx
import { renderToTree } from "@still-react/core";
import { Screen, Text } from "@still-react/react";
import { renderToMarkup } from "@still-react/trmnl";

const dashboard = (
  <Screen>
    <Text>System ready</Text>
  </Screen>
);

const tree = renderToTree(dashboard);
const markup = renderToMarkup(dashboard);
```

The public primitives deliberately remain small. `Stack` and `Metric` are future API ideas, not current exports.

## CLI

The only executable is `still`:

```bash
# Print TRMNL Framework HTML to stdout
pnpm exec still preview docs/starter-dashboard/Dashboard.tsx

# Write a one-off HTML or Liquid preview
pnpm exec still preview docs/starter-dashboard/Dashboard.tsx \
  --output out/starter-dashboard.html

# Live browser preview that re-renders on save
pnpm exec still dev docs/starter-dashboard/Dashboard.tsx

# The same, also writing (and uploading) the plugin Liquid templates
pnpm exec still dev docs/starter-dashboard/Dashboard.tsx \
  --output examples/plugin/src/full.liquid

# Build an immutable artifact directory and manifest
pnpm exec still build --output dist

# Validate the config and configured layouts without writing or uploading
pnpm exec still validate

# Check Node, packages, config, environment, zip, and trmnlp; never uploads
pnpm exec still doctor
```

`preview` never uploads. `dev` serves a live preview (see [the CLI README](./packages/cli/README.md#live-preview-still-dev)); with `--output` it also writes Liquid, and when the entry is `Dashboard.tsx` and the named mashup siblings exist, it writes `half_horizontal.liquid`, `half_vertical.liquid`, and `quadrant.liquid` beside the full template. Previewing without `--output` never uploads. `build` reads the Still config, writes Framework HTML plus `manifest.json`, and never uploads. `validate` renders configured layouts to catch config and structural errors.

## Configuration

Still discovers `still.config.ts`, `still.config.mts`, `still.config.js`, or `still.config.mjs` at the project root. The default entry is `src/Dashboard.tsx`; the TRMNL layout names remain `full`, `half-horizontal`, `half-vertical`, and `quadrant`.

```ts
import { defineConfig } from "@still-react/cli";

export default defineConfig({
  entry: "src/Dashboard.tsx",
  layouts: {
    "half-horizontal": "src/HalfHorizontal.tsx",
    "half-vertical": "src/HalfVertical.tsx",
    quadrant: "src/Quadrant.tsx",
  },
});
```

## Local TRMNL preview

`still dev` is the preview: it serves the same Framework HTML that TRMNL
receives, wrapped in TRMNL's `screen`, mashup, and `view` markup with TRMNL's
`plugins.css` and `plugins.js`, and swaps it in place on every save. A toolbar
switches between the four layouts, 1-bit and 2-bit, a labeled e-ink
approximation, and a presentation mode for projectors. Render errors appear as
an overlay over the last good screen. See the
[CLI README](./packages/cli/README.md#live-preview-still-dev) for options and
keys.

The included plugin also still works with
[`trmnlp`](https://github.com/usetrmnl/trmnlp): run
`still dev --output examples/plugin/src/full.liquid` (or `pnpm dev`), then
`trmnlp serve` from `examples/plugin`.

The four starter entries map to TRMNL's existing layouts:

- `Dashboard.tsx` -> `full.liquid`
- `HalfHorizontal.tsx` -> `half_horizontal.liquid`
- `HalfVertical.tsx` -> `half_vertical.liquid`
- `Quadrant.tsx` -> `quadrant.liquid`

## TRMNL archive upload

`still dev` can upload the generated templates to a TRMNL Private Plugin. Set these in the environment or the gitignored repository-root `.env`:

```dotenv
TRMNL_PLUGIN_ID=your_numeric_plugin_settings_id
TRMNL_API_KEY=user_your_api_key
```

`TRMNL_PLUGIN_ID` is the numeric `plugin_settings` id, not the webhook UUID. The plugin must keep `strategy: webhook`.

After a successful dev render, `@still-react/trmnl` creates a flat `plugin.zip` from the supported files in the plugin source directory and posts it to `https://trmnl.com/api/plugin_settings/<id>/archive`. The first upload starts immediately; later renders are coalesced to at most one upload every two minutes. Credentials are never logged. The uploaded Liquid files are the plugin markup, so the Full tab does not need a pasted `{{ html }}` yield.

## Renderer behavior

The host tree contains display concepts, not Liquid tags or TRMNL Framework classes. The TRMNL emitter translates spacing, sizing, position, alignment, typography, border, image, divider, title-bar, and ink props to Framework HTML, and only emits classes the Framework defines. Pixel values map to the exact Framework class or fail with the nearest valid values; props TRMNL cannot express are reported as warnings by `still dev` and `still validate`. See the [`@still-react/trmnl` README](./packages/trmnl/README.md#props-and-framework-classes).

Unset `align`, `justify`, and `gap` behave as in CSS flexbox: children stretch across, pack at the start, and touch. Each result contains one `.layout`. A lone top-level `Row` or `Column` sets its direction and hands its layout props to the `.layout`; nested rows and columns emit flex containers. Optional `Screen` title props emit a sibling `.title_bar`. `Image` passes its `src` through and is not loaded, embedded, or rasterized. Charts are drawn as markup at render time and painted with the Framework's chart colors; see [docs/charts.md](docs/charts.md). Output stays ASCII-safe for Liquid.

## Convenience scripts

```bash
pnpm demo            # live browser preview of the starter dashboard
pnpm dev             # live preview that also writes all four plugin Liquid files
pnpm preview         # one-off write of all four plugin Liquid files
pnpm preview:html    # write out/starter-dashboard.html
pnpm test
pnpm typecheck
```

## License

[MIT](./LICENSE)
