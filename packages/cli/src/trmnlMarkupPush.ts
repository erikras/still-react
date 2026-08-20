import { Blob } from "node:buffer";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const PLUGIN_ID_ENV = "TRMNL_PLUGIN_ID";
const API_KEY_ENV = "TRMNL_API_KEY";
const ARCHIVE_URL = "https://trmnl.com/api/plugin_settings/";
const POST_COOLDOWN_MS = 2 * 60 * 1_000;
const MAX_TEMPLATE_BYTES = 1_000_000;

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
  const files = entries.filter((entry) => entry.isFile());
  files.sort((left, right) => left.name.localeCompare(right.name));

  return createZip(
    await Promise.all(
      files.map(async ({ name }) => {
        const contents = await readFile(join(pluginSourceDirectory, name));
        if (contents.byteLength > MAX_TEMPLATE_BYTES) {
          throw new Error("TRMNL plugin templates must not exceed 1 MB");
        }
        return { name, contents };
      }),
    ),
  );
}

function createZip(
  files: readonly { name: string; contents: Buffer }[],
): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let localOffset = 0;

  for (const { name, contents } of files) {
    const nameBytes = Buffer.from(name, "utf8");
    const checksum = crc32(contents);
    const localHeader = Buffer.alloc(30 + nameBytes.byteLength);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0x0021, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(contents.byteLength, 18);
    localHeader.writeUInt32LE(contents.byteLength, 22);
    localHeader.writeUInt16LE(nameBytes.byteLength, 26);
    localHeader.writeUInt16LE(0, 28);
    nameBytes.copy(localHeader, 30);
    localParts.push(localHeader, contents);

    const centralHeader = Buffer.alloc(46 + nameBytes.byteLength);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x0021, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(contents.byteLength, 20);
    centralHeader.writeUInt32LE(contents.byteLength, 24);
    centralHeader.writeUInt16LE(nameBytes.byteLength, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(localOffset, 42);
    nameBytes.copy(centralHeader, 46);
    centralParts.push(centralHeader);

    localOffset += localHeader.byteLength + contents.byteLength;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDirectory.byteLength, 12);
  end.writeUInt32LE(localOffset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirectory, end]);
}

function crc32(contents: Buffer): number {
  let checksum = 0xffffffff;
  for (const byte of contents) {
    checksum ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      const mask = -(checksum & 1);
      checksum = (checksum >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (checksum ^ 0xffffffff) >>> 0;
}
