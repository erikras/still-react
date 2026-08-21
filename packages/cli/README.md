# @still/cli

The `still` executable for previewing, developing, building, validating, and
diagnosing Still applications.

```bash
pnpm add --save-dev @still/cli
```

These packages are not on the public registry yet: they remain private at `0.0.0`
until Erik publishes them. For now, clone the repository and follow the
[root README](../../README.md).

```bash
pnpm exec still preview src/Dashboard.tsx
pnpm exec still dev src/Dashboard.tsx --output plugin/src/full.liquid
pnpm exec still build --output dist
pnpm exec still validate
pnpm exec still doctor
```

`preview` prints or writes TRMNL Framework HTML or Liquid, never uploads, and
needs no API key, device, or `trmnlp`. `dev` watches JSX, writes plugin Liquid,
and can upload an archive. `build` writes an immutable artifact directory and
manifest, `validate` checks config and layouts without writing or uploading, and
`doctor` checks the local environment without uploading.

`defineConfig` and `StillConfig` also live in this package:

```ts
import { defineConfig, type StillConfig } from "@still/cli";

const config: StillConfig = defineConfig({ entry: "src/Dashboard.tsx" });
export default config;
```

See the [repository README](../../README.md) and
[GitHub repository](https://github.com/erikras/react-trmnl). Licensed under
[MIT](../../LICENSE).
