import { createContext } from "react";
import { DefaultEventPriority, NoEventPriority } from "react-reconciler/constants.js";
import { createInstance, createTextInstance } from "../host/createInstance.js";
import type {
  HostChild,
  HostInstance,
  RawTextInstance,
  RootContainer,
} from "../host/types.js";

let currentUpdatePriority = NoEventPriority;

function appendChild(parent: HostInstance, child: HostChild): void {
  append(parent.children, child);
}

function appendChildToContainer(parent: RootContainer, child: HostChild): void {
  append(parent.children, requireHostInstance(child));
}

function append<T>(children: T[], child: T): void {
  const currentIndex = children.indexOf(child);
  if (currentIndex >= 0) {
    children.splice(currentIndex, 1);
  }
  children.push(child);
}

function insertBefore(
  parent: HostInstance,
  child: HostChild,
  beforeChild: HostChild,
): void {
  insert(parent.children, child, beforeChild);
}

function insertInContainerBefore(
  parent: RootContainer,
  child: HostChild,
  beforeChild: HostChild,
): void {
  insert(
    parent.children,
    requireHostInstance(child),
    requireHostInstance(beforeChild),
  );
}

function insert<T>(children: T[], child: T, beforeChild: T): void {
  const currentIndex = children.indexOf(child);
  if (currentIndex >= 0) {
    children.splice(currentIndex, 1);
  }

  const beforeIndex = children.indexOf(beforeChild);
  if (beforeIndex < 0) {
    throw new Error("Cannot insert before a child that is not attached to its parent.");
  }
  children.splice(beforeIndex, 0, child);
}

function removeChild(parent: HostInstance, child: HostChild): void {
  remove(parent.children, child);
}

function removeChildFromContainer(parent: RootContainer, child: HostChild): void {
  remove(parent.children, requireHostInstance(child));
}

function remove<T>(children: T[], child: T): void {
  const index = children.indexOf(child);
  if (index < 0) {
    throw new Error("Cannot remove a child that is not attached to its parent.");
  }
  children.splice(index, 1);
}

function requireHostInstance(child: HostChild): HostInstance {
  if (child.kind === "raw-text") {
    throw new Error("Raw text must be wrapped in <Text>.");
  }
  return child;
}

const hostTransitionContext = createContext<null>(null);
const rootHostContext = {};

/**
 * Mutation-mode host config for the pinned react-reconciler 0.31 runtime.
 * M0 mounts one static frame, but the elementary mutation operations are kept
 * correct so React genuinely owns construction of the in-memory host tree.
 */
export const hostConfig = {
  rendererVersion: "0.0.0",
  rendererPackageName: "@react-trmnl/core",
  extraDevToolsConfig: null,

  supportsMutation: true,
  supportsPersistence: false,
  supportsHydration: false,
  supportsMicrotasks: true,
  supportsTestSelectors: false,
  supportsResources: false,
  supportsSingletons: false,
  isPrimaryRenderer: true,
  warnsIfNotActing: false,

  createInstance,
  createTextInstance,
  appendInitialChild: appendChild,
  appendChild,
  appendChildToContainer,
  insertBefore,
  insertInContainerBefore,
  removeChild,
  removeChildFromContainer,
  clearContainer(container: RootContainer) {
    container.children = [];
  },
  resetTextContent(instance: HostInstance) {
    instance.children = [];
  },
  commitTextUpdate(instance: RawTextInstance, _oldText: string, newText: string) {
    instance.text = newText;
  },
  commitUpdate() {},
  hideInstance() {},
  hideTextInstance() {},
  unhideInstance() {},
  unhideTextInstance() {},
  detachDeletedInstance() {},

  finalizeInitialChildren() {
    return false;
  },
  shouldSetTextContent() {
    return false;
  },
  getRootHostContext() {
    return rootHostContext;
  },
  getChildHostContext(parentHostContext: object) {
    return parentHostContext;
  },
  getPublicInstance(instance: HostChild) {
    return instance;
  },
  getInstanceFromNode() {
    return null;
  },
  prepareForCommit() {
    return null;
  },
  resetAfterCommit() {},
  preparePortalMount() {},

  scheduleTimeout: setTimeout,
  cancelTimeout: clearTimeout,
  noTimeout: -1,
  scheduleMicrotask: queueMicrotask,

  setCurrentUpdatePriority(priority: number) {
    currentUpdatePriority = priority;
  },
  getCurrentUpdatePriority() {
    return currentUpdatePriority;
  },
  resolveUpdatePriority() {
    return currentUpdatePriority || DefaultEventPriority;
  },
  getCurrentEventPriority() {
    return DefaultEventPriority;
  },
  shouldAttemptEagerTransition() {
    return false;
  },

  maySuspendCommit() {
    return false;
  },
  preloadInstance() {
    return true;
  },
  startSuspendingCommit() {},
  suspendInstance() {},
  waitForCommitToBeReady() {
    return null;
  },
  NotPendingTransition: null,
  HostTransitionContext: hostTransitionContext,
  resetFormInstance() {},
  bindToConsole(method: "error" | "warn", args: unknown[]) {
    return console[method].bind(console, ...args);
  },
} as const;
