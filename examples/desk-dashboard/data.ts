export interface CalendarEvent {
  time: string;
  title: string;
  detail: string;
}

export type PullRequestState = "review" | "checks" | "ready";

export interface PullRequest {
  number: number;
  title: string;
  repository: string;
  state: PullRequestState;
}

export interface FamilyNote {
  label: string;
  detail: string;
}

export interface DeskDashboardData {
  weather: {
    temperature: string;
    condition: string;
  };
  calendar: readonly CalendarEvent[];
  pullRequests: readonly PullRequest[];
  family: readonly FamilyNote[];
}

/**
 * Credential-free fixture data for the example. Replace this object at the
 * application boundary when calendar or source-control credentials are
 * available; the dashboard itself stays a pure view.
 */
export const mockDeskDashboardData: DeskDashboardData = {
  weather: {
    temperature: "21°",
    condition: "SUNNY",
  },
  calendar: [
    {
      time: "09:30",
      title: "Design critique",
      detail: "Product / Web",
    },
    {
      time: "12:15",
      title: "Lunch with Maya",
      detail: "Bar Nilo",
    },
    {
      time: "15:00",
      title: "Release review",
      detail: "Frontend",
    },
  ],
  pullRequests: [
    {
      number: 1842,
      title: "Tighten dashboard cache headers",
      repository: "react-trmnl",
      state: "review",
    },
    {
      number: 917,
      title: "Fix billing retry copy",
      repository: "web",
      state: "checks",
    },
  ],
  family: [
    { label: "DINNER", detail: "Fajitas + guacamole" },
    { label: "SCHOOL", detail: "PE kit tomorrow" },
    { label: "ERRAND", detail: "Collect parcel by 18:00" },
  ],
};
