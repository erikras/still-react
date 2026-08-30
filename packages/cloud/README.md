# @still-react/cloud

`CloudProvider` plus live data hooks.

Queries for weather, calendar, and pull requests live in this package
(Open-Meteo, Google Calendar, GitHub pull requests). The Worker passes tokens
as the Provider value. Tokens never go in markup. Weather location is the hook
argument, not a Cloud setting.

Wave-1 hooks (`useGitHubNotifications`, `useLinear`, `useTodoist`, `useRss`)
read already-live arrays the Worker injects on `CloudValue`. Missing fields
return an empty list and never throw.

Wave-2 hooks (`useGmail`, `useTransit`, `useOutlook`, `useStocks`) read optional
`gmail`, `transit`, `outlook`, and `stocks` fields the same way. `useOutlook`
returns `CalendarEvent` meetings and does not use Google `calendars`. Missing
or null fields return an empty inbox, empty departures, or `[]` and never throw.

```tsx
import {
  CloudProvider,
  useWeather,
  useCalendar,
  usePullRequests,
  useGitHubNotifications,
  useLinear,
  useTodoist,
  useRss,
  useGmail,
  useTransit,
  useOutlook,
  useStocks,
} from "@still-react/cloud";

<CloudProvider value={{ calendars, github, githubNotifications, linear, todoist, rss, gmail, transit, outlook, stocks }}>
  <Dashboard />
</CloudProvider>
```

```tsx
const weather = await useWeather({
  latitude: 40.42,
  longitude: -3.7,
  timezone: "Europe/Madrid",
});
const events = await useCalendar();
const pullRequests = await usePullRequests();
const notifications = await useGitHubNotifications();
const issues = await useLinear();
const tasks = await useTodoist();
const headlines = await useRss();
const gmail = await useGmail();
const transit = await useTransit();
const meetings = await useOutlook();
const stocks = await useStocks();
```
