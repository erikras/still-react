# @still-react/cloud

`CloudProvider` plus `useWeather`, `useCalendar`, and `usePullRequests`.

Queries live in this package (Open-Meteo, Google Calendar, GitHub pull requests).
The Worker passes tokens as the Provider value. Tokens never go in markup.
Weather location is the hook argument, not a Cloud setting.

```tsx
import {
  CloudProvider,
  useWeather,
  useCalendar,
  usePullRequests,
} from "@still-react/cloud";

<CloudProvider value={{ calendars, github }}>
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
```
