import type { StillLayoutName } from "./config.js";

export type BitDepth = 1 | 2;

export interface PreviewLayout {
  name: StillLayoutName;
  label: string;
  shortLabel: string;
  /** The plugin's own share of an 800x480 screen, before Framework gutters. */
  width: number;
  height: number;
  view: string;
  /** Mashup that holds this view; undefined for the full view. */
  mashup?: string;
  /** Views in the mashup; the plugin fills the first one. */
  slots: number;
}

export const PREVIEW_LAYOUTS: readonly PreviewLayout[] = [
  {
    name: "full",
    label: "Full",
    shortLabel: "Full",
    width: 800,
    height: 480,
    view: "view--full",
    slots: 1,
  },
  {
    name: "half-horizontal",
    label: "Half horizontal",
    shortLabel: "Half H",
    width: 800,
    height: 240,
    view: "view--half_horizontal",
    mashup: "mashup--1Tx1B",
    slots: 2,
  },
  {
    name: "half-vertical",
    label: "Half vertical",
    shortLabel: "Half V",
    width: 400,
    height: 480,
    view: "view--half_vertical",
    mashup: "mashup--1Lx1R",
    slots: 2,
  },
  {
    name: "quadrant",
    label: "Quadrant",
    shortLabel: "Quadrant",
    width: 400,
    height: 240,
    view: "view--quadrant",
    mashup: "mashup--2x2",
    slots: 4,
  },
];

export function previewLayout(name: StillLayoutName): PreviewLayout {
  return PREVIEW_LAYOUTS.find((layout) => layout.name === name) as PreviewLayout;
}

/**
 * Device classes for a TRMNL OG at 800x480. The Framework docs list
 * screen--og for the 1-bit panel and screen--ogv2 for 2-bit firmware.
 */
export function screenClassName(depth: BitDepth): string {
  return depth === 2
    ? "screen screen--ogv2 screen--md screen--2bit"
    : "screen screen--og screen--md screen--1bit";
}

/**
 * Wraps renderToMarkup output the way TRMNL wraps a plugin: Screen, then a
 * mashup for anything smaller than full, then the view. Other mashup slots
 * belong to other plugins on a real device and stay empty here.
 */
export function wrapLayoutMarkup(markup: string, layoutName: StillLayoutName): string {
  const layout = previewLayout(layoutName);
  const view = `<div class="view ${layout.view}">\n${markup.trim()}\n</div>`;
  if (layout.mashup === undefined) {
    return view;
  }
  const emptySlots = Array.from(
    { length: layout.slots - 1 },
    () => `<div class="view ${layout.view} still-slot" aria-hidden="true"></div>`,
  );
  return [`<div class="mashup ${layout.mashup}">`, view, ...emptySlots, "</div>"].join(
    "\n",
  );
}
