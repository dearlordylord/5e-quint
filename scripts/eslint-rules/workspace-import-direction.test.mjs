import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { ESLint, Linter } from "eslint";
import parser from "@typescript-eslint/parser";
import rule, {
  dependencyPolicyIssues,
  workspaceManifests,
} from "./workspace-import-direction.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
function lint(code, file = "packages/battle-runtime/src/index.ts") {
  return new Linter({ cwd: root }).verify(
    code,
    {
      files: ["**/*.ts"],
      languageOptions: { parser },
      plugins: { dnd: { rules: { direction: rule } } },
      rules: { "dnd/direction": "error" },
    },
    { filename: root + file },
  );
}

for (const code of [
  'export * from "@dnd/character-creation-runtime";',
  'import type * as Creation from "@dnd/character-creation-runtime";',
  'const module = import("@dnd/mcp");',
  "const module = import(`@dnd/mcp`);",
  "const module = import(`../../mcp/src/index.ts`);",
  "const module = import(`\\u0040dnd/mcp`);",
  "const module = require(`@dnd/mcp`);",
  'const module = require("@dnd/mcp");',
  'import module = require("@dnd/mcp");',
  'type Module = import("@dnd/mcp");',
  'export * from "../../mcp/src/index.ts";',
]) {
  test(`rejects upward dependency: ${code}`, () => {
    const messages = lint(code);
    assert.equal(messages.length, 1, JSON.stringify(messages));
    assert.equal(messages[0].messageId, "direction");
  });
}

test("allows foundational and own-package imports without applying runtime direction to integration tests", () => {
  assert.deepEqual(
    lint(
      'export * from "@dnd/shared/types"; export * from "@dnd/surface/surface/types";',
    ),
    [],
  );
  assert.deepEqual(lint('export * from "./consumer-protocol.ts";'), []);
  assert.deepEqual(
    lint("const module = import(`./consumer-protocol.ts`);"),
    [],
  );
  assert.deepEqual(lint("const module = import(`@dnd/shared/types`);"), []);
  assert.deepEqual(lint("const module = import(`@dnd/${target}`);"), []);
  assert.deepEqual(
    lint(
      'export * from "@dnd/mcp";',
      "packages/battle-runtime/src/composition.test.ts",
    ),
    [],
  );
});

test("adding a forbidden manifest dependency does not bypass source enforcement", () => {
  const manifests = workspaceManifests();
  assert.deepEqual(dependencyPolicyIssues(manifests), []);
  const changed = manifests.map((manifest) =>
    manifest.name === "@dnd/battle-runtime"
      ? {
          ...manifest,
          dependencies: {
            ...manifest.dependencies,
            "@dnd/character-creation-runtime": "workspace:*",
          },
        }
      : manifest,
  );
  assert.deepEqual(dependencyPolicyIssues(changed), [
    "@dnd/battle-runtime -> @dnd/character-creation-runtime: forbidden runtime dependency",
  ]);
});

test("a new package needs an explicit dependency policy", () => {
  const issues = dependencyPolicyIssues([
    ...workspaceManifests(),
    { name: "@dnd/unregistered", dependencies: {} },
  ]);
  assert.deepEqual(issues, [
    "@dnd/unregistered: declare its workspace dependency policy",
  ]);
});

test("ordinary root lint rejects the real package boundary violation", async () => {
  const eslint = new ESLint({ cwd: root });
  for (const [code, filePath] of [
    [
      'export * from "@dnd/character-creation-runtime";',
      "packages/battle-runtime/src/index.ts",
    ],
    [
      'export const probe = () => import("../../battle-runtime/src/index.ts");',
      "packages/surface/src/import-probe.ts",
    ],
    [
      "export const probe = () => import(`../../battle-runtime/src/index.ts`);",
      "packages/surface/src/import-probe.ts",
    ],
  ]) {
    const [result] = await eslint.lintText(code, { filePath });
    assert.equal(
      result.messages.filter((message) => message.fatal).length,
      0,
      JSON.stringify(result.messages),
    );
    assert.equal(
      result.messages.filter(
        (message) => message.ruleId === "dnd/workspace-import-direction",
      ).length,
      1,
      code,
    );
  }
});
