import { minimatch } from "minimatch";
import { loadConfig } from "../config/load-config.js";
import { detectProject } from "../detectors/project.js";
import {
  assertGitRepository,
  getChangedFiles,
  getUnifiedDiff,
  resolveDefaultBase,
} from "../git/diff.js";
import { analyzeRisks } from "../risks/analyze.js";
import { runChecks } from "../runner/run-checks.js";
import type {
  RiskFinding,
  Verdict,
  VerificationReport,
} from "../types.js";

export interface VerifyOptions {
  base?: string;
  timeoutMs?: number;
}

function decideVerdict(
  checksPassed: boolean,
  findings: RiskFinding[],
): Verdict {
  if (!checksPassed || findings.some((item) => item.severity === "block")) {
    return "BLOCK";
  }
  if (findings.some((item) => item.severity === "warn")) return "WARN";
  return "PASS";
}

export async function verifyRepository(
  cwd: string,
  options: VerifyOptions = {},
): Promise<VerificationReport> {
  await assertGitRepository(cwd);
  const config = await loadConfig(cwd);
  const base = options.base ?? config.base ?? (await resolveDefaultBase(cwd));
  const allFiles = await getChangedFiles(cwd, base);
  const changedFiles = allFiles.filter(
    (file) =>
      !config.ignorePaths.some((pattern) =>
        minimatch(file.path, pattern, { dot: true, nocase: true }),
      ),
  );
  const diff = await getUnifiedDiff(cwd, base);
  const project = await detectProject(cwd, config.checks);
  const checks = await runChecks(
    cwd,
    project.checks,
    options.timeoutMs ?? config.timeoutMs,
    config.maxLogLines,
  );
  const findings = analyzeRisks(changedFiles, diff, config.rules);

  if (checks.length === 0) {
    findings.push({
      id: "no-checks",
      message: "No matching verification scripts were found in package.json.",
      paths: ["package.json"],
      severity: "warn",
    });
  }

  return {
    base,
    changedFiles,
    checks,
    findings,
    generatedAt: new Date().toISOString(),
    packageManager: project.packageManager,
    schemaVersion: "1",
    verdict: decideVerdict(
      checks.every((check) => check.passed),
      findings,
    ),
  };
}
