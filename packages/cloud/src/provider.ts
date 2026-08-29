import { createContext, createElement, useContext, type ReactNode } from "react";
import type { CloudValue } from "./types.js";

export const CloudContext = createContext<CloudValue | null>(null);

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
