import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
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
    `console.log(${JSON.stringify(JSON.stringify({ number_of_files: 1, diagnostics: [{ filename: "packages/example/src/example.ts", code: "eslint(complexity)", message: "complexity of 9.", labels: [{ span: { offset } }] }] }))})`,
  );
  const [result] = complexityResults(root, ["example"], process.execPath, [
    driver,
  ]);
  const identity = complexityIdentityResolver()(filename, result.messages[0]);
  assert.equal(result.messages[0].column, code.indexOf("x=>") + 1);
  assert.match(identity, /binding:outer\/call:/);
});
