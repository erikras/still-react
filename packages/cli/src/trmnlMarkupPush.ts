import { Blob } from "node:buffer";
import { execFile } from "node:child_process";
import {
  mkdtemp,
  open,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const PLUGIN_ID_ENV = "TRMNL_PLUGIN_ID";
const API_KEY_ENV = "TRMNL_API_KEY";
const ARCHIVE_URL = "https://trmnl.com/api/plugin_settings/";
const POST_COOLDOWN_MS = 2 * 60 * 1_000;
const MAX_TEMPLATE_BYTES = 1_000_000;
const PLUGIN_FILENAMES = [
  "settings.yml",
  "full.liquid",
  "half_horizontal.liquid",
  "half_vertical.liquid",
  "quadrant.liquid",
  "shared.liquid",
] as const;
const ZIP_EXECUTABLE = "zip";
const execFileAsync = promisify(execFile);

export interface TrmnlMarkupPush {
  push(pluginSourceDirectory: string): void;
  close(): void;
}

export async function createTrmnlMarkupPush(options: {
  cwd: string;
  env?: Readonly<NodeJS.ProcessEnv>;
  log(message: string): void;
}): Promise<TrmnlMarkupPush | undefined> {
  const configuration = await resolveConfiguration(
    options.cwd,
    options.env ?? process.env,
  );
  if (configuration.pluginId === undefined) {
    return undefined;
  }
  if (configuration.apiKey === undefined) {
    options.log(
      "[react-trmnl] set TRMNL_API_KEY to push markup to the device",
    );
    return undefined;
  }

  const archiveUrl =
    `${ARCHIVE_URL}${encodeURIComponent(configuration.pluginId)}/archive`;
  let lastPostAt: number | undefined;
  let pendingDirectory: string | undefined;
  let timer: NodeJS.Timeout | undefined;

  return {
    push(pluginSourceDirectory) {
      pendingDirectory = pluginSourceDirectory;
      if (timer !== undefined) {
        return;
      }

      const elapsed =
        lastPostAt === undefined ? POST_COOLDOWN_MS : Date.now() - lastPostAt;
      if (elapsed >= POST_COOLDOWN_MS) {
        uploadLatest();
        return;
      }

      timer = setTimeout(uploadLatest, POST_COOLDOWN_MS - elapsed);
    },
    close() {
      pendingDirectory = undefined;
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
    },
  };

  function uploadLatest(): void {
    const pluginSourceDirectory = pendingDirectory as string;
    pendingDirectory = undefined;
    timer = undefined;
    lastPostAt = Date.now();
    void upload(pluginSourceDirectory);
  }

  async function upload(pluginSourceDirectory: string): Promise<void> {
    try {
      const archive = await createPluginArchive(pluginSourceDirectory);
      const body = new FormData();
      body.append(
        "file",
        new Blob([archive], { type: "application/zip" }),
        "plugin.zip",
      );
      const response = await fetch(archiveUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${configuration.apiKey}`,
        },
        body,
      });
      if (response.status === 401 || response.status === 403) {
        options.log(
          `[react-trmnl] TRMNL API key was rejected (${response.status})`,
        );
        return;
      }
      if (!response.ok) {
        options.log(
          `[react-trmnl] could not upload markup to TRMNL (${response.status})`,
        );
        return;
      }
      options.log(
        `[react-trmnl] uploaded markup to TRMNL (${response.status})`,
      );
    } catch {
      options.log("[react-trmnl] could not upload markup to TRMNL");
    }
  }
}

async function resolveConfiguration(
  cwd: string,
  env: Readonly<NodeJS.ProcessEnv>,
): Promise<{ pluginId: string | undefined; apiKey: string | undefined }> {
  let envFile: string | undefined;
  if (env[PLUGIN_ID_ENV] === undefined || env[API_KEY_ENV] === undefined) {
    try {
      envFile = await readFile(join(cwd, ".env"), "utf8");
    } catch {
      envFile = undefined;
    }
  }

  return {
    pluginId: normalizedPluginId(
      env[PLUGIN_ID_ENV] ?? envFileValue(envFile, PLUGIN_ID_ENV),
    ),
    apiKey: normalizedValue(
      env[API_KEY_ENV] ?? envFileValue(envFile, API_KEY_ENV),
    ),
  };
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

function normalizedPluginId(value: string | undefined): string | undefined {
  const normalized = normalizedValue(value);
  return normalized !== undefined && /^\d+$/u.test(normalized)
    ? normalized
    : undefined;
}

function normalizedValue(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized === undefined || normalized.length === 0
    ? undefined
    : normalized;
}

async function createPluginArchive(
  pluginSourceDirectory: string,
): Promise<Buffer> {
  const entries = await readdir(pluginSourceDirectory, { withFileTypes: true });
  const sourceFilenames = new Set(
    entries.filter((entry) => entry.isFile()).map((entry) => entry.name),
  );
  const filenames = PLUGIN_FILENAMES.filter((name) =>
    sourceFilenames.has(name),
  );
  const temporaryDirectory = await mkdtemp(
    join(tmpdir(), "react-trmnl-plugin-"),
  );
  const archivePath = join(temporaryDirectory, "plugin.zip");

  try {
    await Promise.all(
      filenames.map(async (name) => {
        const contents = await readFile(join(pluginSourceDirectory, name));
        if (contents.byteLength > MAX_TEMPLATE_BYTES) {
          throw new Error("TRMNL plugin templates must not exceed 1 MB");
        }
        await writeFile(join(temporaryDirectory, name), contents);
      }),
    );
    await execFileAsync(
      ZIP_EXECUTABLE,
      ["-q", "-j", archivePath, ...filenames],
      { cwd: temporaryDirectory },
    );

    const archive = await open(archivePath, "r");
    try {
      return await archive.readFile();
    } finally {
      await archive.close();
    }
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}
