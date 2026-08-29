import type { ReactElement, ReactNode } from "react";
import React from "react";

const REACT_CONTEXT_TYPE = Symbol.for("react.context");
const REACT_PROVIDER_TYPE = Symbol.for("react.provider");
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

type ReactDispatcher = {
  useContext: (context: ReactContext) => unknown;
  use: (usable: unknown) => unknown;
};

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

const prewalkDispatcher: ReactDispatcher = {
  useContext: readContext,
  use(usable) {
    if (isReactContext(usable)) {
      return readContext(usable);
    }

    throw new Error("Still's pre-walker use() only reads React context.");
  },
};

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
