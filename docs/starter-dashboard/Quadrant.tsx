import { Column, Divider, Screen, Text } from "@still-react/react";
import { sampleDashboardData } from "./data.js";

export default function Quadrant() {
  const { weather } = sampleDashboardData;
  return (
    <Screen background="white" padding={12} gap="small">
      <Text size="small" weight={700} letterSpacing={2}>
        NOW
      </Text>
      <Divider color="black" thickness={2} />
      <Column grow={1} justify="center">
        <Text size="base" weight={700}>
          {weather.temperature}
        </Text>
      </Column>
    </Screen>
  );
}
