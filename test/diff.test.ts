import { describe, expect, it } from "vitest";
import { parseNameStatus } from "../src/git/diff.js";

describe("parseNameStatus", () => {
  it("parses ordinary changes", () => {
    expect(parseNameStatus("M\0src/a.ts\0A\0src/b.ts\0")).toEqual([
      { path: "src/a.ts", status: "M" },
      { path: "src/b.ts", status: "A" },
    ]);
  });

  it("parses renames", () => {
    expect(parseNameStatus("R100\0old.ts\0new.ts\0")).toEqual([
      { path: "new.ts", previousPath: "old.ts", status: "R100" },
    ]);
  });
});
