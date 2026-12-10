import { useCloudValue } from "./provider.js";
import { fetchCalendars, fetchLiveCalendarEvents } from "./calendar.js";
import { fetchEnphase } from "./enphase.js";
import { fetchGitHubNotifications, fetchLivePullRequests, fetchPullRequests } from "./github.js";
import { fetchGmail } from "./gmail.js";
import { fetchHomeAssistant } from "./home-assistant.js";
import { fetchJira } from "./jira.js";
import {
  DEFAULT_LINEAR_ISSUE_FILTER,
  fetchLinear,
  hashLinearIssueFilter,
} from "./linear.js";
import { fetchLunchMoney } from "./lunch-money.js";
import { fetchNotion } from "./notion.js";
import { fetchOura } from "./oura.js";
import { fetchOutlook } from "./outlook.js";
import { fetchParcels } from "./packages.js";
import { fetchPagerDuty } from "./pagerduty.js";
import { fetchReadwise } from "./readwise.js";
import { fetchRss } from "./rss.js";
import { fetchSlack } from "./slack.js";
import { fetchStocks } from "./stocks.js";
import { fetchStrava } from "./strava.js";
import { fetchTodoist } from "./todoist.js";
import { fetchToggl } from "./toggl.js";
import { fetchTransit } from "./transit.js";
import { MISSING_WEATHER, fetchWeather } from "./weather.js";
import type {
  CalendarEvent,
  EnphaseEnergy,
  GitHubNotification,
  GmailMessage,
  HomeAssistantEntity,
  JiraIssue,
  LinearIssue,
  LinearIssueFilter,
  LunchMoneyBudget,
  NotionPage,
  OuraNight,
  PackageTracking,
  PagerDutyItem,
  PullRequest,
  ReadwiseHighlight,
  RssHeadline,
  SlackMessage,
  StockQuote,
  StravaActivity,
  TodoistTask,
  TogglEntry,
  TransitTrip,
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
  if (cloud.calendarEvents != null) {
    try {
      return await fetchLiveCalendarEvents(cloud.calendarEvents, cloud);
    } catch {
      return [];
    }
  }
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
  if (cloud.githubPullRequests != null) {
    try {
      return await fetchLivePullRequests(cloud.githubPullRequests, cloud);
    } catch {
      return [];
    }
  }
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

export async function useLinear(
  filter?: LinearIssueFilter,
): Promise<readonly LinearIssue[]> {
  const cloud = useCloudValue();
  const effectiveFilter = filter ?? DEFAULT_LINEAR_ISSUE_FILTER;
  if (cloud.collectLinearFilter) {
    cloud.collectLinearFilter(effectiveFilter);
    return [];
  }
  const filterHash = hashLinearIssueFilter(effectiveFilter);
  const defaultHash = hashLinearIssueFilter(DEFAULT_LINEAR_ISSUE_FILTER);
  const issues =
    filterHash === defaultHash
      ? (cloud.linear ?? cloud.linearByFilter?.[filterHash])
      : cloud.linearByFilter?.[filterHash];
  if (!issues) return [];
  try {
    return await fetchLinear(issues, cloud);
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

export async function useGmail(): Promise<readonly GmailMessage[]> {
  const cloud = useCloudValue();
  if (!cloud.gmail) {
    return [];
  }
  try {
    return await fetchGmail(cloud.gmail, cloud);
  } catch {
    return [];
  }
}

export async function useTransit(): Promise<readonly TransitTrip[]> {
  const cloud = useCloudValue();
  if (!cloud.transit) {
    return [];
  }
  try {
    return await fetchTransit(cloud.transit, cloud);
  } catch {
    return [];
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

export async function useHomeAssistant(): Promise<
  readonly HomeAssistantEntity[]
> {
  const cloud = useCloudValue();
  if (!cloud.homeAssistant) {
    return [];
  }
  try {
    return await fetchHomeAssistant(cloud.homeAssistant, cloud);
  } catch {
    return [];
  }
}

export async function useNotion(): Promise<readonly NotionPage[]> {
  const cloud = useCloudValue();
  if (!cloud.notion) {
    return [];
  }
  try {
    return await fetchNotion(cloud.notion, cloud);
  } catch {
    return [];
  }
}

export async function useSlack(): Promise<readonly SlackMessage[]> {
  const cloud = useCloudValue();
  if (!cloud.slack) {
    return [];
  }
  try {
    return await fetchSlack(cloud.slack, cloud);
  } catch {
    return [];
  }
}

export async function useParcels(): Promise<readonly PackageTracking[]> {
  const cloud = useCloudValue();
  if (!cloud.packages) {
    return [];
  }
  try {
    return await fetchParcels(cloud.packages, cloud);
  } catch {
    return [];
  }
}

export async function useJira(): Promise<readonly JiraIssue[]> {
  const cloud = useCloudValue();
  if (!cloud.jira) {
    return [];
  }
  try {
    return await fetchJira(cloud.jira, cloud);
  } catch {
    return [];
  }
}

export async function useToggl(): Promise<readonly TogglEntry[]> {
  const cloud = useCloudValue();
  if (!cloud.toggl) {
    return [];
  }
  try {
    return await fetchToggl(cloud.toggl, cloud);
  } catch {
    return [];
  }
}

export async function useStrava(): Promise<readonly StravaActivity[]> {
  const cloud = useCloudValue();
  if (!cloud.strava) {
    return [];
  }
  try {
    return await fetchStrava(cloud.strava, cloud);
  } catch {
    return [];
  }
}

export async function useReadwise(): Promise<readonly ReadwiseHighlight[]> {
  const cloud = useCloudValue();
  if (!cloud.readwise) {
    return [];
  }
  try {
    return await fetchReadwise(cloud.readwise, cloud);
  } catch {
    return [];
  }
}

export async function useOura(): Promise<readonly OuraNight[]> {
  const cloud = useCloudValue();
  if (!cloud.oura) {
    return [];
  }
  try {
    return await fetchOura(cloud.oura, cloud);
  } catch {
    return [];
  }
}

export async function usePagerDuty(): Promise<readonly PagerDutyItem[]> {
  const cloud = useCloudValue();
  if (!cloud.pagerduty) {
    return [];
  }
  try {
    return await fetchPagerDuty(cloud.pagerduty, cloud);
  } catch {
    return [];
  }
}

export async function useEnphase(): Promise<readonly EnphaseEnergy[]> {
  const cloud = useCloudValue();
  if (!cloud.enphase) {
    return [];
  }
  try {
    return await fetchEnphase(cloud.enphase, cloud);
  } catch {
    return [];
  }
}

export async function useLunchMoney(): Promise<readonly LunchMoneyBudget[]> {
  const cloud = useCloudValue();
  if (!cloud.lunchMoney) {
    return [];
  }
  try {
    return await fetchLunchMoney(cloud.lunchMoney, cloud);
  } catch {
    return [];
  }
}
