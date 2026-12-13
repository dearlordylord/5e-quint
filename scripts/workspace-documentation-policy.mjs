import { readdirSync } from "node:fs";

export function rootDocumentationIssues(root) {
  return readdirSync(root).includes("CONTEXT.md")
    ? [
        "Root CONTEXT.md is not a domain owner. Use the authorities in CONTEXT-MAP.md.",
      ]
    : [];
}
