import {
  createContext,
  createElement,
  useContext,
  type Context,
  type ReactNode,
} from "react";
import type { CloudValue } from "./types.js";

// Shared by every copy of this package in the process. A CommonJS project
// requires one copy while the CLI imports another, and a provider from either
// has to reach the hooks of both.
const CONTEXT_KEY = Symbol.for("@still-react/cloud/context");
const shared = globalThis as typeof globalThis & {
  [CONTEXT_KEY]?: Context<CloudValue | null>;
};

export const CloudContext: Context<CloudValue | null> = (shared[CONTEXT_KEY] ??=
  createContext<CloudValue | null>(null));

export function CloudProvider({
  value,
  children,
}: {
  value: CloudValue;
  children?: ReactNode;
}) {
  return createElement(CloudContext.Provider, { value }, children);
}

export function useCloudValue(): CloudValue {
  const ctx = useContext(CloudContext);
  if (!ctx) {
    throw new Error("Still Cloud provider is missing");
  }
  return ctx;
}
