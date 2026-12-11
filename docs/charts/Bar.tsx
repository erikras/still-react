import { ChartSwatch, Column, ColumnChart, Divider, Row, Screen, Text } from "@still-react/react";
import { budget, months } from "./data.js";

/** TRMNL's "Bar Chart" example, in Still. */
export default function Bar() {
  const totals = budget.map((series) => series.data.reduce((sum, value) => sum + value, 0));
  return (
    <Screen background="white" padding={16} gap="small" title="Charts" subtitle="Bar Chart">
      <Row gap="large">
        {budget.map((series, i) => (
          <Column key={series.name} flex gap={4}>
            <ChartSwatch series={i} of={budget.length} rounded={i === 0} />
            <Text size="xlarge" weight={700}>
              ${totals[i]?.toLocaleString("en-US")}
            </Text>
            <Text size="small">{series.name}</Text>
          </Column>
        ))}
      </Row>
      <Divider />
      <ColumnChart categories={months} series={budget} />
    </Screen>
  );
}
