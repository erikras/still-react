import { useCloudValue } from "./provider.js";
import { fetchCalendars } from "./calendar.js";
import { fetchGitHubNotifications, fetchPullRequests } from "./github.js";
import { fetchGmail } from "./gmail.js";
import { fetchLinear } from "./linear.js";
import { fetchOutlook } from "./outlook.js";
import { fetchRss } from "./rss.js";
import { fetchStocks } from "./stocks.js";
import { fetchTodoist } from "./todoist.js";
import { fetchTransit } from "./transit.js";
import { MISSING_WEATHER, fetchWeather } from "./weather.js";
import type {
  CalendarEvent,
  GitHubNotification,
  GmailInbox,
  LinearIssue,
  PullRequest,
  RssHeadline,
  StockQuote,
  TodoistTask,
  Transit,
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

export async function useGitHubNotifications(): Promise<
  readonly GitHubNotification[]
> {
  const cloud = useCloudValue();
  if (!cloud.githubNotifications) {
    return [];
  }
  try {
    return await fetchGitHubNotifications(cloud.githubNotifications, cloud);
  } catch {
    return [];
  }
}

export async function useLinear(): Promise<readonly LinearIssue[]> {
  const cloud = useCloudValue();
  if (!cloud.linear) {
    return [];
  }
  try {
    return await fetchLinear(cloud.linear, cloud);
  } catch {
    return [];
  }
}

export async function useTodoist(): Promise<readonly TodoistTask[]> {
  const cloud = useCloudValue();
  if (!cloud.todoist) {
    return [];
  }
  try {
    return await fetchTodoist(cloud.todoist, cloud);
  } catch {
    return [];
  }
}

export async function useRss(): Promise<readonly RssHeadline[]> {
  const cloud = useCloudValue();
  if (!cloud.rss) {
    return [];
  }
  try {
    return await fetchRss(cloud.rss, cloud);
  } catch {
    return [];
  }
}

export async function useGmail(): Promise<GmailInbox> {
  const cloud = useCloudValue();
  if (!cloud.gmail) {
    return { unreadCount: 0, latest: [] };
  }
  try {
    return await fetchGmail(cloud.gmail, cloud);
  } catch {
    return { unreadCount: 0, latest: [] };
  }
}

export async function useTransit(): Promise<Transit> {
  const cloud = useCloudValue();
  if (!cloud.transit) {
    return { label: "", departures: [], etaMinutes: 0 };
  }
  try {
    return await fetchTransit(cloud.transit, cloud);
  } catch {
    return { label: "", departures: [], etaMinutes: 0 };
  }
}

export async function useOutlook(): Promise<readonly CalendarEvent[]> {
  const cloud = useCloudValue();
  if (!cloud.outlook) {
    return [];
  }
  try {
    return await fetchOutlook(cloud.outlook, cloud);
  } catch {
    return [];
  }
}

export async function useStocks(): Promise<readonly StockQuote[]> {
  const cloud = useCloudValue();
  if (!cloud.stocks) {
    return [];
  }
  try {
    return await fetchStocks(cloud.stocks, cloud);
  } catch {
    return [];
  }
}
