#!/usr/bin/env node

import { access, mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Command, InvalidArgumentError } from "commander";
import { ZodError } from "zod";
import { starterConfig } from "./config/load-config.js";
import { verifyRepository } from "./core/verify.js";
import { renderConsole } from "./reporters/console.js";
import { renderMarkdown } from "./reporters/markdown.js";
import { version } from "./version.js";

const program = new Command();

function parseTimeout(value: string): number {
  const timeout = Number(value);
  if (!Number.isInteger(timeout) || timeout < 1_000) {
    throw new InvalidArgumentError("timeout must be an integer of at least 1000ms");
  }
  return timeout;
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

program
  .name("proofpatch")
  .description("Generate deterministic evidence for a code change.")
  .version(version);

program
  .command("init")
  .description("Create a starter .proofpatch.yml configuration")
  .action(async () => {
    const path = join(process.cwd(), ".proofpatch.yml");
    if (await fileExists(path)) {
      throw new Error(".proofpatch.yml already exists; it was not overwritten.");
    }
    await writeFile(path, starterConfig, "utf8");
    console.log("Created .proofpatch.yml");
  });

program
  .command("check")
  .description("Verify the current working tree against a Git base")
  .option("--base <ref>", "Git ref to compare against")
  .option("--output <directory>", "Report output directory", ".proofpatch")
  .option("--timeout <milliseconds>", "Timeout for each check", parseTimeout)
  .option(
    "--format <format>",
    "Terminal output format: console, markdown, or json",
    "console",
  )
  .action(
    async (options: {
      base?: string;
      format: string;
      output: string;
      timeout?: number;
    }) => {
      if (!["console", "json", "markdown"].includes(options.format)) {
        throw new Error("--format must be console, markdown, or json.");
      }

      const cwd = process.cwd();
      const report = await verifyRepository(cwd, {
        base: options.base,
        timeoutMs: options.timeout,
      });
      const outputDirectory = resolve(cwd, options.output);
      const markdown = renderMarkdown(report);

      await mkdir(outputDirectory, { recursive: true });
      await Promise.all([
        writeFile(
          join(outputDirectory, "proof.json"),
          `${JSON.stringify(report, null, 2)}\n`,
          "utf8",
        ),
        writeFile(join(outputDirectory, "report.md"), markdown, "utf8"),
      ]);

      if (options.format === "json") {
        console.log(JSON.stringify(report, null, 2));
      } else if (options.format === "markdown") {
        console.log(markdown);
      } else {
        console.log(renderConsole(report));
        console.log(`\nReport:   ${join(options.output, "report.md")}`);
        console.log(`Evidence: ${join(options.output, "proof.json")}`);
      }

      if (report.verdict === "BLOCK") process.exitCode = 1;
    },
  );

program.parseAsync().catch((error: unknown) => {
  if (error instanceof ZodError) {
    console.error("Invalid .proofpatch.yml:");
    console.error(error.issues.map((issue) => `- ${issue.path.join(".")}: ${issue.message}`).join("\n"));
  } else {
    console.error(error instanceof Error ? error.message : String(error));
  }
  process.exitCode = 2;
});
