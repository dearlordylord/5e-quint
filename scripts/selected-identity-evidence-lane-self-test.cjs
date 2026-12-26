const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  defaultTestExcludeArgs,
  validateCoverageInputsAndLane,
} = require("./selected-identity-evidence-lane.cjs");
const {
  disablesTests,
  selectedIdentityExpectationReasons,
} = require("./selected-identity-expectations.cjs");
const {
  selectedIdentityReplayEvidenceTag,
} = require("./unit-profile-coverage-config.cjs");

// Named here once, so the claim scan does not read these fixtures as evidence.
const replays = "selectedUnitIdentityReplays";
const replayMarker = "UNIT-IDENTITY-REPLAY";

const table = (expected, before = "", matcher = "toEqual(sequence.expected)") =>
  [
    'import { resolve, Hp, MAXIMUM } from "./index.ts";',
    'import { supportRow, supportRuntimeRow } from "./rows.test-support.ts";',
    "function runtimeRow<T>() { return { hp: resolve({ hp: 6 }) }; }",
    before,
    `const ${replays} = [`,
    `  { taskId: "T", unitId: "u", actions: ["doIt"], sequences: [{ name: "n", actions: ["doIt"], expected: ${expected} }] },`,
    "] as const satisfies readonly unknown[];",
    'it("replays selected Unit identities deterministically", async () => {',
    `  for (const replay of ${replays})`,
    "    for (const sequence of replay.sequences)",
    `      expect(runtimeRow(), sequence.name).${matcher};`,
    "});",
  ].join("\n");
const witness = (body, before = "") =>
  [
    'import { resolve } from "./index.ts";',
    'import { supportWitness } from "./rows.test-support.ts";',
    before,
    `defineSelectedIdentityReplayWitness(${body});`,
  ].join("\n");
const rows = (projectionAfter, initial = "initialProjection: { hp: 5 }") =>
  `{ ${initial}, units: [{ unitId: "u", procedures: [{ actionName: "doIt", discover: () => resolve({ hp: 6 }), projectionAfter: ${projectionAfter} }] }] }`;
// A table whose rows the witness helper compares.
const mappedTable = (projectionAfter, expected = "{ hp: 5 }") =>
  [
    'import { resolve } from "./index.ts";',
    `const ${replays} = [{ unitId: "u", sequences: [{ name: "n", actions: ["doIt"], expected: ${expected} }] }];`,
    "defineSelectedIdentityReplayWitness({ initialProjection: { hp: 5 },",
    `  units: ${replays}.map((replay) => ({ unitId: replay.unitId,`,
    "    procedures: replay.sequences.map((sequence) => ({",
    `      actionName: sequence.actions[0], discover: () => resolve(), projectionAfter: ${projectionAfter} })) })) });`,
  ].join("\n");
const support = [
  'import { resolve } from "./index.ts";',
  "export const supportRow = () => ({ hp: 5 });",
  "export const supportRuntimeRow = () => ({ hp: resolve({ hp: 6 }) });",
  `export const supportWitness = ${rows("supportRuntimeRow()")};`,
].join("\n");

const writtenOut = [
  table("{ hp: 5, tags: ['a', `b`], on: true, off: null, d: -1 }"),
  table("{ hp: Hp(5), maximum: MAXIMUM }"),
  table("supportRow()"),
  table("literalRow()", "const literalRow = () => ({ hp: 5 });"),
  table(
    "literalRow()",
    "function literalRow() { return { hp: 5 }; }\nconst input = literalRow();",
  ),
  table(
    "expectedRow({ hp: 5 })",
    "function expectedRow(input) { const base = { up: true }; return { ...base, hp: input.hp }; }",
  ),
  table("literal.row", "const literal = { row: { hp: 5 } };"),
  table("{ ids: ['a'].map((id) => ({ id })) }"),
  table("{ hp: 5 }", "", "toStrictEqual(sequence.expected)"),
  mappedTable("sequence.expected"),
  witness(rows("{ hp: 5 }")),
  witness(
    rows("{ hp: 5 }", "initialProjection: expectedStart()"),
    "const expectedStart = () => ({ hp: 5 });",
  ),
  witness(
    rows(
      "{ hp: 5 }",
      "initialProjection: resolve({ hp: 6 }), expectedInitialProjection: { hp: 5 }",
    ),
  ),
];

