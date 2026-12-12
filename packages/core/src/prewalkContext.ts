import type { ReactElement, ReactNode } from "react";
import React from "react";

const REACT_CONTEXT_TYPE = Symbol.for("react.context");
const REACT_PROVIDER_TYPE = Symbol.for("react.provider");
const REACT_CONSUMER_TYPE = Symbol.for("react.consumer");
const REACT_MEMO_CACHE_SENTINEL = Symbol.for("react.memo_cache_sentinel");
const REACT_INTERNALS_KEY =
  "__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE";

type ReactContext = {
  $$typeof: symbol;
  _currentValue: unknown;
  _context?: ReactContext;
};

export type ProviderFrame = {
  context: ReactContext;
  value: unknown;
};

type ReactDispatcher = Record<string, (...args: never[]) => unknown>;

type ReactSharedInternals = {
  H: ReactDispatcher | null;
};

const contextStack: ProviderFrame[] = [];

function getSharedInternals(): ReactSharedInternals {
  const internals = (
    React as unknown as Record<string, ReactSharedInternals | undefined>
  )[REACT_INTERNALS_KEY];

  if (internals == null) {
    throw new Error("React shared internals are not available.");
  }

  return internals;
}

function isReactContext(value: unknown): value is ReactContext {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as ReactContext).$$typeof === REACT_CONTEXT_TYPE
  );
}

export function isConsumerElement(
  element: ReactElement,
): element is ReactElement<{ children: (value: unknown) => ReactNode }> {
  const type = element.type;
  return (
    typeof type === "object" &&
    type !== null &&
    (type as ReactContext).$$typeof === REACT_CONSUMER_TYPE
  );
}

/** What a Context.Consumer renders for the innermost Provider above it. */
export function renderConsumer(
  element: ReactElement<{ children: (value: unknown) => ReactNode }>,
): ReactNode {
  const context = (element.type as unknown as ReactContext)._context as ReactContext;
  return element.props.children(readContext(context));
}

export function isProviderElement(
  element: ReactElement,
): element is ReactElement<{ children?: ReactNode; value?: unknown }> {
  const type = element.type;
  if (typeof type !== "object" || type === null) {
    return false;
  }

  const $$typeof = (type as ReactContext).$$typeof;
  return $$typeof === REACT_CONTEXT_TYPE || $$typeof === REACT_PROVIDER_TYPE;
}

function contextFromProviderType(type: object): ReactContext {
  const provider = type as ReactContext;
  if (provider.$$typeof === REACT_PROVIDER_TYPE && provider._context != null) {
    return provider._context;
  }

  return provider;
}

function readContext(context: ReactContext): unknown {
  for (let index = contextStack.length - 1; index >= 0; index -= 1) {
    const frame = contextStack[index];
    if (frame !== undefined && frame.context === context) {
      return frame.value;
    }
  }

  return context._currentValue;
}

let nextId = 0;

function noop(): void {}

/**
 * Hooks for one static pass, like a server render: state keeps its initial
 * value, memos compute once, and effects never run.
 */
const prewalkDispatcher: ReactDispatcher = {
  useContext: readContext,
  use(usable: unknown) {
    if (isReactContext(usable)) {
      return readContext(usable);
    }

    throw new Error("Still's pre-walker use() only reads React context.");
  },
  useState: (initial: unknown) => [
    typeof initial === "function" ? (initial as () => unknown)() : initial,
    noop,
  ],
  useReducer: (
    _reducer: unknown,
    initialArg: unknown,
    init?: (arg: unknown) => unknown,
  ) => [init === undefined ? initialArg : init(initialArg), noop],
  useMemo: (create: () => unknown) => create(),
  useCallback: (callback: unknown) => callback,
  useRef: (initial: unknown) => ({ current: initial }),
  useEffect: noop,
  useLayoutEffect: noop,
  useInsertionEffect: noop,
  useImperativeHandle: noop,
  useDebugValue: noop,
  useId: () => `:s${(nextId++).toString(32)}:`,
  useSyncExternalStore: (
    _subscribe: unknown,
    getSnapshot: () => unknown,
    getServerSnapshot?: () => unknown,
  ) => (getServerSnapshot ?? getSnapshot)(),
  useTransition: () => [false, noop],
  useDeferredValue: (value: unknown) => value,
  useOptimistic: (passthrough: unknown) => [passthrough, noop],
  useActionState: (_action: unknown, initialState: unknown) => [
    initialState,
    noop,
    false,
  ],
  useMemoCache: (size: number) =>
    Array.from({ length: size }, () => REACT_MEMO_CACHE_SENTINEL),
};

/**
 * A hook that runs after an await in an async component. By then Still has put
 * the previous dispatcher back, so React itself would only report a null.
 */
export class LateHookError extends Error {
  constructor(
    readonly hook: string,
    readonly component?: string,
  ) {
    super(
      `${hook} ran after an await${component === undefined ? "" : ` in <${component}>`}. ` +
        "Still can only run hooks before an async component's first await: call them all first, for example with Promise.all.",
    );
    this.name = "LateHookError";
  }
}

/** Stands in between component calls while a pass is walking, so a late hook fails clearly. */
const lateHookDispatcher: ReactDispatcher = Object.fromEntries(
  Object.keys(prewalkDispatcher).map((hook) => [
    hook,
    () => {
      throw new LateHookError(hook);
    },
  ]),
);

let activePasses = 0;
let outsideDispatcher: ReactDispatcher | null = null;

/**
 * Runs one pre-walk with lateHookDispatcher installed until every pass in
 * flight has finished. Component calls swap prewalkDispatcher in and back out
 * around it, and React's own render restores it too, so between awaits it is
 * always the one a hook finds.
 */
export function withLateHookGuard<T>(walk: () => T | Promise<T>): T | Promise<T> {
  const internals = getSharedInternals();
  if (activePasses++ === 0) {
    outsideDispatcher = internals.H;
    internals.H = lateHookDispatcher;
  }
  const end = (): void => {
    if (--activePasses === 0) {
      internals.H = outsideDispatcher;
      outsideDispatcher = null;
    }
  };
  let result: T | Promise<T>;
  try {
    result = walk();
  } catch (error) {
    end();
    throw error;
  }
  if (result instanceof Promise) {
    return result.finally(end);
  }
  end();
  return result;
}

export function withContextDispatcher<T>(invoke: () => T): T {
  const internals = getSharedInternals();
  const previous = internals.H;
  internals.H = prewalkDispatcher;
  try {
    return invoke();
  } finally {
    internals.H = previous;
  }
}

export function snapshotContextStack(): ProviderFrame[] {
  return contextStack.slice();
}

function replaceContextStack(next: readonly ProviderFrame[]): void {
  contextStack.length = 0;
  contextStack.push(...next);
}

export function runWithContextStack<T>(
  stack: readonly ProviderFrame[],
  resolve: () => T,
): T {
  const previous = snapshotContextStack();
  replaceContextStack(stack);
  try {
    return resolve();
  } finally {
    replaceContextStack(previous);
  }
}

export function withProviderFrame<T>(
  element: ReactElement<{ value?: unknown }>,
  resolve: () => T,
): T {
  contextStack.push({
    context: contextFromProviderType(element.type as object),
    value: element.props.value,
  });
  try {
    return resolve();
  } finally {
    contextStack.pop();
  }
}
