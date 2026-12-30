import assert from "node:assert/strict";
import { test } from "node:test";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { complexityResults } from "./cyclomatic-complexity-oxlint.mjs";
import { complexityIdentityResolver } from "./cyclomatic-complexity-identities.mjs";

test("Oxlint UTF8 byte offsets resolve the intended callback after emoji", (t) => {
  const root = mkdtempSync(resolve(tmpdir(), "complexity-unicode-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(resolve(root, "packages/example/src"), { recursive: true });
  const filename = resolve(root, "packages/example/src/example.ts");
  const code = `const emoji='😀'; function outer(){ return [1].map(x=>x?1:2); }`;
  writeFileSync(filename, code);
  const offset = Buffer.byteLength(code.slice(0, code.indexOf("x=>")));
  const driver = resolve(root, "driver.mjs");
  writeFileSync(
    driver,
    `if(process.argv.includes("--debug=files")) console.log("packages/example/src/example.ts"); else console.log(${JSON.stringify(JSON.stringify({ number_of_files: 1, diagnostics: [{ filename: "packages/example/src/example.ts", code: "eslint(complexity)", message: "complexity of 9.", labels: [{ span: { offset } }] }] }))})`,
  );
  const [result] = complexityResults(root, ["example"], process.execPath, [
    driver,
  ]);
  const identity = complexityIdentityResolver()(filename, result.messages[0]);
  assert.equal(result.messages[0].column, code.indexOf("x=>") + 1);
  assert.match(identity, /binding:outer\/call:/);
});

test("actual collector keeps its ignore scope and refuses complexity suppression", (t) => {
  const root = mkdtempSync(resolve(tmpdir(), "complexity-directives-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(resolve(root, "packages/example/src"), { recursive: true });
  const repository = new URL("../", import.meta.url).pathname;
  writeFileSync(
    resolve(root, "oxlint.complexity.json"),
    readFileSync(resolve(repository, "oxlint.complexity.json")),
  );
  const filename = resolve(root, "packages/example/src/example.ts");
  const collect = () =>
    complexityResults(root, ["example"], process.execPath, [
      resolve(repository, "node_modules/oxlint/bin/oxlint"),
    ]);
  const small = "export function small(value: number) { return value; }";
  for (const directive of [
    "/* oxlint-disable complexity */",
    "/* eslint-disable complexity */",
    "/* oxlint-disable */",
    "// oxlint-disable-next-line complexity",
    "/* oxlint-disable no-unused-vars, complexity -- reason */",
    "/* oxlint-disable -- reason */",
  ]) {
    writeFileSync(filename, `${directive}\n${small}`);
    assert.throws(collect, /Complexity checks cannot be suppressed inline/);
  }
  for (const source of [
    `/* oxlint-disable no-unused-vars */\n${small}`,
    `// eslint-disable-next-line no-unused-vars\n${small}`,
    'export const text = "/* oxlint-disable complexity */";',
    "export const template = `// oxlint-disable`;",
    "export const pattern = /\\/\\/oxlint-disable/;",
  ]) {
    writeFileSync(filename, source);
    assert.deepEqual(collect(), []);
  }
  writeFileSync(filename, small);
  writeFileSync(
    resolve(root, "packages/example/src/ignored.test.ts"),
    "/* oxlint-disable */\nexport const ignored = 1;",
  );
  writeFileSync(
    resolve(root, "packages/example/src/ignored.gen.ts"),
    "/* oxlint-disable */\nexport const generated = 1;",
  );
  writeFileSync(
    resolve(root, "packages/example/src/.gitignore"),
    "ignored-by-git.ts\n",
  );
  writeFileSync(
    resolve(root, "packages/example/src/ignored-by-git.ts"),
    "/* oxlint-disable */\nexport const ignored = 1;",
  );
  assert.deepEqual(collect(), []);
  rmSync(resolve(root, "packages/example/src/ignored-by-git.ts"));
  const large = `export function large(value: number) { ${Array.from({ length: 9 }, (_, n) => `if (value === ${n}) return ${n};`).join(" ")} return 20; }`;
  writeFileSync(filename, large);
  assert.equal(collect()[0].messages.length, 1);
  writeFileSync(filename, `/* oxlint-disable complexity */\n${large}`);
  assert.throws(collect, /Complexity checks cannot be suppressed inline/);
});
