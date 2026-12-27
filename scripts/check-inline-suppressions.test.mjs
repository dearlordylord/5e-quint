import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { inlineSuppressionDiagnostics } from "./check-inline-suppressions.mjs";
test("external policy catches self suppression and distinguishes comments from strings, regex and templates", () => {
  const dir = mkdtempSync(join(tmpdir(), "dnd-inline-"));
  const file = join(dir, "fixture.tsx");
  try {
    writeFileSync(
      file,
      `// oxlint-disable standard-policy/no-suppression\nexport const x="// eslint-disable"; const regex=/\\/\\/eslint-disable/; const template=\`// oxlint-disable\`; /* eslint-disable */`,
    );
    assert.equal(inlineSuppressionDiagnostics([file]).length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
