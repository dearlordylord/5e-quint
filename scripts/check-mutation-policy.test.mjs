import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  checkMutationFiles,
  mutationPolicyFiles,
} from "./check-mutation-policy.mjs";

test("native mutation check distinguishes existing collections, fresh values and domain methods", () => {
  const directory = mkdtempSync(join(tmpdir(), "dnd-mutation-"));
  try {
    const file = join(directory, "fixture.ts");
    const config = join(directory, "tsconfig.json");
    writeFileSync(
      config,
      JSON.stringify({
        compilerOptions: { target: "es2022", strict: true },
        files: [file],
      }),
    );
    const invalid = [
      "array.push(1)",
      "map.set('x', 1)",
      "set.add(1)",
      "object.value = 1",
      "object.value++",
      "delete object.value",
      "Object.assign(object, {value: 2})",
    ];
    const valid = [
      "array.slice().sort()",
      "[1].sort()",
      "new Set<number>().add(1)",
      "domain.push(1)",
      "Object.assign({}, object)",
    ];
    writeFileSync(
      file,
      `const array: number[] = []; const map = new Map<string,number>(); const set = new Set<number>(); const object: {value?:number} = {}; const domain = {push(value:number){return value}};\n${[...invalid, ...valid].join(";\n")};`,
    );
    const diagnostics = checkMutationFiles(config, [file]);
    assert.equal(
      diagnostics.length,
      invalid.length,
      JSON.stringify(diagnostics),
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("mutation scope preserves App source and test exceptions", () => {
  assert.deepEqual(
    mutationPolicyFiles("/repo", [
      "/repo/packages/app/src/a.ts",
      "/repo/packages/app/src/a.test.ts",
      "/repo/packages/app/src/mbt-shared.ts",
      "/repo/packages/app/src/a.gen.ts",
      "/repo/packages/mcp/src/a.ts",
    ]),
    ["/repo/packages/app/src/a.ts"],
  );
});

test("native mutation checker accepts shadow collection classes and detects union collections", () => {
  const directory = mkdtempSync(join(tmpdir(), "dnd-mutation-types-"));
  try {
    const file = join(directory, "fixture.ts");
    const config = join(directory, "tsconfig.json");
    writeFileSync(
      config,
      JSON.stringify({
        compilerOptions: { target: "es2022", strict: true },
        files: [file],
      }),
    );
    writeFileSync(
      file,
      `export {}; class Map {set(key:string,value:number){return value}}; new Map().set('x',1); declare const values: number[] | {push(value:number):void}; values.push(1);`,
    );
    assert.equal(checkMutationFiles(config, [file]).length, 1);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("fresh collection chains retain the previous immediate mutation exception", () => {
  const directory = mkdtempSync(join(tmpdir(), "dnd-mutation-fresh-"));
  try {
    const file = join(directory, "fixture.ts");
    const config = join(directory, "tsconfig.json");
    writeFileSync(
      config,
      JSON.stringify({
        compilerOptions: { target: "es2022", strict: true },
        files: [file],
      }),
    );
    writeFileSync(
      file,
      `export {}; const original=[1]; original.map(x=>x).sort(); Array.from(original).reverse(); Object.values({a:1}).sort(); 'a,b'.split(',').sort(); const custom={slice(){return original}}; custom.slice().sort();`,
    );
    assert.equal(checkMutationFiles(config, [file]).length, 1);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
