import { createContext } from "react";
import { DefaultEventPriority, NoEventPriority } from "react-reconciler/constants.js";
import {
  createInstance,
  createTextInstance,
  updateInstanceProps,
} from "../host/createInstance.js";
import type {
  HostChild,
  HostInstance,
  RawTextInstance,
  RootContainer,
} from "../host/types.js";

let currentUpdatePriority = NoEventPriority;
type HostParent = HostInstance | RootContainer;
const parents = new WeakMap<HostChild, HostParent>();

function appendChild(parent: HostInstance, child: HostChild): void {
  append(parent, parent.children, child);
}

function appendChildToContainer(parent: RootContainer, child: HostChild): void {
  append(parent, parent.children, requireHostInstance(child));
}

function append<T extends HostChild>(
  parent: HostParent,
  children: T[],
  child: T,
): void {
  detach(child);
  children.push(child);
  parents.set(child, parent);
}

function insertBefore(
  parent: HostInstance,
  child: HostChild,
  beforeChild: HostChild,
): void {
  insert(parent, parent.children, child, beforeChild);
}

function insertInContainerBefore(
  parent: RootContainer,
  child: HostChild,
  beforeChild: HostChild,
): void {
  insert(
    parent,
    parent.children,
    requireHostInstance(child),
    requireHostInstance(beforeChild),
  );
}

function insert<T extends HostChild>(
  parent: HostParent,
  children: T[],
  child: T,
  beforeChild: T,
): void {
  if (child === beforeChild) {
    return;
  }

  if (parents.get(beforeChild) !== parent) {
    throw new Error("Cannot insert before a child that is not attached to its parent.");
  }

  detach(child);
  const beforeIndex = children.indexOf(beforeChild);
  if (beforeIndex < 0) {
    throw new Error("Cannot insert before a child that is not attached to its parent.");
  }
  children.splice(beforeIndex, 0, child);
  parents.set(child, parent);
}

function removeChild(parent: HostInstance, child: HostChild): void {
  remove(parent, parent.children, child);
}

function removeChildFromContainer(parent: RootContainer, child: HostChild): void {
  remove(parent, parent.children, requireHostInstance(child));
}

function remove<T extends HostChild>(
  parent: HostParent,
  children: T[],
  child: T,
): void {
  if (parents.get(child) !== parent) {
    throw new Error("Cannot remove a child that is not attached to its parent.");
  }

  const index = children.indexOf(child);
  if (index < 0) {
    throw new Error("Cannot remove a child that is not attached to its parent.");
  }
  children.splice(index, 1);
  parents.delete(child);
}

function detach(child: HostChild): void {
  const parent = parents.get(child);
  if (parent === undefined) {
    return;
  }

  const children: HostChild[] = parent.children;
  const index = children.indexOf(child);
  if (index < 0) {
    throw new Error("Host tree parent and child references are inconsistent.");
  }
  children.splice(index, 1);
  parents.delete(child);
}

function clearChildren(parent: HostParent): void {
  for (const child of parent.children) {
    parents.delete(child);
  }
  parent.children = [];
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
 * The elementary mutation operations keep React in control of construction
 * and updates to the in-memory host tree.
 */
export const hostConfig = {
  rendererVersion: "0.1.0",
  rendererPackageName: "@still-react/core",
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
    clearChildren(container);
  },
  resetTextContent(instance: HostInstance) {
    clearChildren(instance);
  },
  commitTextUpdate(instance: RawTextInstance, _oldText: string, newText: string) {
    instance.text = newText;
  },
  commitUpdate(
    instance: HostInstance,
    _type: string,
    _oldProps: unknown,
    newProps: unknown,
  ) {
    updateInstanceProps(instance, newProps);
  },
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
