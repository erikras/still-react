export const projectStatus = {
  updated: "21 Aug 2026",
  now: "Async server-component fetches on each render. 20-minute loop is back on.",
  next: "Let renderToMarkup await async Dashboard trees, then the same markup upload.",
  later: "Liquid vars only if a plugin needs TRMNL-side merge. Default is finished HTML.",
  shipped: [
    "JSX to Framework HTML, no PNG or SVG",
    "dev uploads compiled Liquid to the plugin",
    "Physical OG shows this markup",
    "100% unit coverage",
  ],
} as const;
