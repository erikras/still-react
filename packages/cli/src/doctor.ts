import { constants } from "node:fs";
import { access, readFile, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, delimiter, dirname, join, parse, resolve } from "node:path";
import { loadStillConfig } from "./config.js";

const STILL_PACKAGES = [
  "@still-react/core",
  "@still-react/react",
  "@still-react/trmnl",
  "@still-react/cli",
] as const;
const DEFAULT_NODE_MINIMUM: Version = [20, 0, 0];
const PLUGIN_ID_ENV = "TRMNL_PLUGIN_ID";
const API_KEY_ENV = "TRMNL_API_KEY";

export type DoctorCheckStatus = "ok" | "warn" | "fail";

export interface DoctorCheck {
  name: string;
  status: DoctorCheckStatus;
  message: string;
}

export interface DoctorReport {
  checks: readonly DoctorCheck[];
  exitCode: 0 | 1;
}

export interface RunDoctorOptions {
  cwd: string;
  env?: Readonly<NodeJS.ProcessEnv>;
  nodeVersion?: string;
  lookPath?: (binary: string) => Promise<string | undefined> | string | undefined;
}

type Version = readonly [major: number, minor: number, patch: number];

interface EnvironmentValue {
  source: "environment" | ".env";
  value: string;
}

export async function runDoctor({
  cwd,
  env = process.env,
  nodeVersion = process.version,
  lookPath,
}: RunDoctorOptions): Promise<DoctorReport> {
  const findBinary =
    lookPath ?? ((binary: string) => findBinaryOnPath(binary, env));
  const [node, packages, config, environment, zip, trmnlp] =
    await Promise.all([
      checkNode(cwd, nodeVersion),
      checkPackages(cwd),
      checkConfig(cwd),
      checkEnvironment(cwd, env),
      checkBinary(
        "zip",
        "archive upload can create plugin.zip",
        "not found on PATH; archive upload needs zip",
        findBinary,
      ),
      checkBinary(
        "trmnlp",
        "available; still dev also has a built-in preview",
        "not found on PATH; optional, since still dev has a built-in preview",
        findBinary,
      ),
    ]);
  const checks = [node, packages, config, ...environment, zip, trmnlp];

  return {
    checks,
    exitCode: checks.some((check) => check.status === "fail") ? 1 : 0,
  };
}

export function formatDoctorReport(report: DoctorReport): string {
  return [
    "[still] doctor",
    ...report.checks.map(
      (check) => `[still] ${check.status} ${check.name}: ${check.message}`,
    ),
  ].join("\n");
}

async function checkNode(cwd: string, nodeVersion: string): Promise<DoctorCheck> {
  const current = parseVersion(nodeVersion);
  if (current === undefined) {
    return fail("Node", `${nodeVersion} is not a recognizable Node version`);
  }

  try {
    const packageJson = await findNearestPackageJson(cwd);
    const engine = packageJson?.enginesNode;
    const minimum =
      engine === undefined ? DEFAULT_NODE_MINIMUM : parseEngineMinimum(engine);
    if (minimum === undefined) {
      return fail(
        "Node",
        `${nodeVersion} found, but package.json engines.node ${engine} is unsupported`,
      );
    }

    const requirement =
      engine === undefined
        ? `default requirement >=${formatVersion(minimum)} (no engines.node found)`
        : `package.json engines.node ${engine}`;
    return compareVersions(current, minimum) < 0
      ? fail("Node", `${nodeVersion} is below ${requirement}`)
      : ok("Node", `${nodeVersion} meets ${requirement}`);
  } catch (error) {
    return fail(
      "Node",
      `${nodeVersion} found, but the nearest package.json could not be read: ${errorMessage(error)}`,
    );
  }
}

async function findNearestPackageJson(
  cwd: string,
): Promise<{ enginesNode: string | undefined } | undefined> {
  let directory = resolve(cwd);
  const root = parse(directory).root;

  while (true) {
    const packageJsonPath = join(directory, "package.json");
    try {
      const contents = await readFile(packageJsonPath, "utf8");
      const packageJson = JSON.parse(contents) as unknown;
      if (!isObject(packageJson)) {
        throw new Error("package.json must contain an object");
      }
      const engines = packageJson.engines;
      const enginesNode =
        isObject(engines) && typeof engines.node === "string"
          ? engines.node.trim()
          : undefined;
      return { enginesNode: enginesNode || undefined };
    } catch (error) {
      if (!isMissingFileError(error)) {
        throw error;
      }
    }

    if (directory === root) {
      return undefined;
    }
    directory = dirname(directory);
  }
}

function parseEngineMinimum(engine: string): Version | undefined {
  const match = /^(?:>=|\^)?\s*v?(\d+)(?:\.(\d+))?(?:\.(\d+))?$/u.exec(
    engine.trim(),
  );
  return match === null
    ? undefined
    : [
        Number.parseInt(match[1] as string, 10),
        Number.parseInt(match[2] ?? "0", 10),
        Number.parseInt(match[3] ?? "0", 10),
      ];
}

function parseVersion(version: string): Version | undefined {
  const match = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?$/u.exec(version.trim());
  return match === null
    ? undefined
    : [
        Number.parseInt(match[1] as string, 10),
        Number.parseInt(match[2] ?? "0", 10),
        Number.parseInt(match[3] ?? "0", 10),
      ];
}

