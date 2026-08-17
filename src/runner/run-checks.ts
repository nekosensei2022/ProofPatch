import { execa } from "execa";
import type { CheckDefinition, CheckResult } from "../types.js";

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
    const result = await execa(check.command, check.args, {
      cwd,
      env: { CI: "1", FORCE_COLOR: "0" },
      reject: false,
      timeout: timeoutMs,
    });
    const output = [result.stdout, result.stderr].filter(Boolean).join("\n");
    const exitCode = result.exitCode ?? 1;

    results.push({
      ...check,
      durationMs: Date.now() - startedAt,
      exitCode,
      output: trimOutput(output, maxLogLines),
      passed: exitCode === 0,
      timedOut: result.timedOut,
    });
  }

  return results;
}
