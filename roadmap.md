# React-to-TRMNL Renderer
## Engineering Specification and Agent Roadmap

**Working name:** `react-trmnl`  
**Primary target:** TRMNL OG (800×480 e-paper)  
**Primary language:** TypeScript  
**Primary goal:** Render React component trees directly to TRMNL-compatible images **without HTML, CSS, a DOM, or a browser**.

---

## 1. Executive Summary

Build a custom React renderer that turns JSX into a deterministic in-memory scene/layout tree, lays it out, serializes it to SVG, rasterizes the SVG, converts the raster into a TRMNL-compatible e-paper image, and exposes that image via a small HTTP server or CLI.

The intended v1 pipeline is:

```text
React JSX
   ↓
react-reconciler
   ↓
TRMNL host tree
   ↓
layout engine (Yoga)
   ↓
SVG scene
   ↓
SVG rasterizer
   ↓
grayscale / 1-bit / 2-bit quantization
   ↓
800×480 PNG
   ↓
TRMNL Alias plugin
```

The project is deliberately **not** a wrapper around `react-dom/server`, Puppeteer, Playwright, or Chrome. The central technical constraint is that a React tree should be rendered without a browser.

The first success criterion is simple:

> A developer can write a React component, run `react-trmnl render dashboard.tsx`, and receive an 800×480 image that can be displayed on a TRMNL OG through the Alias plugin.

After that, add development tooling, data fetching, scheduling, deployment helpers, multiple device profiles, and optional BYOS support.

---

# 2. Why Build This

TRMNL already has browser-oriented ways to render JSX. The official `byos_node_lite` project uses React/JSX, HTML/CSS, and headless Chrome to generate images.

That is useful prior art, but this project explores a different architecture:

```text
Existing approach:

JSX
 ↓
React / HTML
 ↓
CSS
 ↓
Headless Chrome
 ↓
Screenshot


This project:

JSX
 ↓
Custom React renderer
 ↓
Layout tree
 ↓
SVG primitives
 ↓
Raster
```

The value is not merely performance. The project creates a constrained rendering environment that is:

- deterministic;
- browserless;
- testable as structured output;
- suitable for low-refresh e-paper;
- explicit about layout and typography;
- reusable for non-TRMNL displays;
- technically interesting as a React renderer.

TRMNL is the initial physical target and demo platform, not necessarily the permanent architectural boundary.

---

# 3. Product Goals

## 3.1 Primary goals

1. Provide a React renderer for static/e-paper user interfaces.
2. Support TRMNL OG correctly and reliably.
3. Require no browser or browser automation.
4. Produce deterministic image output from deterministic inputs.
5. Make JSX authoring pleasant enough to build real dashboards.
6. Support reusable components and ordinary React composition.
7. Provide a fast local preview/render workflow.
8. Make integration with a real TRMNL device trivial.
9. Make visual regression testing first-class.
10. Keep the rendering core independent from TRMNL transport/integration.

## 3.2 Secondary goals

- Multiple display profiles later.
- 1-bit and 2-bit grayscale output.
- Dithering options.
- Font embedding/loading.
- Remote images and icons.
- Server-side async data composition.
- Cron/scheduled refresh helpers.
- Optional BYOS server.
- Optional hosted image endpoint.
- Potential compatibility with other React-like runtimes later.

## 3.3 Non-goals for v1

Do **not** implement these initially:

- HTML rendering.
- CSS parser.
- arbitrary DOM elements.
- browser APIs.
- client-side hydration.
- click/touch interactions.
- animation.
- transitions.
- accessibility tree.
- React Native compatibility.
- full CSS flexbox syntax.
- plugin marketplace publishing.
- TRMNL account OAuth.
- a visual editor.
- a generic design system.
- arbitrary SVG supplied as JSX host elements.

The first version should be small enough that its renderer can be understood in one sitting.

---

# 4. Current TRMNL Integration Facts

At the time this spec was written, the relevant TRMNL interfaces are:

## TRMNL OG display

Target dimensions:

```text
800 × 480
```

TRMNL documentation describes the OG as an 800×480 black-and-white / grayscale e-paper display.

## Alias plugin

The Alias plugin can display an externally hosted image.

TRMNL currently documents accepted formats including:

- 1-bit BMP;
- 1-bit PNG;
- 2-bit PNG on supported OG firmware;
- 800×480 for the OG.

This makes Alias the ideal initial integration because the renderer owns the image generation and TRMNL only needs to fetch the result.

## BYOS

TRMNL also supports Bring Your Own Server. The official Node starter implements endpoints such as:

```text
/api/setup
/api/display
/api/log
```

BYOS should be considered a later adapter. It is not required for the renderer MVP.

## Third-party plugins

TRMNL's marketplace plugin flow can request markup from a developer server and render it itself.

That is not the primary target of this project because it puts TRMNL's HTML rendering system back into the pipeline.

---

# 5. Architectural Principles

## 5.1 Renderer first, device integration second

The renderer should know nothing about HTTP, TRMNL accounts, playlists, or BYOS.

Core:

```ts
const image = await renderToPng(<Dashboard />, {
  device: trmnlOg,
});
```

Transport:

```ts
serveImage(image);
```

or:

```ts
writeFile("dashboard.png", image);
```

