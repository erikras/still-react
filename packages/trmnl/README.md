# @still/trmnl

Still's first target backend, with `renderToMarkup`, TRMNL Framework HTML
serialization and validation, and archive upload.

```bash
pnpm add @still/react @still/trmnl
```

These packages are not on the public registry yet: they remain private at `0.0.0`
until Erik publishes them. For now, clone the repository and follow the
[root README](../../README.md).

```tsx
import { Screen, Text } from "@still/react";
import { renderToMarkup } from "@still/trmnl";

const html = renderToMarkup(
  <Screen>
    <Text>Hello, TRMNL</Text>
  </Screen>,
);
```

`renderToMarkup` is exported by this target package, not `@still/core`.

See the [repository README](../../README.md) and
[GitHub repository](https://github.com/erikras/react-trmnl). Licensed under
[MIT](../../LICENSE).
