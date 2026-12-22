// Installs the packed packages into an empty project, as npm install would,
// and renders entries there. The other tests resolve packages to their source.
import { execFile as execFileCallback, spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFile = promisify(execFileCallback);
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const packages = ["core", "react", "trmnl", "cli", "cloud"];
const TIMEOUT_MS = 60_000;

const DASHBOARD = `import { Screen, Text } from "@still-react/react";

export default function Dashboard() {
  return (
    <Screen>
      <Text>Hello from an empty project</Text>
    </Screen>
  );
}
`;

// Still Cloud supplies this data when it renders a desk, so a preview has to.
const DESK = `import { useCalendar, useWeather } from "@still-react/cloud";
import { Screen, Text } from "@still-react/react";

export default async function Dashboard({ now }: { now: Date }) {
  const [events, weather] = await Promise.all([
    useCalendar(),
    useWeather({ latitude: 40.42, longitude: -3.7, timezone: "Europe/Madrid" }),
  ]);
  return (
    <Screen>
      <Text>{\`\${events.length} events, \${weather.condition}, \${typeof now.getTime()}\`}</Text>
    </Screen>
  );
}
`;

const directory = await mkdtemp(join(tmpdir(), "still-install-"));
try {
  const archives = await packAll(join(directory, "archives"));
  const project = join(directory, "project");
  await mkdir(join(project, "src"), { recursive: true });
  await execFile("npm", ["init", "-y"], { cwd: project });
  await execFile("npm", ["install", "--no-audit", "--no-fund", "react@19.0.0", ...archives], {
    cwd: project,
    maxBuffer: 10 * 1024 * 1024,
  });
  await writeFile(join(project, "src/Dashboard.tsx"), DASHBOARD);
  await writeFile(join(project, "src/Desk.tsx"), DESK);

  for (const type of ["module", "commonjs", undefined]) {
    await setPackageType(project, type);
    const label = type === undefined ? 'no "type"' : `"type": "${type}"`;
    await Promise.all([
      assertPreview(project, "src/Dashboard.tsx", /Hello from an empty project/u, label),
      assertPreview(project, "src/Desk.tsx", /4 events, [A-Z]+, number/u, label),
      assertDev(project, "src/Dashboard.tsx", label),
      assertDev(project, "src/Desk.tsx", label),
    ]);
  }
  console.log("\nThe packed packages install and render in an empty project.");
} finally {
  await rm(directory, { recursive: true, force: true });
}

async function packAll(destination) {
  await mkdir(destination, { recursive: true });
  await Promise.all(
    packages.map((name) =>
      execFile("pnpm", ["pack", "--pack-destination", destination], {
        cwd: join(root, "packages", name),
      }),
    ),
  );
  const archives = (await readdir(destination)).map((name) => join(destination, name));
  if (archives.length !== packages.length) {
    throw new Error(`Expected ${packages.length} archives, found ${archives.length}.`);
  }
  return archives;
}

async function setPackageType(project, type) {
  const path = join(project, "package.json");
  const { type: _previous, ...manifest } = JSON.parse(await readFile(path, "utf8"));
  await writeFile(
    path,
    `${JSON.stringify(type === undefined ? manifest : { ...manifest, type }, null, 2)}\n`,
  );
}

async function assertPreview(project, entry, expected, label) {
  const { stdout } = await execFile(join(project, "node_modules/.bin/still"), ["preview", entry], {
    cwd: project,
    timeout: TIMEOUT_MS,
  });
  if (!expected.test(stdout)) {
    throw new Error(`still preview (${label}) did not render ${expected}:\n${stdout}`);
  }
  console.log(`still preview ${entry} (${label}): ok`);
}

/** still dev renders in a long-lived worker with its own module hooks. */
async function assertDev(project, entry, label) {
  const child = spawn(join(project, "node_modules/.bin/still"), ["dev", entry, "--no-open"], {
    cwd: project,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error(`still dev (${label}) did not start:\n${output}`)),
        TIMEOUT_MS,
      );
      const read = (chunk) => {
        output += chunk;
        if (output.includes("[still] Preview: ")) {
          clearTimeout(timeout);
          resolve();
        }
      };
      child.stdout.setEncoding("utf8").on("data", read);
      child.stderr.setEncoding("utf8").on("data", read);
      child.on("exit", (code) => {
        clearTimeout(timeout);
        reject(new Error(`still dev (${label}) exited with code ${code}:\n${output}`));
      });
    });
  } finally {
    child.kill("SIGINT");
  }
  if (!output.includes("Rendered 1 of 1 layout ")) {
    throw new Error(`still dev (${label}) failed to render:\n${output}`);
  }
  console.log(`still dev ${entry} (${label}): ok`);
}
