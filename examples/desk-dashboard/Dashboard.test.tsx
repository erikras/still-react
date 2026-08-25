import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToTree, type HostNode } from "@still-react/core";
import { renderToMarkup } from "@still-react/trmnl";
import Dashboard from "./Dashboard.js";
import { mockDeskDashboardData } from "./data.js";

describe("desk dashboard example", () => {
  it("renders the calendar, pull requests, and family fixture data", async () => {
    const tree = await renderToTree(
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

  it("compiles the dashboard to Framework HTML", async () => {
    const markup = await renderToMarkup(
      createElement(Dashboard, {
        data: mockDeskDashboardData,
        now: new Date("2026-08-20T10:45:00"),
      }),
    );

    expect(markup).toMatch(/^<div class="layout layout--col/u);
    expect(markup).toContain(">PULL REQUESTS</span>");
    expect(markup).toContain("flex--between");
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
