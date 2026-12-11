import { ChartSwatch, Column, LineChart, Row, Screen, Text } from "@still-react/react";
import { currentPeriod, previousPeriod } from "./data.js";

/** TRMNL's "Multi-Series Line Chart" example, in Still. */
export default function Line() {
  return (
    <Screen background="white" padding={16} gap="small" title="Charts" subtitle="Multi-Series Line Chart">
      <Row gap="large">
        <Stat value="$85,240" label="Total Sales" />
        <Stat value="32" label="Pending Orders" />
        <Stat value="Jul 01 - Jul 15" label="Current" swatch={0} />
      </Row>
      <Row gap="large">
        <Stat value="$128" label="AOV" />
        <Stat value="665" label="Fulfilled Orders" />
        <Stat value="Jun 15 - Jun 30" label="Previous" swatch={1} />
      </Row>
      <LineChart
        series={[
          { name: "Current", data: currentPeriod },
          { name: "Previous", data: previousPeriod },
        ]}
      />
    </Screen>
  );
}

function Stat({ value, label, swatch }: { value: string; label: string; swatch?: number }) {
  return (
    <Column flex gap={4}>
      {swatch === undefined ? null : <ChartSwatch series={swatch} of={2} />}
      <Text size={swatch === undefined ? "xlarge" : "large"} weight={700}>
        {value}
      </Text>
      <Text size="small">{label}</Text>
    </Column>
  );
}
