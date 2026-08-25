import { defineConfig } from "@still-react/cli";

export default defineConfig({
  entry: "examples/starter-dashboard/Dashboard.tsx",
  layouts: {
    "half-horizontal": "examples/starter-dashboard/HalfHorizontal.tsx",
    "half-vertical": "examples/starter-dashboard/HalfVertical.tsx",
    quadrant: "examples/starter-dashboard/Quadrant.tsx",
  },
});
