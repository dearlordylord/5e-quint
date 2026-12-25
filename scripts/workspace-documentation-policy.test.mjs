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

test("rejects broken relative links and broken markdown anchors", (t) => {
  const root = fixture(t);
  mkdirSync(join(root, "docs/agents"), { recursive: true });
  writeFileSync(
    join(root, "docs/agents/target.md"),
    "# Target\n\n## R2: Reactions — General Rules\n",
  );
  writeFileSync(
    join(root, "CONTEXT-MAP.md"),
    [
      "[Valid](docs/agents/target.md#r2-reactions--general-rules)",
      "[Missing file](docs/agents/missing.md)",
      "[Bad anchor](docs/agents/target.md#does-not-exist)",
      "`[Ignored inline](docs/agents/nope.md)`",
    ].join("\n") + "\n",
  );
  const issues = rootDocumentationIssues(root);
  assert.equal(issues.length, 2);
  assert.match(issues[0], /broken link target docs\/agents\/missing\.md/);
  assert.match(
    issues[1],
    /broken markdown anchor docs\/agents\/target\.md#does-not-exist/,
  );
});

test("rejects hardcoded SRD line numbers in agent docs", (t) => {
  const root = fixture(t);
  mkdirSync(join(root, "battle"), { recursive: true });
  writeFileSync(
    join(root, "battle/REQUIREMENTS.md"),
    'See classes.md:4872 and playing-the-game.md (lines 483-487).\nGood: `classes.md`, "Remarkable Athlete".\n',
  );
  const issues = rootDocumentationIssues(root);
  assert.equal(issues.length, 2);
  assert.match(issues[0], /classes\.md:4872/);
  assert.match(issues[1], /playing-the-game\.md \(lines 483/);
});

test("enforces ASSUMPTIONS.md schema, Cleanroom neutrality, and map completeness", (t) => {
  const root = fixture(t);
  mkdirSync(join(root, "docs/assumptions"), { recursive: true });
  mkdirSync(join(root, "packages/battle-runtime/src"), { recursive: true });
  writeFileSync(join(root, "packages/battle-runtime/src/foo.ts"), "");
  writeFileSync(
    join(root, "ASSUMPTIONS.md"),
    [
      "# Modeling Assumptions",
      "",
      "- [A1](docs/assumptions/core.md#a1-first): First",
      "- [A99](docs/assumptions/core.md#a1-first): Missing def",
    ].join("\n") + "\n",
  );
  writeFileSync(
    join(root, "docs/assumptions/core.md"),
    [
      "# Core",
      "",
      "## A1: First",
      "",
      "**Assumption:** One.",
      "",
      "**Rules basis / gap:** Gap.",
      "",
      "[Code](../../packages/battle-runtime/src/foo.ts).",
      "",
      "## A2: Unindexed",
      "",
      "**Assumption:** Missing basis.",
      "",
      "## A1: Duplicate",
      "",
      "**Assumption:** Dup.",
      "",
      "**Rules basis / gap:** Dup.",
    ].join("\n") + "\n",
  );
  const issues = rootDocumentationIssues(root);
  const joined = issues.join("\n");
  assert.match(joined, /breaks Cleanroom Core neutrality/);
  assert.match(joined, /duplicate assumption ID A1/);
  assert.match(joined, /A2 is missing "\*\*Rules basis \/ gap:\*\*"/);
  assert.match(joined, /missing index entry for A2/);
  assert.match(joined, /index entry A99 has no matching definition/);
});
