import { createElement } from "react";
import { describe, expect, it } from "vitest";
import {
  renderToLayout,
  renderToTree,
  type HostNode,
  type LaidOutHostNode,
} from "@react-trmnl/core";
import Dashboard from "./Dashboard.js";
import { mockDeskDashboardData } from "./data.js";

describe("desk dashboard example", () => {
  it("renders the calendar, pull requests, and family fixture data", () => {
    const tree = renderToTree(
      createElement(Dashboard, {
        data: mockDeskDashboardData,
        now: new Date("2026-08-20T10:45:00"),
      }),
    );
    const text = collectText(tree).join("\n");

    expect(text).toContain("THU 20 AUG");
    expect(text).toContain("Design critique");
    expect(text).toContain("PULL REQUESTS");
    expect(text).toContain("Tighten dashboard cache headers");
    expect(text).toContain("FAMILY");
    expect(text).toContain("Fajitas + guacamole");
    expect(text).toContain("UPDATED 10:45");
  });

  it("keeps every primitive inside the 800x480 display", () => {
    const layout = renderToLayout(
      createElement(Dashboard, {
        data: mockDeskDashboardData,
        now: new Date("2026-08-20T10:45:00"),
      }),
    );

    visit(layout, (node) => {
      expect(node.layout.x).toBeGreaterThanOrEqual(0);
      expect(node.layout.y).toBeGreaterThanOrEqual(0);
      expect(node.layout.x + node.layout.width).toBeLessThanOrEqual(800);
      expect(node.layout.y + node.layout.height).toBeLessThanOrEqual(480);
    });
  });
});

function collectText(node: HostNode): string[] {
  if (node.kind === "text") {
    return [node.text];
  }
  if (node.kind === "image" || node.kind === "divider") {
    return [];
  }
  return node.children.flatMap(collectText);
}

function visit(
  node: LaidOutHostNode,
  callback: (node: LaidOutHostNode) => void,
): void {
  callback(node);
  if (
    node.kind === "text" ||
    node.kind === "image" ||
    node.kind === "divider"
  ) {
    return;
  }
  node.children.forEach((child) => visit(child, callback));
}
