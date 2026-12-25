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
    name: "@dnd/sample",
    exports: { ".": "./src/index.ts" },
  }),
  "packages/sample/src/index.ts": 'export * from "./engine.ts";\n',
  "packages/sample/src/engine.ts": [
    'import { Match, Schema } from "effect";',
    "export type State = { readonly hp: number };",
    "export const resolve = (state: State) => ({ hp: state.hp - 1 });",
    "export const resolveAll = (state: State) => ({ next: resolve(state) });",
    "export const resolveAlias = resolve;",
    "export class Engine { constructor(readonly state: State) { resolve(state); } }",
    "export const isDown = (state: State) => Match.value(state.hp).pipe(Match.when(0, () => true));",
    "export const parity = (state: State) => { switch (state.hp) { case 0: return 1; default: return 2; } };",
    "export const drain = (state: State) => { for (const _ of KINDS) id('a'); };",
    'export const KINDS = ["a"];',
    'export const Id = Schema.String.pipe(Schema.filter((value) => value.length > 2), Schema.brand("Id"));',
    "export const isEmpty = (state: State) => state.hp === 0;",
    "export const isEither = (state: State) => state.down || state.dead;",
    "export const isBoth = (state: State) => state.down && state.dead;",
    "export const floor = (state: State) => ({ hp: Math.max(0, state.hp) });",
    "export const id: (value: string) => typeof Id.Type = Id.make;",
    "export const idAlias = id;",
    "export const wrappedId = (value: string) => id(value);",
    "export const boundedId = (value: string | null) => (value === null || value.length < 3 ? null : id(value));",
    "export const decodeState = Schema.decodeUnknownSync(Id);",
    "export const makeState = (state: State, note?: State) => ({ ...state, ...(note === undefined ? {} : { note }) });",
  ].join("\n"),
  "packages/sample/src/kit.test-support.ts": [
    'import { KINDS, id, resolve } from "./engine.ts";',
    'export { resolve as reexported } from "./engine.ts";',
    "export const drive = () => resolve({ hp: 1 });",
    "export const toy = () => KINDS.map((kind) => id(kind));",
  ].join("\n"),
  "packages/sample/src/star.test-support.ts":
    'export * from "./kit.test-support.ts";\nexport * as kit from "./kit.test-support.ts";',
  "packages/sample/src/toy-test-support.ts":
    "export const toyResolve = (state: { hp: number }) => state.hp - 1;",
  "packages/sample/test-support/toy.ts":
    "export const toyResolve = (state: { hp: number }) => state.hp - 1;",
};

const acceptedWitnesses = {
  direct: 'import { resolve } from "./engine.ts";\nresolve({ hp: 1 });',
  constructed: 'import { Engine } from "./engine.ts";\nnew Engine({ hp: 1 });',
  packageName: 'import { resolve } from "@dnd/sample";\nresolve({ hp: 1 });',
  namespace:
    'import * as engine from "./engine.ts";\nengine.resolve({ hp: 1 });',
  engineAlias:
    'import { resolveAlias } from "./engine.ts";\nresolveAlias({ hp: 1 });',
  engineWrapper:
    'import { resolveAll } from "./engine.ts";\nresolveAll({ hp: 1 });',
  engineMatch: 'import { isDown } from "./engine.ts";\nisDown({ hp: 1 });',
  engineSwitch: 'import { parity } from "./engine.ts";\nparity({ hp: 1 });',
  engineLoop: 'import { drain } from "./engine.ts";\ndrain({ hp: 1 });',
  engineEquality: 'import { isEmpty } from "./engine.ts";\nisEmpty({ hp: 1 });',
  engineOr: 'import { isEither } from "./engine.ts";\nisEither({ hp: 1 });',
  engineAnd: 'import { isBoth } from "./engine.ts";\nisBoth({ hp: 1 });',
  engineMath: 'import { floor } from "./engine.ts";\nfloor({ hp: 1 });',
  throughKit: 'import { drive } from "./kit.test-support.ts";\ndrive();',
  throughStar: 'import { drive } from "./star.test-support.ts";\ndrive();',
  passedKit:
    'import { drive } from "./kit.test-support.ts";\nrun({ step: drive });',
  shorthandKit:
    'import { drive } from "./kit.test-support.ts";\nrun({ drive });',
  kitReexport:
    'import { reexported } from "./kit.test-support.ts";\nreexported({ hp: 1 });',
  otherScope:
    'import { resolve } from "./engine.ts";\nconst f = (resolve) => resolve();\nresolve({ hp: 1 });',
};

