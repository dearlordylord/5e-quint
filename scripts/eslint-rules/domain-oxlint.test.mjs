import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const fixtures = [
  [
    "asserted-membership",
    "function supported(value:string):value is Kind{return KINDS.includes(value as Kind)}",
    "const supported = KINDS.some(item=>item===value)",
  ],
  [
    "shared-fixed-values",
    'const VALUES=["a","b"] as const; type Value="a"|"b";',
    'const VALUES=["a","b"] as const; type Value=typeof VALUES[number];',
  ],
  [
    "switch-defaults",
    "switch(value){default:break}",
    "switch(value){case 1:break}",
  ],
  [
    "conditional-assignment",
    "function example(enabled:boolean){let value:number; if (enabled) value=1; else value=2; return value;}",
    "const value=enabled?1:2;",
  ],
  [
    "workspace-import-direction",
    'import value from "@dnd/mcp";',
    'import value from "@dnd/shared";',
  ],
  [
    "typed-discards",
    "const _ignored = value();",
    "const _count:number=value();",
  ],
];
for (const [rule, invalid, valid] of fixtures) {
  test(`Oxlint executes ${rule} on permitted and forbidden source`, () => {
    const directory = mkdtempSync(join(tmpdir(), "dnd-oxlint-rule-"));
    try {
      const config = join(directory, "oxlint.json");
      writeFileSync(
        config,
        JSON.stringify({
          categories: { correctness: "off" },
          jsPlugins: [
            {
              name: "dnd",
              specifier: resolve(
                root,
                "scripts/eslint-rules/domain-oxlint.mjs",
              ),
            },
          ],
          rules: { [`dnd/${rule}`]: "error" },
        }),
      );
      for (const [source, rejected] of [
        [invalid, true],
        [valid, false],
      ]) {
        const fixture = resolve(
          root,
          `packages/battle-runtime/src/.domain-rule-${process.pid}.ts`,
        );
        writeFileSync(fixture, source);
        const result = spawnSync(
          process.env.OXLINT_BINARY ?? "oxlint",
          ["-c", config, "--format", "json", fixture],
          { cwd: root, input: source, encoding: "utf8" },
        );
        assert.equal(result.error, undefined);
        assert.ok([0, 1].includes(result.status), result.stderr);
        rmSync(fixture);
        assert.ok(result.stdout, result.stderr);
        const diagnostics = JSON.parse(result.stdout).diagnostics.filter(
          (item) => item.code === `dnd(${rule})`,
        );
        assert.equal(
          diagnostics.length > 0,
          rejected,
          JSON.stringify({
            source,
            stdout: result.stdout,
            stderr: result.stderr,
          }),
        );
      }
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
}

test("actual Oxlint unused filtering keeps untyped and ordinary unused Unicode bindings", async () => {
  const { API } = await import("@typescript/native/sync");
  const { typedDiscardExemptions } =
    await import("./explicit-call-results-native.mjs");
  const { filterTypedDiscardDiagnostics } =
    await import("./typed-discard-exemptions.mjs");
  const directory = mkdtempSync(join(tmpdir(), "dnd-unused-"));
  const filename = join(directory, "fixture.ts");
  const code =
    'const текст="😀"; declare function value():number; const _счёт:number=value(), _ignored=value(); const ordinary=value();';
  writeFileSync(filename, code);
  const api = new API();
  try {
    const config = join(directory, "oxlint.json");
    writeFileSync(
      config,
      JSON.stringify({
        categories: { correctness: "off" },
        jsPlugins: [
          {
            name: "dnd",
            specifier: resolve(root, "scripts/eslint-rules/domain-oxlint.mjs"),
          },
        ],
        rules: {
          "dnd/typed-discards": "error",
          "no-unused-vars": ["error", { varsIgnorePattern: "^$" }],
        },
      }),
    );
    const result = spawnSync(
      process.env.OXLINT_BINARY ?? "oxlint",
      ["-c", config, "--format", "json", filename],
      { cwd: directory, encoding: "utf8" },
    );
    assert.equal(result.status, 1, result.stderr);
    const raw = JSON.parse(result.stdout).diagnostics;
    const program = api.createProgram([filename], { types: [] });
    try {
      const exemptions = typedDiscardExemptions(
        program.getSourceFile(filename),
      ).map((item) => ({ ...item, filename: "fixture.ts" }));
      const filtered = filterTypedDiscardDiagnostics(raw, exemptions);
      assert.equal(raw.length - filtered.length, 1);
      assert.ok(filtered.some((item) => item.code === "dnd(typed-discards)"));
      const unused = filtered.filter(
        (item) => item.code === "eslint(no-unused-vars)",
      );
      assert.equal(unused.length, 3);
      assert.ok(unused.some((item) => item.message.includes("_ignored")));
      assert.ok(unused.some((item) => item.message.includes("ordinary")));
    } finally {
      program.dispose();
    }
  } finally {
    api.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