## 5.2 No browser anywhere in the core render path

Forbidden dependencies in the renderer:

- Puppeteer
- Playwright
- Chromium
- JSDOM as a rendering engine
- `react-dom/server`
- screenshot APIs

A browser may eventually exist in documentation tooling or side-by-side comparison tests, but not in the production renderer.

## 5.3 Build a small host language

The public host primitives should be intentionally narrow.

Start with:

```tsx
<Screen>
<Box>
<Row>
<Column>
<Text>
<Image>
<Spacer>
<Divider>
```

Potentially add later:

```tsx
<Grid>
<Icon>
<Path>
<Progress>
```

Do not expose arbitrary SVG nodes initially.

## 5.4 Deterministic output

The same:

- component tree;
- data;
- fonts;
- assets;
- renderer version;
- device profile;

should produce byte-equivalent or perceptually equivalent output.

Avoid depending on system fonts or machine-specific layout.

## 5.5 Static-render mental model

React state and effects are not the interesting part of this renderer.

A render is conceptually:

```text
input state → one complete frame
```

Updates may be supported by the reconciler for development and future use, but v1 can treat the frame as a static result.

---

# 6. Proposed Repository Structure

Use a pnpm workspace.

```text
react-trmnl/
├─ apps/
│  ├─ playground/
│  ├─ preview-server/
│  └─ example-dashboard/
│
├─ packages/
│  ├─ core/
│  │  ├─ src/
│  │  │  ├─ reconciler/
│  │  │  ├─ host/
│  │  │  ├─ layout/
│  │  │  ├─ svg/
│  │  │  ├─ raster/
│  │  │  ├─ color/
│  │  │  └─ render.ts
│  │  └─ package.json
│  │
│  ├─ primitives/
│  │  ├─ src/
│  │  │  ├─ Screen.tsx
│  │  │  ├─ Box.tsx
│  │  │  ├─ Text.tsx
│  │  │  ├─ Image.tsx
│  │  │  └─ ...
│  │  └─ package.json
│  │
│  ├─ device-trmnl/
│  │  ├─ src/
│  │  │  ├─ og.ts
│  │  │  ├─ output.ts
│  │  │  └─ alias.ts
│  │  └─ package.json
│  │
│  ├─ cli/
│  │  └─ src/
│  │
│  └─ testing/
│     └─ src/
│
├─ examples/
│  ├─ hello-world/
│  ├─ weather/
│  └─ family-dashboard/
│
├─ fixtures/
│  ├─ fonts/
│  ├─ images/
│  └─ golden/
│
├─ docs/
│  ├─ architecture.md
│  ├─ rendering-pipeline.md
│  ├─ typography.md
│  └─ trmnl.md
│
├─ pnpm-workspace.yaml
├─ tsconfig.base.json
└─ package.json
```

It is acceptable to begin as one package and split after the pipeline works. Do not spend the first day perfecting package boundaries.

---

# 7. Public API: Initial Design

The ideal first public API is small.

```tsx
import {
  Screen,
  Row,
  Column,
  Box,
  Text,
  Spacer,
  Divider,
} from "@react-trmnl/primitives";

export function Dashboard() {
  return (
    <Screen padding={24}>
      <Row justify="space-between" align="center">
        <Text size={36} weight={700}>
          Wednesday
        </Text>

        <Text size={28}>21°</Text>
      </Row>

      <Divider marginY={16} />

      <Column gap={12}>
        <Text size={24}>3 pull requests waiting</Text>
        <Text size={24}>Dinner: chicken fajitas</Text>
      </Column>

      <Spacer />

      <Text size={16}>Updated 10:45</Text>
    </Screen>
  );
}
```

Rendering:

```ts
import { renderToPng } from "@react-trmnl/core";
import { trmnlOg } from "@react-trmnl/device-trmnl";

const image = await renderToPng(<Dashboard />, {
  device: trmnlOg,
});

await fs.writeFile("dashboard.png", image);
```

SVG rendering should also be first-class:

```ts
const svg = await renderToSvg(<Dashboard />, {
  device: trmnlOg,
});
```

And the CLI:

```bash
react-trmnl render ./src/Dashboard.tsx --output dashboard.png
```

---

# 8. Device Profile Model

Do not hard-code TRMNL dimensions throughout the renderer.

Define:

```ts
export interface DeviceProfile {
  id: string;
  width: number;
  height: number;
  pixelRatio: number;

  colorMode:
    | { type: "mono"; bits: 1 }
    | { type: "grayscale"; bits: 2 };

  background: number;
}
```

TRMNL OG:

```ts
export const trmnlOg: DeviceProfile = {
  id: "trmnl-og",
  width: 800,
  height: 480,
  pixelRatio: 1,
  colorMode: {
    type: "grayscale",
    bits: 2,
  },
  background: 255,
};
```

Also define an explicit 1-bit variant for maximum compatibility:

```ts
trmnlOgMono
```

The renderer should operate internally in normal 8-bit grayscale and quantize only at the final stage.

---

# 9. Host Tree

The React reconciler should build an in-memory host tree.

Example:

```ts
type HostNode =
  | BoxNode
  | TextNode
  | ImageNode
  | DividerNode;

interface BaseNode {
  id: string;
  type: string;
  parent: ContainerNode | null;
  children: HostNode[];
  props: Record<string, unknown>;
  layout?: LayoutRect;
}

interface LayoutRect {
  x: number;
  y: number;
  width: number;
  height: number;
}
```

