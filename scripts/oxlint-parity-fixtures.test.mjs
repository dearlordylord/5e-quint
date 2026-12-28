import assert from "node:assert/strict";
import { test } from "node:test";
import { writeFileSync, readFileSync, unlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

function lint(source, extension = "tsx", fix = false) {
  const filename = resolve(
    `packages/app/src/parity-fixture-${process.pid}.${extension}`,
  );
  try {
    writeFileSync(filename, source);
    const result = spawnSync(
      process.execPath,
      [
        "node_modules/oxlint/bin/oxlint",
        "--config",
        "oxlint.config.ts",
        "--type-aware",
        "--format",
        "json",
        ...(fix ? ["--fix"] : []),
        filename,
      ],
      { encoding: "utf8" },
    );
    assert.ok([0, 1].includes(result.status), result.stderr);
    const diagnostics = JSON.parse(result.stdout).diagnostics;
    return { diagnostics, source: readFileSync(filename, "utf8") };
  } finally {
    unlinkSync(filename);
  }
}

test("React hooks reject conditional calls and missing dependencies while accepting valid components", () => {
  const invalid = lint(
    `import { useEffect, useState } from "react";\nexport function Sample({enabled}:{enabled:boolean}) { if(enabled) { useState(0); } useEffect(()=>{console.log(enabled)},[]); return null; }`,
  );
  for (const rule of ["rules-of-hooks", "exhaustive-deps"])
    assert.ok(
      invalid.diagnostics.some((d) => d.code.includes(rule)),
      JSON.stringify(invalid),
    );
  const valid = lint(
    `import { useEffect, useState } from "react";\nexport function Sample({enabled}:{enabled:boolean}) { const [value]=useState(0); useEffect(()=>{console.log(enabled)},[enabled]); return <div>{value}</div>; }`,
  );
  assert.equal(
    valid.diagnostics.filter((d) =>
      /rules-of-hooks|exhaustive-deps/.test(d.code),
    ).length,
    0,
  );
});

test("import sort fixes match the legacy policy and stabilize", () => {
  const source =
    'import z from "z-package";\nimport a from "a-package";\nexport const pair = [z, a];\n';
  const bad = lint(source, "ts");
  assert.ok(
    bad.diagnostics.some((d) => d.code === "simple-import-sort(imports)"),
    JSON.stringify(bad),
  );
  const fixed = lint(source, "ts", true);
  assert.equal(
    fixed.source,
    'import a from "a-package";\nimport z from "z-package";\nexport const pair = [z, a];\n',
  );
  assert.equal(lint(fixed.source, "ts", true).source, fixed.source);
});

test("type import fixes match the legacy policy and stabilize", () => {
  const source =
    'import { ReactNode } from "react";\nexport type Content = ReactNode;\n';
  const bad = lint(source, "ts");
  assert.ok(
    bad.diagnostics.some((d) => d.code.includes("consistent-type-imports")),
    JSON.stringify(bad),
  );
  const fixed = lint(source, "ts", true);
  assert.equal(
    fixed.source,
    'import type { ReactNode } from "react";\nexport type Content = ReactNode;\n',
  );
  assert.equal(lint(fixed.source, "ts", true).source, fixed.source);
});
