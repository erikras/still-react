import { defineConfig } from "@still-react/cli";

export default defineConfig({
  entry: "docs/starter-dashboard/Dashboard.tsx",
  layouts: {
    "half-horizontal": "docs/starter-dashboard/HalfHorizontal.tsx",
    "half-vertical": "docs/starter-dashboard/HalfVertical.tsx",
    quadrant: "docs/starter-dashboard/Quadrant.tsx",
  },
});