A rendered React tree should become something like:

```json
{
  "type": "screen",
  "children": [
    {
      "type": "row",
      "children": [
        {
          "type": "text",
          "text": "Wednesday"
        },
        {
          "type": "text",
          "text": "21°"
        }
      ]
    }
  ]
}
```

This intermediate tree is important.

It allows:

- reconciler tests that do not involve SVG;
- layout tests that do not involve React;
- SVG tests that do not involve React;
- debugging tools;
- a future non-React frontend;
- serialization for inspection.

---

# 10. React Reconciler

Use `react-reconciler`.

Important caveat:

`react-reconciler` is officially experimental and its host config API changes more frequently than public React APIs. Keep reconciler-specific code isolated in one directory/package.

Do not scatter HostConfig behavior throughout the renderer.

Suggested location:

```text
packages/core/src/reconciler/
├─ hostConfig.ts
├─ renderer.ts
├─ types.ts
└─ compatibility.ts
```

## 10.1 Initial reconciler mode

Start with **mutation mode**.

Reason:

The in-memory host tree naturally supports operations such as:

```text
appendChild
removeChild
insertBefore
commitUpdate
```

This is straightforward to inspect and debug.

A static render does not mean a persistent reconciler is required.

## 10.2 Minimum behavior

Implement enough HostConfig behavior to support:

- creating instances;
- creating text instances;
- appending children;
- removing children;
- inserting children;
- updating props;
- committing text updates;
- root container management;
- synchronous completion for one-frame renders.

## 10.3 React semantics to test

Test:

```tsx
<>
  {condition && <Text>Hello</Text>}
</>
```

Lists:

```tsx
{items.map(item => (
  <Text key={item.id}>{item.name}</Text>
))}
```

Nested custom components:

```tsx
function Metric({ label, value }) {
  return (
    <Row>
      <Text>{label}</Text>
      <Text>{value}</Text>
    </Row>
  );
}
```

Context:

```tsx
<ThemeProvider>
  <Dashboard />
</ThemeProvider>
```

Fragments.

String children.

Number children.

Null / undefined / boolean children.

Do not prioritize hooks that depend on a long-running mounted client. Ordinary function components and context matter much more.

---

# 11. Layout Engine

Do not implement Flexbox from scratch.

Use Yoga (`yoga-layout`) unless an early spike finds a blocker.

The public API can expose a constrained subset of layout concepts while Yoga handles the actual algorithm.

## 11.1 Supported layout properties

Start with:

```ts
interface LayoutProps {
  width?: number | `${number}%`;
  height?: number | `${number}%`;

  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;

  padding?: number;
  paddingX?: number;
  paddingY?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;

  margin?: number;
  marginX?: number;
  marginY?: number;
  marginTop?: number;
  marginRight?: number;
  marginBottom?: number;
  marginLeft?: number;

  gap?: number;

  flex?: number;
  grow?: number;
  shrink?: number;

  align?: "start" | "center" | "end" | "stretch";
  justify?:
    | "start"
    | "center"
    | "end"
    | "space-between"
    | "space-around";

  position?: "relative" | "absolute";
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}
```

Do not try to emulate CSS naming perfectly.

The API should feel React-ish but remain its own constrained display model.

## 11.2 Primitive mapping

`Row`:

```text
flexDirection: row
```

`Column`:

```text
flexDirection: column
```

`Screen`:

```text
width: device.width
height: device.height
```

`Spacer`:

```text
flexGrow: 1
```

## 11.3 Layout acceptance tests

Create deterministic tests for:

- row;
- column;
- nested row/column;
- percentage widths;
- padding;
- margin;
- gap;
- flex grow;
- alignment;
- absolute positioning;
- text measurement;
- overflow.

---

# 12. Typography

Typography will be one of the hardest parts.

Do not rely on the SVG renderer to discover text layout after Yoga has already run.

The layout engine needs accurate text measurement.

## 12.1 Font strategy

Bundle a known open-source font in test fixtures.

For production:

```ts
registerFont({
  family: "Inter",
  src: "./fonts/Inter-Regular.ttf",
  weight: 400,
});
```

Provide explicit font registration.

Never silently fall back to an arbitrary system font.

## 12.2 Text measurement

Use a library such as Fontkit or another deterministic OpenType metrics implementation.

Implement:

```ts
measureText(
  text: string,
  style: TextStyle,
  maxWidth?: number
): TextMeasurement
```

Return:

```ts
interface TextMeasurement {
  width: number;
  height: number;
  lines: TextLine[];
  baseline: number;
}
```

## 12.3 Text features for v1

Support:

- family;
- size;
- weight;
- line height;
- letter spacing;
- alignment;
- maximum lines;
- wrapping;
- ellipsis.

Potential API:

```tsx
<Text
  size={24}
  weight={700}
  maxLines={2}
  overflow="ellipsis"
>
  Long title
</Text>
```

## 12.4 Explicitly defer

- complex shaping beyond what the chosen font library supports;
- bidirectional layout;
- advanced typographic features;
- inline rich text;
- mixed font weights in one `Text` node.

Document limitations clearly.

---

