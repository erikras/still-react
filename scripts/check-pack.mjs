import { execFile as execFileCallback } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFile = promisify(execFileCallback);
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const packages = ["core", "react", "trmnl", "cli", "cloud"];
const packageVersions = {
  core: "0.4.1",
  react: "0.4.1",
  trmnl: "0.4.1",
  cli: "0.4.1",
  cloud: "0.4.1",
};
const tempDirectory = await mkdtemp(join(tmpdir(), "still-pack-"));

try {
  for (const packageName of packages) {
    const packageDirectory = join(root, "packages", packageName);
    const archivesBefore = new Set(await readdir(tempDirectory));

    await execFile(
      "pnpm",
      ["pack", "--pack-destination", tempDirectory],
      { cwd: packageDirectory },
    );

    const archives = (await readdir(tempDirectory)).filter(
      (entry) => entry.endsWith(".tgz") && !archivesBefore.has(entry),
    );

    if (archives.length !== 1) {
      throw new Error(
        `Expected one archive for @still-react/${packageName}, found ${archives.length}.`,
      );
    }

    const archivePath = join(tempDirectory, archives[0]);
    const { stdout: archiveListing } = await execFile(
      "tar",
      ["-tzf", archivePath],
      { maxBuffer: 10 * 1024 * 1024 },
    );
    const contents = archiveListing
      .split("\n")
      .map((entry) => entry.replace(/^\.\//u, "").replace(/\/$/u, ""))
      .filter(Boolean)
      .sort();

    console.log(`\n@still-react/${packageName}`);
    for (const entry of contents) {
      console.log(`  ${entry}`);
    }

    assertArchiveContents(packageName, contents);

    const { stdout: packedPackageJson } = await execFile(
      "tar",
      ["-xOzf", archivePath, "package/package.json"],
      { maxBuffer: 1024 * 1024 },
    );
    assertPackedMetadata(packageName, JSON.parse(packedPackageJson));
    await rm(archivePath);
  }

  console.log(`\nAll ${packages.length} @still-react package archives are clean and complete.`);
} finally {
  await rm(tempDirectory, { recursive: true, force: true });
}

function assertArchiveContents(packageName, contents) {
  const forbiddenEntries = [
    ["tests", /(^|\/)(?:tests|__tests__)(\/|$)/u],
    ["test files", /(^|\/)[^/]*\.test\./u],
    ["src", /(^|\/)src(\/|$)/u],
    ["coverage", /(^|\/)coverage(\/|$)/u],
    ["node_modules", /(^|\/)node_modules(\/|$)/u],
    ["tsconfig", /(^|\/)tsconfig(?:\.|\/|$)/u],
    ["tsbuildinfo", /\.tsbuildinfo$/u],
  ];

  for (const [label, pattern] of forbiddenEntries) {
    const matches = contents.filter((entry) => pattern.test(entry));
    if (matches.length > 0) {
      throw new Error(
        `@still-react/${packageName} archive contains forbidden ${label}: ${matches.join(", ")}`,
      );
    }
  }

  for (const requiredEntry of ["package/package.json", "package/LICENSE"]) {
    if (!contents.includes(requiredEntry)) {
      throw new Error(
        `@still-react/${packageName} archive is missing ${requiredEntry}.`,
      );
    }
  }

  if (!contents.some((entry) => /^package\/dist\/.+\.js$/u.test(entry))) {
    throw new Error(
      `@still-react/${packageName} archive has no dist JavaScript.`,
    );
  }

  if (!contents.some((entry) => /^package\/dist\/.+\.d\.ts$/u.test(entry))) {
    throw new Error(
      `@still-react/${packageName} archive has no dist declarations.`,
    );
  }

  if (
    packageName === "cli" &&
    !contents.includes("package/dist/cli.js")
  ) {
    throw new Error(
      "@still-react/cli archive is missing its dist/cli.js binary.",
    );
  }
}

function assertPackedMetadata(packageName, metadata) {
  const expectedName = `@still-react/${packageName}`;

  if (metadata.name !== expectedName) {
    throw new Error(
      `${expectedName} packed with unexpected name ${JSON.stringify(metadata.name)}.`,
    );
  }

  const expectedVersion = packageVersions[packageName];
  if (metadata.version !== expectedVersion) {
    throw new Error(
      `${expectedName} packed with unexpected version ${JSON.stringify(metadata.version)}.`,
    );
  }

  if (metadata.private === true) {
    throw new Error(`${expectedName} must not be private.`);
  }

  assertDistPath(expectedName, "main", metadata.main);
  assertDistPath(expectedName, "types", metadata.types);

  const exportPaths = collectStringValues(metadata.exports);
  if (exportPaths.length === 0) {
    throw new Error(`${expectedName} packed without exports.`);
  }
  for (const exportPath of exportPaths) {
    assertDistPath(expectedName, "exports", exportPath);
  }
  // Without it, a project whose package.json lacks "type": "module" cannot
  // load the package: tsx requires it, and "import" does not match a require.
  for (const [subpath, target] of Object.entries(metadata.exports)) {
    if (typeof target !== "object" || target?.default === undefined) {
      throw new Error(`${expectedName} exports[${JSON.stringify(subpath)}] has no "default" condition.`);
    }
  }

  if (packageName === "cli") {
    if (
      typeof metadata.bin !== "object" ||
      metadata.bin === null ||
      metadata.bin.still !== "./dist/cli.js"
    ) {
      throw new Error(
        "@still-react/cli packed bin must point to ./dist/cli.js.",
      );
    }
  }
}

function assertDistPath(packageName, field, value) {
  if (typeof value !== "string" || !/^\.\/dist\//u.test(value)) {
    throw new Error(
      `${packageName} packed ${field} must point into dist, received ${JSON.stringify(value)}.`,
    );
  }
}

function collectStringValues(value) {
  if (typeof value === "string") {
    return [value];
  }

  if (typeof value !== "object" || value === null) {
    return [];
  }

  return Object.values(value).flatMap(collectStringValues);
}
