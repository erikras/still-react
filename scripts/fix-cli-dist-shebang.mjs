import { readFile, writeFile } from "node:fs/promises";

const cliPath = new URL("../packages/cli/dist/cli.js", import.meta.url);
const sourceShebang = "#!/usr/bin/env -S node --import tsx";
const distShebang = "#!/usr/bin/env node";
const cli = await readFile(cliPath, "utf8");

if (cli.startsWith(`${sourceShebang}\n`)) {
  await writeFile(cliPath, cli.replace(sourceShebang, distShebang), "utf8");
} else if (!cli.startsWith(`${distShebang}\n`)) {
  throw new Error("Compiled CLI does not have the expected source shebang.");
}
