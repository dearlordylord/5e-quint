import { lintRuleWithOxlint } from "./oxlint-rule-test-support.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";

function lint(code) {
  return lintRuleWithOxlint(code, "asserted-membership");
}

for (const code of [
  `function supported(value: number): value is 4 | 6 {
    return SIZES.includes(value as 4 | 6);
  }`,
  `function supported(values: readonly string[]): values is readonly Kind[] {
    return values.every(value => KINDS.includes(value as Kind));
  }`,
  `const supported = (value: string): value is Kind => KINDS["includes"](value as Kind);`,
]) {
  test(`rejects a membership assertion in a predicate: ${code}`, () => {
    assert.deepEqual(
      lint(code).map((message) => message.messageId),
      ["unchecked"],
    );
  });
}

for (const code of [
  `function supported(value: number): value is 4 | 6 {
    return SIZES.some(size => size === value);
  }`,
  `function supported(values: readonly string[]): values is readonly Kind[] {
    return values.every(value => KINDS.some(kind => kind === value));
  }`,
  `function token(input: unknown) {
    if (typeof input !== "string" || input.length === 0) return null;
    return input as TokenId;
  }`,
  `function supported(value: string): value is Kind {
    return KINDS.includes("synthetic" as const);
  }`,
]) {
  test(`preserves a cast-free predicate or unrelated boundary assertion: ${code}`, () => {
    assert.deepEqual(lint(code), []);
  });
}
