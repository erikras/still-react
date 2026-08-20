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

See [roadmap.md](./roadmap.md) for the original engineering spec.

## Start

```bash
pnpm install
pnpm render
```

`pnpm render` writes `out/starter-dashboard.html`. Paste the generated markup into a TRMNL Private Plugin `.layout` template.

## CLI

The package provides one command, `react-trmnl render`:

```bash
# Print Framework HTML to stdout
pnpm exec react-trmnl render examples/starter-dashboard/Dashboard.tsx

# Write Framework HTML to a file
pnpm exec react-trmnl render examples/starter-dashboard/Dashboard.tsx \
  --output dashboard.html
```

The entry module must default-export a React component or React element. Output files must use the `.html` extension. Preview tooling through `trmnlp` is intentionally outside this slice.

Convenience scripts target the included dashboards:

```bash
pnpm render          # writes out/starter-dashboard.html
pnpm render:desk     # writes out/desk-dashboard.html
pnpm test
pnpm typecheck
```

## Renderer behavior

The public primitives are `Screen`, `Box`, `Row`, `Column`, `Text`, `Image`, and `Divider`. Container, spacing, alignment, typography, border, and ink props are translated to TRMNL Framework utility classes where supported.

`Screen`'s `invert` prop maps to the Framework `inverse` class. Visual colors use the named `Ink` values `"black"`, `"dark"`, `"light"`, and `"white"`; border and divider widths use the `Thickness` values `1`, `2`, and `4`.

`Image` passes its `src` through to the generated `<img>` element. The renderer does not load, embed, rasterize, or otherwise transform image files.

Use `renderToTree(element)` when you need the serializable reconciler host tree and `renderToMarkup(element)` for the final Framework HTML.

## Packages

- `@react-trmnl/core` — custom reconciler host tree and Framework HTML serializer
- `@react-trmnl/primitives` — Screen, Box, Row, Column, Text, Image, and Divider components
- `@react-trmnl/cli` — HTML-only `render` command
- `examples/*` — JSX dashboards that compile to Framework HTML

## License

[MIT](./LICENSE)
