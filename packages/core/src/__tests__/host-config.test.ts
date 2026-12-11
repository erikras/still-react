import { DefaultEventPriority, NoEventPriority } from "react-reconciler/constants.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createInstance,
  createTextInstance,
  updateInstanceProps,
} from "../host/createInstance.js";
import type { HostInstance, RootContainer } from "../host/types.js";
import { hostConfig } from "../reconciler/hostConfig.js";

afterEach(() => {
  hostConfig.setCurrentUpdatePriority(NoEventPriority);
  vi.restoreAllMocks();
});

describe("host instances", () => {
  it("accepts every supported primitive and strips React children from props", () => {
    const instances = [
      "screen",
      "box",
      "row",
      "column",
      "text",
      "image",
      "divider",
    ].map((kind) => createInstance(kind, { id: kind, children: "ignored" }));
    updateInstanceProps(instances[1] as HostInstance, null);

    expect({ instances, rawText: createTextInstance("dashboard") })
      .toMatchInlineSnapshot(`
        {
          "instances": [
            {
              "children": [],
              "kind": "screen",
              "props": {
                "id": "screen",
              },
            },
            {
              "children": [],
              "kind": "box",
              "props": {},
            },
            {
              "children": [],
              "kind": "row",
              "props": {
                "id": "row",
              },
            },
            {
              "children": [],
              "kind": "column",
              "props": {
                "id": "column",
              },
            },
            {
              "children": [],
              "kind": "text",
              "props": {
                "id": "text",
              },
            },
            {
              "children": [],
              "kind": "image",
              "props": {
                "id": "image",
              },
            },
            {
              "children": [],
              "kind": "divider",
              "props": {
                "id": "divider",
              },
            },
          ],
          "rawText": {
            "kind": "raw-text",
            "text": "dashboard",
          },
        }
      `);
  });

  it("rejects unsupported host primitives", () => {
    expect(() => createInstance("meter", {})).toThrowErrorMatchingInlineSnapshot(
      `[Error: Unsupported host primitive <meter>. Supported primitives are <Screen>, <Box>, <Row>, <Column>, <Text>, <Image>, <Divider>, <Chart>, and <ChartSwatch>.]`,
    );
  });
});

