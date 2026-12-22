import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { describeCloudData, mergeCloudData } from "../cloudPreview.js";
import { startDevPreview, type DevPreviewHandle } from "../devPreview.js";
import type { LayoutPayload } from "../devServer.js";
import { renderEntry } from "../renderEntry.js";
import { openEvents } from "./sse.js";

const DESK = `import { useTodoist } from "@still-react/cloud";
export default async function Dashboard({ now }) {
  const tasks = await useTodoist();
  return <screen><text>{tasks[0]?.content} {typeof now?.getTime()}</text></screen>;
}`;
const RENDERED = "Water the plants number";
const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

describe("previewing a desk that uses Still Cloud hooks", () => {
  it.each(["module", "commonjs", undefined])(
    "renders with samples when package.json has type %s",
    async (type) => {
      const project = await cloudProject(type);
      const rendered = await renderEntry(join(project, "Dashboard.tsx"), project, {
        samples: true,
      });
      expect({ text: textOf(rendered.markup), cloud: rendered.cloud }).toEqual({
        text: RENDERED,
        cloud: { live: [], sampled: ["useTodoist"] },
      });
    },
  );

  it("refuses to render samples unless asked to", async () => {
    const project = await cloudProject("module");
    await expect(renderEntry(join(project, "Dashboard.tsx"), project)).rejects.toMatchObject({
      message: 'Could not render "Dashboard.tsx": Still Cloud provider is missing',
      hint: expect.stringContaining("STILL_PREVIEW_KEY") as string,
    });
  });

  it("reads the preview key from .env and says when it cannot use it", async () => {
    const project = await cloudProject("module");
    await writeFile(join(project, ".env"), 'OTHER=1\nSTILL_PREVIEW_KEY="still_preview_test"\n');
    // Nothing listens here, so the key's data cannot be loaded.
    process.env.STILL_PREVIEW_ORIGIN = "http://127.0.0.1:9";
    try {
      const rendered = await renderEntry(join(project, "Dashboard.tsx"), project, {
        samples: true,
      });
      expect(rendered.cloud).toEqual({
        live: [],
        sampled: ["useTodoist"],
        problem: "Could not reach Still Cloud for your data. Showing samples.",
      });
      await expect(renderEntry(join(project, "Dashboard.tsx"), project)).rejects.toThrow(
        "Could not reach Still Cloud for your data.",
      );
    } finally {
      delete process.env.STILL_PREVIEW_ORIGIN;
    }
  });

  it.each(["module", "commonjs"])("shows samples in still dev, and says so (%s)", async (type) => {
    const project = await cloudProject(type);
    const { preview, output } = await startDev(project);
    const events = await openEvents(`${preview.url}__still/events?client=test&layout=full`);
    cleanups.push(() => events.close());
    const hello = (await events.next("hello")).data as { layouts: Record<string, LayoutPayload> };

    expect({
      text: textOf(hello.layouts.full?.html ?? ""),
      notes: hello.layouts.full?.dataNotes,
      said: output.stdout.includes("[still] Full: Sample data: useTodoist."),
      stderr: output.stderr,
    }).toEqual({
      text: RENDERED,
      notes: ["Sample data: useTodoist. Set STILL_PREVIEW_KEY in .env to see your own."],
      said: true,
      stderr: "",
    });
  });

  it("never writes samples to the --output files a device can get", async () => {
    const project = await cloudProject("module");
    const { output } = await startDev(project, join(project, "out/full.liquid"));
    expect(output.stderr).toContain("Still Cloud provider is missing");
    expect(output.stdout).not.toContain("[still] Output:");
  });
});

describe("cloud data messages", () => {
  it("describes each source once, and a hook sampled anywhere as sampled", () => {
    const merged = mergeCloudData([
      { live: ["useWeather", "useCalendar"], sampled: [] },
      undefined,
      { live: [], sampled: ["useWeather"], problem: "Could not reach Still Cloud." },
    ]);
    expect({
      merged: describeCloudData(merged as NonNullable<typeof merged>),
      weatherOnly: describeCloudData({ live: [], sampled: ["useWeather"] }),
      none: mergeCloudData([undefined]),
    }).toEqual({
      merged: [
        "Could not reach Still Cloud.",
        "Sample data: useWeather.",
        "Live data: useCalendar.",
      ],
      weatherOnly: ["Sample data: useWeather."],
      none: undefined,
    });
  });
});

function textOf(markup: string): string | undefined {
  return /<span[^>]*>([^<]*)</u.exec(markup)?.[1];
}

/** A project outside this workspace with @still-react/cloud installed. */
async function cloudProject(type: string | undefined): Promise<string> {
  const project = await mkdtemp(join(tmpdir(), "still-cloud-preview-"));
  cleanups.push(() => rm(project, { recursive: true, force: true }));
  await mkdir(join(project, "node_modules/@still-react"), { recursive: true });
  await symlink(
    fileURLToPath(new URL("../../../cloud", import.meta.url)),
    join(project, "node_modules/@still-react/cloud"),
  );
  await writeFile(join(project, "package.json"), JSON.stringify(type === undefined ? {} : { type }));
  await writeFile(join(project, "Dashboard.tsx"), DESK);
  return project;
}

async function startDev(
  project: string,
  outputPath?: string,
): Promise<{ preview: DevPreviewHandle; output: { stdout: string; stderr: string } }> {
  const framework = join(project, ".framework");
  await mkdir(framework);
  await writeFile(join(framework, "plugins.css"), ".screen{}");
  await writeFile(join(framework, "plugins.js"), "window.__TRMNL_BUILD__ = 'plugins.js v3.4.7';");
  const output = { stdout: "", stderr: "" };
  const layout = (name: string): string => join(project, `${name}.tsx`);
  const preview = await startDevPreview({
    cwd: project,
    layouts: {
      full: layout("Dashboard"),
      "half-horizontal": layout("HalfHorizontal"),
      "half-vertical": layout("HalfVertical"),
      quadrant: layout("Quadrant"),
    },
    ...(outputPath === undefined ? {} : { outputPath }),
    port: 0,
    host: "127.0.0.1",
    open: false,
    framework: { vendoredDirectory: framework },
    io: {
      stdout: { write: (chunk: string) => ((output.stdout += chunk), true) },
      stderr: { write: (chunk: string) => ((output.stderr += chunk), true) },
    },
  });
  cleanups.push(() => preview.close());
  return { preview, output };
}
