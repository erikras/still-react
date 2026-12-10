# Changelog

All notable changes to Still will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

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
