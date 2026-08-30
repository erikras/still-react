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
  repo: string;
  reason: string;
  url: string;
  updatedAt: string;
}

export interface LinearIssue {
  identifier: string;
  title: string;
  state: string;
  url: string;
}

export interface TodoistTask {
  id: string;
  content: string;
  due: string | null;
  priority: number;
  url: string;
}

export interface RssHeadline {
  title: string;
  url: string;
  source: string;
  publishedAt: string;
}

export interface GmailMessage {
  from: string;
  subject: string;
  url: string;
}

export interface GmailInbox {
  unreadCount: number;
  latest: readonly GmailMessage[];
}

export interface TransitDeparture {
  when: string;
  headsign: string;
}

export interface Transit {
  label: string;
  departures: readonly TransitDeparture[];
  etaMinutes: number;
}

export interface StockQuote {
  symbol: string;
  price: number;
  changePercent: number;
}

export type CloudFetch = typeof globalThis.fetch;

export type CloudValue = {
  calendars?: readonly CalendarSource[];
  github?: GitHubSource | null;
  githubNotifications?: readonly GitHubNotification[] | null;
  linear?: readonly LinearIssue[] | null;
  todoist?: readonly TodoistTask[] | null;
  rss?: readonly RssHeadline[] | null;
  gmail?: GmailInbox | null;
  transit?: Transit | null;
  outlook?: readonly CalendarEvent[] | null;
  stocks?: readonly StockQuote[] | null;
  fetch?: CloudFetch;
};
