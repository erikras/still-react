# Still

**React for displays that do not move.** Write a screen as a component, and Still renders it for an e-ink [TRMNL](https://trmnl.com).

![A weather screen on an e-ink display: 10° in Madrid, with a chart of the next 24 hours](docs/quickstart/screen.png)

That screen is this file:

```tsx
import { AreaChart, Column, Row, Screen, Text } from "@still-react/react";

const FORECAST =
  "https://api.open-meteo.com/v1/forecast?latitude=40.42&longitude=-3.70" +
  "&current=temperature_2m&hourly=temperature_2m&forecast_hours=24&timezone=Europe/Madrid";

interface Forecast {
  current: { temperature_2m: number };
  hourly: { time: string[]; temperature_2m: number[] };
}

export default async function Dashboard() {
  const response = await fetch(FORECAST);
  const { current, hourly } = (await response.json()) as Forecast;
  const high = Math.round(Math.max(...hourly.temperature_2m));
  const low = Math.round(Math.min(...hourly.temperature_2m));

  return (
    <Screen title="Madrid" subtitle="Next 24 hours" padding={24} gap={16}>
      <Row align="end" justify="space-between">
        <Text size="giga" weight={700}>{Math.round(current.temperature_2m)}°</Text>
        <Column align="end">
          <Text size="large">High {high}°</Text>
          <Text size="large">Low {low}°</Text>
        </Column>
      </Row>
      <AreaChart
        data={hourly.time.map((time, hour) => [
          new Date(`${time}Z`),
          hourly.temperature_2m[hour],
        ])}
      />
    </Screen>
  );
}
```

Components can be `async` and fetch their own data. Nothing runs on the display: a screen renders once, to plain markup.

## Quickstart

You need Node.js 20 or newer. In an empty folder:

```bash
npm init -y --init-type=module
npm install @still-react/react @still-react/cli
```

Save the code above as `src/Dashboard.tsx`, then:

```bash
npx still dev
```

Your browser opens the screen exactly as TRMNL draws it, with TRMNL's own CSS at 800x480, and updates on every save. You don't need a TRMNL, an account, or an API key. In a TypeScript editor, also install `typescript` and `@types/react`.

Next:

- [Everything `still dev` can do](packages/cli/README.md#live-preview-still-dev): the four TRMNL layouts, 1-bit and 2-bit, an e-ink look, and presenting
- [Charts](docs/charts.md): line, area, column, bar, pie, gauge, radar, and more
- [Props](packages/trmnl/README.md#props-and-framework-classes), and what each becomes on TRMNL
- [A starter with all four layouts](docs/starter-dashboard.md)

## Put it on a display

**With [Still Cloud](https://stillcloud.dev).** It renders your screen from its GitHub repository every 15 minutes and sends it to your TRMNL. It adds [hooks](packages/cloud/README.md) such as `useCalendar()`, `usePullRequests()`, and `useWeather()` for the accounts you connect, so you never handle a token. Those hooks preview locally with sample data.

**On your own.** `still dev --output` writes a TRMNL Private Plugin's templates and uploads them on save:

1. Create a Private Plugin on TRMNL with the **Webhook** strategy.
2. Put its numeric id and your API key in a `.env` file that you don't commit:

   ```dotenv
   TRMNL_PLUGIN_ID=your_numeric_plugin_settings_id
   TRMNL_API_KEY=user_your_api_key
   ```

3. Run `npx still dev --output plugin/full.liquid`.

`TRMNL_PLUGIN_ID` is the numeric `plugin_settings` id, not the webhook UUID. The first upload is immediate, and later ones happen at most every two minutes. Credentials are never logged, and Still never uploads without `--output`. The display keeps showing the last upload, so to keep live data fresh, leave it running with `--rerender <seconds>` or upload on a schedule.

## Layouts and configuration

TRMNL can show a plugin full screen, or in a half or a quarter of the screen beside others. Give each size its own component next to `Dashboard.tsx`: `HalfHorizontal.tsx`, `HalfVertical.tsx`, and `Quadrant.tsx`. To keep them somewhere else, add a `still.config.ts`:

```ts
import { defineConfig } from "@still-react/cli";

export default defineConfig({
  entry: "src/Dashboard.tsx",
  layouts: {
    "half-horizontal": "src/HalfHorizontal.tsx",
    "half-vertical": "src/HalfVertical.tsx",
    quadrant: "src/Quadrant.tsx",
  },
});
```

## Commands

| Command | What it does |
| --- | --- |
| `still dev` | Live preview in the browser. With `--output`, also writes the plugin's templates and uploads them. |
| `still preview <entry>` | Prints one render as HTML, or writes it with `--output`. Never uploads. |
| `still build --output <dir>` | Writes every layout and a manifest to a directory. Never uploads. |
| `still validate` | Renders every layout to check it, and lists props TRMNL ignores. |
| `still doctor` | Checks Node, packages, config, and credentials. |

## Packages

| Package | What it has |
| --- | --- |
| [`@still-react/react`](packages/react) | `Screen`, `Box`, `Row`, `Column`, `Text`, `Image`, `Divider`, and charts |
| [`@still-react/cli`](packages/cli) | The `still` command |
| [`@still-react/cloud`](packages/cloud) | Hooks for the data Still Cloud provides |
| [`@still-react/trmnl`](packages/trmnl) | `renderToMarkup`: a React element in, TRMNL Framework HTML out |
| [`@still-react/core`](packages/core) | The renderer, and the display-independent tree it produces |

To render without the CLI:

```tsx
import { Screen, Text } from "@still-react/react";
import { renderToMarkup } from "@still-react/trmnl";

const html = await renderToMarkup(
  <Screen>
    <Text>Hello from Still</Text>
  </Screen>,
);
```

## How it works

```text
React + TypeScript
  -> @still-react/react     display components
  -> @still-react/core      a display-independent tree
  -> @still-react/trmnl     TRMNL Framework HTML, or plugin Liquid
```

TRMNL is the only display Still supports today. The tree in the middle knows nothing about it, so others are possible.

### Rendering rules

The host tree contains display concepts, not Liquid tags or TRMNL Framework classes. The TRMNL emitter translates spacing, sizing, position, alignment, typography, border, image, divider, title-bar, and ink props to Framework HTML, and only emits classes the Framework defines. Pixel values map to the exact Framework class or fail with the nearest valid values; props TRMNL cannot express are reported as warnings by `still dev` and `still validate`. See the [`@still-react/trmnl` README](./packages/trmnl/README.md#props-and-framework-classes).

Unset `align`, `justify`, and `gap` behave as in CSS flexbox: children stretch across, pack at the start, and touch. Each result contains one `.layout`. A lone top-level `Row` or `Column` sets its direction and hands its layout props to the `.layout`; nested rows and columns emit flex containers. Optional `Screen` title props emit a sibling `.title_bar`. `Image` passes its `src` through and is not loaded, embedded, or rasterized. Charts are drawn as markup at render time and painted with the Framework's chart colors; see [docs/charts.md](docs/charts.md). Output stays ASCII-safe for Liquid.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) to work on Still itself, and [roadmap.md](roadmap.md) for where it is going.

## License

[MIT](LICENSE)
