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

export type CloudFetch = typeof globalThis.fetch;

export type CloudValue = {
  calendars?: readonly CalendarSource[];
  github?: GitHubSource | null;
  fetch?: CloudFetch;
};
