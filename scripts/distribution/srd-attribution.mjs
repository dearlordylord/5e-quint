import assert from "node:assert/strict";

const collapseWhitespace = (text) => text.replace(/\s+/g, " ").trim();

export function assertSrdAttribution({ legalText, noticeText, label }) {
  const statement = legalText
    .split(/\r?\n/)
    .filter((line) => line.startsWith("> "))
    .map((line) => line.slice(2))
    .join(" ");
  assert(
    statement.trim(),
    "Local SRD legal source must contain its quoted attribution statement",
  );
  assert(
    collapseWhitespace(noticeText).includes(collapseWhitespace(statement)),
    `${label}: NOTICE must contain the prescribed attribution from .references/srd-5.2.1/legal.md`,
  );
}
