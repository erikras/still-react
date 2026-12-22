import type { CloudValue } from "./types.js";

/** An Open-Meteo response, for when a preview has no network. */
export const SAMPLE_WEATHER = { current: { temperature_2m: 18, weather_code: 2 } };

/**
 * Made-up data for every hook, so a desk can be designed before anything is
 * connected. It is stable through the day: a timed re-render with samples
 * changes nothing.
 */
export function sampleCloudValue(now: Date): CloudValue {
  const daysAgo = (days: number, hour = 9): string => {
    const date = new Date(now);
    date.setHours(hour, 0, 0, 0);
    date.setDate(date.getDate() - days);
    return date.toISOString();
  };
  const day = (days: number): string => daysAgo(days, 12).slice(0, 10);

  return {
    calendarEvents: [
      { time: "09:30", title: "Standup", detail: "15 min" },
      { time: "11:00", title: "Design review", detail: "Room 2" },
      { time: "14:00", title: "1:1 with Sam", detail: "30 min" },
      { time: "18:30", title: "Climbing", detail: "Gym" },
    ],
    outlook: [
      { time: "10:00", title: "Budget review", detail: "Online" },
      { time: "15:30", title: "Interview", detail: "45 min" },
    ],
    githubPullRequests: [
      { number: 128, title: "Add dark mode toggle", repository: "acme/website", state: "review" },
      { number: 127, title: "Cache search results", repository: "acme/api", state: "approved" },
      { number: 125, title: "Upgrade to Node 24", repository: "acme/api", state: "changes" },
      { number: 121, title: "New onboarding flow", repository: "acme/website", state: "draft" },
    ],
    githubNotifications: [
      {
        id: "sample-1",
        title: "Cache search results",
        repository: "acme/api",
        reason: "review_requested",
        type: "PullRequest",
        updatedAt: daysAgo(0, 8),
      },
      {
        id: "sample-2",
        title: "Login fails on Safari",
        repository: "acme/website",
        reason: "mention",
        type: "Issue",
        updatedAt: daysAgo(1, 16),
      },
    ],
    linear: [
      issue("WEB-42", "Fix the login redirect", "In Progress"),
      issue("WEB-45", "Add an empty state to search", "Todo"),
      issue("WEB-47", "Write the release notes", "Todo"),
    ],
    todoist: [
      { id: "sample-1", content: "Water the plants", url: "https://todoist.com/", due: day(0) },
      { id: "sample-2", content: "Book the dentist", url: "https://todoist.com/", due: day(-1) },
      { id: "sample-3", content: "Return the library books", url: "https://todoist.com/", due: null },
    ],
    rss: [
      headline("A new kind of paper display", "Hardware Weekly", daysAgo(0, 7)),
      headline("What we learned from ten years of React", "Frontend News", daysAgo(0, 6)),
      headline("Small tools that last", "Hardware Weekly", daysAgo(1)),
    ],
    gmail: [
      {
        id: "sample-1",
        from: "Sam Lee",
        subject: "Lunch on Thursday?",
        snippet: "There is a new place near the office",
        date: daysAgo(0, 8),
      },
      {
        id: "sample-2",
        from: "City Library",
        subject: "Your books are due soon",
        snippet: "Three items are due this week",
        date: daysAgo(1, 10),
      },
    ],
    transit: [
      {
        label: "Work",
        from: "Central Station",
        to: "Harbour",
        departure: "08:42",
        arrival: "09:05",
        duration: "23 min",
        line: "M2",
      },
      {
        label: "Work",
        from: "Central Station",
        to: "Harbour",
        departure: "08:52",
        arrival: "09:15",
        duration: "23 min",
        line: "M2",
      },
    ],
    stocks: [
      { symbol: "AAPL", price: "212.40", change: "+1.85", changePercent: "+0.88%" },
      { symbol: "MSFT", price: "438.10", change: "-2.30", changePercent: "-0.52%" },
    ],
    homeAssistant: [
      { entityId: "sensor.living_room", state: "21.5", friendlyName: "Living room" },
      { entityId: "lock.front_door", state: "locked", friendlyName: "Front door" },
    ],
    notion: [
      { id: "sample-1", title: "Trip plan", url: "https://www.notion.so/", lastEdited: daysAgo(0, 9) },
      { id: "sample-2", title: "Reading list", url: "https://www.notion.so/", lastEdited: daysAgo(2) },
    ],
    slack: [
      { ts: "1700000000.000100", user: "Sam", text: "The build is green again" },
      { ts: "1700000060.000200", user: "Ana", text: "Shipping after lunch" },
    ],
    packages: [
      { trackingNumber: "SAMPLE123", slug: "ups", title: "Desk lamp", status: "In transit", eta: day(-1) },
      {
        trackingNumber: "SAMPLE456",
        slug: "dhl",
        title: "Coffee beans",
        status: "Out for delivery",
        eta: day(0),
      },
    ],
    jira: [
      {
        key: "OPS-7",
        title: "Rotate the certificates",
        status: "In Progress",
        updatedAt: daysAgo(0),
        url: "https://example.atlassian.net/browse/OPS-7",
      },
      {
        key: "OPS-9",
        title: "Update the runbook",
        status: "To Do",
        updatedAt: daysAgo(1),
        url: "https://example.atlassian.net/browse/OPS-9",
      },
    ],
    toggl: [
      { id: "sample-1", description: "Code review", start: "09:00", stop: "09:45", duration: "45m" },
      { id: "sample-2", description: "Writing", start: "10:00", stop: "12:00", duration: "2h" },
    ],
    strava: [
      {
        id: "sample-1",
        name: "Morning run",
        type: "Run",
        distance: "8.2 km",
        movingTime: "44m",
        startDate: daysAgo(0, 7),
      },
      {
        id: "sample-2",
        name: "Weekend ride",
        type: "Ride",
        distance: "41.0 km",
        movingTime: "1h 52m",
        startDate: daysAgo(2, 10),
      },
    ],
    readwise: [
      {
        id: "sample-1",
        text: "Make each program do one thing well.",
        title: "The Unix Philosophy",
        author: "Doug McIlroy",
        highlightedAt: daysAgo(3),
      },
    ],
    oura: [{ day: day(0), sleepScore: "84", readiness: "79", bedtime: "23:10" }],
    pagerduty: [
      {
        kind: "oncall",
        id: "sample-1",
        title: "Primary on call",
        status: "On call",
        detail: "Until Friday 09:00",
      },
    ],
    enphase: [
      {
        systemId: "sample-1",
        name: "Roof",
        day: day(0),
        productionKwh: "14.2",
        consumptionKwh: "9.6",
      },
    ],
    lunchMoney: [
      { category: "Groceries", spent: "212", budget: "400", remaining: "188" },
      { category: "Eating out", spent: "95", budget: "150", remaining: "55" },
    ],
  };
}

function issue(identifier: string, title: string, state: string) {
  return { identifier, title, state, url: `https://linear.app/acme/issue/${identifier}` };
}

function headline(title: string, feed: string, published: string) {
  return { title, feed, published, url: "https://example.com/" };
}
