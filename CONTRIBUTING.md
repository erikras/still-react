# Contributing to Still

Bug reports and pull requests are welcome. For anything larger than a fix, open an issue first so we can agree on the approach; [roadmap.md](roadmap.md) says what is planned and what is out of scope.

## Set up

You need Node.js 20 or newer and pnpm 9.15.9, the version pinned in `package.json`:

```bash
npm install --global pnpm@9.15.9
pnpm install
pnpm demo
```

`pnpm demo` opens a live preview of the [starter dashboard](docs/starter-dashboard.md). Edit a file in `docs/starter-dashboard/` and the screen updates on save. It needs no device or API key; the first run downloads TRMNL's CSS once, and later runs work offline.

The packages resolve to their TypeScript source inside this repository, so a change in `packages/` shows up without a build.

## Check a change

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm pack:check      # the archives hold what they should
pnpm install:check   # the archives install and render in an empty project
```

CI runs the same commands. A change people will notice also needs a line under `[Unreleased]` in [CHANGELOG.md](CHANGELOG.md).

## Other scripts

```bash
pnpm exec still doctor   # checks your setup; missing TRMNL keys are fine
pnpm preview:html        # writes the starter's markup to out/starter-dashboard.html
pnpm preview             # writes the example plugin's four Liquid files once
pnpm dev                 # live preview that also writes those files on save
```

`pnpm dev` uploads to TRMNL when `TRMNL_PLUGIN_ID` and `TRMNL_API_KEY` are set in the environment or `.env`. Leave them out unless you want that. The example plugin in `examples/plugin` also works with [`trmnlp`](https://github.com/usetrmnl/trmnlp): run `pnpm dev`, then `trmnlp serve` from that folder.

Never commit `.env`, API keys, plugin ids, or the generated files in `examples/plugin/src/*.liquid`.
