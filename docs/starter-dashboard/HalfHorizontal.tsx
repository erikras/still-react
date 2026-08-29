import { Column, Divider, Row, Screen, Text } from "@still-react/react";
import { sampleDashboardData } from "./data.js";

export default function HalfHorizontal() {
  const { greeting, weather } = sampleDashboardData;
  return (
    <Screen background="white" padding={16} gap="small" title="Still">
      <Row align="center" justify="space-between">
        <Text size="base" weight={700}>
          {greeting}
        </Text>
        <Text size="small" color="dark">
          HALF H
        </Text>
      </Row>
      <Divider color="black" thickness={2} />
      <Column grow={1} justify="center" gap={6}>
        <Text size="large" weight={700}>
          {weather.temperature}
        </Text>
        <Text size="small" color="dark">
          {weather.condition}
        </Text>
      </Column>
    </Screen>
  );
}
