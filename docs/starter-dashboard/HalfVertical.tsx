import { Column, Divider, Screen, Text } from "@still-react/react";
import { sampleDashboardData } from "./data.js";

export default function HalfVertical() {
  const { weather } = sampleDashboardData;
  return (
    <Screen background="white" padding={16} gap="small" title="Still">
      <Text size="small" weight={700} letterSpacing={2} color="dark">
        WEATHER
      </Text>
      <Divider color="black" thickness={2} />
      <Column grow={1} justify="center" gap={8}>
        <Text size="large" weight={700}>
          {weather.temperature}
        </Text>
        <Text size="small" color="dark">
          High {weather.high} / Low {weather.low}
        </Text>
      </Column>
    </Screen>
  );
}
