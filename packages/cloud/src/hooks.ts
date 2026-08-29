import { useCloudValue } from "./provider.js";
import { fetchCalendars } from "./calendar.js";
import { fetchPullRequests } from "./github.js";
import { MISSING_WEATHER, fetchWeather } from "./weather.js";
import type {
  CalendarEvent,
  PullRequest,
  Weather,
  WeatherLocation,
} from "./types.js";

export async function useWeather(location: WeatherLocation): Promise<Weather> {
  const cloud = useCloudValue();
  try {
    return await fetchWeather(location, cloud);
  } catch {
    return MISSING_WEATHER;
  }
}

export async function useCalendar(): Promise<readonly CalendarEvent[]> {
  const cloud = useCloudValue();
  const calendars = cloud.calendars ?? [];
  if (calendars.length === 0) {
    return [];
  }
  try {
    return await fetchCalendars(calendars, cloud);
  } catch {
    return [];
  }
}

export async function usePullRequests(): Promise<readonly PullRequest[]> {
  const cloud = useCloudValue();
  if (!cloud.github) {
    return [];
  }
  try {
    return await fetchPullRequests(cloud.github, cloud);
  } catch {
    return [];
  }
}
