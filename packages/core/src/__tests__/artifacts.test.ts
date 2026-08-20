import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToArtifacts } from "../render.js";

describe("renderToArtifacts", () => {
  it("creates consistent diagnostics and output from one component render", async () => {
    let renderCount = 0;
    function Dashboard() {
      renderCount += 1;
      return createElement(
        "screen",
        null,
        createElement("text", null, `render ${renderCount}`),
      );
    }

    const artifacts = await renderToArtifacts(createElement(Dashboard));

    expect(renderCount).toBe(1);
    expect(artifacts.tree.children[0]).toMatchObject({ text: "render 1" });
    expect(artifacts.svg).toContain("render 1");
    expect(artifacts.svg).not.toContain('id="debug-bounds"');
    expect(artifacts.debugSvg).toContain('id="debug-bounds"');
    expect(artifacts.png.subarray(1, 4).toString("ascii")).toBe("PNG");
  });
});
