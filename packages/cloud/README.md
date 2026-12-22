# @still-react/cloud

Your calendar, pull requests, weather and more as React hooks, for a TRMNL
screen made with [Still](https://github.com/erikras/still-react).

```bash
npm install @still-react/react @still-react/cloud
npm install --save-dev @still-react/cli
```

```tsx
// src/Dashboard.tsx
import { useCalendar } from "@still-react/cloud";
import { Screen, Text } from "@still-react/react";

export default async function Dashboard() {
  const events = await useCalendar();
  return (
    <Screen padding={24} gap={16}>
      <Text size="xlarge">Today</Text>
      {events.map(({ time, title }) => (
        <Text key={time + title}>
          {time} {title}
        </Text>
      ))}
    </Screen>
  );
}
```

```bash
npx still dev src/Dashboard.tsx
```

The preview opens with sample data, with no account and nothing connected.
[Still Cloud](https://stillcloud.dev) runs the same code with your own data
every 15 minutes and sends it to your TRMNL.
[Getting started](https://stillcloud.dev/docs/getting-started) goes from
nothing to a screen on your desk.

## Hooks

| Hook | Returns |
| --- | --- |
| `useWeather({ latitude, longitude, timezone })` | The weather there. Needs no account |
| `useCalendar()` | Google Calendar events |
| `usePullRequests()`, `useGitHubNotifications()` | GitHub |
| `useLinear()` | Linear issues |
| `useJira()` | Jira issues |
| `useTodoist()` | Todoist tasks |
| `useNotion()` | Notion pages |
| `useSlack()` | Slack messages |
| `usePagerDuty()` | PagerDuty incidents |
| `useRss()` | Headlines from a feed |
| `useStocks()` | Stock prices |
| `useTransit()` | Departures |
| `useParcels()` | Parcels on their way |
| `useHomeAssistant()` | Home Assistant entities |
| `useEnphase()` | Solar production |
| `useToggl()` | Toggl time entries |
| `useReadwise()` | Readwise highlights |
| `useLunchMoney()` | Lunch Money budgets |

A hook whose service is not connected returns an empty list and does not throw.
[The docs](https://stillcloud.dev/docs) have the fields each one returns.

Call every hook before the first `await`. With more than one, use `Promise.all`:

```tsx
const [events, pullRequests] = await Promise.all([
  useCalendar(),
  usePullRequests(),
]);
```

A hook that runs after an `await` throws a `LateHookError` naming the hook and
the component.

`useLinear()` returns the open issues assigned to you. Pass a Linear issue
filter to choose others; it replaces the default filter in full:

```tsx
const issues = await useLinear({ team: { key: { eq: "WEB" } } });
```

## Your own data in the preview

Create a preview key under [Connections](https://stillcloud.dev/app/connections)
and put it in the project's `.env`:

```bash
STILL_PREVIEW_KEY=your-key
```

`still dev` and `still preview` then show your data, fetched at most once a
minute. The key reads that data and nothing else. The preview and the terminal
say which hooks show samples.

Samples never reach a device: `still build`, `still dev --output`, and
`still preview` to a `.liquid` file use the key's data, or fail without one.

## Without Still Cloud

`CloudProvider` gives the hooks their data. Still Cloud and the preview put it
around your desk for you. To render somewhere else, bring your own, with
credentials the hooks fetch with or with data you already have:

```tsx
import { CloudProvider } from "@still-react/cloud";

<CloudProvider value={{ calendars, github, linear, rss }}>
  <Dashboard />
</CloudProvider>;
```

`CloudValue` is the type of `value`. A desk that brings its own provider keeps
it. The package also has `useGmail`, `useOutlook`, `useStrava` and `useOura`,
which Still Cloud does not offer today, so they need a provider of your own.

`@still-react/cloud/preview` exports the `renderPreview` function behind the
preview, for other tools that render desks.

See the [GitHub repository](https://github.com/erikras/still-react). Licensed under MIT.
