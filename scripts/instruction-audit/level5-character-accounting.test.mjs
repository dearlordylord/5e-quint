import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
const require = createRequire(import.meta.url);
const {
  srdClassNames,
  classFeatureTableRow,
  classTableProgressionDeltas,
} = require("../srd-unit-inventory.cjs");
const {
  assertLevelFiveCharacterRows,
  assertSeedOwnerBoundaries,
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
const lines = readFileSync(
  new URL("../../.references/srd-5.2.1/classes.md", import.meta.url),
  "utf8",
).split(/\r?\n/);
const rows = inventory.level5CompletionRows.filter(
  (row) => row.levelBand === "level-5",
);
test("level-four to level-five source deltas distinguish Pact Slot level from unchanged slot count", () => {
  for (const className of srdClassNames) {
    const currentFeatureTable = classFeatureTableRow(lines, className, 5);
    const previousFeatureTable = classFeatureTableRow(lines, className, 4);
    assert.ok(currentFeatureTable && previousFeatureTable, className);
    const deltas = classTableProgressionDeltas({
      currentFeatureTable,
      previousFeatureTable,
    });
    assert.ok(
      deltas.some(
        (delta) =>
          delta.column === "Proficiency Bonus" &&
          delta.previousValue === "+2" &&
          delta.currentValue === "+3",
      ),
      className,
    );
    if (className === "Warlock") {
      const slotColumn = currentFeatureTable.header.indexOf("Spell Slots");
      const previousSlotColumn =
        previousFeatureTable.header.indexOf("Spell Slots");
      assert.notEqual(slotColumn, -1);
      assert.notEqual(previousSlotColumn, -1);
      assert.equal(currentFeatureTable.row.cells[slotColumn], "2");
      assert.equal(previousFeatureTable.row.cells[previousSlotColumn], "2");
      assert.ok(
        deltas.some(
          (delta) =>
            delta.column === "Slot Level" &&
            delta.previousValue === "2" &&
            delta.currentValue === "3",
        ),
      );
      assert.equal(
        deltas.some((delta) => delta.column === "Spell Slots"),
        false,
      );
      assert.equal(
        deltas.some((delta) => delta.kind === "spell-slot-count"),
        false,
      );
    }
  }
});
test("twelve class summaries and sixteen feature grants match the local level-five tables", () => {
  assert.equal(
    rows.filter((row) => row.rowKind === "class-table-summary").length,
    12,
  );
  assert.equal(
    rows.filter((row) => row.rowKind === "class-feature-grant").length,
    16,
  );
  assert.doesNotThrow(() => assertLevelFiveCharacterRows(rows, lines));
});
test("replacing unseeded Wild Resurgence with another grant fails despite all seeds and row count surviving", () => {
  const omitted = rows.find(
    (row) => row.candidateUnitId === "druid_wild_resurgence",
  );
  assert.ok(omitted);
  assert.equal(omitted.existingSdkScenario, undefined);
  const duplicate = rows.find(
    (row) =>
      row.rowKind === "class-feature-grant" &&
      row !== omitted &&
      row.existingSdkScenario === undefined,
  );
  assert.ok(duplicate);
  const corrupted = rows.map((row) => (row === omitted ? duplicate : row));
  assert.equal(corrupted.length, 28);
  assert.equal(
    corrupted.filter((row) => row.existingSdkScenario !== undefined).length,
    rows.filter((row) => row.existingSdkScenario !== undefined).length,
  );
  assert.throws(
    () => assertLevelFiveCharacterRows(corrupted, lines),
    /missing.*Wild Resurgence.*duplicate paths 1/,
  );
});
test("a missing class table cannot silently reduce the expected character denominator", () => {
  assert.throws(
    () => assertLevelFiveCharacterRows(rows, []),
    /Missing level-5 class table/,
  );
});
test("future-owner rows cannot acquire SDK seeds before owner promotion", () => {
  assert.doesNotThrow(() =>
    assertSeedOwnerBoundaries(inventory.levelOneFiveRows),
  );
  const future = inventory.level5CompletionRows.find(
    (row) => row.proposedOwnerBoundary === "future-runtime-owner-before-sdk",
  );
  const seeded = inventory.level5CompletionRows.find(
    (row) => row.existingSdkScenario !== undefined,
  );
  assert.ok(future && seeded);
  assert.throws(
    () =>
      assertSeedOwnerBoundaries([
        { ...future, existingSdkScenario: seeded.existingSdkScenario },
      ]),
    /SDK seeds require an existing owner/,
  );
});
