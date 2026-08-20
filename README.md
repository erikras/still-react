# react-trmnl

Browserless React renderer for TRMNL e-paper. Turns JSX into a host tree, SVG, and an 800x480 PNG **without** `react-dom`, HTML/CSS, or a browser.

**Milestone 6 is implemented.** React produces a structured host tree, Yoga calculates deterministic layout, Fontkit measures and wraps text, and the laid-out tree is serialized to standalone SVG. The SVG backend supports container backgrounds and borders, text, `<Divider>`, local PNG/JPEG images, deterministic clipping, and optional debug bounds. Final PNG output is converted to 8-bit luminance, then encoded as native 1-bit or 2-bit grayscale with optional ordered Bayer dithering.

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

No react-dom and no browser.
