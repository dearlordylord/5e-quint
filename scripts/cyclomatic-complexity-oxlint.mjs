import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export function complexityResults(
  root,
  packages,
  executable = "pnpm",
  prefix = ["exec", "oxlint"],
) {
  const result = spawnSync(
    executable,
    [
      ...prefix,
      "--config",
      "oxlint.complexity.json",
      "--format",
      "json",
      "--disable-nested-config",
      "--threads",
      "2",
      ...packages.map((name) => `packages/${name}/src`),
    ],
    { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (result.error) throw result.error;
  if (result.status !== 0 && result.status !== 1) {
    throw new Error(`Oxlint complexity analysis failed: ${result.stderr}`);
  }
  const report = JSON.parse(result.stdout);
  if (!Number.isInteger(report.number_of_files) || report.number_of_files < 1) {
    throw new Error("Oxlint complexity analysis selected no files");
  }
  const files = new Map();
  for (const diagnostic of report.diagnostics) {
    if (diagnostic.code !== "eslint(complexity)") {
      throw new Error(
        `Unexpected complexity diagnostic: ${JSON.stringify(diagnostic)}`,
      );
    }
    const filePath = resolve(root, diagnostic.filename);
    const messages = files.get(filePath) ?? [];
    const span = diagnostic.labels[0]?.span;
    if (!Number.isInteger(span?.offset) || span.offset < 0) {
      throw new Error("Complexity diagnostic has no source offset");
    }
    const prefix = readFileSync(filePath)
      .subarray(0, span?.offset)
      .toString("utf8");
    const lines = prefix.split("\n");
    messages.push({
      ruleId: "complexity",
      message: diagnostic.message,
      line: lines.length,
      column: lines.at(-1).length + 1,
    });
    files.set(filePath, messages);
  }
  return [...files].map(([filePath, messages]) => ({ filePath, messages }));
}
