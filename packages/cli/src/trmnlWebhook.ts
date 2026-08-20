import { readFile } from "node:fs/promises";
import { join } from "node:path";

const PLUGIN_UUID_ENV = "TRMNL_PLUGIN_UUID";
const WEBHOOK_URL = "https://trmnl.com/api/custom_plugins/";
const POST_COOLDOWN_MS = 2 * 60 * 1_000;

export interface TrmnlWebhookPush {
  push(html: string): void;
  close(): void;
}

export async function createTrmnlWebhookPush(options: {
  cwd: string;
  env?: Readonly<NodeJS.ProcessEnv>;
  log(message: string): void;
}): Promise<TrmnlWebhookPush | undefined> {
  const pluginUuid = await resolvePluginUuid(
    options.cwd,
    options.env ?? process.env,
  );
  if (pluginUuid === undefined) {
    return undefined;
  }
  const webhookUrl = `${WEBHOOK_URL}${encodeURIComponent(pluginUuid)}`;

  let lastPostAt: number | undefined;
  let pendingHtml: string | undefined;
  let timer: NodeJS.Timeout | undefined;

  return {
    push(html) {
      pendingHtml = html;
      if (timer !== undefined) {
        return;
      }

      const elapsed =
        lastPostAt === undefined ? POST_COOLDOWN_MS : Date.now() - lastPostAt;
      if (elapsed >= POST_COOLDOWN_MS) {
        postLatest();
        return;
      }

      timer = setTimeout(postLatest, POST_COOLDOWN_MS - elapsed);
    },
    close() {
      pendingHtml = undefined;
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
    },
  };

  function postLatest(): void {
    const html = pendingHtml as string;
    pendingHtml = undefined;
    timer = undefined;
    lastPostAt = Date.now();
    void post(html);
  }

  async function post(html: string): Promise<void> {
    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ merge_variables: { html } }),
      });
      options.log(`[react-trmnl] posted to TRMNL (${response.status})`);
    } catch {
      options.log("[react-trmnl] could not post to TRMNL");
    }
  }
}

async function resolvePluginUuid(
  cwd: string,
  env: Readonly<NodeJS.ProcessEnv>,
): Promise<string | undefined> {
  if (env[PLUGIN_UUID_ENV] !== undefined) {
    return normalizedUuid(env[PLUGIN_UUID_ENV]);
  }

  try {
    const contents = await readFile(join(cwd, ".env"), "utf8");
    const match = /^\s*TRMNL_PLUGIN_UUID\s*=([^\r\n]*)$/mu.exec(contents);
    return normalizedUuid(match?.[1]);
  } catch {
    return undefined;
  }
}

function normalizedUuid(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized === undefined || normalized.length === 0
    ? undefined
    : normalized;
}
