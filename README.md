# Still

> **Still — React for displays that do not move.**

Still is an open-source framework for writing ambient-display applications with React and TypeScript. React is the frontend, Still's serializable host tree is the target-independent intermediate representation (IR), and TRMNL is the first and currently implemented target.

```tsx
import { Screen, Text } from "@still/react";
import { renderToMarkup } from "@still/trmnl";

const html = renderToMarkup(
  <Screen>
    <Text>Hello from Still</Text>
  </Screen>,
);
```

The current pipeline is:

```text
React + TypeScript
  -> @still/react host primitives
  -> @still/core target-independent tree
  -> @still/trmnl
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
pnpm preview:html
pnpm exec still doctor
```

`pnpm preview:html` writes `out/starter-dashboard.html`. Open that file to
inspect the generated TRMNL Framework markup. Preview does not need a device, API key, or trmnlp.

Doctor may warn about missing keys or trmnlp; that is ok, and it never uploads.

The current GitHub repo is erikras/react-trmnl. The examples are React
components and do not need a DOM or browser runtime to compile.

## Install from the public registry

The intended consumer install commands are:

```bash
pnpm add @still/react @still/trmnl
pnpm add --save-dev @still/cli
```

```tsx
import { Screen, Text } from "@still/react";
import { renderToMarkup } from "@still/trmnl";

const html = renderToMarkup(
  <Screen>
    <Text>Hello from Still</Text>
  </Screen>,
);
```

The packages are not published yet: they remain private at `0.0.0` until Erik
publishes them. These registry commands do not work today; until publication,
clone erikras/react-trmnl and use the workspace installation in [Start](#start).

## Packages

- `@still/core` — the host tree IR, reconciler, host types, and `renderToTree`
- `@still/react` — `Screen`, `Box`, `Row`, `Column`, `Text`, `Image`, and `Divider`
- `@still/trmnl` — `renderToMarkup`, TRMNL Framework HTML emission, and Private Plugin archive upload
- `@still/cli` — the `still` command-line interface

`renderToMarkup` is intentionally not exported from `@still/core`:

```tsx
import { renderToTree } from "@still/core";
import { Screen, Text } from "@still/react";
import { renderToMarkup } from "@still/trmnl";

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
pnpm exec still preview examples/starter-dashboard/Dashboard.tsx

# Write a one-off HTML or Liquid preview
pnpm exec still preview examples/starter-dashboard/Dashboard.tsx \
  --output out/starter-dashboard.html

# Watch source files and update the plugin Liquid templates
pnpm exec still dev examples/starter-dashboard/Dashboard.tsx \
  --output examples/plugin/src/full.liquid

# Build an immutable artifact directory and manifest
pnpm exec still build --output dist

# Validate the config and configured layouts without writing or uploading
pnpm exec still validate

# Check Node, packages, config, environment, zip, and trmnlp; never uploads
pnpm exec still doctor
```

`preview` never uploads. `dev` requires `--output`; when the entry is `Dashboard.tsx` and the named mashup siblings exist, it also writes `half_horizontal.liquid`, `half_vertical.liquid`, and `quadrant.liquid` beside the full template. `build` reads the Still config, writes Framework HTML plus `manifest.json`, and never uploads. `validate` renders configured layouts to catch config and structural errors.

## Configuration

Still discovers `still.config.ts`, `still.config.mts`, `still.config.js`, or `still.config.mjs` at the project root. The default entry is `src/Dashboard.tsx`; the TRMNL layout names remain `full`, `half-horizontal`, `half-vertical`, and `quadrant`.

```ts
import { defineConfig } from "@still/cli";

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

The included plugin works with [`trmnlp`](https://github.com/usetrmnl/trmnlp). Install its preview server with Ruby 3.4 or newer:

```bash
gem install trmnl_preview
```

Run `pnpm dev` from the repository root. In another terminal:

```bash
cd examples/plugin
trmnlp serve
```

Open <http://localhost:4567>. As a Ruby-free alternative, run the `trmnl/trmnlp` Docker image from `examples/plugin`.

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

After a successful dev render, `@still/trmnl` creates a flat `plugin.zip` from the supported files in the plugin source directory and posts it to `https://trmnl.com/api/plugin_settings/<id>/archive`. The first upload starts immediately; later renders are coalesced to at most one upload every two minutes. Credentials are never logged. The uploaded Liquid files are the plugin markup, so the Full tab does not need a pasted `{{ html }}` yield.

## Renderer behavior

The host tree contains display concepts, not Liquid tags or TRMNL Framework classes. The TRMNL emitter translates supported spacing, alignment, typography, border, image, divider, title-bar, and ink props to Framework HTML.

Each result contains one `.layout`. A top-level `Row` or `Column` sets its direction; nested rows and columns emit flex containers. Optional `Screen` title props emit a sibling `.title_bar`. `Image` passes its `src` through and is not loaded, embedded, or rasterized. Output stays ASCII-safe for Liquid.

## Convenience scripts

```bash
pnpm dev             # watch JSX and write all four plugin Liquid files
pnpm preview         # one-off write of all four plugin Liquid files
pnpm preview:html    # write out/starter-dashboard.html
pnpm preview:desk    # write out/desk-dashboard.html
pnpm test
pnpm typecheck
```

## License

[MIT](./LICENSE)