# 13. SVG Backend

After layout, serialize the host tree into SVG.

The SVG should be a backend representation, not the developer-facing host language.

Root:

```svg
<svg
  xmlns="http://www.w3.org/2000/svg"
  width="800"
  height="480"
  viewBox="0 0 800 480"
>
  ...
</svg>
```

## 13.1 Node mapping

`Box`:

```svg
<rect />
```

where necessary.

Containers with no background/border may emit no visual node and only affect child coordinates.

`Text`:

```svg
<text>
```

or paths if a later deterministic font strategy requires it.

`Image`:

```svg
<image />
```

`Divider`:

```svg
<line />
```

## 13.2 Avoid browser-only SVG

Do not use:

- `foreignObject`;
- CSS layout;
- external stylesheets;
- JavaScript inside SVG.

SVG must be self-contained.

## 13.3 Debug SVG mode

Implement:

```ts
renderToSvg(element, {
  debug: true
})
```

Debug mode should show:

- layout bounds;
- node labels;
- baseline guides;
- clipping regions.

This will save substantial development time.

---

# 14. Rasterization

Use a native/server-side SVG renderer such as `@resvg/resvg-js` if it proves reliable in the target Node environments.

The rasterization stage should accept a complete SVG string and return an RGBA or grayscale raster.

Pipeline:

```text
SVG
 ↓
resvg
 ↓
RGBA
 ↓
grayscale
 ↓
quantization/dither
 ↓
PNG
```

Avoid Sharp as the sole architectural dependency for SVG semantics. It may still be useful for image decode/resize/encoding if helpful.

---

# 15. E-paper Color Pipeline

Internally work in 8-bit luminance:

```text
0   = black
255 = white
```

Then provide output modes.

## 15.1 1-bit mode

Threshold:

```ts
pixel < threshold ? 0 : 255
```

Default threshold:

```text
128
```

Add configurable dithering later.

## 15.2 2-bit mode

Map into four grayscale levels.

For example:

```text
0
85
170
255
```

Exact encoding should be verified against TRMNL's accepted PNG expectations.

## 15.3 Dithering

Implement after basic quantization works.

Candidate algorithms:

- none;
- ordered Bayer;
- Floyd–Steinberg.

API:

```ts
renderToPng(element, {
  device: trmnlOg,
  dither: "bayer"
})
```

Use golden image tests. E-paper dithering can easily make text less readable.

---

# 16. Image Component

Initial API:

```tsx
<Image
  src="./assets/avatar.png"
  width={96}
  height={96}
  fit="cover"
/>
```

Later:

```tsx
<Image
  src="https://example.com/image.png"
/>
```

Support:

```text
contain
cover
fill
```

## 16.1 Remote image rules

Remote image loading should be opt-in or controlled by renderer options.

Need:

- timeout;
- max response size;
- allowed MIME types;
- caching;
- deterministic failure placeholder;
- no arbitrary local filesystem escape.

The CLI should distinguish trusted local development from hosted multi-user rendering.

---

# 17. Clipping and Overflow

E-paper layouts need predictable clipping.

Support:

```tsx
<Box overflow="hidden">
```

SVG backend can use generated `clipPath` entries.

Each clip ID must be deterministic within a render.

Avoid random UUIDs in generated SVG because they break snapshot determinism.

Use a monotonically assigned render-local ID:

```text
clip-1
clip-2
```

---

# 18. Rendering API

Core signatures:

```ts
export async function renderToTree(
  element: React.ReactNode,
  options: RenderOptions
): Promise<RenderTree>;

export async function renderToSvg(
  element: React.ReactNode,
  options: RenderOptions
): Promise<string>;

export async function renderToPng(
  element: React.ReactNode,
  options: RenderOptions
): Promise<Buffer>;
```

Options:

```ts
export interface RenderOptions {
  device: DeviceProfile;

  fonts?: FontDefinition[];

  colorMode?: "1bit" | "2bit";

  dither?: "none" | "bayer" | "floyd-steinberg";

  debug?: boolean;

  imageLoader?: ImageLoader;

  logger?: Logger;
}
```

---

# 19. Async Data Model

Do not make the custom renderer responsible for data fetching.

Preferred pattern:

```ts
const data = await loadDashboardData();

const image = await renderToPng(
  <Dashboard data={data} />,
  options
);
```

This separates:

```text
data collection
from
rendering
```

For framework integrations, a wrapper may later support async server components or route-style loaders, but do not require that for the renderer MVP.

Example:

```ts
async function main() {
  const [weather, github] = await Promise.all([
    getWeather(),
    getGithub(),
  ]);

  return renderToPng(
    <Dashboard
      weather={weather}
      github={github}
    />,
    {
      device: trmnlOg,
    }
  );
}
```

---

# 20. CLI

Package:

```text
@react-trmnl/cli
```

Initial commands:

```bash
react-trmnl render src/Dashboard.tsx
```

```bash
react-trmnl render src/Dashboard.tsx \
  --device trmnl-og \
  --output dashboard.png
```

```bash
react-trmnl render src/Dashboard.tsx \
  --format svg
```

```bash
react-trmnl dev src/Dashboard.tsx
```

## 20.1 `dev`

`dev` should:

