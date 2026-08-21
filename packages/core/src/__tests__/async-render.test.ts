import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToMarkup, renderToTree } from "../render.js";

describe("async root rendering", () => {
  it("awaits an async Dashboard before emitting Framework HTML", async () => {
    async function Dashboard() {
      const data = await Promise.resolve({ title: "ok" });
      return createElement(
        "screen",
        null,
        createElement("text", null, data.title),
      );
    }

    const tree = await renderToTree(createElement(Dashboard));
    const markup = await renderToMarkup(createElement(Dashboard));

    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "ok" }],
    });
    expect(markup).toMatchInlineSnapshot(`
      "<div class=\"layout layout--col\">
        <span class=\"text--base\">ok</span>
      </div>"
    `);
    expect(markup.match(/class="layout(?: |")/gu)).toHaveLength(1);
    expect(/^[\x00-\x7f]*$/u.test(markup)).toBe(true);
  });
});
