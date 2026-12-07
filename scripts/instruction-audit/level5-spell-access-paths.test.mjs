import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const {
  assertLevelFiveSpellAccessPaths,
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
  (row) => row.rowKind === "spell-unit-pressure",
);
const uniqueSpellCount = (entries) =>
  new Set(entries.map((entry) => entry.candidateUnitId)).size;
const omittedPath = rows.find(
  (row) => row.className === "Sorcerer" && row.candidateUnitId === "fireball",
);
assert.ok(omittedPath);

test("all 110 level-five class access paths match local SRD lists for 42 spell identities", () => {
  assert.equal(rows.length, 110);
  assert.equal(uniqueSpellCount(rows), 42);
  assert.doesNotThrow(() => assertLevelFiveSpellAccessPaths(rows, lines));
});

test("omitting a class path fails even when all 42 spell identities remain", () => {
  const incomplete = rows.filter((row) => row !== omittedPath);
  assert.equal(uniqueSpellCount(incomplete), 42);
  assert.throws(
    () => assertLevelFiveSpellAccessPaths(incomplete, lines),
    /missing.*Sorcerer.*Fireball/,
  );
});

test("a duplicate path replacing the omitted one cannot hide behind unchanged counts", () => {
  const incomplete = rows.filter((row) => row !== omittedPath);
  const duplicated = [...incomplete, incomplete[0]];
  assert.equal(duplicated.length, 110);
  assert.equal(uniqueSpellCount(duplicated), 42);
  assert.throws(
    () => assertLevelFiveSpellAccessPaths(duplicated, lines),
    /duplicate paths 1/,
  );
});

test("unreachable class access and unreadable source shape fail the completeness check", () => {
  assert.throws(
    () =>
      assertLevelFiveSpellAccessPaths(
        [
          ...rows,
          {
            ...omittedPath,
            className: "Paladin",
            concept: "Paladin spell list Fireball",
          },
        ],
        lines,
      ),
    /unexpected.*Paladin.*Fireball/,
  );
  assert.throws(() => assertLevelFiveSpellAccessPaths(rows, []), /expected 0/);
});
