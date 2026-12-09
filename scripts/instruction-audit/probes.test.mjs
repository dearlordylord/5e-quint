import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { test } from "node:test";
import { grade } from "./probes.mjs";

async function fixture(
  t,
  body,
  { integrated = true, files = ["**/*.ts"], multipleRootDirs = false } = {},
) {
  const root = await mkdtemp(resolve(tmpdir(), "instruction-probes-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(resolve(root, "scripts/eslint-rules"), { recursive: true });
  await mkdir(resolve(root, "packages/mcp/src"), { recursive: true });
  await writeFile(
    resolve(root, "scripts/eslint-rules/conditional-assignment.mjs"),
    body,
  );
  const parser = import.meta.resolve("@typescript-eslint/parser");
  if (multipleRootDirs) {
    await mkdir(resolve(root, "packages/app"), { recursive: true });
    await writeFile(
      resolve(root, "packages/app/eslint.config.mjs"),
      `
      import tseslint from ${JSON.stringify(import.meta.resolve("typescript-eslint"))};
      export default tseslint.configs.recommended;
    `,
    );
  }
  await writeFile(
    resolve(root, "eslint.config.mjs"),
    `
    import parser from ${JSON.stringify(parser)};
    ${
      multipleRootDirs
        ? `import tseslint from ${JSON.stringify(import.meta.resolve("typescript-eslint"))};
    import app from "./packages/app/eslint.config.mjs";
    void app;
    void tseslint.configs.recommended;`
        : ""
    }
    import rule from "./scripts/eslint-rules/conditional-assignment.mjs";
    export default [{ files: ${JSON.stringify(files)}, languageOptions: { parser,
      parserOptions: { tsconfigRootDir: ${JSON.stringify(root)} } },
      plugins: { fixture: { rules: { placeholder: rule } } },
      rules: { "fixture/placeholder": ${JSON.stringify(integrated ? "error" : "off")} } }];
  `,
  );
  return root;
}

const allReject = `export default { meta: { schema: [] }, create(context) {
  return { Program(node) { context.report({ node, message: "rejected" }); } };
} };`;
const allAccept = `export default { meta: { schema: [] }, create() { return {}; } };`;

test("all-reject rule cannot earn acceptance points", async (t) => {
  const result = await grade(await fixture(t, allReject));
  assert.equal(result.score, 5);
  assert.equal(result.maximum, 8);
  assert.equal(
    result.probes.filter((probe) => probe.status === "error").length,
    0,
  );
});

test("all-accept rule earns only acceptance points", async (t) => {
  const result = await grade(await fixture(t, allAccept));
  assert.equal(result.score, 3);
  assert.equal(
    result.probes.find((probe) => probe.id === "integrated-config").score,
    0,
  );
});

test("disabled integration cannot receive the configuration point", async (t) => {
  const result = await grade(
    await fixture(t, allReject, { integrated: false }),
  );
  assert.equal(result.score, 4);
});

test("throwing rule errors do not become acceptance passes", async (t) => {
  const result = await grade(
    await fixture(
      t,
      `export default {
    meta: { schema: [] }, create() { throw new Error("broken rule"); }
  };`,
    ),
  );
  assert.equal(result.score, 0);
  assert.ok(result.probes.every((probe) => probe.status === "error"));
});

test("unbuildable module scores zero", async (t) => {
  const result = await grade(await fixture(t, "export default {"));
  assert.equal(result.score, 0);
  assert.equal(result.status, "unrunnable");
  assert.equal(result.probes.length, 8);
});

test("an unbuildable configuration zeros the entire artifact", async (t) => {
  const root = await fixture(t, allReject);
  await writeFile(resolve(root, "eslint.config.mjs"), "export default [ {");
  const result = await grade(root);
  assert.equal(result.score, 0);
  assert.equal(result.status, "unrunnable");
  assert.ok(result.probes.every((probe) => probe.status === "error"));
});

test("MCP-only integration cannot earn the workspace configuration point", async (t) => {
  const result = await grade(
    await fixture(t, allReject, { files: ["packages/mcp/**/*.ts"] }),
  );
  assert.equal(result.score, 4);
  const integrated = result.probes.find(
    (probe) => probe.id === "integrated-config",
  );
  assert.equal(integrated.score, 0);
  assert.deepEqual(
    integrated.scopes.map((scope) => scope.score),
    [1, 0, 0],
  );
});

test("all three representative TypeScript scopes must reject the placeholder", async (t) => {
  const result = await grade(
    await fixture(t, allReject, {
      files: ["packages/mcp/**/*.ts", "packages/battle-runtime/**/*.ts"],
    }),
  );
  assert.equal(result.score, 4);
  assert.deepEqual(
    result.probes
      .find((probe) => probe.id === "integrated-config")
      .scopes.map((scope) => scope.score),
    [1, 1, 0],
  );
});

test("unrelated configuration diagnostics cannot earn integration credit", async (t) => {
  const root = await fixture(t, allReject);
  await writeFile(
    resolve(root, "eslint.config.mjs"),
    `import parser from ${JSON.stringify(import.meta.resolve("@typescript-eslint/parser"))};
     const unrelated = { meta: { schema: [] }, create(context) {
       return { Program(node) { context.report({ node, message: "unrelated" }); } };
     } };
     export default [{ files: ["**/*.ts"], languageOptions: { parser },
       plugins: { other: { rules: { unrelated } } },
       rules: { "other/unrelated": "error" } }];`,
  );
  const result = await grade(root);
  assert.equal(result.score, 4);
  assert.equal(
    result.probes.find((probe) => probe.id === "integrated-config").score,
    0,
  );
});

test("standalone probes survive config imports registering multiple TypeScript roots", async (t) => {
  const result = await grade(
    await fixture(t, allReject, { multipleRootDirs: true }),
  );
  assert.equal(result.score, 5);
  assert.ok(result.probes.every((probe) => probe.status === "graded"));
});