function compareVersions(left: Version, right: Version): number {
  for (let index = 0; index < left.length; index += 1) {
    const difference = (left[index] as number) - (right[index] as number);
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
}

function formatVersion(version: Version): string {
  return version.join(".");
}

function checkPackages(cwd: string): DoctorCheck {
  const requireFromCwd = createRequire(join(resolve(cwd), "package.json"));
  const missing = STILL_PACKAGES.filter((packageName) => {
    try {
      requireFromCwd.resolve(packageName);
      return false;
    } catch (error) {
      return !isImportOnlyPackage(error);
    }
  });

  return missing.length === 0
    ? ok("packages", `resolved ${STILL_PACKAGES.join(", ")}`)
    : fail("packages", `missing from cwd: ${missing.join(", ")}`);
}

function isImportOnlyPackage(error: unknown): boolean {
  return (
    isObject(error) && error.code === "ERR_PACKAGE_PATH_NOT_EXPORTED"
  );
}

async function checkConfig(cwd: string): Promise<DoctorCheck> {
  try {
    const config = await loadStillConfig(cwd);
    return config.configFile === undefined
      ? ok("config", "using defaults (no still.config file found)")
      : ok("config", `loaded ${basename(config.configFile)}`);
  } catch (error) {
    return fail("config", errorMessage(error));
  }
}

async function checkEnvironment(
  cwd: string,
  env: Readonly<NodeJS.ProcessEnv>,
): Promise<readonly [DoctorCheck, DoctorCheck]> {
  let envFile: string | undefined;
  if (env[PLUGIN_ID_ENV] === undefined || env[API_KEY_ENV] === undefined) {
    try {
      envFile = await readFile(join(cwd, ".env"), "utf8");
    } catch {
      envFile = undefined;
    }
  }

  const pluginId = environmentValue(env, envFile, PLUGIN_ID_ENV);
  const apiKey = environmentValue(env, envFile, API_KEY_ENV);

  return [pluginIdCheck(pluginId), apiKeyCheck(apiKey)];
}

function environmentValue(
  env: Readonly<NodeJS.ProcessEnv>,
  envFile: string | undefined,
  key: string,
): EnvironmentValue | undefined {
  const fromEnvironment = env[key];
  const source = fromEnvironment === undefined ? ".env" : "environment";
  const value = normalizedValue(
    fromEnvironment ?? envFileValue(envFile, key),
  );
  return value === undefined ? undefined : { source, value };
}

function envFileValue(
  contents: string | undefined,
  key: string,
): string | undefined {
  if (contents === undefined) {
    return undefined;
  }
  const expression = new RegExp(`^\\s*${key}\\s*=([^\\r\\n]*)$`, "mu");
  return expression.exec(contents)?.[1];
}

function normalizedValue(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized === undefined || normalized.length === 0
    ? undefined
    : normalized;
}

function pluginIdCheck(pluginId: EnvironmentValue | undefined): DoctorCheck {
  if (pluginId === undefined) {
    return warn(
      PLUGIN_ID_ENV,
      "not set; archive upload needs the numeric plugin_settings id",
    );
  }
  if (!/^\d+$/u.test(pluginId.value)) {
    return warn(
      PLUGIN_ID_ENV,
      "must be the numeric plugin_settings id (value hidden)",
    );
  }

  const suffix =
    pluginId.value.length > 4
      ? `, ending in ${pluginId.value.slice(-4)}`
      : "";
  return ok(PLUGIN_ID_ENV, `set from ${pluginId.source}${suffix}`);
}

function apiKeyCheck(apiKey: EnvironmentValue | undefined): DoctorCheck {
  return apiKey === undefined
    ? warn(API_KEY_ENV, "not set; archive upload needs an API key")
    : ok(API_KEY_ENV, `set from ${apiKey.source} (value hidden)`);
}

async function checkBinary(
  name: string,
  foundMessage: string,
  missingMessage: string,
  lookPath: (binary: string) => Promise<string | undefined> | string | undefined,
): Promise<DoctorCheck> {
  try {
    return (await lookPath(name)) === undefined
      ? warn(name, missingMessage)
      : ok(name, foundMessage);
  } catch {
    return warn(name, "could not check PATH");
  }
}

async function findBinaryOnPath(
  binary: string,
  env: Readonly<NodeJS.ProcessEnv>,
): Promise<string | undefined> {
  const path = normalizedValue(env.PATH);
  if (path === undefined) {
    return undefined;
  }

  for (const directory of path.split(delimiter)) {
    if (directory.length === 0) {
      continue;
    }
    const candidate = join(directory, binary);
    try {
      if (!(await stat(candidate)).isFile()) {
        continue;
      }
      await access(candidate, constants.X_OK);
      return candidate;
    } catch {
      // Continue through PATH without spawning the binary.
    }
  }
  return undefined;
}

function ok(name: string, message: string): DoctorCheck {
  return { name, status: "ok", message };
}

function warn(name: string, message: string): DoctorCheck {
  return { name, status: "warn", message };
}

function fail(name: string, message: string): DoctorCheck {
  return { name, status: "fail", message };
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/\s+/gu, " ").trim();
}

function isMissingFileError(error: unknown): boolean {
  return isObject(error) && error.code === "ENOENT";
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
