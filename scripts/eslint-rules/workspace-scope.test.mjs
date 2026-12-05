import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { ESLint } from "eslint";

const root = fileURLToPath(new URL("../../", import.meta.url));
const eslint = new ESLint({ cwd: root });

for (const path of [
  ".audit/old-checkout/packages/example/src/index.ts",
  ".artifacts/instruction-audit/runs/example/artifact.mjs",
  ".scratch/parser/.venv/vendor.js",
  ".agents/skills/installed-tool/scripts/cli.ts",
]) {
  test(`excludes non-workspace input ${path}`, async () => {
    assert.equal(await eslint.isPathIgnored(path), true);
  });
}

for (const path of [
  "packages/example/src/new-source.ts",
  "scripts/new-check.mjs",
]) {
  test(`admits newly authored workspace input ${path}`, async () => {
    assert.equal(await eslint.isPathIgnored(path), false);
  });
}
