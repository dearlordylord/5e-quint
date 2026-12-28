import assert from "node:assert/strict";
import { test } from "node:test";
import { lintLive } from "./eslint-rules/live-oxlint-test-support.mjs";
import files from "./eslint-rules/explicit-call-results-files.json" with { type: "json" };
import config from "../oxlint.config.ts";

const file = files.at(-1);

test("typed discard scope is the original fourteen explicit-result files", () => {
  const scoped = config.overrides.filter(
    (entry) => entry.rules?.["dnd/typed-discards"],
  );
  assert.equal(scoped.length, 1);
  assert.deepEqual(scoped[0].files, files);
  assert.equal(files.length, 14);
});

for (const [name, body, invalid] of [
  ["unannotated const", "const _count = Math.abs(-1); return _count;", true],
  ["annotated let", "let _count: number = Math.abs(-1); return _count;", true],
  [
    "annotated const",
    "const _count: number = Math.abs(-1); return _count;",
    false,
  ],
  ["ordinary used binding", "const count = Math.abs(-1); return count;", false],
]) {
  test(`real configuration checks ${name} only in the original scope`, () => {
    const source = `export function probe(): number { ${body} }`;
    const diagnostics = lintLive(source, file).diagnostics;
    assert.equal(
      diagnostics.some((item) => item.code === "dnd(typed-discards)"),
      invalid,
    );
    const outside = lintLive(
      source,
      "packages/battle-runtime/src/lint-typed-discard-fixture.ts",
    ).diagnostics;
    assert.equal(
      outside.some((item) => item.code === "dnd(typed-discards)"),
      false,
    );
  });
}
