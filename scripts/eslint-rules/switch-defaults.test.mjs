import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { ESLint, Linter } from "eslint";
import parser from "@typescript-eslint/parser";
import existing from "./switch-defaults-existing.json" with { type: "json" };
import rule from "./switch-defaults.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
function lint(code, path = "packages/example/src/index.ts") {
  return new Linter({ cwd: root }).verify(
    code,
    {
      files: ["**/*.ts"],
      languageOptions: { parser },
      plugins: { dnd: { rules: { "switch-defaults": rule } } },
      rules: { "dnd/switch-defaults": "error" },
    },
    { filename: root + path },
  );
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

test("an existing file exception does not allow another switch default", () => {
  const path = Object.keys(existing)[0];
  assert.ok(path, "the frozen existing-site census must be present");
  const code = readFileSync(root + path, "utf8");
  assert.deepEqual(lint(code, path), []);
  const messages = lint(
    code +
      "\nfunction unregisteredFallback(value: string) { switch (value) { default: return value; } }\n",
    path,
  );
  assert.equal(messages.length, 1);
  assert.equal(messages[0].messageId, "newDefault");
});

for (const path of [
  "packages/mcp/src/switch-default-control.ts",
  "packages/surface/src/switch-default-control.ts",
]) {
  test(`ordinary root config rejects a new default in ${path}`, async () => {
    const eslint = new ESLint({ cwd: root });
    const [result] = await eslint.lintText(
      "export function read(value: string) { switch (value) { default: return value; } }",
      { filePath: path },
    );
    assert.equal(
      result.messages.filter((message) => message.fatal).length,
      0,
      JSON.stringify(result.messages),
    );
    assert.equal(
      result.messages.filter(
        (message) => message.ruleId === "dnd/switch-defaults",
      ).length,
      1,
    );
  });
}

test("app config keeps the new-default rule enabled alongside its typed parser", async () => {
  const eslint = new ESLint({ cwd: root });
  const config = await eslint.calculateConfigForFile(
    "packages/app/src/entry.tsx",
  );
  assert.equal(config.rules["dnd/switch-defaults"][0], 2);
});
