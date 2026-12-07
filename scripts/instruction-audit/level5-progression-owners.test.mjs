import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const {
  levelFiveClassTableSummaryRecordedClosureEvidence: closureEvidence,
} = require("../sdk-raw-integration-inventory.cjs");
const inventory = JSON.parse(
  readFileSync(
    new URL(
      "../../plans/sdk-raw-integration/level1-5-sdk-raw-inventory.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const obligations = new Set(
  readFileSync(
    new URL(
      "../../plans/rules-kernel-coverage/obligations.jsonl",
      import.meta.url,
    ),
    "utf8",
  )
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line).id),
);
const rows = inventory.level5CompletionRows.filter(
  (row) => row.rowKind === "class-table-summary",
);

test("all twelve table-summary closures link to their own source and existing obligation owners", () => {
  assert.equal(rows.length, 12);
  assert.equal(new Set(rows.map((row) => row.className)).size, 12);
  for (const row of rows) {
    const evidence = row.ownerBoundaryEvidence;
    assert.equal(row.finalDisposition, "non-runtime");
    assert.equal(evidence.className, row.className);
    assert.equal(evidence.closureKind, "sdk-scope-table-only-closure");
    assert.deepEqual(evidence.rawSources, [
      `${row.source.path}:${row.source.lineStart}${row.source.lineEnd === row.source.lineStart ? "" : `-${row.source.lineEnd}`}`,
    ]);
    assert.ok(evidence.obligationIds.length > 0);
    for (const id of evidence.obligationIds) assert.ok(obligations.has(id), id);
    assert.equal(evidence.audit, undefined);
  }
});

test("unmapped class and dangling obligation cannot produce recorded closure evidence", () => {
  const row = rows[0];
  assert.throws(
    () =>
      closureEvidence(
        { ...row, className: "Synthetic unmapped class" },
        "explicit-closure-recorded",
        obligations,
      ),
    /Missing level-5 progression owner mapping/,
  );
  assert.throws(
    () => closureEvidence(row, "explicit-closure-recorded", new Set()),
    /Missing progression obligation/,
  );
});

test("runtime feature rows cannot borrow table-summary closure", () => {
  assert.throws(
    () =>
      closureEvidence(
        { ...rows[0], rowKind: "class-feature-grant" },
        "explicit-closure-recorded",
        obligations,
      ),
    /restricted to non-runtime level-5 class-table summary/,
  );
});
