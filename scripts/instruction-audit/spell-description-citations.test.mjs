import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const { parseMarkdownSpells } = require("../srd521-spell-markdown-audit.cjs");
const {
  spellDescriptionSource,
} = require("../sdk-raw-integration-inventory.cjs");
const corpus = new URL(
  "../../.references/srd-5.2.1/spells.md",
  import.meta.url,
);
const descriptions = parseMarkdownSpells(corpus);
const lines = readFileSync(corpus, "utf8").split("\n");

function row(name) {
  return {
    rowId: `citation:${name}`,
    className: "Wizard",
    concept: `Wizard spell list ${name}`,
  };
}

test("Blink and Glyph of Warding citations resolve their own canonical headings", () => {
  const sources = ["Blink", "Glyph of Warding"].map((name) => {
    const source = spellDescriptionSource(row(name), descriptions);
    assert.equal(lines[source.lineStart - 1], `#### ${name}`);
    assert.equal(source.path, ".references/srd-5.2.1/spells.md");
    return source;
  });
  assert.notEqual(sources[0].lineStart, sources[1].lineStart);
});

test("missing and ambiguous spell headings reject inventory generation", () => {
  assert.throws(
    () => spellDescriptionSource(row("Missing"), descriptions),
    /found 0/,
  );
  const blink = descriptions.find((spell) => spell.name === "Blink");
  assert.throws(
    () => spellDescriptionSource(row("Blink"), [...descriptions, blink]),
    /found 2/,
  );
});

test("every emitted spell-pressure row and scenario group retain canonical description citations", () => {
  const inventory = JSON.parse(
    readFileSync(
      new URL(
        "../../plans/sdk-raw-integration/level1-5-sdk-raw-inventory.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const groups = inventory.scenarioGroups;
  assert.ok(Array.isArray(groups));
  const pressureRows = groups
    .filter((group) => group.rowKinds.includes("spell-unit-pressure"))
    .flatMap((group) => group.rows.map((entry) => ({ group, entry })));
  assert.ok(pressureRows.length > 0);
  for (const { group, entry } of pressureRows) {
    const name =
      require("../level1-7-mining-audit-report.cjs").spellNameFromPressureRow(
        entry,
      );
    const source = entry.spellDescriptionSource;
    assert.ok(source, entry.rowId);
    assert.equal(lines[source.lineStart - 1], `#### ${name}`, entry.rowId);
    assert.ok(
      group.rawSources.includes(`${source.path}:${source.lineStart}`),
      entry.rowId,
    );
  }
});
