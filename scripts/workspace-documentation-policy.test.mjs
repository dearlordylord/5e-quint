import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { rootDocumentationIssues } from "./workspace-documentation-policy.mjs";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "dnd-documentation-policy-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test("permits the context map and context-owned glossaries", (t) => {
  const root = fixture(t);
  writeFileSync(join(root, "CONTEXT-MAP.md"), "# Context map\n");
  mkdirSync(join(root, "docs/cleanroom"), { recursive: true });
  writeFileSync(
    join(root, "docs/cleanroom/CONTEXT.md"),
    "# Context glossary\n",
  );
  assert.deepEqual(rootDocumentationIssues(root), []);
});

test("rejects an unstaged root glossary and a dangling glossary alias", (t) => {
  for (const kind of ["file", "dangling-alias"]) {
    const root = fixture(t);
    const path = join(root, "CONTEXT.md");
    if (kind === "file") writeFileSync(path, "# Parallel glossary\n");
    else symlinkSync("absent.md", path);
    assert.match(rootDocumentationIssues(root).join("\n"), /CONTEXT-MAP\.md/);
  }
});
