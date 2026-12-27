import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "node:path";
import { API, ScriptTarget } from "@typescript/native/sync";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import {
  explicitCallResults,
  typedDiscardExemptions,
} from "./explicit-call-results-native.mjs";
import { filterTypedDiscardDiagnostics } from "./typed-discard-exemptions.mjs";

function lint(code) {
  const directory = mkdtempSync(resolve(tmpdir(), "dnd-call-integration-"));
  const filename = resolve(directory, "fixture.ts");
  const config = resolve(directory, "oxlint.json");
  const api = new API();
  let program;
  try {
    writeFileSync(filename, code);
    writeFileSync(
      config,
      JSON.stringify({
        categories: { correctness: "off" },
        jsPlugins: [
          {
            name: "dnd",
            specifier: resolve("scripts/eslint-rules/domain-oxlint.mjs"),
          },
        ],
        rules: {
          "no-unused-vars": ["error", { varsIgnorePattern: "^$" }],
          "dnd/typed-discards": "error",
        },
      }),
    );
    program = api.createProgram([filename], {
      strict: true,
      noEmit: true,
      noUnusedLocals: false,
      noUnusedParameters: true,
      types: [],
      target: ScriptTarget.ES2022,
    });
    const source = program.getSourceFile(filename);
    const result = spawnSync(
      process.execPath,
      [
        resolve("node_modules/oxlint/bin/oxlint"),
        "--config",
        config,
        "--format",
        "json",
        filename,
      ],
      { encoding: "utf8" },
    );
    assert.ok([0, 1].includes(result.status), result.stderr);
    const report = JSON.parse(result.stdout);
    const exemptions = typedDiscardExemptions(source).map((item) => ({
      ...item,
      filename:
        report.diagnostics.find((d) => d.code === "eslint(no-unused-vars)")
          ?.filename ?? filename,
    }));
    const unused = filterTypedDiscardDiagnostics(
      report.diagnostics,
      exemptions,
    ).map((item) => ({
      ruleId:
        item.code === "dnd(typed-discards)"
          ? "dnd/explicit-call-results"
          : "no-unused-vars",
      messageId: item.code === "dnd(typed-discards)" ? "untyped" : undefined,
      message: item.message,
    }));
    const messages = [
      ...explicitCallResults(source, program.getProject().checker),
      ...unused,
    ];
    return { messages, diagnostics: program.getSemanticDiagnostics() };
  } finally {
    program?.dispose();
    api.close();
    rmSync(directory, { recursive: true, force: true });
  }
}

for (const expression of [
  "value();",
  "log();",
  "void value();",
  "(value() as number);",
  "maybe?.();",
  "new Box();",
  "tag`sample`;",
  "true ? value() : value();",
  "true && value();",
  "(value(), value());",
  "export const result = void value();",
  "for (log(); false; log()) {}",
  "const result = (value(), 1); export { result };",
]) {
  test(`rejects discarded call: ${expression}`, () => {
    const { messages } = lint(
      `declare function value(): number; declare function log(): void; declare const maybe: (() => number) | undefined; declare class Box {} declare function tag(parts: TemplateStringsArray): string; ${expression}`,
    );
    assert.ok(
      messages.some(
        (message) =>
          message.ruleId === "dnd/explicit-call-results" &&
          message.messageId === "discarded",
      ),
    );
  });
}

test("accepts used results and explicit typed discards without weakening unused-variable checks", () => {
  const result = lint(
    `declare function log(): void; declare function value(): number; const _logged: void = log(); const _count: number = value(); export const answer = value(); export function read() { return value(); }`,
  );
  assert.deepEqual(result.messages, []);
  assert.deepEqual(result.diagnostics, []);
  const unused = lint(
    `declare function value(): number; const _ignored = value();`,
  );
  assert.ok(unused.messages.some((message) => message.messageId === "untyped"));
  assert.ok(
    unused.messages.some((message) => message.ruleId === "no-unused-vars"),
  );
});

test("a changed return contract fails the explicit void binding", () => {
  assert.ok(
    lint(
      `declare function log(): number; const _logged: void = log();`,
    ).diagnostics.some((d) => d.code === 2322),
  );
});

test("preserves assertion and never-returning control flow", () => {
  const { messages, diagnostics } = lint(
    `declare function ensureString(value: unknown): asserts value is string; declare function fail(): never; export function read(value: unknown) { ensureString(value); return value.toUpperCase(); } export function stop() { fail(); }`,
  );
  assert.deepEqual(messages, []);
  assert.deepEqual(diagnostics, []);
});

test("rejects discarded awaited values and contextual void callback results", () => {
  const { messages } = lint(
    `declare function value(): Promise<number>; export async function run() { await value(); } const values: number[] = []; [1].forEach(n => values.push(n));`,
  );
  assert.equal(
    messages.filter((message) => message.ruleId === "dnd/explicit-call-results")
      .length,
    3,
  );
});

for (const callback of [
  "() => value()",
  "() => { return value(); }",
  "function () { return value(); }",
]) {
  test(`rejects callback return erasure: ${callback}`, () => {
    const { messages } = lint(
      `declare function value(): number; export const callback: () => void = ${callback};`,
    );
    assert.equal(
      messages.filter(
        (message) => message.ruleId === "dnd/explicit-call-results",
      ).length,
      1,
    );
  });
}
