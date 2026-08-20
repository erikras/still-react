import { pathToFileURL } from "node:url";
import * as React from "react";
import type { ElementType } from "react";
import { renderToArtifacts } from "@react-trmnl/core";
import type { WorkerRequest, WorkerResponse } from "./types.js";

async function main(): Promise<void> {
  const serializedRequest = process.argv[2];
  if (serializedRequest === undefined) {
    throw new Error("The render worker did not receive a request.");
  }
  const request = JSON.parse(serializedRequest) as WorkerRequest;
  // tsx defaults to the classic JSX transform when a project has no tsconfig.
  // Keep that zero-config path working without requiring every entry to import
  // React solely for generated createElement calls.
  (globalThis as typeof globalThis & { React?: typeof React }).React ??= React;
  const entryModule = (await import(pathToFileURL(request.entryPath).href)) as {
    default?: unknown;
  };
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
  const artifacts = await renderToArtifacts(element, request.options);
  const response: WorkerResponse = {
    type: "success",
    debugSvg: artifacts.debugSvg,
    durationMs: Math.round(performance.now() - startedAt),
    layout: artifacts.layout,
    png: artifacts.png.toString("base64"),
    svg: artifacts.svg,
    tree: artifacts.tree,
  };
  send(response, 0);
}

function isComponentType(value: unknown): boolean {
  return (
    typeof value === "function" ||
    (typeof value === "object" &&
      value !== null &&
      "$$typeof" in value)
  );
}

function send(response: WorkerResponse, exitCode: number): void {
  if (process.send === undefined) {
    throw new Error("The render worker requires an IPC channel.");
  }
  process.send(response, () => process.exit(exitCode));
}

main().catch((error: unknown) => {
  const response: WorkerResponse = {
    type: "error",
    message: error instanceof Error ? error.message : String(error),
    ...(error instanceof Error && error.stack !== undefined
      ? { stack: error.stack }
      : {}),
  };
  send(response, 1);
});
