import type { VerificationReport } from "../types.js";

function escapeCell(value: string): string {
  return value.replaceAll("|", "\\|").replaceAll("\n", " ");
}

function checkStatus(check: VerificationReport["checks"][number]): string {
  if (check.passed) return "PASS";
  if (check.failureReason === "timeout") return "TIMEOUT";
  if (check.failureReason === "command-not-found") return "COMMAND NOT FOUND";
  return `FAIL (${check.exitCode})`;
}

export function renderMarkdown(report: VerificationReport): string {
  const checks =
    report.checks.length === 0
      ? "_No verification scripts detected._"
      : [
          "| Check | Command | Result | Duration |",
          "|---|---|---:|---:|",
          ...report.checks.map(
            (check) =>
              `| ${escapeCell(check.name)} | \`${escapeCell(`${check.command} ${check.args.join(" ")}`)}\` | ${checkStatus(check)} | ${check.durationMs}ms |`,
          ),
        ].join("\n");

  const findings =
    report.findings.length === 0
      ? "_No risk findings._"
      : report.findings
          .map((finding) => {
            const paths = finding.paths.length
              ? `\n  - ${finding.paths.map((path) => `\`${path}\``).join("\n  - ")}`
              : "";
            return `- **${finding.severity.toUpperCase()} — ${finding.id}:** ${finding.message}${paths}`;
          })
          .join("\n");

  return `# ProofPatch report

**Verdict:** ${report.verdict}<br>
**Base:** \`${report.base}\`<br>
**Changed files:** ${report.changedFiles.length}<br>
**Generated:** ${report.generatedAt}

## Verification checks

${checks}

## Risk findings

${findings}
`;
}
