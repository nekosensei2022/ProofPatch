import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { detectProject } from "../src/detectors/project.js";

describe("detectProject", () => {
  it("detects the package manager and available scripts", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "proofpatch-detector-"));
    await writeFile(
      join(cwd, "package.json"),
      JSON.stringify({
        packageManager: "pnpm@9.1.1",
        scripts: { build: "tsc", typecheck: "tsc --noEmit" },
      }),
    );

    const project = await detectProject(cwd, ["lint", "typecheck", "build"]);

    expect(project.packageManager).toBe("pnpm");
    expect(project.checks.map((check) => check.script)).toEqual([
      "typecheck",
      "build",
    ]);
  });
});
