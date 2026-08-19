# react-trmnl

Browserless React renderer for TRMNL e-paper. Turns JSX into a host tree, SVG, and an 800x480 PNG **without** `react-dom`, HTML/CSS, or a browser.

**Milestone 1 is implemented.** React now produces a structured host tree with `<Screen>`, `<Box>`, `<Row>`, `<Column>`, and `<Text>`, including ordinary React composition and reconciler updates. SVG/PNG output intentionally retains the Milestone 0 fixed-position behavior; Yoga and general layout are not included yet.

See [roadmap.md](./roadmap.md) for the full engineering spec.

## Install

```bash
pnpm install
```

## Scripts

```bash
pnpm test        # host tree/reconciler, SVG, PNG, and dependency assertions
pnpm typecheck   # tsc -b across workspace packages
pnpm render      # writes ./out/hello-trmnl.svg and .png
```

The render script runs `examples/hello-world`, a Screen/Text "Hello TRMNL" app. Its exact outputs are:

```text
./out/hello-trmnl.svg
./out/hello-trmnl.png
```

The SVG is self-contained with an embedded Inter font. The PNG renderer also loads only that pinned font and does not load system fonts.

## Packages

- `@react-trmnl/core` — custom react-reconciler host, SVG serialize, rasterize
- `@react-trmnl/primitives` — Screen, Box, Row, Column, and Text host components

No react-dom and no browser.
