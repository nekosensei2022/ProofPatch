import { execa } from "execa";
import type {
  CheckDefinition,
  CheckFailureReason,
  CheckResult,
} from "../types.js";

function trimOutput(output: string, maxLines: number): string {
  const lines = output.trim().split("\n");
  if (lines.length <= maxLines) return lines.join("\n");
  return [
    `… ${lines.length - maxLines} earlier lines omitted …`,
    ...lines.slice(-maxLines),
  ].join("\n");
}

export async function runChecks(
  cwd: string,
  checks: CheckDefinition[],
  timeoutMs: number,
  maxLogLines: number,
): Promise<CheckResult[]> {
  const results: CheckResult[] = [];

  for (const check of checks) {
    const startedAt = Date.now();
    try {
      const result = await execa(check.command, check.args, {
        cwd,
        env: { CI: "1", FORCE_COLOR: "0" },
        reject: false,
        timeout: timeoutMs,
      });
      const timedOut = result.timedOut;
      const commandNotFound =
        !timedOut &&
        result.exitCode === undefined &&
        (result.cause as NodeJS.ErrnoException | undefined)?.code === "ENOENT";
      const exitCode = timedOut
        ? 124
        : commandNotFound
          ? 127
          : (result.exitCode ?? 1);
      const failureReason: CheckFailureReason | undefined = timedOut
        ? "timeout"
        : commandNotFound
          ? "command-not-found"
          : exitCode !== 0
            ? "exit-code"
            : undefined;
      const output = [result.stdout, result.stderr, result.shortMessage]
        .filter(Boolean)
        .join("\n");

      results.push({
        ...check,
        durationMs: Date.now() - startedAt,
        exitCode,
        failureReason,
        output: trimOutput(output, maxLogLines),
        passed: exitCode === 0,
        timedOut,
      });
    } catch (error) {
      const cause = error as NodeJS.ErrnoException;
      const commandNotFound = cause.code === "ENOENT";
      results.push({
        ...check,
        durationMs: Date.now() - startedAt,
        exitCode: commandNotFound ? 127 : 1,
        failureReason: commandNotFound ? "command-not-found" : "spawn-error",
        output: trimOutput(
          error instanceof Error ? error.message : String(error),
          maxLogLines,
        ),
        passed: false,
        timedOut: false,
      });
    }
  }

  return results;
}
