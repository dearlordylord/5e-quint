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
      languageOptions: { parser, parserOptions: { tsconfigRootDir: root } },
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

test("keeps Creation independent of Battle through typed, relative and runtime imports", () => {
  for (const code of [
    'import type { Battle } from "@dnd/battle-runtime";',
    'export * from "@dnd/battle-runtime";',
    'export * from "../../battle-runtime/src/index.ts";',
    'const battle = import("@dnd/battle-runtime");',
    'const battle = require("@dnd/battle-runtime");',
    'type Battle = import("@dnd/battle-runtime");',
  ]) {
    const messages = lint(
      code,
      "packages/character-creation-runtime/src/index.ts",
    );
    assert.equal(messages.length, 1, JSON.stringify(messages));
    assert.equal(messages[0].messageId, "direction");
  }
});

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

for (const code of [
  'import type { ActionRestriction } from "@dnd/surface/surface/types";',
  'export * from "../../surface/src/surface/types.ts";',
  'type Restriction = import("@dnd/surface/surface/types").ActionRestriction;',
  "const surface = import(`../../surface/src/surface/types.ts`);",
  'const surface = require("@dnd/surface/surface/types");',
]) {
  test(`keeps the four pure reducer algebras independent of Surface: ${code}`, () => {
    for (const algebra of [
      "action-economy",
      "conditions",
      "death-saves",
      "initiative",
    ]) {
      const messages = lint(
        code,
        `packages/shared-algebras/src/${algebra}-algebra.ts`,
      );
      assert.equal(messages.length, 1, JSON.stringify(messages));
      assert.equal(messages[0].messageId, "surfaceFree");
    }
  });
}

test("allows shared reducer facts and explicit Surface adapters", () => {
  assert.deepEqual(
    lint(
      'import type { ActionRestriction } from "@dnd/shared/game-facts";',
      "packages/shared-algebras/src/action-economy-algebra.ts",
    ),
    [],
  );
  assert.deepEqual(
    lint(
      'import type { Unit } from "@dnd/surface/surface/types";',
      "packages/shared-algebras/src/multiclass-prerequisite-algebra.ts",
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
      'export const evidence = import("../../../plans/stat-block-procedure-pressure/inventory.json");',
      "packages/battle-runtime/src/planning-probe.ts",
    ],
    [
      'export const probe = () => import("../../battle-runtime/src/index.ts");',
      "packages/surface/src/import-probe.ts",
    ],
    [
      "export const probe = () => import(`../../battle-runtime/src/index.ts`);",
      "packages/surface/src/import-probe.ts",
    ],
    [
      'import type { ActionRestriction } from "@dnd/surface/surface/types"; export type Probe = ActionRestriction;',
      "packages/shared-algebras/src/action-economy-algebra.ts",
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

for (const directory of [
  "stat-block-procedure-pressure",
  "stat-block-execution-reconciliation",
]) {
  test(`runtime packages reject ${directory} imports while tests may inspect evidence`, () => {
    const target = `../../../plans/${directory}/inventory.json`;
    for (const code of [
      `import evidence from "${target}";`,
      `export * from "${target}";`,
      `const evidence = import("${target}");`,
      `const evidence = require("${target}");`,
      `type Evidence = import("${target}");`,
      `import evidence = require("${target}");`,
    ]) {
      const messages = lint(code);
      assert.equal(messages.length, 1, JSON.stringify(messages));
      assert.equal(
        messages[0].messageId,
        "planningArtifact",
        JSON.stringify(messages),
      );
      assert.deepEqual(
        lint(code, "packages/battle-runtime/src/evidence.test.ts"),
        [],
      );
      assert.equal(
        lint(code, "packages/battle-runtime/src/evidence.test-support.ts")[0]
          ?.messageId,
        "planningArtifact",
      );
    }
    assert.deepEqual(
      lint(
        'import evidence from "../../../plans/unit-profile-coverage/fixtures/value.json";',
      ),
      [],
    );
    assert.deepEqual(
      lint('import evidence from "../../../plans-adapter/value.ts";'),
      [],
    );
  });
}
