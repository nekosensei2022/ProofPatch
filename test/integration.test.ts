import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execa } from "execa";
import { describe, expect, it } from "vitest";
import { verifyRepository } from "../src/core/verify.js";
import { resolveDefaultBase } from "../src/git/diff.js";

async function commitFixture(cwd: string): Promise<void> {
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
}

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
    await commitFixture(cwd);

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

  it.each([
    { packageManager: "npm", version: "10.0.0" },
    { packageManager: "pnpm", version: "9.1.1" },
    { packageManager: "yarn", version: "1.22.22" },
  ])(
    "executes repository scripts with $packageManager",
    async ({ packageManager, version }) => {
      const cwd = await mkdtemp(join(tmpdir(), `proofpatch-${packageManager}-`));
      await mkdir(join(cwd, "src"), { recursive: true });
      await writeFile(
        join(cwd, "package.json"),
        JSON.stringify({
          name: "fixture",
          packageManager: `${packageManager}@${version}`,
          private: true,
          scripts: { verify: "node -e \"process.exit(0)\"" },
        }),
      );
      await writeFile(join(cwd, ".proofpatch.yml"), "checks: [verify]\n");
      const sourcePath = join(cwd, "src", "index.js");
      await writeFile(sourcePath, "export const value = 1;\n");
      await execa("git", ["init", "--quiet", "-b", "main"], { cwd });
      await commitFixture(cwd);

      await writeFile(sourcePath, "export const value = 2;\n");
      const report = await verifyRepository(cwd, { base: "HEAD" });

      expect(report.packageManager).toBe(packageManager);
      expect(report.checks).toHaveLength(1);
      expect(report.checks[0]).toMatchObject({ passed: true, script: "verify" });
      expect(report.verdict).toBe("PASS");
    },
  );

  it("selects a remote main branch as the default base", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "proofpatch-base-"));
    await writeFile(
      join(cwd, "package.json"),
      JSON.stringify({ name: "fixture", private: true }),
    );
    await execa("git", ["init", "--quiet", "-b", "main"], { cwd });
    await commitFixture(cwd);
    await execa("git", ["update-ref", "refs/remotes/origin/main", "HEAD"], {
      cwd,
    });

    await expect(resolveDefaultBase(cwd)).resolves.toBe("origin/main");
  });

  it("selects a local main branch when checking a feature branch", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "proofpatch-feature-base-"));
    await writeFile(
      join(cwd, "package.json"),
      JSON.stringify({ name: "fixture", private: true }),
    );
    await execa("git", ["init", "--quiet", "-b", "main"], { cwd });
    await commitFixture(cwd);
    await execa("git", ["switch", "--quiet", "-c", "feature"], { cwd });

    await expect(resolveDefaultBase(cwd)).resolves.toBe("main");
  });

  it("passes a clean repository with an available build check", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "proofpatch-clean-"));
    await writeFile(
      join(cwd, "package.json"),
      JSON.stringify({
        name: "fixture",
        private: true,
        scripts: { build: "node -e \"process.exit(0)\"" },
      }),
    );
    await execa("git", ["init", "--quiet", "-b", "main"], { cwd });
    await commitFixture(cwd);

    const report = await verifyRepository(cwd);

    expect(report.base).toBe("HEAD");
    expect(report.changedFiles).toEqual([]);
    expect(report.checks).toHaveLength(1);
    expect(report.verdict).toBe("PASS");
  });

  it("warns instead of blocking when no verification scripts exist", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "proofpatch-no-checks-"));
    await writeFile(
      join(cwd, "package.json"),
      JSON.stringify({ name: "fixture", private: true }),
    );
    await execa("git", ["init", "--quiet", "-b", "main"], { cwd });
    await commitFixture(cwd);

    const report = await verifyRepository(cwd);

    expect(report.checks).toEqual([]);
    expect(report.findings).toContainEqual({
      id: "no-checks",
      message: "No matching verification scripts were found in package.json.",
      paths: ["package.json"],
      severity: "warn",
    });
    expect(report.verdict).toBe("WARN");
  });
});
