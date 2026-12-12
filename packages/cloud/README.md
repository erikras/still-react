# @still-react/cloud

`CloudProvider` plus live data hooks.

Queries for weather, calendar, and pull requests live in this package
(Open-Meteo, Google Calendar, GitHub pull requests). The Worker passes tokens
as the Provider value. Tokens never go in markup. Weather location is the hook
argument, not a Cloud setting.

Wave hooks read already-live arrays the Worker injects on `CloudValue`. Missing
or null fields return `[]` and never throw. `useOutlook` returns `CalendarEvent`
meetings and does not use Google `calendars`. `useParcels` reads the `packages`
key.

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
  useHomeAssistant,
  useNotion,
  useSlack,
  useParcels,
  useJira,
  useToggl,
  useStrava,
  useReadwise,
  useOura,
  usePagerDuty,
  useEnphase,
  useLunchMoney,
} from "@still-react/cloud";

<CloudProvider
  value={{
    calendars,
    github,
    githubNotifications,
    linear,
    todoist,
    rss,
    gmail,
    transit,
    outlook,
    stocks,
    homeAssistant,
    notion,
    slack,
    packages,
    jira,
    toggl,
    strava,
    readwise,
    oura,
    pagerduty,
    enphase,
    lunchMoney,
  }}
>
  <Dashboard />
</CloudProvider>
```

Each hook below is shown on its own. In one async component, call every hook
before the first `await`, for example with `Promise.all`; a hook that runs after
an `await` throws a `LateHookError` naming it and the component.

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
const teamIssues = await useLinear({ team: { key: { eq: "WEB" } } });
const tasks = await useTodoist();
const headlines = await useRss();
const gmail = await useGmail();
const transit = await useTransit();
const meetings = await useOutlook();
const stocks = await useStocks();
const entities = await useHomeAssistant();
const pages = await useNotion();
const messages = await useSlack();
const parcels = await useParcels();
const tickets = await useJira();
const entries = await useToggl();
const activities = await useStrava();
const highlights = await useReadwise();
const nights = await useOura();
const incidents = await usePagerDuty();
const energy = await useEnphase();
const budgets = await useLunchMoney();
```

`useLinear()` uses `DEFAULT_LINEAR_ISSUE_FILTER`. Passing a
`LinearIssueFilter` replaces that GraphQL filter in full; it is not deep-merged
with the default.
