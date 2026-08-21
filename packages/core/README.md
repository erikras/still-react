# @still/core

Target-independent IR, reconciler, host types, and `renderToTree` for Still.

```bash
pnpm add @still/core @still/react
```

These packages are not on the public registry yet: they remain private at `0.0.0`
until Erik publishes them. For now, clone the repository and follow the
[root README](../../README.md).

```tsx
import { renderToTree } from "@still/core";
import { Screen, Text } from "@still/react";

const tree = renderToTree(
  <Screen>
    <Text>Hello from Still</Text>
  </Screen>,
);
```

The core IR contains neither Liquid nor TRMNL Framework classes.
`renderToMarkup` lives in `@still/trmnl`, not this package.

See the [repository README](../../README.md) and
[GitHub repository](https://github.com/erikras/react-trmnl). Licensed under
[MIT](../../LICENSE).
