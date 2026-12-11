import { Chart, Row, Screen, WaterfallChart } from "@still-react/react";
import { Panel } from "./Gallery1.js";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];

export default function Gallery3() {
  return (
    <Screen background="white" padding={8} gap="small" title="Charts" subtitle="Waterfall, ranges, box plot">
      <Row flex gap="small">
        <Panel title="Waterfall">
          <WaterfallChart
            data={[
              { name: "Start", y: 120 },
              { name: "Sales", y: 60 },
              { name: "Refunds", y: -25 },
              { name: "Fees", y: -15 },
              { name: "End", isSum: true },
            ]}
          />
        </Panel>
        <Panel title="Temperature range">
          <Chart type="arearange" categories={days} data={[[9, 18], [11, 21], [12, 24], [10, 19], [8, 16]]} />
        </Panel>
      </Row>
      <Row flex gap="small">
        <Panel title="Column range">
          <Chart type="columnrange" categories={days} data={[[9, 18], [11, 21], [12, 24], [10, 19], [8, 16]]} />
        </Panel>
        <Panel title="Box plot">
          <Chart
            type="boxplot"
            categories={["A", "B", "C", "D"]}
            data={[[2, 4, 5, 7, 9], [1, 3, 4, 6, 8], [3, 5, 6, 8, 10], [2, 3, 5, 6, 7]]}
          />
        </Panel>
      </Row>
    </Screen>
  );
}
