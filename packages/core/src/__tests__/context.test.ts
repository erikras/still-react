import {
  Component,
  createContext,
  createElement,
  forwardRef,
  memo,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { LateHookError } from "../prewalkContext.js";
import { renderToTree } from "../render.js";

const LabelContext = createContext("default-label");
const ThemeContext = createContext("default-theme");

function textScreen(value: string): ReactElement {
  return createElement("screen", null, createElement("text", null, value));
}

describe("pre-walker context stack", () => {
  it("lets an async child read a wrapping Provider", async () => {
    async function Metric() {
      const label = useContext(LabelContext);
      const data = await Promise.resolve({ value: 21 });
      return createElement("text", null, `${data.value}${label}`);
    }

    const tree = await renderToTree(
      createElement(
        LabelContext.Provider,
        { value: "°C" },
        createElement("screen", null, createElement(Metric)),
      ),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "21°C" }],
    });
  });

  it("uses the default context value when no Provider is present", async () => {
    async function Metric() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement("text", null, label);
    }

    const tree = await renderToTree(
      createElement("screen", null, createElement(Metric)),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "default-label" }],
    });
  });

  it("lets the innermost nested Provider win", async () => {
    async function Metric() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement("text", null, label);
    }

    const tree = await renderToTree(
      createElement(
        LabelContext.Provider,
        { value: "outer" },
        createElement(
          "screen",
          null,
          createElement(
            LabelContext.Provider,
            { value: "inner" },
            createElement(Metric),
          ),
        ),
      ),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "inner" }],
    });
  });

  it("lets a root sync function read context under a Provider", () => {
    function Page() {
      const label = useContext(LabelContext);
      return textScreen(label);
    }

    const tree = renderToTree(
      createElement(LabelContext.Provider, { value: "Still" }, createElement(Page)),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "Still" }],
    });
  });

  it("lets a root sync function call useContext with the default value", () => {
    function Page() {
      const label = useContext(LabelContext);
      return textScreen(label);
    }

    expect(renderToTree(createElement(Page))).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "default-label" }],
    });
  });

  it("keeps sibling async consumers on their own Provider frames", async () => {
    async function ThemeLabel() {
      const theme = useContext(ThemeContext);
      await Promise.resolve();
      return createElement("text", { key: "theme" }, theme);
    }

    async function UnitLabel() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement("text", { key: "unit" }, label);
    }

    const tree = await renderToTree(
      createElement(
        ThemeContext.Provider,
        { value: "dark" },
        createElement(
          "screen",
          null,
          createElement(
            "column",
            null,
            createElement(ThemeLabel),
            createElement(
              LabelContext.Provider,
              { value: "%" },
              createElement(UnitLabel),
            ),
          ),
        ),
      ),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [
        {
          kind: "column",
          children: [
            { kind: "text", text: "dark" },
            { kind: "text", text: "%" },
          ],
        },
      ],
    });
  });

  it("keeps a Provider available across an extra async hop", async () => {
    async function Inner() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement("text", null, label);
    }

    async function Bridge() {
      useContext(LabelContext);
      await Promise.resolve();
      return createElement(Inner);
    }

    const tree = await renderToTree(
      createElement(
        LabelContext.Provider,
        { value: "hop" },
        createElement("screen", null, createElement(Bridge)),
      ),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "hop" }],
    });
  });

  it("lets an async child read a Provider that sync wrappers render", async () => {
    function Provide({ children }: { children?: ReactNode }) {
      return createElement(LabelContext.Provider, { value: "wrapped" }, children);
    }

    function Frame({ children }: { children?: ReactNode }) {
      return createElement(Provide, null, children);
    }

    async function Metric() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement("text", null, label);
    }

    const element = (child: ReactElement) =>
      createElement(Frame, null, createElement("screen", null, child));

    await expect(renderToTree(element(createElement(Metric)))).resolves.toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "wrapped" }],
    });
    await expect(
      renderToTree(
        createElement(
          "screen",
          null,
          createElement(Provide, null, createElement(Metric)),
        ),
      ),
    ).resolves.toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "wrapped" }],
    });
  });

  it("lets an async root return a Provider component", async () => {
    function Provide({ children }: { children?: ReactNode }) {
      return createElement(LabelContext.Provider, { value: "loaded" }, children);
    }

    async function Metric() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement("text", null, label);
    }

    async function Preview() {
      await Promise.resolve();
      return createElement(Provide, null, createElement("screen", null, createElement(Metric)));
    }

    await expect(renderToTree(createElement(Preview))).resolves.toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "loaded" }],
    });
  });

  it("awaits async children that a nested sync component renders", async () => {
    async function Metric() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement("text", null, label);
    }

    function Page() {
      const [title] = useState(() => "title");
      const upper = useMemo(() => title.toUpperCase(), [title]);
      const ref = useRef(upper);
      return createElement(
        "screen",
        null,
        createElement("text", null, ref.current),
        createElement(Metric),
      );
    }

    const tree = await renderToTree(
      createElement(LabelContext.Provider, { value: "nested" }, createElement(Page)),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [
        { kind: "text", text: "TITLE" },
        { kind: "text", text: "nested" },
      ],
    });
  });

  it("renders through Consumer, memo, and forwardRef", async () => {
    async function Metric() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement("text", null, label);
    }

    const Memoized = memo(function Memoized() {
      return createElement(Metric);
    });
    const Forwarded = forwardRef<unknown, { suffix: string }>(function Forwarded(
      { suffix },
      _ref,
    ) {
      return createElement("text", null, `${useContext(LabelContext)}${suffix}`);
    });

    const tree = await renderToTree(
      createElement(
        LabelContext.Provider,
        { value: "seen" },
        createElement(
          "screen",
          null,
          createElement(LabelContext.Consumer, {
            children: (label: string) => createElement("text", null, label),
          }),
          createElement(Memoized),
          createElement(Forwarded, { suffix: "!" }),
        ),
      ),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [
        { kind: "text", text: "seen" },
        { kind: "text", text: "seen" },
        { kind: "text", text: "seen!" },
      ],
    });
  });

  it("renders each sync component once and keeps list keys", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    let renders = 0;

    function Item({ label }: { label: string }) {
      renders += 1;
      return createElement("text", { "data-id": useId() }, label);
    }

    const tree = await renderToTree(
      createElement(
        "screen",
        null,
        createElement("text", null, "list"),
        ["a", "b"].map((label) => createElement(Item, { key: label, label })),
      ),
    );

    expect(tree).toMatchObject({
      kind: "screen",
      children: [
        { kind: "text", text: "list" },
        { kind: "text", text: "a" },
        { kind: "text", text: "b" },
      ],
    });
    expect(renders).toBe(2);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("leaves class components to the reconciler", () => {
    class Label extends Component<{ text: string }> {
      override render() {
        return createElement("text", null, this.props.text);
      }
    }

    expect(
      renderToTree(createElement("screen", null, createElement(Label, { text: "class" }))),
    ).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "class" }],
    });
  });
});

