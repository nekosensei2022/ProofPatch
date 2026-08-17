export type Verdict = "PASS" | "WARN" | "BLOCK";
export type RiskSeverity = "warn" | "block";

export interface ChangedFile {
  path: string;
  previousPath?: string;
  status: string;
}

export interface CheckDefinition {
  args: string[];
  command: string;
  name: string;
  script: string;
}

export interface CheckResult extends CheckDefinition {
  durationMs: number;
  exitCode: number;
  output: string;
  passed: boolean;
  timedOut: boolean;
}

export interface RiskFinding {
  id: string;
  message: string;
  paths: string[];
  severity: RiskSeverity;
}

export interface CustomRule {
  id: string;
  message: string;
  paths: string[];
  severity: RiskSeverity;
}

export interface ProofPatchConfig {
  base?: string;
  checks: string[];
  ignorePaths: string[];
  maxLogLines: number;
  rules: CustomRule[];
  timeoutMs: number;
}

export interface VerificationReport {
  base: string;
  changedFiles: ChangedFile[];
  checks: CheckResult[];
  findings: RiskFinding[];
  generatedAt: string;
  packageManager?: string;
  schemaVersion: "1";
  verdict: Verdict;
}
