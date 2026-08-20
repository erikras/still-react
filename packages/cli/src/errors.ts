export class CliError extends Error {
  readonly detail?: string;
  readonly hint?: string;

  constructor(
    message: string,
    options: { cause?: unknown; detail?: string; hint?: string } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "CliError";
    this.detail = options.detail;
    this.hint = options.hint;
  }
}

export function formatError(error: unknown): string {
  if (error instanceof CliError) {
    return [
      `[react-trmnl] ${error.message}`,
      error.detail === undefined ? undefined : indent(error.detail.trim()),
      error.hint === undefined ? undefined : `Hint: ${error.hint}`,
    ]
      .filter((line): line is string => line !== undefined && line.length > 0)
      .join("\n");
  }

  if (error instanceof Error) {
    return `[react-trmnl] ${error.stack ?? error.message}`;
  }
  return `[react-trmnl] ${String(error)}`;
}

function indent(value: string): string {
  return value
    .split("\n")
    .map((line) => `  ${line}`)
    .join("\n");
}
