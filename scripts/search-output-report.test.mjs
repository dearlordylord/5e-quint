import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_QUERIES,
  SEARCH_MODES,
  reductionPercent,
  reportTable,
} from "./search-output-report.mjs";

test("reduction is the rounded share of output removed", () => {
  assert.equal(reductionPercent(8_246_960, 485_421), 94);
  assert.equal(reductionPercent(100, 100), 0);
  assert.equal(reductionPercent(0, 0), 0);
});

test("the table has one column per search mode and both cuts", () => {
  const bytes = {
    without: 2000,
    with: 500,
    withoutClipped: 1000,
    withClipped: 900,
  };
  assert.deepEqual(
    SEARCH_MODES.map(({ id }) => id),
    Object.keys(bytes),
  );
  const [header, divider, row] = reportTable([{ query: "Prone", bytes }]).split(
    "\n",
  );
  assert.equal(header.split("|").length, SEARCH_MODES.length + 5);
  assert.match(divider, /^\| --- \| ---: \|/);
  assert.equal(row, "| Prone | 2,000 | 500 | 1,000 | 900 | 75% | 10% |");
});

test("default queries are distinct", () => {
  assert.equal(new Set(DEFAULT_QUERIES).size, DEFAULT_QUERIES.length);
});