describe("hooks after an await", () => {
  const internals = (
    React as unknown as Record<string, { H: unknown }>
  ).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE!;

  it("names the hook and the component instead of React's null dispatcher", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    async function Dashboard() {
      useContext(LabelContext);
      await Promise.resolve();
      useContext(LabelContext);
      return textScreen("never");
    }

    const error = await (renderToTree(createElement(Dashboard)) as Promise<unknown>).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(LateHookError);
    expect((error as Error).message).toBe(
      "useContext ran after an await in <Dashboard>. Still can only run hooks before an async component's first await: call them all first, for example with Promise.all.",
    );
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("puts the outside dispatcher back after every pass, even with two in flight", async () => {
    const outside = internals.H;
    async function Slow({ label }: { label: string }) {
      const value = useContext(LabelContext);
      await new Promise((resolve) => setTimeout(resolve, 5));
      return textScreen(`${label} ${value}`);
    }
    async function Late() {
      await Promise.resolve();
      useState(0);
      return textScreen("never");
    }

    const slow = renderToTree(createElement(Slow, { label: "slow" }));
    const late = renderToTree(createElement(Late)) as Promise<unknown>;
    const lateError = await late.catch((caught: unknown) => caught);
    const duringSlow = internals.H;
    const tree = await slow;

    expect({
      lateMessage: (lateError as Error).message.split(".")[0],
      guardedWhileSlowRuns: duringSlow !== outside,
      tree,
      restored: internals.H === outside,
    }).toEqual({
      lateMessage: "useState ran after an await in <Late>",
      guardedWhileSlowRuns: true,
      tree: { kind: "screen", children: [{ kind: "text", text: "slow default-label" }] },
      restored: true,
    });
  });
});
