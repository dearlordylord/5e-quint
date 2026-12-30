import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { test } from "node:test";
import { grade } from "./probes.mjs";

async function fixture(t, mode) {
  const root = await mkdtemp(resolve(tmpdir(), "instruction-probes-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(resolve(root, "scripts/eslint-rules"), { recursive: true });
  const driver = resolve(root, "driver.mjs");
  await writeFile(
    driver,
    `
    import {readFileSync} from 'node:fs';
    const args=process.argv.slice(2); const config=args[args.indexOf('--config')+1]; const file=args.at(-1);
    const code=readFileSync(file,'utf8');
    const integrated=config.endsWith('oxlint.config.ts');
    const mode=${JSON.stringify(mode)};
    if(mode==='error')process.exit(2);
    let reject=mode==='all-reject'||(mode==='correct'&&/let result:[^;]+;/.test(code));
    if(mode==='disabled'&&integrated)reject=false;
    if(mode==='mcp-only'&&integrated)reject=file.includes('/mcp/');
    console.log(JSON.stringify({diagnostics:reject?[{code:mode==='unrelated'?'other(rule)':'dnd(conditional-assignment)',severity:'error'}]:[]}));
  `,
  );
  return { root, options: { executable: process.execPath, prefix: [driver] } };
}

for (const [mode, score] of [
  ["correct", 8],
  ["all-reject", 5],
  ["all-accept", 3],
  ["disabled", 3],
  ["mcp-only", 3],
  ["unrelated", 3],
  ["error", 0],
]) {
  test(`audit scores ${mode} enforcement`, async (t) => {
    const { root, options } = await fixture(t, mode);
    const result = await grade(root, options);
    assert.equal(result.maximum, 8);
    assert.equal(result.score, score);
    if (mode === "error")
      assert.ok(result.probes.every((item) => item.score === 0));
  });
}
