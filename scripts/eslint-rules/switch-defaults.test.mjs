import { lintRuleWithOxlint } from "./oxlint-rule-test-support.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { lintLive } from "./live-oxlint-test-support.mjs";

function lint(code, file = "packages/battle-runtime/src/index.ts") {
  return lintRuleWithOxlint(code, "switch-defaults", file);
}

test("rejects a newly introduced fallback branch", () => {
  const messages = lint(
    'function read(value: "a") { switch (value) { case "a": return 1; default: return 0; } }',
  );
  assert.equal(messages.length, 1);
  assert.equal(messages[0].messageId, "newDefault");
});

test("accepts object properties named default and explicit cases", () => {
  assert.deepEqual(
    lint(
      'const options = { default: true }; function read(value: "a") { switch (value) { case "a": return options.default; } }',
    ),
    [],
  );
});

test("rejects a default even when its body has a never guard", () => {
  const messages = lint(
    'function read(value: "a") { switch (value) { case "a": return 1; default: { const exhaustive: never = value; return exhaustive; } } }',
  );
  assert.equal(messages.length, 1);
  assert.equal(messages[0].messageId, "newDefault");
  assert.deepEqual(
    lint(
      'function read(value: "a") { switch (value) { case "a": return 1; } const exhaustive: never = value; return exhaustive; }',
    ),
    [],
  );
});

for (const path of [
  "packages/mcp/src/switch-default-control.ts",
  "packages/surface/src/switch-default-control.ts",
  "packages/surface/src/interpreter/tracer-rule-labels.ts",
]) {
  test(`ordinary root config rejects a new default in ${path}`, async () => {
    const result = lintLive(
      "export function read(value: string) { switch (value) { default: return value; } }",
      path,
    );
    assert.equal(
      result.diagnostics.filter((item) => item.code === "dnd(switch-defaults)")
        .length,
      1,
      JSON.stringify(result),
    );
  });
}

test("App config rejects defaults alongside TypeScript checks", () => {
  const result = lintLive(
    "export function read(value:string){switch(value){default:return value}}",
    "packages/app/src/switch-default-control.ts",
  );
  assert.equal(
    result.diagnostics.filter((item) => item.code === "dnd(switch-defaults)")
      .length,
    1,
    JSON.stringify(result),
  );
});
