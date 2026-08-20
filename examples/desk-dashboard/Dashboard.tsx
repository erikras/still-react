import {
  Box,
  Column,
  Divider,
  Row,
  Screen,
  Text,
  type Gray,
  type Thickness,
} from "@react-trmnl/primitives";
import {
  mockDeskDashboardData,
  type CalendarEvent,
  type DeskDashboardData,
  type FamilyNote,
  type PullRequest,
  type PullRequestState,
} from "./data.js";

const INK = "black";
const MID = "dark";
const LIGHT = "light";
const PAPER = "white";
const WASH = "light";

export interface DashboardProps {
  data?: DeskDashboardData;
  now?: Date;
}

export default function Dashboard({
  data = mockDeskDashboardData,
  now = new Date(),
}: DashboardProps) {
  const pullRequestSummary = summarizePullRequests(data.pullRequests);

  return (
    <Screen background={PAPER} padding={22} gap={10}>
      <Header now={now} weather={data.weather} />
      <Divider color={INK} thickness={2} />

      <Row grow={1} gap={14}>
        <CalendarPanel events={data.calendar} />

        <Column grow={1} shrink={1} minWidth={0} gap={12}>
          <PullRequestPanel
            pullRequests={data.pullRequests}
            summary={pullRequestSummary}
          />
          <FamilyPanel notes={data.family} />
        </Column>
      </Row>

      <Row height={18} align="center" justify="space-between">
        <Text size={12} color={MID} letterSpacing={1}>
          DESK / KITCHEN
        </Text>
        <Text size={12} color={MID}>
          UPDATED {formatTime(now)}
        </Text>
      </Row>
    </Screen>
  );
}

interface HeaderProps {
  now: Date;
  weather: DeskDashboardData["weather"];
}

function Header({ now, weather }: HeaderProps) {
  return (
    <Row height={54} align="center" justify="space-between">
      <Column gap={2}>
        <Text size={12} weight={700} letterSpacing={2} color={MID}>
          GOOD MORNING
        </Text>
        <Text size={28} weight={700} letterSpacing={1}>
          {formatDate(now)}
        </Text>
      </Column>

      <Row align="center" gap={12}>
        <Text size={13} weight={700} letterSpacing={1} color={MID}>
          {weather.condition}
        </Text>
        <Text size={36} weight={700}>
          {weather.temperature}
        </Text>
      </Row>
    </Row>
  );
}

interface CalendarPanelProps {
  events: readonly CalendarEvent[];
}

function CalendarPanel({ events }: CalendarPanelProps) {
  return (
    <Column
      width={438}
      padding={16}
      gap={10}
      background={WASH}
      borderColor={INK}
      borderWidth={1}
      borderRadius={8}
      overflow="hidden"
    >
      <SectionHeading label="TODAY" meta={`${events.length} EVENTS`} />
      <Divider color={LIGHT} />

      <Column grow={1} justify="space-around">
        {events.map((event) => (
          <CalendarEventRow
            event={event}
            key={`${event.time}-${event.title}`}
          />
        ))}
      </Column>
    </Column>
  );
}

function CalendarEventRow({ event }: { event: CalendarEvent }) {
  return (
    <Row minHeight={68} align="center" gap={14}>
      <Text width={64} size={21} weight={700}>
        {event.time}
      </Text>
      <Box width={3} height={46} background={INK} borderRadius={2} />
      <Column grow={1} gap={4}>
        <Text size={20} weight={700} maxLines={1} overflow="ellipsis">
          {event.title}
        </Text>
        <Text size={13} color={MID} maxLines={1} overflow="ellipsis">
          {event.detail}
        </Text>
      </Column>
    </Row>
  );
}

interface PullRequestPanelProps {
  pullRequests: readonly PullRequest[];
  summary: string;
}

