import { Fragment, createElement, type ReactNode } from "react";
import { renderToTree } from "@still-react/core";
import { describe, expect, it } from "vitest";
import { renderToMarkup } from "../render.js";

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
      "<div class=\"layout layout--col layout--stretch-cross layout--justify-start gap--none\">
        <span class=\"text--base\">ok</span>
      </div>"
    `);
    expect(markup.match(/class="layout(?: |")/gu)).toHaveLength(1);
    expect(/^[\x00-\x7f]*$/u.test(markup)).toBe(true);
  });
});

describe("nested async rendering", () => {
  it("resolves an async child inside Screen and Column", async () => {
    async function NestedMetric() {
      const data = await Promise.resolve({ text: "nested" });
      return createElement("text", null, data.text);
    }

    const element = createElement(
      "screen",
      null,
      createElement("column", null, createElement(NestedMetric)),
    );
    const tree = await renderToTree(element);
    const markup = await renderToMarkup(element);

    expect(tree).toEqual({
      kind: "screen",
      children: [
        {
          kind: "column",
          children: [{ kind: "text", text: "nested" }],
        },
      ],
    });
    expect(markup).toMatchInlineSnapshot(`
      "<div class=\"layout layout--col layout--stretch-cross layout--justify-start gap--none\">
        <span class=\"text--base\">nested</span>
      </div>"
    `);
    expect(markup.match(/class="layout(?: |")/gu)).toHaveLength(1);
    expect(/^[\x00-\x7f]*$/u.test(markup)).toBe(true);
  });

  it("resolves async siblings without changing their order", async () => {
    async function Metric({ text }: { text: string }) {
      await Promise.resolve();
      return createElement("text", { key: text }, text);
    }

    const element = createElement(
      "screen",
      null,
      createElement(
        "column",
        null,
        createElement(Metric, { key: "first", text: "first" }),
        createElement(Metric, { key: "second", text: "second" }),
      ),
    );
    const tree = await renderToTree(element);
    const markup = await renderToMarkup(element);

    expect(tree).toEqual({
      kind: "screen",
      children: [
        {
          kind: "column",
          children: [
            { kind: "text", text: "first" },
            { kind: "text", text: "second" },
          ],
        },
      ],
    });
    expect(markup).toMatchInlineSnapshot(`
      "<div class=\"layout layout--col layout--stretch-cross layout--justify-start gap--none\">
        <span class=\"text--base\">first</span>
        <span class=\"text--base\">second</span>
      </div>"
    `);
    expect(markup.match(/class="layout(?: |")/gu)).toHaveLength(1);
    expect(/^[\x00-\x7f]*$/u.test(markup)).toBe(true);
  });

  it("walks mixed arrays and Fragments through consecutive async components", async () => {
    function Wrapper({ children }: { children?: ReactNode }) {
      return children;
    }

    async function AsyncLeaf() {
      await Promise.resolve();
      return createElement("text", null, "after");
    }

    async function AsyncBridge() {
      await Promise.resolve();
      return createElement(AsyncLeaf);
    }

    const element = createElement(
      "screen",
      null,
      createElement("column", null, [
        createElement("text", { key: "before" }, "before"),
        createElement(
          Wrapper,
          { key: "async" },
          createElement(Fragment, null, createElement(AsyncBridge)),
        ),
      ]),
    );

    expect(await renderToTree(element)).toEqual({
      kind: "screen",
      children: [
        {
          kind: "column",
          children: [
            { kind: "text", text: "before" },
            { kind: "text", text: "after" },
          ],
        },
      ],
    });
  });
  it("invokes a sync Dashboard so nested async children can fetch", async () => {
    async function NestedMetric() {
      const data = await Promise.resolve({ text: "nested" });
      return createElement("text", null, data.text);
    }

    function Dashboard() {
      return createElement(
        "screen",
        null,
        createElement("column", null, createElement(NestedMetric)),
      );
    }

    const tree = await renderToTree(createElement(Dashboard));
    const markup = await renderToMarkup(createElement(Dashboard));

    expect(tree).toEqual({
      kind: "screen",
      children: [
        {
          kind: "column",
          children: [{ kind: "text", text: "nested" }],
        },
      ],
    });
    expect(markup).toContain("nested");
    expect(markup.match(/class="layout(?: |")/gu)).toHaveLength(1);
    expect(/^[\x00-\x7f]*$/u.test(markup)).toBe(true);
  });
});
