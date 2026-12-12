import { pathToFileURL } from "node:url";
import { renderModule } from "./renderModule.js";
import type { WorkerRequest, WorkerResponse } from "./types.js";

async function main(): Promise<void> {
  const serializedRequest = process.argv[2];
  if (serializedRequest === undefined) {
    throw new Error("The render worker did not receive a request.");
  }
  const request = JSON.parse(serializedRequest) as WorkerRequest;
  const { durationMs, markup, screens, warnings } = await renderModule(
    pathToFileURL(request.entryPath).href,
  );
  send(
    {
      type: "success",
      durationMs,
      markup,
      ...(screens === undefined ? {} : { screens }),
      ...(warnings.length === 0 ? {} : { warnings }),
    },
    0,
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
