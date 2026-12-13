import assert from "node:assert/strict";
import test from "node:test";
import { reductionPercent, reportTable } from "./search-output-report.mjs";

test("reduction is the rounded share of output removed", () => {
  assert.equal(reductionPercent(8_246_960, 485_421), 94);
  assert.equal(reductionPercent(100, 100), 0);
  assert.equal(reductionPercent(0, 0), 0);
});

test("the table has a column per search mode and both cuts", () => {
  const bytes = {
    without: 2000,
    with: 500,
    withoutClipped: 1000,
    withClipped: 900,
  };
  const [header, divider, row] = reportTable([{ query: "Prone", bytes }]).split(
    "\n",
  );
  assert.equal(
    header,
    "| Query | Without .rgignore | With .rgignore | Without, -M 500 | With, -M 500 | Cut | Cut (clipped) |",
  );
  assert.equal(divider, "| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
  assert.equal(row, "| Prone | 2,000 | 500 | 1,000 | 900 | 75% | 10% |");
});

test("a query cannot break its table row", () => {
  const bytes = { without: 1, with: 1, withoutClipped: 1, withClipped: 1 };
  const [, , row] = reportTable([{ query: "a|b\nc", bytes }]).split("\n");
  assert.equal(row, "| a\\|b c | 1 | 1 | 1 | 1 | 0% | 0% |");
});
