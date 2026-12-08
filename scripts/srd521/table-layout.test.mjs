import assert from "node:assert/strict";
import test from "node:test";
import { evaluateHtmlTableLayout } from "./table-layout.mjs";

const cells = (values, tag = "td") =>
  values.map((value) => `<${tag}>${value}</${tag}>`).join("");
const table = (rows) =>
  `<table>\n${rows.map((row) => `<tr>${row}</tr>`).join("\n")}\n</table>`;
const abilityRows = [
  ["STR", "16", "+3", "+3", "DEX", "10", "+0", "+0", "CON", "10", "+0", "+0"],
  ["INT", "6", "−2", "−2", "WIS", "12", "+1", "+1", "CHA", "8", "−1", "−1"],
].map((row) => cells(row));
const goodHeader = '<td colspan="2"></td><td>MOD</td><td>SAVE</td>'.repeat(3);
const evaluate = (contents) =>
  evaluateHtmlTableLayout({ sourcePath: "synthetic.md", contents });
const textOnly = (value) => value.replace(/<[^>]*>/gu, "").replace(/\s/gu, "");

test("ability header positions account for colspan and preserve valid markup", () => {
  const contents = table([goodHeader, ...abilityRows]);
  assert.deepEqual(evaluate(contents), {
    issues: [],
    abilityTables: 1,
    rectangularTables: 0,
  });
  assert.deepEqual(
    evaluate(contents.replaceAll('<td colspan="2"></td>', "<td></td><td></td>"))
      .issues,
    [],
  );
  assert.deepEqual(
    evaluate(contents.replaceAll("MOD", "<strong>MOD</strong>")).issues,
    [],
  );
});

test("both historical shifted ability headers fail despite identical text", () => {
  const canonical = table([goodHeader, ...abilityRows]);
  for (const header of [
    "<td>MOD</td><td>SAVE</td><td></td>".repeat(2) +
      '<td>MOD</td><td>SAVE</td><td colspan="4"></td>',
    "<td></td><td>MOD</td><td>SAVE</td>".repeat(3) + '<td colspan="3"></td>',
  ]) {
    const contents = table([header, ...abilityRows]);
    assert.equal(textOnly(contents), textOnly(canonical));
    assert.deepEqual(
      evaluate(contents).issues.map(({ kind }) => kind),
      ["ability-header"],
    );
  }
});

test("progression rows must match both levels of a colspan header", () => {
  const headers = [
    cells(["Level", "Features"], "th") + '<th colspan="3">Slots</th>',
    cells(["", "", "1", "2", "3"], "th"),
  ];
  const levels = Array.from({ length: 20 }, (_, index) =>
    cells([String(index + 1), "Synthetic", "2", "—", "—"]),
  );
  const canonical = table([...headers, ...levels]);
  const extraCells = table([
    ...headers,
    ...levels.map((row) => row + "<td></td>"),
  ]);
  assert.equal(textOnly(extraCells), textOnly(canonical));
  assert.deepEqual(evaluate(canonical), {
    issues: [],
    abilityTables: 0,
    rectangularTables: 1,
  });
  const issues = evaluate(extraCells).issues;
  assert.equal(issues.length, 20);
  assert(
    issues.every(
      ({ kind, expected, actual }) =>
        kind === "row-width" && expected === 5 && actual === 6,
    ),
  );
  assert.deepEqual(
    issues.map(({ row }) => row),
    Array.from({ length: 20 }, (_, index) => index + 3),
  );
  assert.equal(
    evaluate(table([headers[0], cells(["", "", "1", "2"], "th"), ...levels]))
      .issues[0].row,
    2,
  );
});

test("malformed spans fail instead of being treated as one column", () => {
  for (const value of ["0", "-1", "bogus", "1.5", "9007199254740992"]) {
    assert.equal(
      evaluate(
        table([
          goodHeader.replace('colspan="2"', `colspan="${value}"`),
          ...abilityRows,
        ]),
      ).issues[0].kind,
      "invalid-span",
    );
  }
});

test("rowspan tables and unrelated Markdown are outside rectangular-width scope", () => {
  assert.deepEqual(evaluate("No HTML table here."), {
    issues: [],
    abilityTables: 0,
    rectangularTables: 0,
  });
  const contents = table([
    '<th rowspan="2">Heading</th><th>Value</th>',
    cells(["next"]),
  ]);
  assert.equal(evaluate(contents).rectangularTables, 0);
  assert.deepEqual(evaluate(contents).issues, []);
});

test("ability rows cannot shift header labels with rowspan", () => {
  const canonical = table([goodHeader, ...abilityRows]);
  const shifted = canonical.replace('colspan="2"', 'colspan="2" rowspan="2"');
  assert.equal(textOnly(shifted), textOnly(canonical));
  assert.equal(evaluate(shifted).issues[0].kind, "ability-header");
  assert.equal(evaluate(shifted).issues[0].hasRowspan, true);
});

test("semantic header cells remain in both ability and rectangular scopes", () => {
  const contents = table([goodHeader.replaceAll("td", "th"), ...abilityRows]);
  assert.deepEqual(evaluate(contents), {
    issues: [],
    abilityTables: 1,
    rectangularTables: 1,
  });
  const extraCell = contents.replace("</tr>", "<th></th></tr>");
  assert(
    evaluate(extraCell).issues.some(({ kind }) => kind === "ability-header"),
  );
  assert(evaluate(extraCell).issues.some(({ kind }) => kind === "row-width"));
});
