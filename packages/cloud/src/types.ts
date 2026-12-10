export interface CalendarEvent {
  time: string;
  title: string;
  detail: string;
}

export type PullRequestState =
  | "draft"
  | "review"
  | "changes"
  | "approved"
  | "ready";

export interface PullRequest {
  number: number;
  title: string;
  repository: string;
  state: PullRequestState;
}

export interface Weather {
  temperature: string;
  condition: string;
}

export type WeatherLocation = {
  latitude: number;
  longitude: number;
  timezone: string;
};

export type CalendarSource = {
  accessToken: string;
  calendarId: string;
  timezone: string;
};

export type GitHubSource = {
  token: string;
  search: string;
  perPage?: number;
};

export interface GitHubNotification {
  id: string;
  title: string;
  repository: string;
  reason: string;
  type: string;
  updatedAt: string;
}

export interface LinearIssue {
  identifier: string;
  title: string;
  url: string;
  state: string;
}

/** A JSON-serializable Linear GraphQL `IssueFilter` object. */
export type LinearIssueFilter = Readonly<Record<string, unknown>>;

export interface TodoistTask {
  id: string;
  content: string;
  url: string;
  due: string | null;
}

export interface RssHeadline {
  title: string;
  url: string;
  published: string | null;
  feed: string;
}

export interface GmailMessage {
  id: string;
  from: string;
  subject: string;
  snippet: string;
  date: string;
}

export interface TransitTrip {
  label: string;
  from: string;
  to: string;
  departure: string;
  arrival: string;
  duration: string;
  line: string;
}

export interface StockQuote {
  symbol: string;
  price: string;
  change: string;
  changePercent: string;
}

export interface HomeAssistantEntity {
  entityId: string;
  state: string;
  friendlyName: string;
}

export interface NotionPage {
  id: string;
  title: string;
  url: string;
  lastEdited: string;
}

export interface SlackMessage {
  ts: string;
  user: string;
  text: string;
}

export interface PackageTracking {
  trackingNumber: string;
  slug: string;
  title: string;
  status: string;
  eta: string;
}

export interface JiraIssue {
  key: string;
  title: string;
  status: string;
  updatedAt: string;
  url: string;
}

export interface TogglEntry {
  id: string;
  description: string;
  start: string;
  stop: string;
  duration: string;
}

export interface StravaActivity {
  id: string;
  name: string;
  type: string;
  distance: string;
  movingTime: string;
  startDate: string;
}

export interface ReadwiseHighlight {
  id: string;
  text: string;
  title: string;
  author: string;
  highlightedAt: string;
}

export interface OuraNight {
  day: string;
  sleepScore: string;
  readiness: string;
  bedtime: string;
}

export interface PagerDutyItem {
  kind: "oncall" | "incident";
  id: string;
  title: string;
  status: string;
  detail: string;
}

export interface EnphaseEnergy {
  systemId: string;
  name: string;
  day: string;
  productionKwh: string;
  consumptionKwh: string;
}

export interface LunchMoneyBudget {
  category: string;
  spent: string;
  budget: string;
  remaining: string;
}

export type CloudFetch = typeof globalThis.fetch;

export type CloudValue = {
  calendars?: readonly CalendarSource[];
  /** Events the host already resolved; useCalendar prefers them to calendars. */
  calendarEvents?: readonly CalendarEvent[] | null;
  github?: GitHubSource | null;
  /** Pull requests the host already resolved; usePullRequests prefers them to github. */
  githubPullRequests?: readonly PullRequest[] | null;
  githubNotifications?: readonly GitHubNotification[] | null;
  linear?: readonly LinearIssue[] | null;
  linearByFilter?: Readonly<Record<string, readonly LinearIssue[]>>;
  /** Host-only collection hook. Functions are never serialized to a desk Worker. */
  collectLinearFilter?: (filter: LinearIssueFilter) => void;
  todoist?: readonly TodoistTask[] | null;
  rss?: readonly RssHeadline[] | null;
  gmail?: readonly GmailMessage[] | null;
  transit?: readonly TransitTrip[] | null;
  outlook?: readonly CalendarEvent[] | null;
  stocks?: readonly StockQuote[] | null;
  homeAssistant?: readonly HomeAssistantEntity[] | null;
  notion?: readonly NotionPage[] | null;
  slack?: readonly SlackMessage[] | null;
  packages?: readonly PackageTracking[] | null;
  jira?: readonly JiraIssue[] | null;
  toggl?: readonly TogglEntry[] | null;
  strava?: readonly StravaActivity[] | null;
  readwise?: readonly ReadwiseHighlight[] | null;
  oura?: readonly OuraNight[] | null;
  pagerduty?: readonly PagerDutyItem[] | null;
  enphase?: readonly EnphaseEnergy[] | null;
  lunchMoney?: readonly LunchMoneyBudget[] | null;
  fetch?: CloudFetch;
};
