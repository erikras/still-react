# @still-react/cli

The `still` executable for previewing, developing, building, validating, and
diagnosing Still applications.

```bash
pnpm add --save-dev @still-react/cli
```

```bash
pnpm exec still dev                      # live browser preview of the config entry
pnpm exec still dev src/Dashboard.tsx --output plugin/src/full.liquid
pnpm exec still preview src/Dashboard.tsx
pnpm exec still build --output dist
pnpm exec still validate
pnpm exec still doctor
```

`dev` starts a live browser preview and, with `--output`, also writes plugin
Liquid and can upload the archive. `preview` prints or writes TRMNL Framework
HTML or Liquid, never uploads, and needs no API key, device, or `trmnlp`.
`build` writes an immutable artifact directory and manifest, `validate` checks
config and layouts without writing or uploading, and `doctor` checks the local
environment without uploading.

## Live preview: `still dev`

```bash
pnpm exec still dev [entry] [options]
```

`still dev` renders your entry through the real `renderToMarkup`, wraps it the
way TRMNL wraps a plugin, and opens it in the browser with TRMNL's own
`plugins.css` and `plugins.js` at exactly 800x480. Every save re-renders and
swaps the screen in place: no reload, no white flash. Ruby, Docker, and
`trmnlp` are not needed.

The entry defaults to `entry` in `still.config.ts`. The mashup layouts come
from the config's `layouts`, or sit next to the entry as `HalfHorizontal.tsx`,
`HalfVertical.tsx`, and `Quadrant.tsx`. The project is watched, and its own
modules re-imported on each save: the directory holding `still.config.ts`, or
the entry's directory when there is no config.

| Option | Effect |
| --- | --- |
| `-o, --output <path>` | Also write Framework HTML to a `.html` or `.liquid` file, plus mashup siblings for a `Dashboard.tsx` entry. Uploads the plugin archive when `TRMNL_PLUGIN_ID` and `TRMNL_API_KEY` are set. |
| `-p, --port <number>` | Preview port. Default 4567, or the next free port; an explicit port must be free. |
| `--host <address>` | Preview host. Default `127.0.0.1`; use `0.0.0.0` to open it from another device. |
| `--no-open` | Do not open a browser. |
| `--present` | Open the preview in presentation mode. |
| `--framework-dir <dir>` | Use a vendored copy of the TRMNL Framework instead of the download cache. |
| `--offline` | Never download the TRMNL Framework; use the cache or a vendored copy. |
| `--refresh-framework` | Download the latest TRMNL Framework again. |
| `--rerender <seconds>` | Also re-render every `<seconds>` without a save, so data hooks fetch again. Only layouts whose markup changed are repainted, and nothing runs while no browser is open (unless `--output` is set). |
| `--no-serve` | No preview server: watch and write `--output` only, as `still dev` did before the preview. |

A project that uses the [`@still-react/cloud`](https://www.npmjs.com/package/@still-react/cloud)
hooks previews without a provider or an account: the hooks return sample data,
and the preview says so. With a Still Cloud preview key in `STILL_PREVIEW_KEY`
(in the environment or `.env`) they return your own. Samples are never written
to `--output` files, `.liquid` files, or build artifacts.

Previewing never uploads. Liquid is only written, and the archive only
uploaded, when you pass `--output`, under the same rules as before: the
credentials come from the environment or the repository-root `.env`, the first
upload is immediate, and later ones are coalesced to one every two minutes.

### In the browser

| Control | Key | What it does |
| --- | --- | --- |
| Full / Half H / Half V / Quadrant | `1`-`4` | Switch layouts. Halves and quadrants sit in their TRMNL mashup (`mashup--1Tx1B`, `mashup--1Lx1R`, `mashup--2x2`); the other slots are marked as other plugins. |
| 1-bit / 2-bit | `B` | `screen--og screen--1bit` or `screen--ogv2 screen--2bit` on the TRMNL OG. |
| E-ink look | `E` | A preview approximation of the glass: luminance plus a 4x4 ordered (Bayer) dither to 2 or 4 ink-to-paper levels, as an SVG filter on the live screen. It is labeled on screen and is never part of the output. |
| Fit / Pixel | `S` | Fit the window, or scale by whole numbers for crisp pixels. |
| Present | `P`, `F` | Hide the chrome. `F` also goes fullscreen; `Esc` or a double-click leaves. |
| Screens | `←` `→`, `Space`, `Page Up` `Page Down`, `Home` `End` | Step through the screens of an entry that default-exports an array. The URL hash holds the screen number, so a reload keeps your place. |

An entry can default-export an array of components or elements instead of one:
the same dashboard with different data, or the slides of a talk. Every save
renders them all, and the arrow keys step through them. `still preview`,
`still validate`, and `--output` use the first screen.

```tsx
export default [MorningDashboard, BusyDashboard, EmptyDashboard];
```

For a talk, `--notes NOTES.md` adds speaker notes, and the **Speaker view**
button (or `/speaker`) opens this screen, the next one, the notes, a timer, and
the clock. Every window follows the same screen, so the arrow keys in the
speaker view move the presentation too, and `B` and `E` there change the bit
depth and the e-ink look on every preview window. A `## 1.` heading starts screen 1's
notes; other headings, such as `## Before the talk`, are left out. A paragraph
in `[brackets]` shows as a stage direction, and saving the file updates the
speaker view.

```bash
still dev --present --notes NOTES.md
```

Render errors appear as an overlay with the message, a code frame, and a hint,
over the last good screen, and in the terminal. The next good save clears them.

The toolbar and the terminal show wall-clock time from save to repaint: from
the saved file's modification time to the browser reporting the painted frame.

```text
[still] data.ts saved -> Full repainted in 45 ms (watch 10 + debounce 21 + render 5 (import 3, renderToMarkup 1) + browser 9 ms)
```

### Offline and on stage

The first run downloads TRMNL's `plugins.css`, `plugins.js`, and the fonts the
CSS loads from `https://trmnl.com` into `~/.cache/still/trmnl-framework`
(`STILL_CACHE_DIR` or `XDG_CACHE_HOME` move it). Every later run reads the
cache and never touches the network. To vendor a copy, copy that directory and
pass it with `--framework-dir`. Without either, the preview still runs,
unstyled, with a banner.

### How it stays fast

One long-lived Node + tsx worker renders every save. A module resolve hook
gives each save a new generation, so your project's files are re-imported
fresh while `react` and `@still-react/*` stay loaded. Your code never runs in
the CLI process: a module that exits or crashes shows an error and the next
save starts a new worker, a render that hangs is killed after 30 seconds, and
the worker is replaced every 200 renders. `preview`, `build`, and `validate`
still use a fresh process per render.

## Config

`defineConfig` and `StillConfig` also live in this package:

```ts
import { defineConfig, type StillConfig } from "@still-react/cli";

const config: StillConfig = defineConfig({ entry: "src/Dashboard.tsx" });
export default config;
```

See the [GitHub repository](https://github.com/erikras/still-react). Licensed under MIT.
