import { AreaChart, BarChart, BubbleChart, Row, ScatterChart, Screen } from "@still-react/react";
import { Panel } from "./Gallery1.js";

const hours = ["6a", "9a", "12p", "3p", "6p", "9p"];

export default function Gallery2() {
  return (
    <Screen background="white" padding={8} gap="small" title="Charts" subtitle="Area, bar, scatter, bubble">
      <Row flex gap="small">
        <Panel title="Stacked area">
          <AreaChart
            stacked
            categories={hours}
            series={[
              { name: "Solar", data: [1, 4, 7, 6, 2, 0] },
              { name: "Wind", data: [3, 2, 2, 3, 4, 5] },
              { name: "Grid", data: [2, 1, 1, 1, 3, 4] },
            ]}
          />
        </Panel>
        <Panel title="Bar">
          <BarChart
            labels
            categories={["Lisbon", "Madrid", "Paris", "Berlin"]}
            data={[22, 19, 14, 11]}
          />
        </Panel>
      </Row>
      <Row flex gap="small">
        <Panel title="Scatter">
          <ScatterChart
            series={[
              { name: "A", data: [[1, 2], [2, 3.5], [3, 3], [4, 5], [5, 4.2], [6, 6]] },
              { name: "B", data: [[1, 4], [2, 2], [3, 5], [4, 3], [5, 6], [6, 4.5]] },
            ]}
          />
        </Panel>
        <Panel title="Bubble">
          <BubbleChart data={[[1, 3, 10], [2, 5, 30], [3, 2, 60], [4, 6, 20], [5, 4, 90]]} />
        </Panel>
      </Row>
    </Screen>
  );
}
