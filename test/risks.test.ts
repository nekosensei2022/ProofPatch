import { describe, expect, it } from "vitest";
import { analyzeRisks } from "../src/risks/analyze.js";

describe("analyzeRisks", () => {
  it("warns when authentication changes without tests", () => {
    const findings = analyzeRisks(
      [{ path: "src/auth/session.ts", status: "M" }],
      "",
      [],
    );

    expect(findings.map((finding) => finding.id)).toContain(
      "authentication-without-tests",
    );
  });

  it("blocks possible secrets without including their value", () => {
    const findings = analyzeRisks(
      [{ path: "src/config.ts", status: "M" }],
      "+const apiKey = \"definitely-a-secret-value\";",
      [],
    );

    const secret = findings.find((finding) => finding.id === "possible-secret");
    expect(secret?.severity).toBe("block");
    expect(secret?.message).not.toContain("definitely-a-secret-value");
  });

  it("applies custom path rules", () => {
    const findings = analyzeRisks(
      [{ path: "src/payments/charge.ts", status: "M" }],
      "",
      [
        {
          id: "payments",
          message: "Payment logic requires review.",
          paths: ["src/payments/**"],
          severity: "block",
        },
      ],
    );

    expect(findings).toContainEqual({
      id: "payments",
      message: "Payment logic requires review.",
      paths: ["src/payments/charge.ts"],
      severity: "block",
    });
  });
});
