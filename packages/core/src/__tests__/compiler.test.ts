import { createElement, type ReactElement } from "react";
import * as compilerRuntime from "react/compiler-runtime";
import { describe, expect, it } from "vitest";
import { renderToTree } from "../render.js";

const SENTINEL = Symbol.for("react.memo_cache_sentinel");
/** The compiler's cache hook; @types/react does not declare it. */
const _c = (compilerRuntime as unknown as { c: (size: number) => unknown[] }).c;

/** What the React Compiler emits for a component with a value that never changes. */
function Label(): ReactElement {
  const $ = _c(1);
  let t0: ReactElement;
  if ($[0] === SENTINEL) {
    t0 = createElement("text", null, "compiled");
    $[0] = t0;
  } else {
    t0 = $[0] as ReactElement;
  }
  return t0;
}

/** And for one whose output depends on a prop that may be undefined. */
function Greeting({ name }: { name?: string }): ReactElement {
  const $ = _c(2);
  let t0: ReactElement;
  if ($[0] !== name) {
    t0 = createElement("text", null, name ?? "nobody");
    $[0] = name;
    $[1] = t0;
  } else {
    t0 = $[1] as ReactElement;
  }
  return t0;
}

describe("React Compiler output", () => {
  it("gets a cache of React's sentinel, so empty slots read as empty", () => {
    const tree = renderToTree(
      createElement("screen", null, createElement(Label), createElement(Greeting)),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [
        { kind: "text", text: "compiled" },
        { kind: "text", text: "nobody" },
      ],
    });
  });
});
