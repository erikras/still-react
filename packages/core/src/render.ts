import {
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import type { ScreenNode } from "./host/types.js";
import { serializeMarkup } from "./markup/serialize.js";
import { renderWithReconciler } from "./reconciler/renderer.js";

type AsyncFunctionComponent = (props: unknown) => Promise<ReactNode>;
type AsyncElement = ReactElement<unknown, AsyncFunctionComponent>;
type ElementWithChildren = ReactElement<{ children?: ReactNode }>;
type MaybePromise<T> = T | Promise<T>;

export function renderToTree(
  element: ReactElement,
): ScreenNode | Promise<ScreenNode> {
  const resolved = resolveAsyncElements(element);

  return isPromise(resolved)
    ? resolved.then(renderWithReconciler)
    : renderWithReconciler(resolved);
}

export function renderToMarkup(element: ReactElement): string | Promise<string> {
  const tree = renderToTree(element);
  return tree instanceof Promise ? tree.then(serializeMarkup) : serializeMarkup(tree);
}

function resolveAsyncElements(node: ReactNode): MaybePromise<ReactNode> {
  if (Array.isArray(node)) {
    return resolveAsyncChildren(node);
  }

  if (!isValidElement<{ children?: ReactNode }>(node)) {
    return node;
  }

  if (isAsyncElement(node)) {
    return node.type(node.props).then(resolveAsyncElements);
  }

  const children = node.props.children;
  const resolvedChildren = resolveAsyncElements(children);

  if (isPromise(resolvedChildren)) {
    return resolvedChildren.then((result) => cloneElement(node, undefined, result));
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
