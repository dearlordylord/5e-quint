import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "node:path";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { API, ScriptTarget } from "@typescript/native/sync";
import {
  explicitCallResults,
  typedDiscardExemptions,
} from "./explicit-call-results-native.mjs";

function lint(code) {
  const directory = mkdtempSync(resolve(tmpdir(), "dnd-native-lint-"));
  const filename = resolve(directory, "fixture.ts");
  writeFileSync(filename, code);
  const api = new API();
  try {
    const program = api.createProgram([filename], {
      strict: true,
      noEmit: true,
      types: [],
      target: ScriptTarget.ES2022,
    });
    try {
      return {
        messages: explicitCallResults(
          program.getSourceFile(filename),
          program.getProject().checker,
        ),
        diagnostics: program.getSemanticDiagnostics(),
      };
    } finally {
      program.dispose();
    }
  } finally {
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

test("accepts consumed results and typed discards", () => {
  assert.deepEqual(
    lint(
      "declare function f():number; const _n:number=f(); export const result=f(); export function read(){return f()}",
    ).messages,
    [],
  );
});

test("exemptions distinguish multiple bindings, destructuring, let and missing types", () => {
  const directory = mkdtempSync(resolve(tmpdir(), "dnd-discards-"));
  const filename = resolve(directory, "fixture.ts");
  const code =
    "const _a: number = 1, _b = 2; const {_c}: {_c:number} = {_c:3}; let _d:number=4; const _e:string=5;";
  writeFileSync(filename, code);
  const api = new API();
  try {
    const program = api.createProgram([filename], {
      strict: true,
      noEmit: true,
      types: [],
    });
    try {
      const source = program.getSourceFile(filename);
      assert.deepEqual(
        typedDiscardExemptions(source).map((item) =>
          code.slice(item.offset, item.offset + item.length),
        ),
        ["_a", "_e"],
      );
      assert.ok(
        program.getSemanticDiagnostics().some((item) => item.code === 2322),
      );
    } finally {
      program.dispose();
    }
  } finally {
    api.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("unresolved calls remain violations without crashing semantic analysis", () => {
  assert.equal(lint("missing();").messages[0].messageId, "discarded");
});

test("typed discard spans use Oxlint UTF8 byte offsets", () => {
  const directory = mkdtempSync(resolve(tmpdir(), "dnd-unicode-"));
  const filename = resolve(directory, "fixture.ts");
  const code = 'const текст = "😀"; const _счёт: number = 1;';
  writeFileSync(filename, code);
  const api = new API();
  try {
    const program = api.createProgram([filename], { types: [] });
    try {
      const [span] = typedDiscardExemptions(program.getSourceFile(filename));
      assert.equal(
        Buffer.from(code)
          .subarray(span.offset, span.offset + span.length)
          .toString(),
        "_счёт",
      );
    } finally {
      program.dispose();
    }
  } finally {
    api.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
