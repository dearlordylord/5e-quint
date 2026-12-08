const plainText = (value) =>
  value
    .replace(/<[^>]*>/gu, "")
    .replace(/\s+/gu, " ")
    .trim();

const span = (attributes, name) => {
  const match = attributes.match(
    new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "iu"),
  );
  if (match === null) return 1;
  const value = match[1] ?? match[2] ?? match[3];
  const count = Number(value);
  return /^[1-9]\d*$/u.test(value) && Number.isSafeInteger(count)
    ? count
    : null;
};

const rowWidth = (cells) =>
  cells.reduce((width, cell) => width + cell.colspan, 0);
const expectedAbilityLabels = Array.from({ length: 3 }, (_, group) => [
  ["MOD", group * 4 + 2],
  ["SAVE", group * 4 + 3],
]).flat();

const matchesAbilityHeader = (layout, hasRowspan) =>
  !hasRowspan &&
  layout.columns === 12 &&
  JSON.stringify(layout.labels) === JSON.stringify(expectedAbilityLabels);

export function evaluateHtmlTableLayout({ sourcePath, contents }) {
  const tables = [...contents.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/giu)];
  return tables.reduce(
    (result, table) => {
      const rows = [...table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/giu)].map(
        (row) =>
          [...row[1].matchAll(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1>/giu)].map(
            (cell) => ({
              tag: cell[1].toLowerCase(),
              colspan: span(cell[2], "colspan"),
              rowspan: span(cell[2], "rowspan"),
              text: plainText(cell[3]),
            }),
          ),
      );
      const line = contents.slice(0, table.index).split("\n").length;
      const anchor = { sourcePath, line };
      if (
        rows.some((row) =>
          row.some((cell) => cell.colspan === null || cell.rowspan === null),
        )
      ) {
        return {
          ...result,
          issues: [...result.issues, { ...anchor, kind: "invalid-span" }],
        };
      }
      const ability = rows.some(
        (row) =>
          row[0]?.text === "STR" &&
          row.some((cell) => cell.text === "DEX") &&
          row.some((cell) => cell.text === "CON"),
      );
      const header = rows[0] ?? [];
      const layout = header.reduce(
        ({ columns, labels }, cell) => ({
          columns: columns + cell.colspan,
          labels: cell.text === "" ? labels : [...labels, [cell.text, columns]],
        }),
        { columns: 0, labels: [] },
      );
      const hasRowspan = rows.some((row) =>
        row.some((cell) => cell.rowspan !== 1),
      );
      const abilityIssues =
        ability && !matchesAbilityHeader(layout, hasRowspan)
          ? [
              {
                ...anchor,
                kind: "ability-header",
                expected: expectedAbilityLabels,
                actual: layout.labels,
                columns: layout.columns,
                hasRowspan,
              },
            ]
          : [];
      const rectangular =
        header.length > 0 &&
        header.every((cell) => cell.tag === "th") &&
        !hasRowspan;
      const widthIssues = rectangular
        ? rows.flatMap((row, rowIndex) =>
            rowWidth(row) === layout.columns
              ? []
              : [
                  {
                    ...anchor,
                    kind: "row-width",
                    row: rowIndex + 1,
                    expected: layout.columns,
                    actual: rowWidth(row),
                  },
                ],
          )
        : [];
      return {
        issues: [...result.issues, ...abilityIssues, ...widthIssues],
        abilityTables: result.abilityTables + Number(ability),
        rectangularTables: result.rectangularTables + Number(rectangular),
      };
    },
    { issues: [], abilityTables: 0, rectangularTables: 0 },
  );
}
