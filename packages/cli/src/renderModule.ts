import { renderToMarkup } from "@still-react/trmnl";
import * as React from "react";
import type { ElementType } from "react";
import { loadCloudPreview, mergeCloudData } from "./cloudPreview.js";
import type { CloudData } from "./types.js";

export interface RenderModuleOptions {
  /** The entry's file, which its packages are resolved from. */
  entryPath: string;
  /**
   * Whether Still Cloud hooks may show made-up data. Only for a preview:
   * never for output that can reach a device.
   */
  samples: boolean;
}

export interface ModuleRender {
  /** Set when the entry called @still-react/cloud hooks. */
  cloud?: CloudData;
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
export async function renderModule(
  moduleUrl: string,
  options: RenderModuleOptions,
): Promise<ModuleRender> {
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
  const views: unknown[] = Array.isArray(exported) ? exported : [exported];
  views.forEach((view, index) => {
    if (Array.isArray(exported) && !isView(view)) {
      throw new Error(
        `Screen ${index + 1} of the entry's default array is not a React component or React element.`,
      );
    }
  });
  if (!isView(views[0])) {
    throw new Error(
      Array.isArray(exported)
        ? "Dashboard entry's default array has no screens."
        : "Dashboard entry must default-export a React component or React element.",
    );
  }

  const renderView = await loadCloudPreview(options.entryPath, { samples: options.samples });
  const startedAt = performance.now();
  const counts = new Map<string, number>();
  const screens: string[] = [];
  const cloudData: Array<CloudData | undefined> = [];
  // One at a time, so warnings and ids come out in screen order.
  for (const [index, view] of (views as View[]).entries()) {
    const { result, report } =
      renderView === undefined
        ? { result: await render(toElement(view)), report: undefined }
        : await renderView(view, `${options.entryPath}#${index}`, render);
    screens.push(result.markup);
    cloudData.push(report);
    for (const message of result.warnings) {
      counts.set(message, (counts.get(message) ?? 0) + 1);
    }
  }
  const cloud = mergeCloudData(cloudData);
  return {
    ...(cloud === undefined ? {} : { cloud }),
    durationMs: Math.round(performance.now() - startedAt),
    importMs: Math.round(importMs),
    markup: screens[0] as string,
    ...(Array.isArray(exported) ? { screens } : {}),
    warnings: [...counts].map(([message, count]) =>
      count === 1 ? message : `${message} (${count} times)`,
    ),
  };
}

type View = React.ReactElement | ElementType;

async function render(
  element: React.ReactElement,
): Promise<{ markup: string; warnings: string[] }> {
  const warnings: string[] = [];
  const markup = await renderToMarkup(element, {
    onWarning: ({ message }) => warnings.push(message),
  });
  return { markup, warnings };
}

function isView(value: unknown): value is View {
  return React.isValidElement(value) || isComponentType(value);
}

function toElement(view: View): React.ReactElement {
  return React.isValidElement(view) ? view : React.createElement(view as ElementType);
}

function isComponentType(value: unknown): boolean {
  return (
    typeof value === "function" ||
    (typeof value === "object" &&
      value !== null &&
      "$$typeof" in value)
  );
}
