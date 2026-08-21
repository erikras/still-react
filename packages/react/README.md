# @still/react

React is Still's frontend, providing `Screen`, `Box`, `Row`, `Column`, `Text`,
`Image`, and `Divider` host components.

```bash
pnpm add react @still/react
```

These packages are not on the public registry yet: they remain private at `0.0.0`
until Erik publishes them. For now, clone the repository and follow the
[root README](../../README.md).

```tsx
import { Column, Screen, Text } from "@still/react";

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

See the [repository README](../../README.md) and
[GitHub repository](https://github.com/erikras/react-trmnl). Licensed under
[MIT](../../LICENSE).
