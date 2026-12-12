import {
  cloneElement,
  createElement,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import type { ScreenNode } from "./host/types.js";
import {
  isConsumerElement,
  isProviderElement,
  LateHookError,
  renderConsumer,
  runWithContextStack,
  snapshotContextStack,
  withContextDispatcher,
  withLateHookGuard,
  withProviderFrame,
} from "./prewalkContext.js";
import { renderWithReconciler } from "./reconciler/renderer.js";

type Props = Record<string, unknown>;
type MaybePromise<T> = T | Promise<T>;

const REACT_MEMO_TYPE = Symbol.for("react.memo");
const REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref");

/** Elements the reconciler renders itself: hosts, Fragments, Providers, classes. */
const NOT_A_COMPONENT = Symbol("not a component");

export function renderToTree(
  element: ReactElement,
): ScreenNode | Promise<ScreenNode> {
  const resolved = withLateHookGuard(() => resolveAsyncElements(element));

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

/**
 * Renders every function component, sync or async, in place, so the
 * reconciler only sees hosts. Rendering sync components too is what lets an
 * async child below them see the Providers they render.
 */
function resolveAsyncElements(node: ReactNode): MaybePromise<ReactNode> {
  if (Array.isArray(node)) {
    return resolveAsyncChildren(node);
  }

  if (!isValidElement<{ children?: ReactNode }>(node)) {
    return node;
  }

  if (isProviderElement(node)) {
    return withProviderFrame(node, () => resolveElementChildren(node));
  }

  const rendered = isConsumerElement(node)
    ? renderConsumer(node)
    : renderComponent(node.type, node.props as Props);

  if (rendered === NOT_A_COMPONENT) {
    return resolveElementChildren(node);
  }

  const resolved = isThenable(rendered)
    ? resolveLater(rendered, node.type)
    : resolveAsyncElements(rendered);
  return node.key === null
    ? resolved
    : then(resolved, (output) => createElement(Fragment, { key: node.key }, output));
}

function renderComponent(
  type: unknown,
  props: Props,
): ReactNode | PromiseLike<ReactNode> | typeof NOT_A_COMPONENT {
  if (typeof type === "function") {
    if ((type as { prototype?: { isReactComponent?: unknown } }).prototype?.isReactComponent) {
      return NOT_A_COMPONENT;
    }
    return withContextDispatcher(() =>
      (type as (props: Props) => ReactNode | PromiseLike<ReactNode>)(props),
    );
  }

  if (typeof type === "object" && type !== null) {
    const exotic = type as {
      $$typeof?: symbol;
      type?: unknown;
      render?: (props: Props, ref: null) => ReactNode;
    };
    if (exotic.$$typeof === REACT_MEMO_TYPE) {
      return renderComponent(exotic.type, props);
    }
    if (exotic.$$typeof === REACT_FORWARD_REF_TYPE && exotic.render !== undefined) {
      const render = exotic.render;
      return withContextDispatcher(() => render(props, null));
    }
  }

  return NOT_A_COMPONENT;
}

function resolveLater(rendered: PromiseLike<ReactNode>, type: unknown): Promise<ReactNode> {
  const stack = snapshotContextStack();
  return Promise.resolve(rendered).then(
    (output) => runWithContextStack(stack, () => resolveAsyncElements(output)),
    (error: unknown) => {
      // Only this component's own body can have run the hook, so name it.
      throw error instanceof LateHookError && error.component === undefined
        ? new LateHookError(error.hook, componentName(type))
        : error;
    },
  );
}

function componentName(type: unknown): string | undefined {
  if (typeof type === "function") {
    const named = type as { displayName?: string; name?: string };
    return named.displayName ?? (named.name || undefined);
  }
  if (typeof type === "object" && type !== null) {
    const exotic = type as { displayName?: string; type?: unknown; render?: unknown };
    return exotic.displayName ?? componentName(exotic.type ?? exotic.render);
  }
  return undefined;
}

function resolveElementChildren(
  node: ReactElement<{ children?: ReactNode }>,
): MaybePromise<ReactNode> {
  const children = node.props.children;

  return then(resolveAsyncElements(children), (resolved) => {
    if (resolved === children) {
      return node;
    }
    return Array.isArray(resolved)
      ? cloneElement(node, undefined, ...resolved)
      : cloneElement(node, undefined, resolved);
  });
}

function resolveAsyncChildren(children: ReactNode[]): MaybePromise<ReactNode[]> {
  const resolved = children.map(resolveAsyncElements);

  if (resolved.some(isPromise)) {
    return Promise.all(resolved);
  }

  return resolved.every((child, index) => child === children[index])
    ? children
    : (resolved as ReactNode[]);
}

function then<T, U>(value: MaybePromise<T>, next: (value: T) => U): MaybePromise<U> {
  return isPromise(value) ? value.then(next) : next(value);
}

function isThenable(value: unknown): value is PromiseLike<ReactNode> {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { then?: unknown }).then === "function"
  );
}

function isPromise<T>(value: MaybePromise<T>): value is Promise<T> {
  return value instanceof Promise;
}
