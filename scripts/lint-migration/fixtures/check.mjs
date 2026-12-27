import { ESLint } from "eslint";
import parser from "@typescript-eslint/parser";
import tseslint from "typescript-eslint";
const plugin = tseslint.plugin;
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const directory = fileURLToPath(new URL(".", import.meta.url));
const [binary, toolsDirectory] = process.argv.slice(2);
assert.ok(
  binary && toolsDirectory,
  "Supply Oxlint binary and directory containing its backend dependency",
);
const rule = "no-floating-promises";
const lint = async (enabled) => {
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ["**/*.ts"],
        languageOptions: {
          parser,
          parserOptions: { project: join(directory, "tsconfig.json") },
        },
        plugins: { "@typescript-eslint": plugin },
        rules: { ["@typescript-eslint/" + rule]: enabled ? "error" : "off" },
      },
    ],
  });
  return eslint.lintFiles([
    join(directory, "valid.ts"),
    join(directory, "invalid.ts"),
  ]);
};
const baseline = await lint(true);
assert.equal(
  baseline.find((r) => r.filePath.endsWith("/valid.ts")).errorCount,
  0,
);
assert.equal(
  baseline
    .find((r) => r.filePath.endsWith("/invalid.ts"))
    .messages.filter((m) => m.ruleId === "@typescript-eslint/" + rule).length,
  1,
);
assert.equal(
  (await lint(false)).reduce((n, r) => n + r.errorCount, 0),
  0,
);
const temp = mkdtempSync(join(tmpdir(), "oxlint-fixture-"));
try {
  const config = join(temp, "config.json");
  for (const enabled of [true, false]) {
    writeFileSync(
      config,
      JSON.stringify({
        categories: { correctness: "off" },
        rules: { ["typescript/" + rule]: enabled ? "error" : "off" },
      }),
    );
    const result = spawnSync(
      binary,
      ["-c", config, "--type-aware", "--format", "json", directory],
      { cwd: toolsDirectory, encoding: "utf8" },
    );
    assert.ok([0, 1].includes(result.status), result.stderr);
    const diagnostics = JSON.parse(result.stdout).diagnostics;
    const relevant = diagnostics.filter(
      (d) => d.code === "typescript(" + rule + ")",
    );
    assert.equal(relevant.length, enabled ? 1 : 0);
    if (enabled) assert.ok(relevant[0].filename.endsWith("/invalid.ts"));
  }
  console.log(
    "Both linters detect the invalid fixture, accept the valid fixture, and stop detecting it when the rule is disabled.",
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