1. watch source files;
2. re-render on change;
3. serve a local preview page;
4. display the exact generated image;
5. optionally show a pixel-perfect device frame;
6. expose the raw PNG URL.

Example:

```text
http://localhost:4317/
http://localhost:4317/screen.png
http://localhost:4317/screen.svg
```

Do not use a browser to perform the rendering. A browser can display the already-rendered PNG in the developer preview.

---

# 21. Alias Plugin Integration

This is the v1 real-device integration.

Target workflow:

```bash
react-trmnl serve src/Dashboard.tsx
```

Server:

```text
GET /screen.png
```

Returns:

```http
Content-Type: image/png
Cache-Control: no-cache
```

The developer deploys that endpoint and gives the URL to TRMNL Alias.

## 21.1 Optional secret

Support:

```text
/screen.png?token=...
```

or an unguessable path.

Do not invent proprietary encryption before understanding TRMNL Alias encryption options.

Initial hosted demo can simply use a secret URL.

## 21.2 Caching

Since a TRMNL display refreshes relatively infrequently, rendering on every incoming HTTP request is unnecessary.

Implement:

```text
data refresh
 ↓
render
 ↓
store latest frame in memory/disk
 ↓
HTTP returns latest frame
```

Later add:

```ts
schedule: "*/15 * * * *"
```

but keep scheduling outside renderer core.

---

# 22. BYOS Adapter — Later Milestone

After Alias works reliably, build:

```text
@react-trmnl/byos
```

Implement only the minimal TRMNL BYOS contract required for one development device.

Use the official Node BYOS project as protocol reference rather than reverse-engineering device behavior.

Keep the adapter thin:

```text
TRMNL device
 ↓
BYOS endpoint
 ↓
URL of latest rendered image
```

The renderer itself should remain unaware of BYOS.

---

# 23. Testing Strategy

Testing is not optional. This project will otherwise become impossible to refactor safely.

Use four layers.

## 23.1 Host tree unit tests

Input:

```tsx
<Row>
  <Text>Hello</Text>
</Row>
```

Assert host tree.

## 23.2 Layout unit tests

Input host tree.

Assert exact rectangles:

```ts
expect(text.layout).toEqual({
  x: 24,
  y: 20,
  width: 100,
  height: 28,
});
```

## 23.3 SVG snapshots

Render representative scenes.

Snapshot normalized SVG.

Normalize:

- whitespace;
- attribute order if serializer does not guarantee it;
- generated IDs;
- floating point precision.

## 23.4 Golden image tests

Render PNG fixtures and compare with stored golden images.

Comparison modes:

1. exact pixels for simple fixtures;
2. percentage pixel difference for text/rasterization-sensitive fixtures.

Generate diff images on failure.

Fixtures:

```text
hello-world
row-layout
column-layout
nested-layout
text-wrap
text-ellipsis
image-cover
image-contain
divider
clipping
1-bit
2-bit
dither
full-dashboard
```

---

# 24. Performance Targets

This is not a 60fps renderer.

Optimize for:

- determinism;
- simplicity;
- cold-start cost;
- render latency under a second for ordinary dashboards.

Initial target on a modern laptop/server:

```text
simple frame: < 250 ms
complex dashboard: < 1000 ms
```

Do not compromise architecture to shave milliseconds until profiling shows a real problem.

No need for incremental raster updates in v1.

---

# 25. Error Handling

Errors should contain renderer context.

Bad:

```text
Cannot read property width of undefined
```

Good:

```text
<Text> could not be laid out because font "Inter" weight 700
has not been registered.
```

Examples:

- unknown primitive;
- unsupported prop;
- missing font;
- image load timeout;
- image decode failure;
- invalid dimensions;
- layout overflow;
- unsupported output bit depth.

Development mode may render an e-paper-friendly error frame so a failure is visible on the device.

Example:

```text
RENDER FAILED

Weather image could not
be downloaded.

10:45:22
```

---

# 26. Logging and Diagnostics

Provide structured phases:

```text
[react-trmnl] reconcile  4 ms
[react-trmnl] layout     8 ms
[react-trmnl] svg        2 ms
[react-trmnl] raster    31 ms
[react-trmnl] quantize   6 ms
[react-trmnl] encode     5 ms
```

Verbose/debug mode should optionally write intermediates:

```text
.render/
├─ tree.json
├─ layout.json
├─ frame.svg
├─ grayscale.png
└─ frame.png
```

This will be extremely useful during renderer development and for a future talk/demo.

---

# 27. Suggested Dependencies

Treat these as starting candidates, not immutable decisions.

Core:

```text
react
react-reconciler
yoga-layout
```

Fonts:

```text
fontkit
```

SVG rasterization:

```text
@resvg/resvg-js
```

Image decode/resize/PNG:

```text
sharp
```

CLI/dev:

```text
tsx
chokidar
commander
```

Testing:

```text
vitest
pixelmatch
```

Workspace:

```text
pnpm
typescript
```

Before adding any package, verify:

- active maintenance;
- Node version compatibility;
- license;
- ESM/CJS behavior;
- native binary deployment implications.

---

# 28. Milestone Roadmap

## Milestone 0 — Technical spike

**Goal:** prove the entire pipeline with the least code possible.

Build:

```tsx
renderToSvg(
  <Screen>
    <Text>Hello TRMNL</Text>
  </Screen>
)
```

