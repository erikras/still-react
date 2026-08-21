export const projectStatus = {
  updated: "21 Aug 2026",
  now: "Rewrote the roadmap and put this status screen on the device.",
  next: "Async server-component fetches on each render, then the same markup upload.",
  later: "Liquid vars only if a plugin needs TRMNL-side merge. Default is finished HTML.",
  shipped: [
    "JSX to Framework HTML, no PNG or SVG",
    "dev uploads compiled Liquid to the plugin",
    "Physical OG shows this markup",
    "100% unit coverage",
  ],
} as const;
