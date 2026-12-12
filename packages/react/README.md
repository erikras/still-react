# @still-react/react

React is Still's frontend, providing `Screen`, `Box`, `Row`, `Column`, `Text`,
`Image`, and `Divider` host components, and charts: `LineChart`, `AreaChart`,
`ColumnChart`, `BarChart`, `PieChart`, `ScatterChart`, `BubbleChart`,
`GaugeChart`, `RadarChart`, `WaterfallChart`, `Chart`, and `ChartSwatch`; see
the [charts guide](https://github.com/erikras/react-trmnl/blob/main/docs/charts.md).

```bash
pnpm add react @still-react/react
```

```tsx
import { Column, Screen, Text } from "@still-react/react";

export function Dashboard() {
  return (
    <Screen>
      <Column gap="small">
        <Text size="large">System ready</Text>
      </Column>
    </Screen>
  );
}
```

See the [GitHub repository](https://github.com/erikras/react-trmnl). Licensed under MIT.
