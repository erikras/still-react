import { runCommand, type CliIo } from "./commands.js";
import { formatError } from "./errors.js";
import { parseCliArgs } from "./parseArgs.js";

export async function runCli(
  argv: readonly string[] = process.argv.slice(2),
  cwd = process.cwd(),
  io: CliIo = { stdout: process.stdout, stderr: process.stderr },
): Promise<number> {
  try {
    const result = parseCliArgs(argv, cwd);
    if (result.type === "message") {
      io.stdout.write(`${result.message}\n`);
      return 0;
    }
    await runCommand(result.options, cwd, io);
    return 0;
  } catch (error) {
    io.stderr.write(`${formatError(error)}\n`);
    return 1;
  }
}
