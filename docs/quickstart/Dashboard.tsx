import { AreaChart, Column, Row, Screen, Text } from "@still-react/react";

const FORECAST =
  "https://api.open-meteo.com/v1/forecast?latitude=40.42&longitude=-3.70" +
  "&current=temperature_2m&hourly=temperature_2m&forecast_hours=24&timezone=Europe/Madrid";

interface Forecast {
  current: { temperature_2m: number };
  hourly: { time: string[]; temperature_2m: number[] };
}

export default async function Dashboard() {
  const response = await fetch(FORECAST);
  const { current, hourly } = (await response.json()) as Forecast;
  const high = Math.round(Math.max(...hourly.temperature_2m));
  const low = Math.round(Math.min(...hourly.temperature_2m));

  return (
    <Screen title="Madrid" subtitle="Next 24 hours" padding={24} gap={16}>
      <Row align="end" justify="space-between">
        <Text size="giga" weight={700}>{Math.round(current.temperature_2m)}°</Text>
        <Column align="end">
          <Text size="large">High {high}°</Text>
          <Text size="large">Low {low}°</Text>
        </Column>
      </Row>
      <AreaChart
        data={hourly.time.map((time, hour) => [
          new Date(`${time}Z`),
          hourly.temperature_2m[hour],
        ])}
      />
    </Screen>
  );
}
