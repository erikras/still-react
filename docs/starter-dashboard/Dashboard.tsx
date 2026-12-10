import { Box, Column, Divider, Row, Screen, Text } from "@still-react/react";
import {
  sampleDashboardData,
  type PanelItem,
  type StarterDashboardData,
} from "./data.js";

export interface DashboardProps {
  data?: StarterDashboardData;
}

export default function Dashboard({
  data = sampleDashboardData,
}: DashboardProps) {
  return (
    <Screen
      background="white"
      padding={24}
      gap="medium"
      title="Still"
      subtitle="Starter"
    >
      <Header greeting={data.greeting} weather={data.weather} />
      <Divider color="black" thickness={2} />
      <Row grow={1} gap="large">
        <AgendaPanel items={data.agenda} />
        <NotesPanel items={data.notes} />
      </Row>
    </Screen>
  );
}

function Header({
  greeting,
  weather,
}: {
  greeting: string;
  weather: StarterDashboardData["weather"];
}) {
  return (
    <Row align="center" justify="space-between">
      <Column gap={4}>
        <Text size="small" weight={700} letterSpacing={2} color="dark">
          STARTER
        </Text>
        <Text size="large" weight={700}>
          {greeting}
        </Text>
      </Column>
      <Row align="center" gap="small">
        <Text size="small" weight={700} letterSpacing={2} color="dark">
          {weather.condition}
        </Text>
        <Text size="xlarge" weight={700}>
          {weather.temperature}
        </Text>
      </Row>
    </Row>
  );
}

function AgendaPanel({ items }: { items: readonly PanelItem[] }) {
  return (
    <Box flex={1} padding={16} gap="small" borderColor="black" borderWidth={1} borderRadius={8}>
      <Row align="center" justify="space-between">
        <Text size="small" weight={700} letterSpacing={2} color="dark">
          TODAY
        </Text>
        <Text size="small" color="dark">
          {items.length} ITEMS
        </Text>
      </Row>
      <Divider color="light" />
      <Column grow={1} gap="small" align="stretch">
        {items.map((item) => (
          <Row key={`${item.label}-${item.detail}`} align="center" gap="small">
            <Text width={64} size="base" weight={700}>
              {item.label}
            </Text>
            <Text grow={1} size="base">
              {item.detail}
            </Text>
          </Row>
        ))}
      </Column>
    </Box>
  );
}

function NotesPanel({ items }: { items: readonly PanelItem[] }) {
  return (
    <Box flex={1} padding={16} gap="small" background="light" borderColor="black" borderWidth={1} borderRadius={8}>
      <Text size="small" weight={700} letterSpacing={2} color="dark">
        NOTES
      </Text>
      <Divider color="dark" />
      <Column grow={1} gap="small" align="stretch">
        {items.map((item) => (
          <Row key={`${item.label}-${item.detail}`} align="center" gap="small">
            <Text width={72} size="small" weight={700} letterSpacing={1} color="dark">
              {item.label}
            </Text>
            <Text grow={1} size="base" weight={700}>
              {item.detail}
            </Text>
          </Row>
        ))}
      </Column>
    </Box>
  );
}
