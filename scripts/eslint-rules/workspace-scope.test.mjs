import assert from "node:assert/strict";
import { test } from "node:test";
import { lintLive } from "./live-oxlint-test-support.mjs";

for (const path of [
  ".audit/old-checkout/packages/example/src/index.ts",
  ".artifacts/verification/runs/example/artifact.mjs",
  ".scratch/parser/.venv/vendor.js",
  ".agents/skills/installed-tool/scripts/cli.ts",
]) {
  test(`excludes non-workspace input ${path}`, async () => {
    assert.equal(
      lintLive("export const value: any = 1;", path, ["scripts/run-oxlint.mjs"])
        .number_of_files,
      1,
    );
  });
}

for (const path of [
  "packages/example/src/new-source.ts",
  "scripts/new-check.mjs",
]) {
  test(`admits newly authored workspace input ${path}`, async () => {
    const result = lintLive("export const value = 1;", path);
    assert.equal(result.number_of_files, 1);
  });
}
