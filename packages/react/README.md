# @still-react/react

React is Still's frontend, providing `Screen`, `Box`, `Row`, `Column`, `Text`,
`Image`, and `Divider` host components.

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
