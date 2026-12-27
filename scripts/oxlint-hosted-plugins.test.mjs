import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
const require = createRequire(import.meta.url);
const { hooks } = require("../.pnpmfile.cjs");

test("Oxlint host removes only the two rule plugins' ESLint peer", () => {
  for (const name of [
    "eslint-plugin-simple-import-sort",
    "eslint-plugin-sort-destructure-keys",
  ]) {
    const pkg = {
      name,
      peerDependencies: { eslint: "*", unrelated: "1" },
      peerDependenciesMeta: { eslint: { optional: true } },
    };
    assert.equal(hooks.readPackage(pkg), pkg);
    assert.deepEqual(pkg.peerDependencies, { unrelated: "1" });
    assert.deepEqual(pkg.peerDependenciesMeta, {});
  }
  const untouched = { name: "other-plugin", peerDependencies: { eslint: "9" } };
  hooks.readPackage(untouched);
  assert.equal(untouched.peerDependencies.eslint, "9");
});