const computed = [
  [table("runtimeRow()"), "resolve"],
  [mappedTable("sequence.expected", "resolve({ hp: 6 })"), "resolve"],
  [table("await runtimeRow()"), "resolve"],
  [table("runtimeRow<string>()"), "resolve"],
  [table("drivers.row()", "const drivers = { row: runtimeRow };"), "resolve"],
  [table("resolve({ hp: 6 })"), "resolve"],
  [table("engine.resolve()", "const engine = makeEngine();"), "engine.resolve"],
  [table("{ hp: runtimeRow().hp }"), "resolve"],
  [table("{ ...runtimeRow() }"), "resolve"],
  [table("hoisted", "const hoisted = runtimeRow();"), "resolve"],
  [table("late", "let late = { hp: 5 };"), "late"],
  [
    table("expectedRow()", "function expectedRow() { return runtimeRow(); }"),
    "resolve",
  ],
  [table("supportRuntimeRow()"), "resolve"],
  [
    table("wrap(runtimeRow())", "const wrap = (row) => ({ ...row });"),
    "resolve",
  ],
  [table("{ hp: Hp() }"), "Hp"],
  [table("{ hp: MAXIMUM.plus(5) }"), "MAXIMUM.plus"],
  [table("{ ids: ['a'].map((id) => resolve({ id })) }"), "resolve"],
  [table("['a'].map(runtimeRow)[0]"), "resolve"],
  [table("['a'].map(resolve)[0]"), "resolve"],
  [witness(rows("resolve({ hp: 6 })")), "resolve"],
  [witness("supportWitness"), "resolve"],
  [
    witness(
      '{ initialProjection: { hp: 5 }, units: ["u"].map(unitOf) }',
      "const unitOf = (unitId) => ({ unitId, procedures: [{ projectionAfter: resolve({ unitId }) }] });",
    ),
    "resolve",
  ],
  [
    witness(
      '{ initialProjection: { hp: 5 }, units: [{ unitId: "u", procedures: [row(resolve({ hp: 6 }))] }] }',
      "const row = (projectionAfter) => ({ projectionAfter });",
    ),
    "resolve",
  ],
  [
    witness(
      rows(
        "{ hp: 5 }",
        "initialProjection: { hp: 5 }, expectedInitialProjection: resolve({ hp: 6 })",
      ),
    ),
    "resolve",
  ],
];

const uncomparedTables = [
  mappedTable("{ hp: 5 }"),
  `// projectionAfter: sequence.expected\n${mappedTable("{ hp: 5 }")}`,
];

const uncompared = [
  "toBeDefined()",
  "toBe(sequence.expected)",
  "not.toEqual(sequence.expected)",
  "toEqual(expect.anything())",
];

const disabled = [
  'describe.skip("d", () => {});',
  'it.concurrent.skip("t", () => {});',
  'describe.concurrent.skip("d", () => {});',
  'describe["skip"]("d", () => {});',
  'it("t", { skip: true }, () => {});',
  'describe("d", { todo: true }, () => {});',
  'it.skipIf(process.env.CI)("t", () => {});',
  'test.runIf(false)("t", () => {});',
  'it.only("t", () => {});',
  'it.todo("t");',
  'it.fails("t", () => {});',
  'it("t", ({ skip }) => { skip(); });',
  'it("t", (context) => { context.skip("later"); });',
];
const enabled = [
  '// it.skip("t") would lose this evidence.\nit("t", () => {});',
  'it("does not call describe.skip", () => {});',
  'it("t", { skip: false, timeout: 5 }, () => {});',
  'it("t", () => { const skip = holes.skip(1); });',
  'it.each([1])("t", () => {});',
];

