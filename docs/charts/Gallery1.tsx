import { Column, GaugeChart, PieChart, RadarChart, Row, Screen, Text } from "@still-react/react";

const time = [
  ["Deep work", 18],
  ["Meetings", 12],
  ["Email", 6],
  ["Reviews", 5],
  ["Breaks", 3],
] as const;

export default function Gallery1() {
  return (
    <Screen background="white" padding={8} gap="small" title="Charts" subtitle="Pie, donut, gauge, radar">
      <Row flex gap="small">
        <Panel title="Pie">
          <PieChart data={time.map(([name, y]) => [name, y])} />
        </Panel>
        <Panel title="Donut">
          <PieChart donut data={time.map(([name, y]) => [name, y])} />
        </Panel>
      </Row>
      <Row flex gap="small">
        <Panel title="Gauge">
          <GaugeChart value={82} label="Good" />
        </Panel>
        <Panel title="Radar">
          <RadarChart
            categories={["Speed", "Power", "Range", "Comfort", "Price", "Safety"]}
            series={[
              { name: "This year", data: [8, 6, 7, 9, 5, 8] },
              { name: "Last year", data: [6, 7, 5, 7, 7, 6] },
            ]}
          />
        </Panel>
      </Row>
    </Screen>
  );
}

export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Column flex gap={4}>
      <Text size="small" weight={700}>
        {title}
      </Text>
      {children}
    </Column>
  );
}