Result:

```text
800×480 SVG
```

Then rasterize it into PNG.

No Yoga yet if necessary.

Hard-code positions.

### Acceptance criteria

- React custom renderer is genuinely being used.
- `react-dom` is not installed.
- no browser dependency.
- PNG is 800×480.
- PNG displays correctly when manually loaded onto/integrated with TRMNL.

**Stop here and validate the physical device before building abstractions.**

---

## Milestone 1 — Host tree + reconciler

**Goal:** React reliably produces a structured host tree.

Implement:

- root container;
- `Box`;
- `Text`;
- `Row`;
- `Column`;
- fragments;
- text children;
- prop updates;
- child insertion/removal.

### Acceptance criteria

Given:

```tsx
<Row>
  <Text>A</Text>
  <Text>B</Text>
</Row>
```

renderer can expose a deterministic host tree matching the intended hierarchy.

Tests cover:

- composition;
- conditions;
- arrays;
- keys;
- fragments;
- nested custom components.

---

## Milestone 2 — Yoga layout

**Goal:** calculate exact boxes.

Implement:

- width/height;
- padding;
- margin;
- gap;
- row;
- column;
- flex grow;
- alignment;
- justify;
- absolute position.

### Acceptance criteria

At least 20 layout fixtures have exact expected coordinates.

No SVG needed to test layout.

---

## Milestone 3 — Deterministic text

**Goal:** layout text correctly.

Implement:

- font registry;
- font loading;
- glyph measurement;
- wrapping;
- line height;
- max lines;
- ellipsis;
- Yoga text measure callback.

### Acceptance criteria

A paragraph constrained to 300px wraps identically across developer machines and CI.

No system font dependency.

---

## Milestone 4 — SVG backend

**Goal:** convert fully laid-out tree to standalone SVG.

Implement:

- box backgrounds;
- borders;
- text;
- divider;
- clipping;
- optional debug bounds.

### Acceptance criteria

All visual fixtures can be viewed as SVG.

Generated SVG contains no:

- HTML;
- `foreignObject`;
- CSS layout;
- external runtime dependencies.

---

## Milestone 5 — Image support

**Goal:** render local images.

Implement:

- PNG/JPEG loading;
- contain;
- cover;
- clipping;
- grayscale conversion as needed.

Later add remote images.

### Acceptance criteria

Image golden tests pass in CI.

---

## Milestone 6 — E-paper output

**Goal:** create valid device-ready assets.

Implement:

- grayscale conversion;
- 1-bit quantization;
- 2-bit quantization;
- PNG encoding;
- optional Bayer dithering.

### Acceptance criteria

Output:

```text
800×480
```

and is accepted/displayed correctly by TRMNL OG.

Test both high-contrast text and photographic input.

---

## Milestone 7 — Developer experience

**Goal:** make it pleasant enough to use every day.

Implement:

```text
react-trmnl render
react-trmnl dev
react-trmnl serve
```

Add:

- file watch;
- preview page;
- intermediate debug artifacts;
- useful errors;
- starter example.

### Acceptance criteria

A new developer can clone the repo and edit a dashboard with live preview in under five minutes.

---

## Milestone 8 — Alias integration

**Goal:** real TRMNL updates from a hosted renderer.

Build a small example service:

```text
GET /screen.png
```

Add configurable data refresh and render cache.

### Acceptance criteria

TRMNL OG fetches and displays frames generated entirely by `react-trmnl`.

No Chrome exists in deployed runtime.

---

## Milestone 9 — Real useful dashboard

**Goal:** dogfood it.

Build one dashboard that is genuinely worth keeping on a desk/kitchen display.

Recommended first dashboard:

```text
┌───────────────────────────────────────────────┐
│ WED 19 AUG                         21° / ☀    │
├───────────────────────────────────────────────┤
│ TODAY                                         │
│ 11:30  meeting                                │
│ 15:00  review                                 │
│                                               │
│ PROJECT                                       │
│ 2 PRs waiting                                 │
│ 1 failing check                               │
│                                               │
│ FAMILY                                        │
│ Dinner: fajitas                               │
│ School: PE kit                                │
│                                      10:45    │
└───────────────────────────────────────────────┘
```

Do not treat this dashboard as a generic product requirement.

It is a dogfooding fixture intended to uncover missing primitives.

---

## Milestone 10 — BYOS

**Goal:** remove dependence on TRMNL cloud for advanced users.

Build an adapter that implements the minimal official BYOS flow.

### Acceptance criteria

An OG configured for the custom server can obtain and display the rendered frame.

Keep Alias support because it is simpler for most users.

---

## Milestone 11 — Generalized constrained-display core

Only after TRMNL is stable, consider extracting:

```text
@ambient-ui/react
```

or similar.

Potential backends:

- TRMNL;
- generic PNG;
- Kindle-like e-paper;
- Inkplate;
- ESP32 display;
- PDF;
- SVG-only.

Do **not** generalize before at least one real TRMNL dashboard has been used for several weeks.

---

# 29. First 20 Agent Tasks

A coding agent can start with these in order.

## Task 1

Initialize pnpm + TypeScript workspace.

Acceptance:

```bash
pnpm test
pnpm typecheck
```

both run.

## Task 2

Create `packages/core`.

