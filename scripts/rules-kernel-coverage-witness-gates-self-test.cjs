const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  findViolations,
  validateWitnessGates,
} = require("./rules-kernel-coverage-witness-gates.cjs");

const productionFiles = {
  "packages/sample/package.json": JSON.stringify({
    exports: { ".": "./src/index.ts" },
  }),
  "packages/sample/src/index.ts": 'export * from "./engine.ts";\n',
  "packages/sample/src/engine.ts": [
    "export const resolve = () => 1;",
    'export const KINDS = ["a"];',
    "export type Fill = string;",
  ].join("\n"),
  "packages/sample/src/kit.test-support.ts": [
    'import { KINDS, resolve } from "./engine.ts";',
    'export { resolve as reexported } from "./engine.ts";',
    "export const drive = () => resolve();",
    "export const toy = () => KINDS.map((kind) => kind);",
  ].join("\n"),
};

const acceptedWitnesses = {
  direct: 'import { resolve } from "./engine.ts";\nresolve();',
  packageName: 'import { resolve } from "@dnd/sample";\nresolve();',
  namespace: 'import * as engine from "./engine.ts";\nengine.resolve();',
  throughKit: 'import { drive } from "./kit.test-support.ts";\ndrive();',
  passedKit:
    'import { drive } from "./kit.test-support.ts";\nrun({ step: drive });',
  kitReexport:
    'import { reexported } from "./kit.test-support.ts";\nreexported();',
};

const rejectedWitnesses = {
  noImport: "const resolve = () => 1;\nresolve();",
  unusedImport: 'import { resolve } from "./engine.ts";',
  typeOnly:
    'import type { Fill } from "./engine.ts";\nimport { type resolve } from "./engine.ts";\nconst fill: Fill = String("a");\nlet other: typeof resolve;',
  constantOnly: 'import { KINDS } from "./engine.ts";\nKINDS.map(String);',
  kitWithoutEngine: 'import { toy } from "./kit.test-support.ts";\ntoy();',
};

const specFiles = {
  "spec/owner.qnt": "module owner {}",
  "spec/middle.qnt": 'module middle { import owner.* from "./owner" }',
  "spec/direct.mbt.qnt": 'module direct { import owner.* from "./owner" }',
  "spec/transitive.mbt.qnt":
    'module transitive { import middle.* from "./middle" }',
  "spec/copy.mbt.qnt": 'module copy { // import owner.* from "./owner"\n}',
  "spec/self.mbt.qnt": "module self {}",
};

function witnessPath(name) {
  return `packages/sample/src/${name}.mbt.test.ts`;
}

function obligation(id, name, spec, owners = ["spec/owner.qnt"]) {
  return {
    id,
    qntOwners: owners,
    parityWitnesses: [
      {
        kind: "focused-mbt",
        ownerPath: witnessPath(name),
        qntSpecPath: `spec/${spec}.mbt.qnt`,
      },
    ],
  };
}

function writeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "witness-gates-"));
  const witnesses = Object.entries({
    ...acceptedWitnesses,
    ...rejectedWitnesses,
  }).map(([name, text]) => [witnessPath(name), text]);
  const files = [
    ...Object.entries({ ...productionFiles, ...specFiles }),
    ...witnesses,
  ];
  for (const [file, text] of files) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  return root;
}

function testProductionImportGate(rootPath) {
  const names = [
    ...Object.keys(acceptedWitnesses),
    ...Object.keys(rejectedWitnesses),
  ];
  const violations = findViolations(
    rootPath,
    names.map((name) => obligation(name, name, "direct")),
  );
  assert.deepEqual(
    [...violations.engineLess].sort(),
    Object.keys(rejectedWitnesses)
      .map((name) => `${name} ${witnessPath(name)}`)
      .sort(),
  );
  const replay = obligation("REPLAY", "noImport", "copy");
  replay.parityWitnesses[0].kind = "deterministic-qnt-replay";
  const replayViolations = findViolations(rootPath, [replay]);
  assert.equal(replayViolations.engineLess.size, 1);
  assert.equal(replayViolations.disconnected.size, 0);
}

function testOwnerReachabilityGate(rootPath) {
  const violations = findViolations(rootPath, [
    obligation("DIRECT", "direct", "direct"),
    obligation("TRANSITIVE", "direct", "transitive"),
    obligation("COPY", "direct", "copy"),
    obligation("SELF", "direct", "self", ["spec/self.mbt.qnt"]),
  ]);
  const claim = (id, spec) =>
    `${id} ${witnessPath("direct")} spec/${spec}.mbt.qnt`;
  assert.deepEqual(
    [...violations.disconnected].sort(),
    [claim("COPY", "copy"), claim("SELF", "self")].sort(),
  );
}

function testShrinkingLists(rootPath) {
  const engineLess = `OLD ${witnessPath("noImport")}`;
  const disconnected = `OLD ${witnessPath("noImport")} spec/copy.mbt.qnt`;
  const legacy = { engineLess: [engineLess], disconnected: [disconnected] };
  const issues = (obligations, lists = legacy) =>
    validateWitnessGates({ rootPath, obligations, legacy: lists });
  const listed = obligation("OLD", "noImport", "copy");

  assert.deepEqual(issues([listed]), []);

  // A listed file does not cover the same file under another obligation.
  const newClaim = issues([listed, obligation("NEW", "noImport", "copy")]);
  assert.equal(newClaim.length, 2);
  assert.match(newClaim[0], /^Production Import Gate: "NEW /);
  assert.match(newClaim[1], /^QNT Owner Reachability Gate: "NEW /);

  const staleCases = {
    fixed: [obligation("OLD", "direct", "direct")],
    claimGone: [],
    fileGone: [obligation("OLD", "deleted", "copy")],
  };
  for (const [label, obligations] of Object.entries(staleCases)) {
    const stale = issues(obligations).filter((issue) =>
      issue.includes("is stale"),
    );
    assert.equal(stale.length, 2, label);
    assert.ok(
      stale.every((issue) => issue.endsWith("Remove the entry.")),
      label,
    );
  }

  const unsorted = issues([listed], {
    engineLess: [engineLess, engineLess],
    disconnected: [disconnected],
  });
  assert.deepEqual(unsorted, [
    "LEGACY_ENGINE_LESS_WITNESSES must be sorted and free of duplicates.",
  ]);
}

function runSelfTest() {
  const rootPath = writeFixture();
  testProductionImportGate(rootPath);
  testOwnerReachabilityGate(rootPath);
  testShrinkingLists(rootPath);
  fs.rmSync(rootPath, { recursive: true, force: true });
}

module.exports = { runSelfTest };