const callsOnly = (name) =>
  `import { ${name} } from "./engine.ts";\n${name}("abc");`;

const rejectedWitnesses = {
  noImport: "const resolve = () => 1;\nresolve();",
  unusedImport: 'import { resolve } from "./engine.ts";',
  typeOnly:
    'import { type State, type resolve } from "./engine.ts";\nconst state: State = Object({ hp: 1 });\nlet other: typeof resolve;',
  kitTypeOnly:
    'import { drive } from "./kit.test-support.ts";\nlet other: typeof drive;',
  unusedKitImport: 'import { drive } from "./kit.test-support.ts";',
  passedEngine:
    'import { resolve } from "./engine.ts";\nrun({ step: resolve });',
  engineMethod: 'import { resolve } from "./engine.ts";\nresolve.toString();',
  constantOnly: 'import { KINDS } from "./engine.ts";\nKINDS.map(String);',
  schemaCall: callsOnly("Id"),
  idConstructor: callsOnly("id"),
  idAlias: callsOnly("idAlias"),
  idWrapper: callsOnly("wrappedId"),
  boundedId: callsOnly("boundedId"),
  decoder: callsOnly("decodeState"),
  valueMaker: callsOnly("makeState"),
  namespaceId: 'import * as engine from "./engine.ts";\nengine.id("a");',
  shadowedParameter:
    'import { resolve } from "./engine.ts";\nconst f = (resolve) => resolve();',
  shadowedLocal:
    'import { resolve } from "./engine.ts";\n{ const resolve = String; resolve(); }',
  shadowedLoop:
    'import { resolve } from "./engine.ts";\nfor (const resolve of [String]) resolve();',
  kitWithoutEngine: 'import { toy } from "./kit.test-support.ts";\ntoy();',
  testSupportFile:
    'import { toyResolve } from "./toy-test-support.ts";\ntoyResolve({ hp: 1 });',
  testSupportDirectory:
    'import { toyResolve } from "../test-support/toy.ts";\ntoyResolve({ hp: 1 });',
};

const specFiles = {
  "spec/owner.qnt": "module owner {}",
  "spec/middle.qnt": 'module middle { import owner.* from "./owner" }',
  "spec/direct.mbt.qnt": 'module direct { import owner.* from "./owner" }',
  "spec/transitive.mbt.qnt":
    'module transitive { import middle.* from "./middle" }',
  "spec/quoted.mbt.qnt":
    'module quoted { val u = "/*"\n import owner.* from "./owner"\n /* end */ }',
  "spec/copy.mbt.qnt":
    'module copy { action a = x\' = 1 // import owner.* from "./owner"\n}',
  "spec/blockComment.mbt.qnt":
    'module blockComment { /* import owner.*\n from "./owner" */ }',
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
  const root = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), "witness-gates-")),
  );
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
  fs.mkdirSync(path.join(root, "node_modules", "@dnd"), { recursive: true });
  fs.symlinkSync(
    path.join(root, "packages", "sample"),
    path.join(root, "node_modules", "@dnd", "sample"),
  );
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
    obligation("QUOTED", "direct", "quoted"),
    obligation("COPY", "direct", "copy"),
    obligation("BLOCK", "direct", "blockComment"),
    obligation("SELF", "direct", "self", ["spec/self.mbt.qnt"]),
  ]);
  const claim = (id, spec) =>
    `${id} ${witnessPath("direct")} spec/${spec}.mbt.qnt`;
  assert.deepEqual(
    [...violations.disconnected].sort(),
    [
      claim("BLOCK", "blockComment"),
      claim("COPY", "copy"),
      claim("SELF", "self"),
    ].sort(),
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
      stale.every((issue) =>
        issue.endsWith(
          "Remove the entry from scripts/rules-kernel-coverage-witness-legacy.cjs.",
        ),
      ),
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
