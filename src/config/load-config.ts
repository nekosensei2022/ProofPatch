import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import type { ProofPatchConfig } from "../types.js";

const customRuleSchema = z.object({
  id: z.string().min(1),
  message: z.string().min(1),
  paths: z.array(z.string().min(1)).min(1),
  severity: z.enum(["warn", "block"]).default("warn"),
});

const configSchema = z.object({
  base: z.string().min(1).optional(),
  checks: z
    .array(z.string().min(1))
    .nullish()
    .transform((value) => value ?? ["lint", "typecheck", "test", "build"]),
  ignorePaths: z
    .array(z.string().min(1))
    .nullish()
    .transform((value) => value ?? []),
  maxLogLines: z.number().int().min(10).max(1_000).default(80),
  rules: z
    .array(customRuleSchema)
    .nullish()
    .transform((value) => value ?? []),
  timeoutMs: z.number().int().min(1_000).max(3_600_000).default(120_000),
});

export const defaultConfig: ProofPatchConfig = configSchema.parse({});

export async function loadConfig(cwd: string): Promise<ProofPatchConfig> {
  const path = join(cwd, ".proofpatch.yml");

  try {
    await access(path);
  } catch {
    return defaultConfig;
  }

  const source = await readFile(path, "utf8");
  const input: unknown = parse(source);
  return configSchema.parse(input ?? {});
}

export const starterConfig = `# ProofPatch configuration
# base: origin/main
timeoutMs: 120000
maxLogLines: 80
checks:
  - lint
  - typecheck
  - test
  - build
ignorePaths:
  - "**/*.snap"
rules: []
# To add a custom rule, replace the line above with:
# rules:
#   - id: payments
#     paths: ["src/payments/**"]
#     severity: block
#     message: "Payment logic requires a manual review"
`;
