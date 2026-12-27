import assert from "node:assert/strict";
import { test } from "node:test";
import { filterTypedDiscardDiagnostics } from "./typed-discard-exemptions.mjs";

test("filters only the approved binding span and unused-variable rule", () => {
  const diagnostic = (filename, code, offset, length) => ({
    filename,
    code,
    labels: [{ span: { offset, length } }],
  });
  const approved = diagnostic("a.ts", "eslint(no-unused-vars)", 10, 6);
  const others = [
    diagnostic("b.ts", approved.code, 10, 6),
    diagnostic("a.ts", "dnd(typed-discards)", 10, 6),
    diagnostic("a.ts", approved.code, 20, 6),
    diagnostic("a.ts", approved.code, 10, 7),
    { code: approved.code },
  ];
  assert.deepEqual(
    filterTypedDiscardDiagnostics(
      [approved, ...others],
      [{ filename: "a.ts", offset: 10, length: 6 }],
    ),
    others,
  );
});

test("type-only unused uses the same exact scoped discard span", () => {
  const diagnostic = {
    filename: "a.ts",
    code: "dnd(type-only-unused)",
    labels: [{ span: { offset: 1, length: 2 } }],
  };
  assert.deepEqual(
    filterTypedDiscardDiagnostics(
      [diagnostic],
      [{ filename: "a.ts", offset: 1, length: 2 }],
    ),
    [],
  );
  assert.deepEqual(filterTypedDiscardDiagnostics([diagnostic], []), [
    diagnostic,
  ]);
});
