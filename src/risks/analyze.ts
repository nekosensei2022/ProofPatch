import { minimatch } from "minimatch";
import type {
  ChangedFile,
  CustomRule,
  RiskFinding,
} from "../types.js";

const testPathPattern = /(^|\/)(__tests__|test|tests|spec)(\/|\.)|\.(test|spec)\.[^/]+$/i;

function matchingPaths(
  files: ChangedFile[],
  predicate: (path: string) => boolean,
): string[] {
  return files.map((file) => file.path).filter(predicate);
}

function addedLines(diff: string): string[] {
  return diff
    .split("\n")
    .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
    .map((line) => line.slice(1));
}

export function analyzeRisks(
  files: ChangedFile[],
  diff: string,
  customRules: CustomRule[],
): RiskFinding[] {
  const findings: RiskFinding[] = [];
  const authPaths = matchingPaths(files, (path) =>
    /(^|\/)(auth|authentication|authorization|permissions?|rbac|acl)(\/|\.|$)/i.test(
      path,
    ),
  );
  const testPaths = matchingPaths(files, (path) => testPathPattern.test(path));

  if (authPaths.length > 0) {
    findings.push({
      id: "authentication-change",
      message: "Authentication or authorization code changed.",
      paths: authPaths,
      severity: "warn",
    });
    if (testPaths.length === 0) {
      findings.push({
        id: "authentication-without-tests",
        message: "Authentication changed without a corresponding test-file change.",
        paths: authPaths,
        severity: "warn",
      });
    }
  }

  const migrationPaths = matchingPaths(files, (path) =>
    /(^|\/)(migrations?|schema)(\/|\.|$)/i.test(path),
  );
  if (migrationPaths.length > 0) {
    findings.push({
      id: "database-change",
      message: "A database schema or migration changed.",
      paths: migrationPaths,
      severity: "warn",
    });
  }

  const dependencyPaths = matchingPaths(files, (path) =>
    /(^|\/)(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?)$/i.test(
      path,
    ),
  );
  if (dependencyPaths.length > 0) {
    findings.push({
      id: "dependency-change",
      message: "Project dependencies or a lockfile changed.",
      paths: dependencyPaths,
      severity: "warn",
    });
  }

  const deliveryPaths = matchingPaths(files, (path) =>
    /(^|\/)(\.github\/workflows|deploy|deployment|infra)(\/|$)|(^|\/)(Dockerfile|docker-compose[^/]*)$/i.test(
      path,
    ),
  );
  if (deliveryPaths.length > 0) {
    findings.push({
      id: "delivery-change",
      message: "CI, deployment, infrastructure, or container configuration changed.",
      paths: deliveryPaths,
      severity: "warn",
    });
  }

  const secretPattern =
    /-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:api[_-]?key|client[_-]?secret|password|access[_-]?token)\s*[:=]\s*["'][^"'${}]{8,}["']/i;
  if (addedLines(diff).some((line) => secretPattern.test(line))) {
    findings.push({
      id: "possible-secret",
      message: "The diff appears to add a credential or private key. The value is not included in this report.",
      paths: [],
      severity: "block",
    });
  }

  for (const rule of customRules) {
    const paths = matchingPaths(files, (path) =>
      rule.paths.some((pattern) =>
        minimatch(path, pattern, { dot: true, nocase: true }),
      ),
    );
    if (paths.length > 0) {
      findings.push({
        id: rule.id,
        message: rule.message,
        paths,
        severity: rule.severity,
      });
    }
  }

  return findings;
}
