import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CheckDefinition } from "../types.js";

type PackageManager = "bun" | "npm" | "pnpm" | "yarn";

interface PackageJson {
  packageManager?: string;
  scripts?: Record<string, string>;
}

export interface DetectedProject {
  checks: CheckDefinition[];
  packageManager: PackageManager;
}

const aliases: Record<string, string[]> = {
  build: ["build"],
  lint: ["lint"],
  test: ["test"],
  typecheck: ["typecheck", "type-check", "check:types", "types"],
};

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function detectPackageManager(
  cwd: string,
  packageManagerField?: string,
): Promise<PackageManager> {
  const declared = packageManagerField?.split("@")[0];
  if (["bun", "npm", "pnpm", "yarn"].includes(declared ?? "")) {
    return declared as PackageManager;
  }

  if (await exists(join(cwd, "pnpm-lock.yaml"))) return "pnpm";
  if (await exists(join(cwd, "yarn.lock"))) return "yarn";
  if (
    (await exists(join(cwd, "bun.lock"))) ||
    (await exists(join(cwd, "bun.lockb")))
  ) {
    return "bun";
  }
  return "npm";
}

function commandFor(
  packageManager: PackageManager,
  script: string,
): Pick<CheckDefinition, "args" | "command"> {
  return {
    command: packageManager,
    args: ["run", script],
  };
}

function resolveScript(
  requested: string,
  scripts: Record<string, string>,
): string | undefined {
  return (aliases[requested] ?? [requested]).find((name) => scripts[name]);
}

export async function detectProject(
  cwd: string,
  requestedChecks: string[],
): Promise<DetectedProject> {
  const packageJsonPath = join(cwd, "package.json");
  if (!(await exists(packageJsonPath))) {
    throw new Error(
      "No package.json found. ProofPatch v0.1 supports JavaScript and TypeScript repositories.",
    );
  }

  const packageJson = JSON.parse(
    await readFile(packageJsonPath, "utf8"),
  ) as PackageJson;
  const scripts = packageJson.scripts ?? {};
  const packageManager = await detectPackageManager(
    cwd,
    packageJson.packageManager,
  );

  const seen = new Set<string>();
  const checks = requestedChecks.flatMap((requested) => {
    const script = resolveScript(requested, scripts);
    if (!script || seen.has(script)) return [];
    seen.add(script);
    const command = commandFor(packageManager, script);
    return [{ ...command, name: requested, script }];
  });

  return { checks, packageManager };
}
