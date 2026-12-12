import { renderToMarkup } from "@still-react/trmnl";
import * as React from "react";
import type { ElementType } from "react";

export interface ModuleRender {
  /** Time spent in renderToMarkup alone. */
  durationMs: number;
  /** Time spent importing the entry module graph. */
  importMs: number;
  markup: string;
  /** Each screen's markup when the entry exports an array; markup is the first. */
  screens?: string[];
  /** Props the TRMNL target ignored, once each with a count when repeated. */
  warnings: string[];
}

/**
 * Imports a dashboard entry module and renders its default export: one
 * screen, or an array of them that still dev steps through like slides.
 */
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
  const elements = Array.isArray(exported)
    ? exported.map((screen: unknown, index) => {
        const element = toElement(screen);
        if (element === undefined) {
          throw new Error(
            `Screen ${index + 1} of the entry's default array is not a React component or React element.`,
          );
        }
        return element;
      })
    : [toElement(exported)];
  const [first] = elements;
  if (first === undefined) {
    throw new Error(
      Array.isArray(exported)
        ? "Dashboard entry's default array has no screens."
        : "Dashboard entry must default-export a React component or React element.",
    );
  }

  const startedAt = performance.now();
  const counts = new Map<string, number>();
  const screens: string[] = [];
  // One at a time, so warnings and ids come out in screen order.
  for (const element of elements as React.ReactElement[]) {
    screens.push(
      await renderToMarkup(element, {
        onWarning: ({ message }) => counts.set(message, (counts.get(message) ?? 0) + 1),
      }),
    );
  }
  return {
    durationMs: Math.round(performance.now() - startedAt),
    importMs: Math.round(importMs),
    markup: screens[0] as string,
    ...(Array.isArray(exported) ? { screens } : {}),
    warnings: [...counts].map(([message, count]) =>
      count === 1 ? message : `${message} (${count} times)`,
    ),
  };
}

function toElement(value: unknown): React.ReactElement | undefined {
  return React.isValidElement(value)
    ? value
    : isComponentType(value)
      ? React.createElement(value as ElementType)
      : undefined;
}

function isComponentType(value: unknown): boolean {
  return (
    typeof value === "function" ||
    (typeof value === "object" &&
      value !== null &&
      "$$typeof" in value)
  );
}
