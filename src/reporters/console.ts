import pc from "picocolors";
import type { VerificationReport } from "../types.js";
import { version } from "../version.js";

function verdictLabel(verdict: VerificationReport["verdict"]): string {
  if (verdict === "PASS") return pc.green(pc.bold(verdict));
  if (verdict === "WARN") return pc.yellow(pc.bold(verdict));
  return pc.red(pc.bold(verdict));
}

function checkResult(check: VerificationReport["checks"][number]): string {
  if (check.passed) return `passed in ${check.durationMs}ms`;
  if (check.failureReason === "timeout") {
    return `timed out after ${check.durationMs}ms`;
  }
  if (check.failureReason === "command-not-found") {
    return `command not found: ${check.command}`;
  }
  return `failed with exit code ${check.exitCode}`;
}

export function renderConsole(report: VerificationReport): string {
  const lines = [
    pc.bold(`ProofPatch ${version}`),
    "",
    `Changed: ${report.changedFiles.length} file(s) against ${report.base}`,
    `Runner:  ${report.packageManager ?? "unknown"}`,
    "",
  ];

  for (const check of report.checks) {
    const icon = check.passed ? pc.green("✓") : pc.red("✗");
    lines.push(
      `${icon} ${check.name} — ${checkResult(check)} (${check.command} run ${check.script})`,
    );
  }

  if (report.checks.length === 0) lines.push(pc.yellow("! No checks detected"));

  if (report.findings.length > 0) {
    lines.push("");
    for (const finding of report.findings) {
      const icon = finding.severity === "block" ? pc.red("✗") : pc.yellow("!");
      lines.push(`${icon} ${finding.message}`);
      for (const path of finding.paths) lines.push(pc.dim(`  ${path}`));
    }
  }

  lines.push("", `Verdict: ${verdictLabel(report.verdict)}`);
  return lines.join("\n");
}
