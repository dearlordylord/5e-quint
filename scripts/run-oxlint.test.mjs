import assert from "node:assert/strict";
import { test } from "node:test";
import { candidateStatus } from "./run-oxlint.mjs";
const empty = { diagnostics: [], exemptions: [] };
const unused = {
  filename: "a.ts",
  code: "eslint(no-unused-vars)",
  labels: [{ span: { offset: 3, length: 2 } }],
};

test("candidate accepts only exact semantic-approved unused bindings", () => {
  const semantic = {
    diagnostics: [],
    exemptions: [{ filename: "a.ts", offset: 3, length: 2 }],
  };
  assert.equal(
    candidateStatus({ diagnostics: [unused] }, semantic, [], []).failed,
    false,
  );
  assert.equal(
    candidateStatus(
      { diagnostics: [{ ...unused, filename: "b.ts" }] },
      semantic,
      [],
      [],
    ).failed,
    true,
  );
  assert.equal(
    candidateStatus({ diagnostics: [unused] }, empty, [], []).failed,
    true,
  );
});

test("warnings and each external protection fail the candidate independently", () => {
  const warning = { code: "typescript(rule)", severity: "warning" };
  assert.equal(
    candidateStatus({ diagnostics: [warning] }, empty, [], []).failed,
    true,
  );
  assert.equal(
    candidateStatus(
      { diagnostics: [] },
      { ...empty, diagnostics: [{}] },
      [],
      [],
    ).failed,
    true,
  );
  assert.equal(
    candidateStatus({ diagnostics: [] }, empty, [{}], []).failed,
    true,
  );
  assert.equal(
    candidateStatus({ diagnostics: [] }, empty, [], [{}]).failed,
    true,
  );
  assert.equal(
    candidateStatus({ diagnostics: [] }, empty, [], []).failed,
    false,
  );
});

test("suppression inventory keeps authored files and excludes ignored output", async () => {
  const { suppressionPolicyFiles } = await import("./run-oxlint.mjs");
  const authored = [
    "packages/mcp/src/main.ts",
    "packages/surface/scripts/check.mjs",
    "packages/mcp/src/main.test.ts",
  ];
  const ignored = [
    "packages/app/src/main.ts",
    "packages/surface/content/fixture.ts",
    "packages/mcp/node_modules/a/index.ts",
    "packages/surface/coverage/index.js",
    "packages/mcp/.audit/check.ts",
    "packages/mcp/src/main.gen.ts",
    "packages/surface/dist/index.js",
  ];
  assert.deepEqual(suppressionPolicyFiles([...authored, ...ignored]), authored);
});

test("scoped command still invokes the semantic gate", async (t) => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } =
    await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { resolve } = await import("node:path");
  const { runCandidate } = await import("./run-oxlint.mjs");
  const root = mkdtempSync(resolve(tmpdir(), "scoped-lint-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(resolve(root, "bin"));
  writeFileSync(
    resolve(root, "bin/pnpm"),
    '#!/bin/sh\nprintf \'{"number_of_files":1,"diagnostics":[]}\\n\'\n',
    { mode: 0o755 },
  );
  writeFileSync(resolve(root, "bin/git"), "#!/bin/sh\nexit 0\n", {
    mode: 0o755,
  });
  const previous = process.env.PATH;
  process.env.PATH = resolve(root, "bin") + ":" + previous;
  t.after(() => {
    process.env.PATH = previous;
  });
  let called = false;
  const result = runCandidate(root, ["packages/app/src"], (received) => {
    assert.equal(received, root);
    called = true;
    return { diagnostics: [{ message: "semantic violation" }], exemptions: [] };
  });
  assert.equal(called, true);
  assert.equal(result.failed, true);
});
