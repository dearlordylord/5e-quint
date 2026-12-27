import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

test("Oxlint preserves double assertion and suppression policies", () => {
  const directory = mkdtempSync(join(tmpdir(), "dnd-standard-policy-"));
  try {
    const config = join(directory, "oxlint.json");
    const file = join(directory, "fixture.ts");
    writeFileSync(
      config,
      JSON.stringify({
        categories: { correctness: "off" },
        jsPlugins: [
          {
            name: "standard-policy",
            specifier: resolve("scripts/eslint-rules/standard-oxlint.mjs"),
          },
        ],
        rules: {
          "standard-policy/double-assertion": "error",
          "standard-policy/no-suppression": "error",
        },
      }),
    );
    for (const [source, expected] of [
      ["export const value = 1 as unknown as string;", 1],
      ["export const value = 1 as number;", 0],
      ["// eslint-disable no-unused-vars\nexport const value = 1;", 1],
      ["export const value = '// eslint-disable';", 0],
    ]) {
      writeFileSync(file, source);
      const run = spawnSync(
        process.execPath,
        [
          "node_modules/oxlint/bin/oxlint",
          "--config",
          config,
          "--format",
          "json",
          file,
        ],
        { encoding: "utf8" },
      );
      const result = JSON.parse(run.stdout);
      assert.equal(
        result.diagnostics.length,
        expected,
        run.stdout + run.stderr,
      );
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
