import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execa } from "execa";
import { describe, expect, it } from "vitest";
import { verifyRepository } from "../src/core/verify.js";

describe("verifyRepository", () => {
  it("verifies a real Git working tree and reports risk evidence", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "proofpatch-integration-"));
    await mkdir(join(cwd, "src", "auth"), { recursive: true });
    await writeFile(
      join(cwd, "package.json"),
      JSON.stringify({
        name: "fixture",
        private: true,
        scripts: { test: "node -e \"process.exit(0)\"" },
      }),
    );
    const authFile = join(cwd, "src", "auth", "session.ts");
    await writeFile(authFile, "export const authenticated = false;\n");

    await execa("git", ["init", "--quiet"], { cwd });
    await execa("git", ["add", "."], { cwd });
    await execa(
      "git",
      [
        "-c",
        "user.name=ProofPatch Test",
        "-c",
        "user.email=test@proofpatch.invalid",
        "commit",
        "--quiet",
        "-m",
        "fixture",
      ],
      { cwd },
    );

    await writeFile(authFile, "export const authenticated = true;\n");
    const report = await verifyRepository(cwd, { base: "HEAD" });

    expect(report.changedFiles).toEqual([
      { path: "src/auth/session.ts", status: "M" },
    ]);
    expect(report.checks).toHaveLength(1);
    expect(report.checks[0]?.passed).toBe(true);
    expect(report.findings.map((finding) => finding.id)).toContain(
      "authentication-without-tests",
    );
    expect(report.verdict).toBe("WARN");
  });
});
