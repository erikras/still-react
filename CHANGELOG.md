# Changelog

All notable changes to Still will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

## [0.5.0] - 2026-12-22

### Added

- `still dev`, `still preview`, and `still validate` render a desk that uses `@still-react/cloud` hooks without a `CloudProvider`, which failed with `Still Cloud provider is missing`. Hooks return sample data, or your own with a Still Cloud preview key in `STILL_PREVIEW_KEY`, and the preview says which. A component also gets the `now` prop Still Cloud passes. Samples are never written to files a device can get: `still build`, `still dev --output`, and `still preview` to a `.liquid` file need the key.
- `@still-react/cloud/preview` with `renderPreview`, which does this for other tools.

### Changed

- The README opens with a screenshot, its code, and a quickstart for an empty folder. Working on this repository moved to `CONTRIBUTING.md`.
- The `@still-react/cloud` README is for people writing a desk: install, preview with sample data, and the hooks Still Cloud offers.
- Every copy of `@still-react/cloud` in a process shares one context, so a provider from one copy reaches the hooks of another.

### Fixed

- Entries render in a project whose `package.json` has `"type": "commonjs"`, which `npm init` writes, or no `type`. They failed with `No "exports" main defined`.
- Text, image addresses, titles, and subtitles containing `{{ }}` or `{% %}` are shown as written. TRMNL read them as Liquid, so a calendar event or headline with braces could vanish or break the screen. Chart labels were already safe.

## [0.4.1] - 2026-12-12

### Added

- An entry can default-export an array of screens, and `still dev` steps through them with the arrow keys, Space, Page Up and Page Down, or Home and End, like slides. The URL hash keeps your place across reloads. `still preview`, `still validate`, and `--output` use the first screen.
- `still dev --notes <file>` and a speaker view at `/speaker`: this screen, the next one, its speaker notes, a timer, and the clock. Every window follows the same screen, so the speaker view moves the presentation, and `B` and `E` there change the bit depth and the e-ink look everywhere. In the Markdown file, a `## 1.` heading starts screen 1's notes.

### Changed

- A hook that runs after an `await` in an async component now throws a `LateHookError` naming the hook and the component, with the fix: call every hook before the first `await`. Previously React logged "Invalid hook call" and the render failed with a `TypeError` about `null`.

### Fixed

- A chart's y-axis labels, and a bar chart's category and value labels, sat one label-width too far left of the plot, so a chart inside a bordered box clipped them.

## [0.4.0] - 2026-12-12

### Added

- Charts: `LineChart`, `AreaChart`, `ColumnChart`, `BarChart`, `PieChart` (and donuts), `ScatterChart`, `BubbleChart`, `GaugeChart`, `RadarChart`, `WaterfallChart`, and `Chart` for area and column ranges and box plots. Still draws them when it renders, painted with the Framework's chart colors and dither patterns so they look like TRMNL's own charts, and TRMNL's renderer runs no JavaScript for them. `ChartSwatch` paints a series' marker for the values beside a chart. See [docs/charts.md](docs/charts.md). Chart props may change before 1.0.
- `still dev --rerender <seconds>` re-renders on a timer as well as on save, so a preview's live data stays current. Layouts whose markup did not change are not repainted, and the timer skips while no browser is open unless `--output` is set.

### Changed

- Every component renders once, in a single pass like a server render: `useState` keeps its initial value, `useMemo` computes once, and effects never run. Previously only async components and a sync root rendered this way, and nested sync components ran in the reconciler.

### Fixed

- An async component read the default context when the Provider above it came from a component rather than a bare `Context.Provider`: `CloudProvider` inside a sync wrapper, nested under a host, or returned from an async root. It now reads the Provider's value.
- An async component inside a nested sync component, such as a sync `Page` under `CloudProvider`, failed with React's "async/await is not yet supported in Client Components". It is now awaited like any other.

## [0.3.0] - 2026-12-10

### Changed

- Layouts render as written on TRMNL. When `align`, `justify`, or `gap` is unset, children now stretch across, pack at the start, and touch, as in CSS flexbox. Previously the Framework's defaults centered them both ways and spaced them 10 px apart. Dashboards that relied on that centering need `align="center"` or `justify="center"`.
- `flex` now compiles to `grow basis--0`, so siblings with `flex` split the space evenly like CSS `flex: 1`. `grow` still starts from the content's own size.
- Borders draw the Framework `outline` on all four sides (dotted on 1-bit screens, solid on 2- and 4-bit ones, 8 px corners). Previously `border--h` and `border--v` drew only the bottom and left edges. `borderColor="dark"` draws the muted outline; `light` and `white` borders, and corners other than 8 px on an outline, are reported as warnings.

### Fixed

- A lone top-level `Row` or `Column` lost its own props (padding, gap, alignment, paint) when it became the Screen's layout. They now move onto the layout, and the child stays a flex container when the layout cannot carry them.
- A `Row` with `align="stretch"` and `justify="start"` or `"end"` was centered, because the Framework's `flex--stretch-y` overrides `flex--left` and `flex--right`. A `Column` with `align` set to `start`, `center`, or `end` and no `justify` was centered vertically, because `flex--left`, `flex--center-x`, and `flex--right` also center a column's children vertically.

## [0.2.0] - 2026-12-10

