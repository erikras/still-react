import {
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import type { ScreenNode } from "./host/types.js";
import {
  isProviderElement,
  runWithContextStack,
  snapshotContextStack,
  withContextDispatcher,
  withProviderFrame,
} from "./prewalkContext.js";
import { renderWithReconciler } from "./reconciler/renderer.js";

type AsyncFunctionComponent = (props: unknown) => Promise<ReactNode>;
type AsyncElement = ReactElement<unknown, AsyncFunctionComponent>;
type ElementWithChildren = ReactElement<{ children?: ReactNode }>;
type MaybePromise<T> = T | Promise<T>;

export function renderToTree(
  element: ReactElement,
): ScreenNode | Promise<ScreenNode> {
  const resolved = resolveRoot(element);

  return isPromise(resolved)
    ? resolved.then((node) => renderWithReconciler(asElement(node)))
    : renderWithReconciler(asElement(resolved));
}

function asElement(node: ReactNode): ReactElement {
  if (!isValidElement(node)) {
    throw new Error("A render must contain exactly one top-level <Screen>.");
  }
  return node;
}

function resolveRoot(element: ReactElement): MaybePromise<ReactNode> {
  if (!isAsyncElement(element as ElementWithChildren) && typeof element.type === "function") {
    return resolveAsyncElements(
      withContextDispatcher(() =>
        (element.type as (props: unknown) => ReactNode)(element.props),
      ),
    );
  }
  return resolveAsyncElements(element);
}

function resolveAsyncElements(node: ReactNode): MaybePromise<ReactNode> {
  if (Array.isArray(node)) {
    return resolveAsyncChildren(node);
  }

  if (!isValidElement<{ children?: ReactNode }>(node)) {
    return node;
  }

  if (isAsyncElement(node)) {
    const stack = snapshotContextStack();
    return withContextDispatcher(() => node.type(node.props)).then((resolved) =>
      runWithContextStack(stack, () => resolveAsyncElements(resolved)),
    );
  }

  if (isProviderElement(node)) {
    return withProviderFrame(node, () => resolveElementChildren(node));
  }

  return resolveElementChildren(node);
}

function resolveElementChildren(
  node: ReactElement<{ children?: ReactNode }>,
): MaybePromise<ReactNode> {
  const children = node.props.children;
  const resolvedChildren = resolveAsyncElements(children);

  if (isPromise(resolvedChildren)) {
    return resolvedChildren.then((result) =>
      Array.isArray(result)
        ? cloneElement(node, undefined, ...result)
        : cloneElement(node, undefined, result),
    );
  }

  return node;
}

function resolveAsyncChildren(children: ReactNode[]): MaybePromise<ReactNode[]> {
  const resolved = children.map(resolveAsyncElements);

  if (resolved.some(isPromise)) {
    return Promise.all(resolved);
  }

  return children;
}

function isAsyncElement(
  element: ElementWithChildren,
): element is ElementWithChildren & AsyncElement {
  return (
    typeof element.type === "function" &&
    element.type.constructor.name === "AsyncFunction"
  );
}

function isPromise<T>(value: MaybePromise<T>): value is Promise<T> {
  return value instanceof Promise;
}
