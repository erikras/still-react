# react-trmnl

Browserless React renderer for TRMNL e-paper. Turns JSX into a host tree, SVG, and an 800x480 PNG **without** `react-dom`, HTML/CSS, or a browser.

**Milestone 7 is implemented.** React produces a structured host tree, Yoga calculates deterministic layout, and the result is rendered to standalone SVG and native 1-bit or 2-bit PNG. The `react-trmnl` CLI adds one-shot rendering, local preview, source watching, and a non-watching server without adding a browser to the render path.

See [roadmap.md](./roadmap.md) for the full engineering spec.

## Start in under five minutes

```bash
pnpm install
pnpm dev
```

Open [http://localhost:4317](http://localhost:4317), then edit `examples/starter-dashboard/Dashboard.tsx`. Saving a TS/TSX/JS file, local image, or font rebuilds the frame. A failed rebuild leaves the preview running and displays the actionable renderer error until the next successful save.

The preview shows the exact generated image and exposes these raw URLs:

```text
http://localhost:4317/screen.png
http://localhost:4317/screen.svg
http://localhost:4317/debug.svg
```

## CLI

The package provides the `react-trmnl` executable. In this workspace, run it through `pnpm exec`:

```bash
pnpm exec react-trmnl render examples/starter-dashboard/Dashboard.tsx
pnpm exec react-trmnl render examples/starter-dashboard/Dashboard.tsx --output dashboard.svg
pnpm exec react-trmnl dev examples/starter-dashboard/Dashboard.tsx
pnpm exec react-trmnl serve examples/starter-dashboard/Dashboard.tsx
```

`render` writes a PNG by default and infers SVG from a `.svg` output path. `dev` watches the project and rebuilds the local preview. `serve` renders once, then serves the preview and raw frame URLs without watching; use `--host` and `--port` to change its bind address.

Every successful render also writes inspectable intermediates to `.render/`:

```text
.render/tree.json
.render/layout.json
.render/frame.svg
.render/frame.debug.svg
.render/frame.png
```

Use `--artifacts <directory>` to move them or `--no-artifacts` to disable them. Run `pnpm exec react-trmnl <command> --help` for PNG color, dithering, threshold, debug, host, and port options.

Convenience scripts target the starter dashboard:

```bash
pnpm render      # writes ./out/starter-dashboard.png
pnpm dev         # watch + preview
pnpm serve       # render once + preview server
pnpm test
pnpm typecheck
```

## Renderer behavior

The SVG embeds each registered font family/weight used by the scene. The PNG renderer loads only those explicit font sources and does not load system fonts.

PNG output defaults to the 1-bit compatibility mode. Select 2-bit grayscale or Bayer dithering at the final quantization stage with render options:

```ts
await renderToPng(element, {
  colorMode: "2bit",
  dither: "bayer",
});
```

The supported dithering modes are `"none"` (the default) and `"bayer"`. The 1-bit threshold defaults to 128 and can be set with the `threshold` option.

Local images are embedded into the standalone SVG and converted to grayscale. Paths are resolved from the current working directory, and `fit="contain"` (the default) or `fit="cover"` controls their aspect-ratio behavior. Remote and data URL image sources are intentionally unsupported.

## Packages

- `@react-trmnl/core` — custom react-reconciler host, SVG serialize, rasterize
- `@react-trmnl/primitives` — Screen, Box, Row, Column, Text, Image, and Divider host components
- `@react-trmnl/cli` — `render`, `dev`, and `serve` commands with diagnostics and local preview

No react-dom and no browser.