function PullRequestPanel({
  pullRequests,
  summary,
}: PullRequestPanelProps) {
  return (
    <Column
      grow={1}
      padding={14}
      gap={8}
      borderColor={INK}
      borderWidth={1}
      borderRadius={8}
      overflow="hidden"
    >
      <SectionHeading label="PULL REQUESTS" meta={summary} />
      <Divider color={LIGHT} />
      <Column grow={1} justify="space-around">
        {pullRequests.map((pullRequest) => (
          <PullRequestRow
            key={`${pullRequest.repository}-${pullRequest.number}`}
            pullRequest={pullRequest}
          />
        ))}
      </Column>
    </Column>
  );
}

function PullRequestRow({ pullRequest }: { pullRequest: PullRequest }) {
  const status = pullRequestStatus(pullRequest.state);

  return (
    <Row minHeight={48} align="center" gap={10}>
      <Box
        width={58}
        height={34}
        align="center"
        justify="center"
        background={status.background}
        borderColor={INK}
        borderWidth={status.borderWidth}
        borderRadius={4}
      >
        <Text
          size={11}
          weight={700}
          letterSpacing={0.5}
          color={status.color}
        >
          {status.label}
        </Text>
      </Box>
      <Column grow={1} shrink={1} minWidth={0} gap={2}>
        <Text size={15} weight={700} maxLines={1} overflow="ellipsis">
          {pullRequest.title}
        </Text>
        <Text size={11} color={MID} maxLines={1} overflow="ellipsis">
          {pullRequest.repository} #{pullRequest.number}
        </Text>
      </Column>
    </Row>
  );
}

function FamilyPanel({ notes }: { notes: readonly FamilyNote[] }) {
  return (
    <Column
      grow={1}
      padding={14}
      gap={8}
      background={INK}
      borderColor={INK}
      borderWidth={1}
      borderRadius={8}
      overflow="hidden"
    >
      <SectionHeading label="FAMILY" meta="TONIGHT" inverted />
      <Divider color={MID} />
      <Column grow={1} justify="space-around">
        {notes.map((note) => (
          <Row
            minHeight={30}
            align="center"
            gap={10}
            key={`${note.label}-${note.detail}`}
          >
            <Text
              width={58}
              size={10}
              weight={700}
              letterSpacing={1}
              color={LIGHT}
            >
              {note.label}
            </Text>
            <Text
              grow={1}
              size={14}
              weight={700}
              color={PAPER}
              maxLines={1}
              overflow="ellipsis"
            >
              {note.detail}
            </Text>
          </Row>
        ))}
      </Column>
    </Column>
  );
}

interface SectionHeadingProps {
  label: string;
  meta: string;
  inverted?: boolean;
}

function SectionHeading({
  label,
  meta,
  inverted = false,
}: SectionHeadingProps) {
  return (
    <Row height={20} align="center" justify="space-between">
      <Text
        size={13}
        weight={700}
        letterSpacing={1.5}
        color={inverted ? PAPER : INK}
      >
        {label}
      </Text>
      <Text
        size={10}
        weight={700}
        letterSpacing={0.8}
        color={inverted ? LIGHT : MID}
      >
        {meta}
      </Text>
    </Row>
  );
}

function summarizePullRequests(pullRequests: readonly PullRequest[]): string {
  const checks = pullRequests.filter(({ state }) => state === "checks").length;
  return checks === 0
    ? `${pullRequests.length} OPEN`
    : `${pullRequests.length} OPEN / ${checks} FAILING`;
}

function pullRequestStatus(state: PullRequestState): {
  label: string;
  background: Gray;
  color: Gray;
  borderWidth: 0 | Thickness;
} {
  switch (state) {
    case "review":
      return { label: "REVIEW", background: WASH, color: INK, borderWidth: 0 };
    case "checks":
      return { label: "CHECKS", background: INK, color: PAPER, borderWidth: 0 };
    case "ready":
      return { label: "READY", background: PAPER, color: INK, borderWidth: 1 };
  }
}

function formatDate(now: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  })
    .format(now)
    .toUpperCase();
}

function formatTime(now: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
}
