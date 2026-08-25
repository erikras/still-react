# @still-react/trmnl

Still's first target backend, with `renderToMarkup`, TRMNL Framework HTML
serialization and validation, and archive upload.

```bash
pnpm add @still-react/react @still-react/trmnl
```

```tsx
import { Screen, Text } from "@still-react/react";
import { renderToMarkup } from "@still-react/trmnl";

const html = renderToMarkup(
  <Screen>
    <Text>Hello, TRMNL</Text>
  </Screen>,
);
```

`renderToMarkup` is exported by this target package, not `@still-react/core`.

See the [GitHub repository](https://github.com/erikras/react-trmnl). Licensed under MIT.
