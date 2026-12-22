import { createRequire } from "node:module";
import { sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  generationUrl,
  installGenerationHooks,
  stripGeneration,
} from "./generationHooks.js";
import { renderModule } from "./renderModule.js";
import type { HostRequest, HostResponse } from "./types.js";

const rootUrl = process.argv[2];
if (rootUrl === undefined) {
  throw new Error("The render host worker did not receive a root URL.");
}
installGenerationHooks(rootUrl);
const rootPath = fileURLToPath(rootUrl);
const requireCache = createRequire(import.meta.url).cache;
let currentGeneration: number | undefined;

process.on("message", (message: unknown) => {
  if (!isHostRequest(message)) {
    return;
  }
  void render(message).then(send);
});
send({ type: "ready" });

async function render(request: HostRequest): Promise<HostResponse> {
  enterGeneration(request.generation);
  try {
    const rendered = await renderModule(
      generationUrl(request.entryPath, request.generation),
      { entryPath: request.entryPath, samples: request.samples },
    );
    return { type: "success", id: request.id, ...rendered };
  } catch (error) {
    return {
      type: "error",
      id: request.id,
      message: stripGeneration(
        error instanceof Error ? error.message : String(error),
      ),
      ...(error instanceof Error && error.stack !== undefined
        ? { stack: stripGeneration(error.stack) }
        : {}),
    };
  }
}

/**
 * tsx compiles projects without "type": "module" to CommonJS, whose require
 * cache ignores the generation query. Drop the project's entries instead.
 */
function enterGeneration(generation: number): void {
  if (generation === currentGeneration) {
    return;
  }
  currentGeneration = generation;
  for (const filename of Object.keys(requireCache)) {
    if (
      filename.startsWith(rootPath) &&
      !filename.includes(`${sep}node_modules${sep}`)
    ) {
      delete requireCache[filename];
    }
  }
}

function send(response: HostResponse): void {
  process.send?.(response);
}

function isHostRequest(value: unknown): value is HostRequest {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    value.type === "render"
  );
}
