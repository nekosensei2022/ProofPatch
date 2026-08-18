import { execa } from "execa";
import type { ChangedFile } from "../types.js";

export function parseNameStatus(raw: string): ChangedFile[] {
  const fields = raw.split("\0");
  if (fields.at(-1) === "") fields.pop();

  const files: ChangedFile[] = [];
  let index = 0;

  while (index < fields.length) {
    const status = fields[index++];
    if (!status) continue;

    if (status.startsWith("R") || status.startsWith("C")) {
      const previousPath = fields[index++];
      const path = fields[index++];
      if (previousPath && path) files.push({ path, previousPath, status });
      continue;
    }

    const path = fields[index++];
    if (path) files.push({ path, status });
  }

  return files;
}

export async function assertGitRepository(cwd: string): Promise<void> {
  const result = await execa("git", ["rev-parse", "--is-inside-work-tree"], {
    cwd,
    reject: false,
  });

  if (result.exitCode !== 0 || result.stdout.trim() !== "true") {
    throw new Error("ProofPatch must run inside a Git repository.");
  }
}

async function referenceExists(cwd: string, reference: string): Promise<boolean> {
  const result = await execa(
    "git",
    ["rev-parse", "--verify", "--quiet", `${reference}^{commit}`],
    { cwd, reject: false },
  );
  return result.exitCode === 0;
}

export async function resolveDefaultBase(cwd: string): Promise<string> {
  const remoteHead = await execa(
    "git",
    ["symbolic-ref", "--quiet", "--short", "refs/remotes/origin/HEAD"],
    { cwd, reject: false },
  );
  if (
    remoteHead.exitCode === 0 &&
    remoteHead.stdout &&
    (await referenceExists(cwd, remoteHead.stdout.trim()))
  ) {
    return remoteHead.stdout.trim();
  }

  for (const reference of ["origin/main", "origin/master"]) {
    if (await referenceExists(cwd, reference)) return reference;
  }

  const branch = await execa("git", ["branch", "--show-current"], {
    cwd,
    reject: false,
  });
  const currentBranch = branch.stdout.trim();
  for (const reference of ["main", "master"]) {
    if (reference !== currentBranch && (await referenceExists(cwd, reference))) {
      return reference;
    }
  }

  return "HEAD";
}

export async function getChangedFiles(
  cwd: string,
  base: string,
): Promise<ChangedFile[]> {
  const result = await execa(
    "git",
    ["diff", "--name-status", "-z", "--find-renames", base, "--"],
    { cwd, reject: false },
  );

  if (result.exitCode !== 0) {
    throw new Error(
      `Could not compare against ${base}: ${result.stderr.trim() || "unknown Git error"}`,
    );
  }

  return parseNameStatus(result.stdout);
}

export async function getUnifiedDiff(cwd: string, base: string): Promise<string> {
  const result = await execa(
    "git",
    ["diff", "--unified=0", "--no-ext-diff", base, "--"],
    { cwd, reject: false },
  );

  if (result.exitCode !== 0) {
    throw new Error(
      `Could not read the diff against ${base}: ${result.stderr.trim() || "unknown Git error"}`,
    );
  }

  return result.stdout;
}
