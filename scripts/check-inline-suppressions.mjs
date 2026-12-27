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
