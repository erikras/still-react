# react-trmnl

Browserless React renderer for TRMNL e-paper. Turns JSX into a host tree, SVG, and an 800x480 PNG **without** `react-dom`, HTML/CSS, or a browser.

**Milestone 10 is implemented.** React produces a structured host tree, Yoga calculates deterministic layout, and the result is rendered to standalone SVG and native 1-bit or 2-bit PNG. The `react-trmnl` CLI adds one-shot rendering, local preview, source watching, and a cached hosted endpoint for TRMNL Alias without adding a browser to the render path. A real desk dashboard dogfoods the primitives, and a thin BYOS adapter can expose its rendered PNG to one development device.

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

`render` writes a PNG by default and infers SVG from a `.svg` output path. `dev` watches the project and rebuilds the local preview. `serve` caches the latest successful frame and re-renders the dashboard every 15 minutes by default; use `--refresh`, `--host`, and `--port` to configure it.

## TRMNL Alias hosting

Run the starter service on an internet- or home-network-accessible host:

```bash
pnpm exec react-trmnl serve examples/starter-dashboard/Dashboard.tsx \
  --host 0.0.0.0 \
  --port 4317 \
  --refresh 900
```

Give the Alias plugin the absolute `https://your-host.example/screen.png` URL. Because this service updates a stable filename, set Alias's **Enable cache?** option to **no**. Use `--color-mode 1bit` if the target OG firmware does not support 2-bit PNG.

`GET /screen.png` is served entirely from the latest in-memory render cache. It includes an exact `Content-Length`, `Cache-Control: no-cache`, `ETag`, and `Last-Modified`, supports conditional requests with `304 Not Modified`, and returns `Retry-After` while no frame is ready. A failed scheduled refresh leaves the previous good frame available and exposes the error through `/status`.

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

## Desk dashboard example

Milestone 9's desk/kitchen dashboard lives in
[`examples/desk-dashboard`](./examples/desk-dashboard). It uses a
credential-free data fixture so it renders immediately and never stores API
tokens. The view accepts typed data at its boundary, making the fixture the only
part that needs replacing when wiring up a private calendar or source-code
provider.

```bash
pnpm render:desk     # writes ./out/desk-dashboard.png
pnpm dev:desk        # watch + preview the desk dashboard
pnpm serve:desk      # expose its cached /screen.png endpoint
```

## Thin BYOS adapter

`@react-trmnl/byos` is a framework-free Node request handler for one device. It
implements only `GET /api/setup`, `GET /api/display`, `POST /api/log`, and the
latest PNG route. Keep the device ID and access token in runtime environment
variables, render on your own schedule, and pass the latest result to the
adapter:

```ts
import { createServer } from "node:http";
import { createByosAdapter } from "@react-trmnl/byos";

const deviceId = process.env.TRMNL_DEVICE_ID;
const accessToken = process.env.TRMNL_ACCESS_TOKEN;
if (!deviceId || !accessToken) throw new Error("Missing TRMNL credentials");

const byos = createByosAdapter({
  deviceId,
  accessToken,
  publicBaseUrl: "https://your-host.example",
});

export function publishPng(png: Uint8Array): void {
  byos.setFrame(png); // accepts the Buffer returned by renderToPng(...)
}

createServer((request, response) => {
  if (!byos.handleRequest(request, response)) {
    response.writeHead(404);
    response.end();
  }
}).listen(3000);
```

This package does not render on request, persist devices or logs, manage
firmware, or provide OAuth, marketplace, or hosted-product features.
The PNG route is intentionally unauthenticated because the device downloads the
URL returned by `/api/display`; use a private network or configure an unguessable
runtime `imagePath` when the frame contains sensitive data.

## Renderer behavior

The SVG embeds each registered font family/weight used by the scene. The PNG renderer loads only those explicit font sources and does not load system fonts.

Render APIs without a device profile default to the 1-bit compatibility mode. The TRMNL OG profile selects its native 800×480 2-bit output; an explicit `colorMode` always wins:

```ts
import { renderToPng } from "@react-trmnl/core";
import { trmnlOg } from "@react-trmnl/device-trmnl";

await renderToPng(element, {
  device: trmnlOg,
  dither: "bayer",
});
```

The supported dithering modes are `"none"` (the default) and `"bayer"`. The 1-bit threshold defaults to 128 and can be set with the `threshold` option.

Local images are embedded into the standalone SVG and converted to grayscale. Paths are resolved from the current working directory, and `fit="contain"` (the default) or `fit="cover"` controls their aspect-ratio behavior. Remote and data URL image sources are intentionally unsupported.

## Packages

- `@react-trmnl/core` — custom react-reconciler host, SVG serialize, rasterize
- `@react-trmnl/primitives` — Screen, Box, Row, Column, Text, Image, and Divider host components
- `@react-trmnl/device-trmnl` — 2-bit and compatibility 1-bit TRMNL OG profiles
- `@react-trmnl/cli` — `render`, `dev`, and `serve` commands with diagnostics and local preview
- `@react-trmnl/byos` — thin one-device BYOS request adapter for a rendered PNG

No react-dom and no browser.
