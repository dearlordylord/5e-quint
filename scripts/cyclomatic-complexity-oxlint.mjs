import { spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";

import { complexitySuppressionDiagnostics } from "./check-inline-suppressions.mjs";

export function complexityResults(
  root,
  packages,
  executable = "pnpm",
  prefix = ["exec", "oxlint"],
) {
  const args = [
    ...prefix,
    "--config",
    "oxlint.complexity.json",
    "--format",
    "json",
    "--disable-nested-config",
    "--threads",
    "2",
    ...packages.map((name) => `packages/${name}/src`),
  ];
  const options = { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 };
  const inventory = spawnSync(executable, [...args, "--debug=files"], options);
  if (inventory.error) throw inventory.error;
  if (inventory.status !== 0 || inventory.stderr.trim() !== "")
    throw new Error(`Oxlint complexity inventory failed: ${inventory.stderr}`);
  const entries = inventory.stdout.trimEnd().split("\n");
  const filesSelected = entries.map((entry) => {
    const file = resolve(root, entry);
    if (
      entry === "" ||
      /[\r\0]/u.test(entry) ||
      !packages.some((name) => {
        const within = relative(resolve(root, "packages", name, "src"), file);
        return (
          within !== "" &&
          within !== ".." &&
          !within.startsWith(`..${sep}`) &&
          !isAbsolute(within)
        );
      }) ||
      !statSync(file).isFile()
    )
      throw new Error(`Invalid Oxlint complexity inventory entry: ${entry}`);
    return file;
  });
  if (
    filesSelected.length === 0 ||
    new Set(filesSelected).size !== filesSelected.length
  )
    throw new Error(
      "Oxlint complexity analysis selected no files or duplicate files",
    );
  const suppressions = complexitySuppressionDiagnostics(filesSelected);
  if (suppressions.length > 0)
    throw new Error(
      suppressions
        .map(
          (diagnostic) =>
            `${relative(root, diagnostic.filename)}:${diagnostic.offset}: ${diagnostic.message}`,
        )
        .join("\n"),
    );
  const result = spawnSync(executable, args, options);
  if (result.error) throw result.error;
  if (result.status !== 0 && result.status !== 1) {
    throw new Error(`Oxlint complexity analysis failed: ${result.stderr}`);
  }
  const report = JSON.parse(result.stdout);
  if (
    !Number.isInteger(report.number_of_files) ||
    report.number_of_files < 1 ||
    report.number_of_files !== filesSelected.length
  ) {
    throw new Error(
      "Oxlint complexity analysis inventory did not match selected files",
    );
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