describe("hostConfig mutations", () => {
  it("appends, moves, inserts, removes, and clears children", () => {
    const firstParent = createInstance("row", {});
    const secondParent = createInstance("column", {});
    const first = createInstance("text", { id: "first" });
    const second = createInstance("text", { id: "second" });
    const third = createInstance("text", { id: "third" });
    hostConfig.appendInitialChild(firstParent, first);
    hostConfig.appendChild(firstParent, second);
    hostConfig.appendChild(firstParent, third);
    hostConfig.insertBefore(firstParent, third, first);
    hostConfig.insertBefore(firstParent, third, third);
    hostConfig.appendChild(secondParent, first);
    hostConfig.removeChild(firstParent, second);

    const root: RootContainer = { kind: "root", children: [] };
    const screen = createInstance("screen", {});
    const replacement = createInstance("screen", { id: "replacement" });
    hostConfig.appendChildToContainer(root, screen);
    hostConfig.appendChildToContainer(root, replacement);
    hostConfig.insertInContainerBefore(root, replacement, screen);
    hostConfig.removeChildFromContainer(root, screen);

    const text = createTextInstance("before");
    hostConfig.commitTextUpdate(text, "before", "after");
    hostConfig.commitUpdate(secondParent, "column", {}, { updated: true });

    expect({ firstParent, secondParent, root, text }).toMatchInlineSnapshot(`
      {
        "firstParent": {
          "children": [
            {
              "children": [],
              "kind": "text",
              "props": {
                "id": "third",
              },
            },
          ],
          "kind": "row",
          "props": {},
        },
        "root": {
          "children": [
            {
              "children": [],
              "kind": "screen",
              "props": {
                "id": "replacement",
              },
            },
          ],
          "kind": "root",
        },
        "secondParent": {
          "children": [
            {
              "children": [],
              "kind": "text",
              "props": {
                "id": "first",
              },
            },
          ],
          "kind": "column",
          "props": {
            "updated": true,
          },
        },
        "text": {
          "kind": "raw-text",
          "text": "after",
        },
      }
    `);

    hostConfig.resetTextContent(secondParent);
    hostConfig.clearContainer(root);
    expect({ secondParent, root }).toMatchInlineSnapshot(`
      {
        "root": {
          "children": [],
          "kind": "root",
        },
        "secondParent": {
          "children": [],
          "kind": "column",
          "props": {
            "updated": true,
          },
        },
      }
    `);
  });

  it("guards parent-child invariants and raw text at the root", () => {
    const parent = createInstance("row", {});
    const otherParent = createInstance("column", {});
    const child = createInstance("text", {});
    const before = createInstance("text", {});
    const rawText = createTextInstance("unwrapped");

    expect([
      captureMessage(() => hostConfig.insertBefore(parent, child, before)),
      captureMessage(() => hostConfig.removeChild(parent, child)),
      captureMessage(() => hostConfig.appendChildToContainer(root(), rawText)),
      captureMessage(() =>
        hostConfig.insertInContainerBefore(root(), child, rawText),
      ),
      captureMessage(() => hostConfig.removeChildFromContainer(root(), rawText)),
    ]).toMatchInlineSnapshot(`
      [
        "Cannot insert before a child that is not attached to its parent.",
        "Cannot remove a child that is not attached to its parent.",
        "Raw text must be wrapped in <Text>.",
        "Raw text must be wrapped in <Text>.",
        "Raw text must be wrapped in <Text>.",
      ]
    `);

    hostConfig.appendChild(parent, before);
    parent.children = [];
    expect(() => hostConfig.insertBefore(parent, child, before))
      .toThrowErrorMatchingInlineSnapshot(
        `[Error: Cannot insert before a child that is not attached to its parent.]`,
      );

    const orphanedForRemove = createInstance("text", {});
    hostConfig.appendChild(parent, orphanedForRemove);
    parent.children = [];
    expect(() => hostConfig.removeChild(parent, orphanedForRemove))
      .toThrowErrorMatchingInlineSnapshot(
        `[Error: Cannot remove a child that is not attached to its parent.]`,
      );

    const orphanedForDetach = createInstance("text", {});
    hostConfig.appendChild(parent, orphanedForDetach);
    parent.children = [];
    expect(() => hostConfig.appendChild(otherParent, orphanedForDetach))
      .toThrowErrorMatchingInlineSnapshot(
        `[Error: Host tree parent and child references are inconsistent.]`,
      );
  });

  it("exposes the reconciler's synchronous host callbacks", () => {
    const context = hostConfig.getRootHostContext();
    const publicInstance = createInstance("box", {});
    hostConfig.setCurrentUpdatePriority(0);
    const defaultPriority = hostConfig.resolveUpdatePriority();
    hostConfig.setCurrentUpdatePriority(7);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    hostConfig.bindToConsole("error", ["still"])("message");

    hostConfig.hideInstance();
    hostConfig.hideTextInstance();
    hostConfig.unhideInstance();
    hostConfig.unhideTextInstance();
    hostConfig.detachDeletedInstance();
    hostConfig.resetAfterCommit();
    hostConfig.preparePortalMount();
    hostConfig.startSuspendingCommit();
    hostConfig.suspendInstance();
    hostConfig.resetFormInstance();

    expect({
      finalizeInitialChildren: hostConfig.finalizeInitialChildren(),
      shouldSetTextContent: hostConfig.shouldSetTextContent(),
      childContextIsRoot: hostConfig.getChildHostContext(context) === context,
      publicInstanceIsInput: hostConfig.getPublicInstance(publicInstance) === publicInstance,
      instanceFromNode: hostConfig.getInstanceFromNode(),
      prepareForCommit: hostConfig.prepareForCommit(),
      defaultPriority,
      currentPriority: hostConfig.getCurrentUpdatePriority(),
      currentEventPriority: hostConfig.getCurrentEventPriority(),
      expectedDefaultPriority: DefaultEventPriority,
      eagerTransition: hostConfig.shouldAttemptEagerTransition(),
      maySuspendCommit: hostConfig.maySuspendCommit(),
      preloadInstance: hostConfig.preloadInstance(),
      waitForCommit: hostConfig.waitForCommitToBeReady(),
      consoleCalls: error.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "childContextIsRoot": true,
        "consoleCalls": [
          [
            "still",
            "message",
          ],
        ],
        "currentEventPriority": 32,
        "currentPriority": 7,
        "defaultPriority": 32,
        "eagerTransition": false,
        "expectedDefaultPriority": 32,
        "finalizeInitialChildren": false,
        "instanceFromNode": null,
        "maySuspendCommit": false,
        "preloadInstance": true,
        "prepareForCommit": null,
        "publicInstanceIsInput": true,
        "shouldSetTextContent": false,
        "waitForCommit": null,
      }
    `);
  });
});

function root(): RootContainer {
  return { kind: "root", children: [] };
}

function captureMessage(callback: () => void): string {
  try {
    callback();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error("Expected callback to throw.");
}
