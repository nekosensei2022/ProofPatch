import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execa } from "execa";

const root = await mkdtemp(join(tmpdir(), "proofpatch-package-smoke-"));
const packDirectory = join(root, "package");
const fixtureDirectory = join(root, "fixture");

async function run(command, args, cwd) {
  return execa(command, args, { cwd, stdio: "pipe" });
}

try {
  await mkdir(packDirectory, { recursive: true });
  await mkdir(join(fixtureDirectory, "src"), { recursive: true });

  await run("pnpm", ["pack", "--pack-destination", packDirectory], process.cwd());
  const tarballName = (await readdir(packDirectory)).find((name) =>
    name.endsWith(".tgz"),
  );
  if (!tarballName) throw new Error("pnpm pack did not produce a tarball");

  await writeFile(
    join(fixtureDirectory, "package.json"),
    `${JSON.stringify(
      {
        name: "proofpatch-package-smoke",
        private: true,
        scripts: { test: "node -e \"process.exit(0)\"" },
      },
      null,
      2,
    )}\n`,
  );
  await writeFile(join(fixtureDirectory, ".gitignore"), "node_modules/\n.proofpatch/\n");
  const sourcePath = join(fixtureDirectory, "src", "index.js");
  await writeFile(sourcePath, "export const value = 1;\n");

  const tarballPath = join(packDirectory, tarballName);
  await run(
    "npm",
    ["install", "--no-audit", "--no-fund", tarballPath],
    fixtureDirectory,
  );
  await run("git", ["init", "--quiet", "-b", "main"], fixtureDirectory);
  await run("git", ["add", "."], fixtureDirectory);
  await run(
    "git",
    [
      "-c",
      "user.name=ProofPatch Smoke Test",
      "-c",
      "user.email=smoke@proofpatch.invalid",
      "commit",
      "--quiet",
      "-m",
      "fixture",
    ],
    fixtureDirectory,
  );

  await writeFile(sourcePath, "export const value = 2;\n");
  await run("npm", ["exec", "--", "proofpatch", "init"], fixtureDirectory);
  const check = await run(
    "npm",
    ["exec", "--", "proofpatch", "check", "--base", "HEAD"],
    fixtureDirectory,
  );
  const proof = JSON.parse(
    await readFile(join(fixtureDirectory, ".proofpatch", "proof.json"), "utf8"),
  );

  if (proof.verdict !== "PASS") {
    throw new Error(`installed package returned ${proof.verdict}`);
  }
  if (!check.stdout.includes("Verdict: PASS")) {
    throw new Error("installed CLI did not print a PASS verdict");
  }

  console.log(`Package smoke test passed: ${tarballName}`);
} finally {
  await rm(root, { recursive: true, force: true });
}
