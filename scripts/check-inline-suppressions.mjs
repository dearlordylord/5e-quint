import { readFileSync } from "node:fs";
import { API } from "@typescript/native/sync";
import {
  getLeadingCommentRanges,
  getTrailingCommentRanges,
} from "@typescript/native/ast/scanner";

export function inlineSuppressionDiagnostics(files) {
  const api = new API();
  const diagnostics = [];
  try {
    for (const filename of files) {
      const lease = api.createSourceFileFromFile(filename);
      try {
        const source = lease.sourceFile;
        const text = source.text;
        const seen = new Set();
        const inspect = (position) => {
          for (const range of [
            ...(getLeadingCommentRanges(text, position) || []),
            ...(getTrailingCommentRanges(text, position) || []),
          ]) {
            if (seen.has(range.pos)) continue;
            seen.add(range.pos);
            if (
              /^\s*(?:eslint|oxlint)-(?:disable|enable)(?:-next-line|-line)?\b/.test(
                text.slice(range.pos + 2, range.end),
              )
            )
              diagnostics.push({
                filename,
                offset: range.pos,
                length: range.end - range.pos,
                message: "MCP and Surface checks cannot be suppressed inline.",
              });
          }
        };
        const visit = (node) => {
          inspect(node.pos);
          inspect(node.end);
          for (const child of node.getChildren()) visit(child);
        };
        visit(source);
      } finally {
        lease.dispose();
      }
    }
    return diagnostics;
  } finally {
    api.close();
  }
}

export function complexitySuppressionDiagnostics(files) {
  const sources = new Map();
  return inlineSuppressionDiagnostics(files).flatMap((diagnostic) => {
    let text = sources.get(diagnostic.filename);
    if (text === undefined) {
      text = readFileSync(diagnostic.filename, "utf8");
      sources.set(diagnostic.filename, text);
    }
    const comment = text.slice(
      diagnostic.offset + 2,
      diagnostic.offset + diagnostic.length,
    );
    const directive =
      /^\s*(?:eslint|oxlint)-disable(?:-next-line|-line)?\b(.*)$/su.exec(
        comment,
      );
    if (!directive) return [];
    const rules = directive[1]
      .replace(/\*\/$/u, "")
      .split(/\s--(?:\s|$)/u, 1)[0]
      .trim();
    if (
      rules !== "" &&
      !rules
        .split(/[\s,]+/u)
        .some((rule) => ["complexity", "eslint/complexity"].includes(rule))
    )
      return [];
    return [
      {
        ...diagnostic,
        message: "Complexity checks cannot be suppressed inline.",
      },
    ];
  });
}