Add React and `react-reconciler`.

Implement root container type.

## Task 3

Implement minimum reconciler HostConfig.

Render one custom host primitive into an in-memory tree.

## Task 4

Add `<Text>` host primitive.

Test:

```tsx
<Text>Hello</Text>
```

produces a text node.

## Task 5

Add `<Box>`, `<Row>`, `<Column>`, `<Screen>`.

Do not implement layout yet.

## Task 6

Add tree serializer used only for debug/tests.

Snapshot a non-trivial React tree.

## Task 7

Add Yoga.

Create Yoga node for each layout-capable host node.

## Task 8

Implement width, height, padding, margin.

Add exact-coordinate unit tests.

## Task 9

Implement row/column/flex behavior.

Add layout fixtures.

## Task 10

Register a fixture font.

Implement first-pass `measureText`.

## Task 11

Connect text measurement to Yoga.

Make text affect parent layout.

## Task 12

Implement line wrapping.

Add deterministic snapshot tests.

## Task 13

Serialize laid-out `Box` and `Text` nodes to SVG.

## Task 14

Add SVG debug bounds.

Write `frame.svg` fixture.

## Task 15

Integrate `@resvg/resvg-js`.

Produce first 800×480 PNG.

## Task 16

Implement grayscale + 1-bit threshold output.

Verify image dimensions and pixel values in tests.

## Task 17

Physically display the image on the TRMNL OG using the simplest available Alias workflow.

Record any format incompatibility as tests.

## Task 18

Add 2-bit output.

Verify on device.

## Task 19

Build CLI:

```bash
react-trmnl render
```

## Task 20

Build local `dev` server with hot rebuild + `<img>` preview.

At this point, stop feature work and build the first useful dashboard.

---

# 30. Definition of MVP

The project is MVP-complete when all of these are true:

- [ ] JSX is rendered using a custom React renderer.
- [ ] No DOM is used.
- [ ] No browser is used.
- [ ] `react-dom` is not required.
- [ ] Flex-style row/column layout works.
- [ ] Text is measured deterministically.
- [ ] Local fonts work.
- [ ] Text wrapping works.
- [ ] Local images work.
- [ ] SVG output works.
- [ ] 800×480 PNG output works.
- [ ] 1-bit output works.
- [ ] 2-bit output works or is explicitly deferred based on device testing.
- [ ] TRMNL OG displays a generated frame.
- [ ] CLI can render a TSX entrypoint.
- [ ] Dev mode rebuilds on source change.
- [ ] Golden image tests run in CI.
- [ ] At least one real dashboard is being dogfooded.

---

# 31. Definition of v1.0

Do not call the library 1.0 until:

- [ ] public primitive API has stabilized;
- [ ] renderer supports a documented React version;
- [ ] renderer compatibility tests exist;
- [ ] fonts behave consistently across Linux/macOS/CI;
- [ ] local + remote images are reliable;
- [ ] clipping works;
- [ ] 1-bit output is tested on physical hardware;
- [ ] 2-bit output is tested on supported physical hardware;
- [ ] Alias deployment guide exists;
- [ ] error messages are usable;
- [ ] examples exist;
- [ ] at least one dashboard has run continuously for a month;
- [ ] React reconciler upgrade procedure is documented.

---

# 32. Important Technical Risks

## Risk 1 — `react-reconciler` instability

React explicitly describes `react-reconciler` as experimental.

Mitigation:

- isolate all reconciler code;
- pin compatible versions;
- CI test supported React versions;
- do not leak reconciler types into public APIs.

## Risk 2 — Typography

Text measurement, wrapping, baselines, and font loading may consume more time than the reconciler.

Mitigation:

- one supported font first;
- deterministic font registry;
- strong fixtures;
- avoid rich text initially.

## Risk 3 — Native dependency deployment

Yoga, Resvg, Sharp, or font tooling may introduce native binaries.

Mitigation:

- test Linux x64 and ARM64 early if those are deployment targets;
- keep adapters replaceable;
- avoid assuming Vercel Edge/serverless compatibility.

## Risk 4 — 2-bit PNG semantics

TRMNL's accepted display formats may have device/firmware-specific requirements.

Mitigation:

- test on physical OG early;
- preserve 1-bit mode as the compatibility baseline;
- add fixture validation against known-good images.

## Risk 5 — Premature generalization

The project can easily turn into "React Native but for every display".

Mitigation:

> One device. One dashboard. One renderer. First.

Generalize only after real use.

---

# 33. Things the Agent Should NOT Do

The coding agent should not:

1. silently switch to `react-dom/server`;
2. use Puppeteer because SVG layout is difficult;
3. implement a CSS parser;
4. implement Flexbox from scratch;
5. add dozens of primitives before dogfooding;
6. build BYOS before Alias works;
7. generalize to every e-paper display before TRMNL works;
8. depend on machine-installed fonts;
9. snapshot only final PNGs and skip intermediate tests;
10. hide renderer errors behind a generic `Render failed`;
11. redesign the repository repeatedly before the spike renders a real frame;
12. add animations/interactions that the target hardware cannot use.

---

# 34. First Spike: Exact Implementation Brief

The coding agent should begin here.

## Objective

Create a minimal browserless React renderer that produces:

```text
./out/hello-trmnl.svg
./out/hello-trmnl.png
```

