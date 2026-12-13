import assert from "node:assert/strict";
import { test } from "node:test";
import { Linter } from "eslint";
import parser from "@typescript-eslint/parser";
import rule from "./shared-fixed-values.mjs";

const lint = (code) =>
  new Linter().verify(
    code,
    {
      files: ["**/*.ts"],
      languageOptions: { parser },
      plugins: { dnd: { rules: { "shared-fixed-values": rule } } },
      rules: { "dnd/shared-fixed-values": "error" },
    },
    { filename: "fixture.ts" },
  );

const invalid = {
  "real MBT result vocabulary": `export const MBT_WITNESS_LAST_RESULTS = ["init", "needsHoles", "resolved", "invalid"] as const; type MbtLastResult = "init" | "needsHoles" | "resolved" | "invalid";`,
  "real Animals section vocabulary across scopes": `type ProcedureSection = "actions" | "bonusActions" | "reactions"; function check() { const sections = ["actions", "bonusActions", "reactions"] as const; }`,
  "an unrelated first tuple does not hide the owner": `const CSS_CLASSES = ["a", "b"] as const; const VALUES = ["a", "b"] as const; type Value = "a" | "b";`,
  "union ordering does not create a second vocabulary": `const VALUES = ["b", "a"] as const; type Value = "a" | "b";`,
  "satisfies preserves the const owner": `const VALUES = ["a", "b"] as const satisfies readonly string[]; type Value = "a" | "b";`,
  "number and boolean scalar sets": `const VALUES = [-1, 0, true] as const; type Value = true | -1 | 0;`,
};
for (const [name, code] of Object.entries(invalid))
  test(`rejects ${name}`, () => {
    const messages = lint(code);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].messageId, "duplicate");
  });

const valid = {
  "unrelated domains with coincidentally equal strings": `const CSS_CLASSES = ["success", "failure"] as const; type OperationOutcome = "success" | "failure";`,
  "different domain qualifiers share no owner": `const SAVE_RESULTS = ["success", "failure"] as const; type AttackResult = "success" | "failure";`,
  "derived union": `const VALUES = ["a", "b"] as const; type Value = typeof VALUES[number];`,
  "type-only closed union": `type Value = "a" | "b";`,
  "different value domains": `const VALUES = ["a", "b"] as const; type Value = "a" | "c";`,
  "branded domain distinction": `const VALUES = ["a", "b"] as const; type Value = ("a" | "b") & { readonly domain: unique symbol };`,
  "dynamic array is not a closed vocabulary": `const VALUES = ["a", ...other] as const; type Value = "a" | "b";`,
  "unasserted mutable array": `const values = ["a", "b"]; type Value = "a" | "b";`,
  "numeric text differs from numeric facts": `const VALUES = ["1", "2"] as const; type Value = 1 | 2;`,
};
for (const [name, code] of Object.entries(valid))
  test(`accepts ${name}`, () => assert.deepEqual(lint(code), []));