function withFixture(files, use) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "selected-identity-"));
  try {
    for (const [file, text] of Object.entries(files)) {
      const target = path.join(root, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, text);
    }
    return use(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function reasonsFor(text) {
  const files = {
    "/s/owner.test.ts": text,
    "/s/rows.test-support.ts": support,
  };
  return selectedIdentityExpectationReasons(
    "/s/owner.test.ts",
    (filePath) => files[filePath],
  );
}

function assertExpectations() {
  for (const text of writtenOut) assert.deepEqual(reasonsFor(text), [], text);
  for (const [text, part] of computed) {
    assert.deepEqual(
      reasonsFor(text),
      [
        `takes a selected identity expectation from ${part}, which is not a written-out value.`,
      ],
      text,
    );
  }
  for (const matcher of uncompared) {
    const reasons = reasonsFor(table("{ hp: 5 }", "", matcher));
    assert.equal(reasons.length, 1, matcher);
    assert.match(reasons[0], /^never compares/, matcher);
  }
  for (const text of uncomparedTables) {
    const reasons = reasonsFor(text);
    assert.equal(reasons.length, 1, text);
    assert.match(reasons[0], /^never compares/, text);
  }
  const selfCompared = reasonsFor(
    table("{ hp: 5 }").replace(
      "expect(runtimeRow()",
      "expect(sequence.expected",
    ),
  );
  assert.match(selfCompared.join(), /^never compares/);
  const unpinned = reasonsFor(
    witness(rows("{ hp: 5 }", "initialProjection: resolve({ hp: 6 })")),
  );
  assert.equal(unpinned.length, 1);
  assert.match(unpinned[0], /^takes its initial projection from resolve;/);
}

function assertLane() {
  const ownerPath = "packages/fixture/src/owner.test.ts";
  const mbtOwnerPath = "packages/fixture/src/owner.mbt.test.ts";
  const evidenceFor = (owner) => [
    { evidence: { ownerPath: owner, tag: selectedIdentityReplayEvidenceTag } },
  ];
  const lane = (text, overrides = {}, laneFiles = [ownerPath], invalid = []) =>
    withFixture({ [ownerPath]: text }, (root) =>
      validateCoverageInputsAndLane(
        {
          root,
          scannedClaims: { unitIdentityQntReplays: [] },
          unitEvidence: evidenceFor(ownerPath),
          ...overrides,
        },
        {},
        {
          listLaneFiles: () => new Set(laneFiles),
          validateInputs: () => invalid,
        },
      ),
    );
  const honest = table("{ hp: 5 }");
  assert.deepEqual(lane(honest), []);
  assert.deepEqual(lane(honest, {}, [], ["bad row"]), ["bad row"]);
  assert.match(lane(honest, {}, []).join(), /does not run it/);
  assert.match(lane(`${honest}\nit.skip("t");`).join(), /disables tests/);
  assert.match(lane(table("runtimeRow()")).join(), /expectation from resolve/);

  const mbt = { unitEvidence: evidenceFor(mbtOwnerPath) };
  assert.match(lane(honest, mbt).join(), /does not run it/);
  assert.deepEqual(
    lane(honest, {
      ...mbt,
      scannedClaims: { unitIdentityQntReplays: [{ ownerPath: mbtOwnerPath }] },
    }),
    [],
  );

  assert.deepEqual(
    defaultTestExcludeArgs('vitest run --exclude "**/*.mbt.test.ts"'),
    ["--exclude", "**/*.mbt.test.ts"],
  );
  assert.equal(defaultTestExcludeArgs("vitest run src/one.test.ts"), undefined);
}

// Runs the lane checker itself, on a copy of the script in a fixture repository.
function assertDefaultLaneQuintRule() {
  const checker = path.join(__dirname, "check-mbt-test-lanes.cjs");
  const marker = `// ${replayMarker}: T u doIt\n`;
  const cases = [
    [`${marker}expect(1).toEqual(1);`, 0],
    ['run({ spec: "a.mbt.qnt" });', 0],
    [`${marker}run({ spec: "a.mbt.qnt" });`, 1],
    [`${marker}defineSelectedIdentityReplayAndQntReplay({});`, 1],
    [`${marker}defineSelectedIdentityQntReplay({});`, 1],
  ];
  for (const [text, status] of cases) {
    withFixture(
      {
        "scripts/check-mbt-test-lanes.cjs": fs.readFileSync(checker, "utf8"),
        "packages/fixture/package.json": '{"name":"@dnd/fixture"}',
        "packages/fixture/src/owner.test.ts": text,
      },
      (root) => {
        const result = spawnSync(
          process.execPath,
          ["scripts/check-mbt-test-lanes.cjs", "test-lane-hygiene"],
          { cwd: root, encoding: "utf8" },
        );
        assert.equal(result.status, status, `${text}\n${result.stderr}`);
        if (status === 1) {
          assert.match(result.stderr, /instead of running a Quint spec/, text);
        }
      },
    );
  }
}

// `pnpm mbt` reads only src, so the lane checker refuses an MBT file elsewhere.
function assertMbtOutsideSrcRule() {
  const checker = path.join(__dirname, "check-mbt-test-lanes.cjs");
  const packageJson = JSON.stringify({
    name: "@dnd/fixture",
    scripts: { test: 'vitest run --exclude "**/*.mbt.test.ts"' },
  });
  for (const [file, status] of [
    ["packages/fixture/src/nested/a.mbt.test.ts", 0],
    ["packages/fixture/test/a.mbt.test.ts", 1],
  ]) {
    withFixture(
      {
        "scripts/check-mbt-test-lanes.cjs": fs.readFileSync(checker, "utf8"),
        "packages/fixture/package.json": packageJson,
        [file]: "",
      },
      (root) => {
        const result = spawnSync(
          process.execPath,
          ["scripts/check-mbt-test-lanes.cjs", "test-lane-hygiene"],
          { cwd: root, encoding: "utf8" },
        );
        assert.equal(result.status, status, `${file}\n${result.stderr}`);
        if (status === 1) assert.match(result.stderr, /is outside src/, file);
      },
    );
  }
}

function runSelfTest() {
  assertExpectations();
  for (const text of disabled) assert.equal(disablesTests(text), true, text);
  for (const text of enabled) assert.equal(disablesTests(text), false, text);
  assertLane();
  assertDefaultLaneQuintRule();
  assertMbtOutsideSrcRule();
}

module.exports = { runSelfTest };
