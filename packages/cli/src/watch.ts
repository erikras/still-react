import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";
import chokidar from "chokidar";

const WATCHED_EXTENSIONS = new Set([
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".json",
  ".png",
  ".jpg",
  ".jpeg",
  ".ttf",
  ".otf",
]);
const IGNORED_DIRECTORIES = new Set([
  ".git",
  ".render",
  "dist",
  "node_modules",
  "out",
]);
const ARTIFACT_FILES = new Set([
  "tree.json",
  "layout.json",
  "frame.svg",
  "frame.debug.svg",
  "frame.png",
]);

export function watchDashboard(
  entryPath: string,
  cwd: string,
  artifactsDir: string | false,
  onChange: (path: string) => void,
  onError: (error: Error) => void,
): { root: string; close(): Promise<void> } {
  const root = isWithin(cwd, entryPath) ? cwd : dirname(entryPath);
  const watcher = chokidar.watch(root, {
    ignoreInitial: true,
    ignored: (path) => isIgnored(root, resolve(path), artifactsDir),
  });
  watcher.on("all", (_eventType, changedPath) => {
    if (WATCHED_EXTENSIONS.has(extname(changedPath).toLowerCase())) {
      onChange(resolve(changedPath));
    }
  });
  watcher.on("error", (error) =>
    onError(error instanceof Error ? error : new Error(String(error))),
  );
  return { root, close: async () => watcher.close() };
}

function isIgnored(
  root: string,
  changedPath: string,
  artifactsDir: string | false,
): boolean {
  if (artifactsDir !== false && isWithin(root, artifactsDir)) {
    if (resolve(artifactsDir) === resolve(root)) {
      if (ARTIFACT_FILES.has(relative(root, changedPath))) {
        return true;
      }
    } else if (isWithin(artifactsDir, changedPath)) {
      return true;
    }
  }
  const relativePath = relative(root, changedPath);
  return (
    relativePath !== "" &&
    relativePath.split(sep).some((part) => IGNORED_DIRECTORIES.has(part))
  );
}

function isWithin(parent: string, child: string): boolean {
  const path = relative(resolve(parent), resolve(child));
  return path === "" || (!path.startsWith(`..${sep}`) && path !== ".." && !isAbsolute(path));
}
