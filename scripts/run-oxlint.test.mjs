import assert from "node:assert/strict";
import { test } from "node:test";
import { candidateStatus } from "./run-oxlint.mjs";
const empty = { diagnostics: [], exemptions: [] };
const unused = {
  filename: "a.ts",
  code: "eslint(no-unused-vars)",
  labels: [{ span: { offset: 3, length: 2 } }],
};

test("candidate accepts only exact semantic-approved unused bindings", () => {
  const semantic = {
    diagnostics: [],
    exemptions: [{ filename: "a.ts", offset: 3, length: 2 }],
  };
  assert.equal(
    candidateStatus({ diagnostics: [unused] }, semantic, [], []).failed,
    false,
  );
  assert.equal(
    candidateStatus(
      { diagnostics: [{ ...unused, filename: "b.ts" }] },
      semantic,
      [],
      [],
    ).failed,
    true,
  );
  assert.equal(
    candidateStatus({ diagnostics: [unused] }, empty, [], []).failed,
    true,
  );
});

test("warnings and each external protection fail the candidate independently", () => {
  const warning = { code: "typescript(rule)", severity: "warning" };
  assert.equal(
    candidateStatus({ diagnostics: [warning] }, empty, [], []).failed,
    true,
  );
  assert.equal(
    candidateStatus(
      { diagnostics: [] },
      { ...empty, diagnostics: [{}] },
      [],
      [],
    ).failed,
    true,
  );
  assert.equal(
    candidateStatus({ diagnostics: [] }, empty, [{}], []).failed,
    true,
  );
  assert.equal(
    candidateStatus({ diagnostics: [] }, empty, [], [{}]).failed,
    true,
  );
  assert.equal(
    candidateStatus({ diagnostics: [] }, empty, [], []).failed,
    false,
  );
});
