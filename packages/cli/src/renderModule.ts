import { renderToMarkup } from "@still-react/trmnl";
import * as React from "react";
import type { ElementType } from "react";

export interface ModuleRender {
  /** Time spent in renderToMarkup alone. */
  durationMs: number;
  /** Time spent importing the entry module graph. */
  importMs: number;
  markup: string;
  /** Props the TRMNL target ignored, once each with a count when repeated. */
  warnings: string[];
}

/** Imports a dashboard entry module and renders its default export. */
export async function renderModule(moduleUrl: string): Promise<ModuleRender> {
  // tsx defaults to the classic JSX transform when a project has no tsconfig.
  // Keep that zero-config path working without requiring every entry to import
  // React solely for generated createElement calls.
  (globalThis as typeof globalThis & { React?: typeof React }).React ??= React;
  const importStartedAt = performance.now();
  const entryModule = (await import(moduleUrl)) as {
    default?: unknown;
  };
  const importMs = performance.now() - importStartedAt;
  const exported = entryModule.default;
  const element = React.isValidElement(exported)
    ? exported
    : isComponentType(exported)
      ? React.createElement(exported as ElementType)
      : undefined;
  if (element === undefined) {
    throw new Error(
      "Dashboard entry must default-export a React component or React element.",
    );
  }

  const startedAt = performance.now();
  const counts = new Map<string, number>();
  const markup = await renderToMarkup(element, {
    onWarning: ({ message }) => counts.set(message, (counts.get(message) ?? 0) + 1),
  });
  return {
    durationMs: Math.round(performance.now() - startedAt),
    importMs: Math.round(importMs),
    markup,
    warnings: [...counts].map(([message, count]) =>
      count === 1 ? message : `${message} (${count} times)`,
    ),
  };
}

function isComponentType(value: unknown): boolean {
  return (
    typeof value === "function" ||
    (typeof value === "object" &&
      value !== null &&
      "$$typeof" in value)
  );
}
