import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../src/reporters/markdown.js";
import type { VerificationReport } from "../src/types.js";

describe("renderMarkdown", () => {
  it("renders checks and findings", () => {
    const report: VerificationReport = {
      base: "origin/main",
      changedFiles: [{ path: "src/auth.ts", status: "M" }],
      checks: [
        {
          args: ["run", "test"],
          command: "pnpm",
          durationMs: 42,
          exitCode: 0,
          name: "test",
          output: "ok",
          passed: true,
          script: "test",
          timedOut: false,
        },
      ],
      findings: [
        {
          id: "auth",
          message: "Authentication changed.",
          paths: ["src/auth.ts"],
          severity: "warn",
        },
      ],
      generatedAt: "2026-08-17T00:00:00.000Z",
      packageManager: "pnpm",
      schemaVersion: "1",
      verdict: "WARN",
    };

    const markdown = renderMarkdown(report);
    expect(markdown).toContain("**Verdict:** WARN");
    expect(markdown).toContain("`pnpm run test`");
    expect(markdown).toContain("Authentication changed.");
  });
});