from:

```tsx
function App() {
  return (
    <Screen>
      <Text>Hello TRMNL</Text>
    </Screen>
  );
}
```

## Constraints

- TypeScript.
- React.
- `react-reconciler`.
- no `react-dom`.
- no HTML.
- no Puppeteer/Playwright.
- no JSDOM rendering.
- output exactly 800×480.
- white background.
- black text.
- one explicitly bundled test font.
- tests included.

## Simplifications allowed

For this spike:

- hard-code text coordinates;
- hard-code font size;
- do not use Yoga;
- do not support updates;
- support only `Screen` and `Text`.

## Required tests

1. reconciler produces a root with one text child;
2. SVG is 800×480;
3. SVG includes rendered text;
4. PNG is 800×480;
5. PNG is not blank;
6. project dependency graph contains no browser runtime.

## Completion condition

The generated PNG is displayed successfully on the physical TRMNL OG.

Only then begin Milestone 1.

---

# 35. Recommended Commit Sequence

Keep commits small and narratively useful.

```text
chore: initialise workspace
feat: create minimal react reconciler
feat: render text host nodes
feat: serialize first frame to svg
feat: rasterize svg to png
test: add first golden frame
feat: add yoga layout
feat: add row and column primitives
feat: add deterministic font registry
feat: add text measurement
feat: add text wrapping
feat: add image primitive
feat: add monochrome quantization
feat: add 2-bit grayscale output
feat: add render cli
feat: add local preview server
feat: add trmnl og device profile
feat: add alias-compatible image endpoint
example: add first desk dashboard
```

This sequence is also useful later as the skeleton of a technical talk.

---

# 36. Potential Talk/Research Instrumentation

Do not overbuild this, but retain timing metadata per phase.

Possible render trace:

```json
{
  "reconcileMs": 3.2,
  "layoutMs": 4.8,
  "svgMs": 1.4,
  "rasterMs": 18.1,
  "quantizeMs": 3.6,
  "encodeMs": 4.0,
  "totalMs": 35.1
}
```

Also keep optional tree dumps.

This creates useful material for explaining:

```text
React → host tree → layout → drawing → pixels
```

without making conference-content concerns distort the library design.

---

# 37. Future Experiments

Do these only after the core works.

## A. Direct framebuffer backend

Skip SVG:

```text
React
 ↓
layout
 ↓
drawing primitives
 ↓
bitmap framebuffer
```

Compare complexity/performance/output quality with the SVG backend.

## B. Retained-mode updates

Keep a mounted reconciler and render when input changes.

Explore whether reconciliation matters for a device that updates once every several minutes.

## C. Frame diffing

Calculate:

```text
changed pixels / total pixels
```

Possible uses:

- observability;
- suppress unimportant refreshes;
- future partial-refresh hardware.

## D. Information-aware rendering

Components could declare priority:

```tsx
<Text priority="critical">
```

Then constrained layouts could omit lower-priority content.

This is conceptually interesting but should not enter v1.

## E. Time as an input primitive

Explore:

```tsx
<At time="08:00">
  <MorningDashboard />
</At>
```

Again: application-level experiment, not renderer core.

## F. Alternative runtimes

Once the host/layout/backend boundary is stable, investigate whether another JSX/component runtime could target the same scene model.

Do not entangle this with the initial implementation.

---

# 38. Source References

These should be rechecked during implementation because TRMNL and React APIs can change.

## TRMNL

TRMNL BYOS Node Lite — React/JSX + HTML + Headless Chrome image server:

https://github.com/usetrmnl/byos_node_lite

TRMNL GitHub organization and BYOS implementations:

https://github.com/usetrmnl

TRMNL Alias plugin:

https://help.trmnl.com/en/articles/10701448-alias-plugin

TRMNL API docs:

https://docs.trmnl.com

TRMNL plugin screen generation flow:

https://docs.trmnl.com/go/plugin-marketplace/plugin-screen-generation-flow

TRMNL screen templating:

https://docs.trmnl.com/go/private-plugins/templates

## React

React reconciler source documentation:

https://github.com/facebook/react/tree/main/packages/react-reconciler

React reconciler README:

https://github.com/facebook/react/blob/main/packages/react-reconciler/README.md

---

# 39. Agent Start Prompt

Copy the following into the coding agent after giving it this specification:

> Implement Milestone 0 only.
>
> Build the smallest possible browserless React custom renderer that renders `<Screen><Text>Hello TRMNL</Text></Screen>` to an 800×480 SVG and PNG.
>
> Use TypeScript, React, and `react-reconciler`. Do not use `react-dom`, HTML, CSS layout, Puppeteer, Playwright, JSDOM rendering, or any browser.
>
> Keep the host tree and SVG serialization separate. Bundle one deterministic test font. Add tests for the host tree, dimensions, and non-empty raster output.
>
> Do not add Yoga, remote data, BYOS, a CLI framework, or extra primitives yet.
>
> When complete, document exactly how to run the render and where the generated files are written. Stop after Milestone 0 so the image can be tested on physical TRMNL hardware before continuing.

---

# 40. Guiding Principle

Whenever implementation choices become complicated, return to this:

> **The renderer's job is to turn a React description of one static frame into deterministic pixels for a constrained display.**

Everything else is optional.