### Added

- `still dev` opens a live browser preview: the entry and its mashup layouts render through `renderToMarkup` inside TRMNL's screen, mashup, and view markup with TRMNL's `plugins.css` and `plugins.js` at 800x480, and each save swaps the screen in place over server-sent events. The preview has a layout, bit-depth, e-ink approximation, scale, and presentation toolbar; shows render errors as an overlay over the last good screen; and reports save-to-repaint time. TRMNL's Framework files are cached in `~/.cache/still/trmnl-framework` so later runs work offline. New flags: `--port`, `--host`, `--no-open`, `--present`, `--framework-dir`, `--offline`, `--refresh-framework`, and `--no-serve`.
- `pnpm demo` starts the preview for the starter dashboard.
- `@still-react/cloud`: `CloudValue` takes host-resolved `calendarEvents` and `githubPullRequests`, which `useCalendar` and `usePullRequests` prefer to fetching with tokens. This matches the copy Still Cloud vendors, so a host can hand a desk data without handing it credentials.

- New `@still-react/cloud` workspace package with `CloudProvider`, `useWeather`, `useCalendar`, and `usePullRequests`. Queries (Open-Meteo, Google Calendar, GitHub pull requests) live in the package; the Worker passes tokens as the Provider value.
- Wave-1 `@still-react/cloud` hooks: `useGitHubNotifications`, `useLinear`, `useTodoist`, and `useRss`. Optional `CloudValue` fields `githubNotifications`, `linear`, `todoist`, and `rss` hold Worker-injected live arrays.
- Wave-2 `@still-react/cloud` hooks: `useGmail`, `useTransit`, `useOutlook`, and `useStocks`. Optional `CloudValue` fields `gmail`, `transit`, `outlook`, and `stocks` hold Worker-injected live arrays. `useOutlook` returns `CalendarEvent` meetings and does not touch Google `useCalendar`.
- Wave-3–5 `@still-react/cloud` hooks: `useHomeAssistant`, `useNotion`, `useSlack`, `useParcels`, `useJira`, `useToggl`, `useStrava`, `useReadwise`, `useOura`, `usePagerDuty`, `useEnphase`, and `useLunchMoney`. Optional `CloudValue` fields match the Still Cloud Worker (`packages` for parcels). Missing or null wave fields return `[]` and never throw.

### Fixed

- Numeric padding and margin had no effect on TRMNL: they compiled to bracket classes such as `p--[24px]` that Framework 3.4 does not define. They now compile to the Framework's 4 px spacing scale (`p--6`), and values off that scale fail with the nearest valid values instead of rendering wrong. Numeric `Text` sizes, which have no Framework class either, now fail the same way.
- Props the TRMNL emitter dropped without a trace now reach the markup where the Framework can express them: `width`, `height`, and their min/max on every node; `padding` on `Row`, `Column`, and leaf nodes; `margin`, `grow`, `shrink`, `position`, and offsets on leaf nodes; `gap`, `align`, and `justify` on `Box`; `align` on leaves as self-alignment; `background` and borders on `Row`, `Column`, and `Screen`; and `Text` `maxLines` through TRMNL's `data-clamp`.

### Added

- `renderToMarkup` takes an `onWarning` option that reports each prop the TRMNL target cannot express, such as `letterSpacing` or `Divider` `thickness`. `still dev` lists them in the terminal and under the preview, and `still validate` and `still preview` print them.

### Changed

- `still dev` serves the preview by default, takes its entry from the Still config when none is given, and only needs `--output` to write Liquid. `still dev --no-serve` keeps the previous watch-and-write behavior.
- `still dev` re-renders in one long-lived worker process instead of a new process per save, re-importing the project's own modules each time.
- Source watching ignores hidden files such as editor and `sed -i` scratch files.
- Aligned `@still-react/cloud` wave-1/2 shapes with the Worker: GitHub notifications use `repository` and `type` (not `repo`/`url`); Gmail and transit are arrays; stocks quotes are strings; RSS uses `feed`/`published`; Todoist no longer includes `priority`.

## [0.1.1] - 2026-08-29

### Added

- The async pre-walker now stacks React context Providers so `useContext` works in pre-invoked async and sync-root components.

### Changed

- Moved the teaching starter dashboard into `docs/` and removed the personal desk example from the repository.

### Removed

- `examples/desk-dashboard` and `examples/starter-dashboard`. The starter now lives at `docs/starter-dashboard/`.

## [0.1.0] - 2026-08-25

### Added

- Added `still doctor` environment checks.
- Added a clean-machine quickstart.
- Added consumer installation documentation, package READMEs, and this changelog.
- Added GitHub Actions CI that typechecks, tests, and packs the four `@still-react` packages without a registry upload.

### Changed

- Renamed the framework to Still, with `@still-react/core`, `@still-react/react`, `@still-react/trmnl`, `@still-react/cli`, and the `still` executable.
- Retargeted published package names from the old intended @still scope to @still-react at 0.1.0, and marked them public.
- Made the four packages packable without a registry upload through package metadata, package LICENSE copies, publish-time `dist` exports, and consumer-clean `dist` output.
- Published `@still-react/core`, `@still-react/react`, `@still-react/trmnl`, and `@still-react/cli` publicly at 0.1.0 on the `@still-react` scope.
