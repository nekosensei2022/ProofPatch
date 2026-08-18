import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { runChecks } from "../src/runner/run-checks.js";
import type { CheckDefinition } from "../src/types.js";

function check(command: string, args: string[] = []): CheckDefinition {
  return { args, command, name: "fixture", script: "fixture" };
}

describe("runChecks", () => {
  it("turns a missing command into structured evidence", async () => {
    const [result] = await runChecks(
      tmpdir(),
      [check("proofpatch-command-that-does-not-exist")],
      1_000,
      80,
    );

    expect(result).toMatchObject({
      exitCode: 127,
      failureReason: "command-not-found",
      passed: false,
      timedOut: false,
    });
  });

  it("turns a timeout into structured evidence", async () => {
    const [result] = await runChecks(
      tmpdir(),
      [check(process.execPath, ["-e", "setTimeout(() => {}, 500)"])],
      25,
      80,
    );

    expect(result).toMatchObject({
      exitCode: 124,
      failureReason: "timeout",
      passed: false,
      timedOut: true,
    });
  });
});
