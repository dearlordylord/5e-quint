import assert from "node:assert/strict";
import { assertSrdAttribution } from "./srd-attribution.mjs";
import { readFileSync } from "node:fs";
import test from "node:test";
import { resolve } from "node:path";
import ts from "typescript";
import { root } from "./packages.mjs";
import {
  renderMcpReadme,
  renderSdkReadme,
  rewriteSdkOutput,
  sdkCompilerOptions,
} from "./build.mjs";

const options = ts.convertCompilerOptionsFromJson(
  sdkCompilerOptions,
  root,
).options;
const host = ts.createCompilerHost(options);
const original = resolve(root, "packages/battle-runtime/src/index.ts");

test("native SDK configuration retains strict production emit options", () => {
  assert.deepEqual(sdkCompilerOptions, {
    target: "ES2022",
    module: "ESNext",
    moduleResolution: "Bundler",
    strict: true,
    exactOptionalPropertyTypes: true,
    skipLibCheck: true,
    declaration: true,
    allowImportingTsExtensions: true,
    rewriteRelativeImportExtensions: true,
    resolveJsonModule: true,
    rootDir: resolve(root, "packages"),
    outDir: resolve(root, "dist/npm/sdk/dist"),
    types: [],
    noEmitOnError: true,
  });
});

test("emitted JavaScript rewrites workspace imports using the original source location", () => {
  const text = rewriteSdkOutput(
    'export { unitId } from "@dnd/shared/game-facts";\nimport x from "effect";',
    original,
    options,
    host,
  );
  assert.match(text, /from "\.\.\/\.\.\/shared\/src\/game-facts\.js"/);
  assert.match(text, /from "effect"/);
});

test("declaration exports and import types retain the same workspace topology", () => {
  const text = rewriteSdkOutput(
    'export type { UnitId } from "@dnd/shared/game-facts";\nexport type Selected = import("@dnd/shared/game-facts").UnitId;',
    original,
    options,
    host,
  );
  assert.equal(
    (text.match(/\.\.\/\.\.\/shared\/src\/game-facts\.js/g) ?? []).length,
    2,
  );
});

test("JSON imports gain ESM attributes without changing their destination", () => {
  const text = rewriteSdkOutput(
    'import data from "./synthetic.json";\nexport { data };',
    original,
    options,
    host,
  );
  assert.match(text, /from "\.\/synthetic\.json" with \{ type: "json" \}/);
});

test("packed notices retain the local SRD attribution independent of line wrapping", () => {
  const legalText = readFileSync(
    resolve(root, ".references/srd-5.2.1/legal.md"),
    "utf8",
  );
  const noticeText = readFileSync(resolve(root, "NOTICE"), "utf8");
  assert.doesNotThrow(() =>
    assertSrdAttribution({ legalText, noticeText, label: "fixture" }),
  );
  assert.doesNotThrow(() =>
    assertSrdAttribution({
      legalText,
      noticeText: noticeText.replace(/\s+/g, "\n"),
      label: "wrapped fixture",
    }),
  );
  for (const corrupted of [
    "",
    noticeText.replace(
      "System Reference Document",
      "Changed Reference Document",
    ),
    noticeText.replace(
      "https://creativecommons.org/licenses/by/4.0/legalcode.",
      "https://example.invalid/license",
    ),
  ]) {
    assert.throws(
      () =>
        assertSrdAttribution({
          legalText,
          noticeText: corrupted,
          label: "corrupted fixture",
        }),
      /NOTICE must contain the prescribed attribution/,
    );
  }
  assert.throws(
    () =>
      assertSrdAttribution({
        legalText: "No quoted statement",
        noticeText,
        label: "missing source fixture",
      }),
    /Local SRD legal source must contain/,
  );
});

test("SDK consumer documentation follows changed package contracts and executable imports", () => {
  const readme = renderSdkReadme(
    "Synthetic introduction",
    {
      name: "@synthetic/rules",
      engines: { node: ">=99" },
      exports: { "./synthetic": {}, "./not-imported": {} },
      license: "Synthetic-License",
    },
    'import { synthetic } from "@synthetic/rules/synthetic";\nimport assert from "node:assert";',
  );
  assert.match(readme, /pnpm add @synthetic\/rules/);
  assert.match(readme, />=99/);
  assert.match(
    readme,
    /import \{ synthetic \} from "@synthetic\/rules\/synthetic"/,
  );
  assert.match(readme, /Exports: `\.\/synthetic`, `\.\/not-imported`/);
  assert.match(readme, /Synthetic-License/);
  assert.doesNotMatch(readme, /node:assert|dnd-sdk|22\.19/);
});

test("MCP client setup derives the package argument and engine from the manifest", () => {
  const readme = renderMcpReadme("Synthetic introduction", {
    name: "@synthetic/mcp",
    engines: { node: ">=99" },
    license: "Synthetic-License",
  });
  const configuration = JSON.parse(readme.match(/```json\n([\s\S]*?)\n```/)[1]);
  assert.deepEqual(configuration, {
    mcpServers: { dnd: { command: "pnpm", args: ["dlx", "@synthetic/mcp"] } },
  });
  assert.match(readme, />=99/);
  assert.match(readme, /Synthetic-License/);
  assert.doesNotMatch(readme, /dnd-mcp@0\.1\.1|22\.19/);
});
