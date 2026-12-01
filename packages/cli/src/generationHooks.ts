import * as nodeModule from "node:module";
import { pathToFileURL } from "node:url";

export const GENERATION_PARAM = "still-gen";

/**
 * Gives a module under rootUrl the same generation as the module importing it.
 * A new generation therefore re-evaluates the project's own files, while
 * packages such as react and @still-react/* stay shared singletons.
 * Self-contained so it can also run as a register() hooks module.
 */
export function tagGeneration(
  url: string,
  parentURL: string | undefined,
  rootUrl: string,
): string {
  if (
    parentURL === undefined ||
    !url.startsWith(rootUrl) ||
    url.includes("/node_modules/")
  ) {
    return url;
  }
  const generation = /[?&]still-gen=(\d+)/u.exec(parentURL)?.[1];
  if (generation === undefined) {
    return url;
  }
  const tagged = new URL(url);
  tagged.searchParams.set("still-gen", generation);
  return tagged.href;
}

export function generationUrl(path: string, generation: number): string {
  const url = pathToFileURL(path);
  url.searchParams.set(GENERATION_PARAM, String(generation));
  return url.href;
}

export function rootDirectoryUrl(directory: string): string {
  const href = pathToFileURL(directory).href;
  return href.endsWith("/") ? href : `${href}/`;
}

/** Removes generation query strings from messages and stacks. */
export function stripGeneration(text: string): string {
  return text.replace(/\?still-gen=\d+/gu, "");
}

export function moduleHooksSupported(
  module: Partial<typeof nodeModule> = nodeModule,
): boolean {
  return (
    typeof module.registerHooks === "function" ||
    typeof module.register === "function"
  );
}

export function installGenerationHooks(
  rootUrl: string,
  module: Partial<typeof nodeModule> = nodeModule,
): void {
  if (typeof module.registerHooks === "function") {
    module.registerHooks({
      resolve(specifier, context, nextResolve) {
        const result = nextResolve(specifier, context);
        return {
          ...result,
          url: tagGeneration(result.url, context.parentURL, rootUrl),
        };
      },
    });
    return;
  }
  // Node 20 has only off-thread hooks, which load from a URL.
  const source = `const tagGeneration = ${tagGeneration.toString()};
let rootUrl;
export function initialize(data) { rootUrl = data.rootUrl; }
export async function resolve(specifier, context, nextResolve) {
  const result = await nextResolve(specifier, context);
  return { ...result, url: tagGeneration(result.url, context.parentURL, rootUrl) };
}`;
  module.register?.(
    `data:text/javascript,${encodeURIComponent(source)}`,
    { data: { rootUrl } },
  );
}
