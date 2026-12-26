#!/usr/bin/env node
// Quint MBT driver closure gate.
//
// WHY THIS EXISTS
// A simulated `*.mbt.qnt` driver is random-walked by quint-connect. The Quint
// evaluator instantiates the driver's ENTIRE transitive import closure on every
// generated trace, so per-trace cost grows with the size of that closure -- not
// with the driver's own state. Importing an aggregation/barrel or a behavioural
// rule module drags its whole closure into every step and makes the driver
// tens-to-hundreds of times slower (measured: ~0.8s/50 traces for a leaf driver
// vs ~85s/50 traces for one importing the full battle-runtime closure; an UNUSED
// barrel import alone took a 0.6s spec to 85s).
//
// THE RULE
//   - A driver may import a module if nothing that module reaches has
//     `var`, `action` or `run`, or is the model file battle-runtime-model.qnt.
//     The gate computes this from the sources; no module needs registering.
//   - A driver's transitive imports stay <= BUDGET_FILES files (a stable proxy
//     for compile cost: line count churns on every comment edit to a shared
//     module). Pure vocabulary leaves are counted separately: they are tiny
//     shared domain type/fact modules, and the checker validates that they have
//     no imports, vars, actions, or run blocks before discounting them.
//   - The heavy drivers that predate this gate are listed in ALLOWLIST as the
//     migration backlog. The list may only shrink. When a listed driver meets
//     both rules the gate tells you to remove it, locking in the win.
//
// Run: node scripts/check-mbt-driver-closure.cjs

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  dependenciesOf: depsOf,
  importClosure,
  listQntFiles,
  pureVocabularyLeafIssues,
  repoPathToFile,
  runtimeDeclarations,
  toRepoPath,
} = require("./qnt-import-closure.cjs");

const ROOT = path.resolve(__dirname, "..");
const BUDGET_FILES = 13;

const PURE_VOCABULARY_LEAF_MODULES = new Map([
  [
    "packages/shared-algebras/proofs/rule-core/attack-roll-damage-dice-core.qnt",
    "shared attack-damage dice vocabulary",
  ],
  [
    "packages/shared-algebras/proofs/rule-core/d20-test-roll-mode.qnt",
    "shared D20 roll-mode vocabulary and source reduction",
  ],
  [
    "packages/shared-algebras/proofs/rule-core/creature-size-order.qnt",
    "shared creature-size ordering vocabulary",
  ],
  [
    "packages/battle-runtime/rule-core-component-route.qnt",
    "rule-core component route vocabulary",
  ],
  [
    "packages/shared-algebras/proofs/rule-core/weapon-grip-change-core.qnt",
    "weapon grip change admission facts",
  ],
]);

const forbiddenName = (...parts) => parts.join("");
const forbiddenProtocolResultName = forbiddenName("q", "Last", "Result");
const forbiddenProtocolInvalidReasonName = forbiddenName(
  "q",
  "Last",
  "Invalid",
  "Reason",
);
const forbiddenProtocolHolesName = forbiddenName("q", "Holes");
const forbiddenProtocolPreviousHolesName = forbiddenName("q", "Last", "Holes");
const forbiddenScenarioResultName = forbiddenName("q", "Scenario", "Result");
const forbiddenScenarioInvalidReasonName = forbiddenName(
  "q",
  "Scenario",
  "Invalid",
  "Reason",
);
const forbiddenScenarioResultFieldName = forbiddenName("scenario", "Result");
const forbiddenScenarioInvalidReasonFieldName = forbiddenName(
  "scenario",
  "Invalid",
  "Reason",
);

function forbiddenVarPattern(name, typePattern) {
  return new RegExp(
    `^\\s*var\\s+${escapeRegExp(name)}\\s*:\\s*${typePattern}`,
    "m",
  );
}

function escapeRegExp(raw) {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Witness replay protocol state must use WitnessProtocol.
const FORBIDDEN_WITNESS_PROTOCOL_STORAGE = [
  {
    label: "string result var",
    pattern: forbiddenVarPattern(forbiddenProtocolResultName, "str\\b"),
  },
  {
    label: "string reason var",
    pattern: forbiddenVarPattern(forbiddenProtocolInvalidReasonName, "str\\b"),
  },
  {
    label: "parallel holes var",
    pattern: forbiddenVarPattern(forbiddenProtocolHolesName, "Set\\["),
  },
  {
    label: "previous-holes var",
    pattern: forbiddenVarPattern(forbiddenProtocolPreviousHolesName, "Set\\["),
  },
];

// Scenario outcome projection labels must be closed local variants, not open
// string fields.
const FORBIDDEN_SCENARIO_OUTCOME_STORAGE = [
  {
    label: "q-prefixed scenario outcome storage",
    pattern: new RegExp(`\\b${escapeRegExp(forbiddenScenarioResultName)}\\b`),
  },
  {
    label: "q-prefixed scenario reason storage",
    pattern: new RegExp(
      `\\b${escapeRegExp(forbiddenScenarioInvalidReasonName)}\\b`,
    ),
  },
  {
    label: "string scenario outcome field",
    pattern: new RegExp(
      `^\\s*${escapeRegExp(forbiddenScenarioResultFieldName)}\\s*:\\s*str\\b`,
      "m",
    ),
  },
  {
    label: "string scenario reason field",
    pattern: new RegExp(
      `^\\s*_?${escapeRegExp(forbiddenScenarioInvalidReasonFieldName)}\\s*:\\s*str\\b`,
      "m",
    ),
  },
  {
    label: "string scenario outcome state read",
    pattern: new RegExp(
      `\\bqState\\.${escapeRegExp(forbiddenScenarioResultFieldName)}\\b`,
    ),
  },
];

const MODEL_FILE = "packages/battle-runtime/battle-runtime-model.qnt";

// Grandfathered heavy drivers. These import a behavioural module / the type
// model and pay its whole closure per trace. Do not add to this list. An entry
// is one of two kinds, by design:
//   - "computed oracle": the projection is computed from MUTABLE driver state via
//     the rule reducer, so the reducer (the SRD formalization) is the oracle.
//     Converting to literals would duplicate that rule logic into the witness and
//     weaken the parity check -- keep these as-is.
//   - "convertible": a deterministic fixed-outcome scenario that can become a
//     self-contained literal witness (capture the reducer values via the Quint
//     REPL, then assert them). adrenaline-rush / death-saving-throw / sleep-repeat-save
//     / bardic-inspiration / monk-martial-arts were migrated this way; do the rest.
const ALLOWLIST_CLASSIFICATIONS = new Set(["computed oracle", "convertible"]);

const ALLOWLIST = {
  "battle-runtime-blur-attack-roll-defense-lifecycle.mbt.qnt": {
    classification: "computed oracle",
    rationale: "attack-roll mode depends on mutable bypass/advantage state",
  },
};

function listDrivers(dir) {
  return listQntFiles(dir).filter((file) => file.endsWith(".mbt.qnt"));
}

function validateAllowlistEntries() {
  const failures = [];
  for (const [base, entry] of Object.entries(ALLOWLIST)) {
    if (!ALLOWLIST_CLASSIFICATIONS.has(entry.classification)) {
      failures.push(
        `${base}: ALLOWLIST entry must use one of ${Array.from(
          ALLOWLIST_CLASSIFICATIONS,
        ).join(", ")} classifications.`,
      );
    }
    if (!entry.rationale || entry.rationale.trim().length === 0) {
      failures.push(`${base}: ALLOWLIST entry must include a rationale.`);
    }
  }
  return failures;
}

function validPureVocabularyLeaves(root) {
  const valid = new Set();
  const failures = [];
  for (const [rel, rationale] of PURE_VOCABULARY_LEAF_MODULES) {
    const issues = pureVocabularyLeafIssues(root, rel, rationale);
    if (issues.length > 0) {
      failures.push(...issues);
    } else {
      valid.add(repoPathToFile(root, rel));
    }
  }
  return { valid, failures };
}

// OTHER .qnt files transitively imported (excludes the driver itself)
function importedFiles(start) {
  const seen = importClosure(start);
  seen.delete(start);
  return seen;
}

function importedFileStats(start, pureVocabularyLeaves) {
  const files = [...importedFiles(start)];
  const counted = files.filter((file) => !pureVocabularyLeaves.has(file));
  return { counted, pureVocabularyLeafCount: files.length - counted.length };
}

function formatImportStats({ counted, pureVocabularyLeafCount }) {
  if (pureVocabularyLeafCount === 0) return `${counted.length} files`;
  return `${counted.length} counted files plus ${pureVocabularyLeafCount} pure vocabulary leaves (${counted.length + pureVocabularyLeafCount} total)`;
}

function formatImportPath(root, chain) {
  return chain.map((file) => toRepoPath(root, file)).join(" -> ");
}

const MISSING_FILE = "does not exist";

// Why a driver may not reach this file, or undefined.
function impurityOf(root, file) {
  if (toRepoPath(root, file) === MODEL_FILE) return "is the model file";
  if (!fs.existsSync(file)) return MISSING_FILE;
  const declarations = runtimeDeclarations(fs.readFileSync(file, "utf8"));
  if (declarations.length === 0) return undefined;
  return `has ${declarations.join(", ")}`;
}

// One finding, with the shortest import chain, for each impure file that the driver reaches.
function findForbiddenImports(root, driver) {
  const found = [];
  const queue = [[driver]];
  const visited = new Set([driver]);
  for (const chain of queue) {
    for (const dep of depsOf(chain[chain.length - 1])) {
      if (visited.has(dep)) continue;
      visited.add(dep);
      const next = [...chain, dep];
      const reason = impurityOf(root, dep);
      if (reason) found.push({ chain: next, reason });
      else queue.push(next);
    }
  }
  return found;
}

function formatForbiddenImport(root, base, { chain, reason }) {
  const culprit = toRepoPath(root, chain[chain.length - 1]);
  const finding = `${base}: forbidden import: ${culprit} ${reason} (path: ${formatImportPath(root, chain)}).`;
  if (reason === MISSING_FILE) return `${finding} Correct the import path.`;
  return `${finding} A driver may import a module only if nothing it reaches has var, action or run, or is ${path.basename(MODEL_FILE)}. Move the rule you need into a module that meets this, and import it from both sides.`;
}

function formatOverBudget(root, base, stats) {
  const counted = stats.counted.map((file) => toRepoPath(root, file)).sort();
  return `${base}: imports ${formatImportStats(stats)} (counted budget ${BUDGET_FILES}). Import a smaller owner of the rule, or move the rule into a small core. These files count: ${counted.join(", ")}.`;
}

function checkMbtDriverClosure(root) {
  const pkgs = path.join(root, "packages");
  const { valid: pureVocabularyLeaves, failures: pureVocabularyFailures } =
    validPureVocabularyLeaves(root);
  const failures = [...validateAllowlistEntries(), ...pureVocabularyFailures];
  const graduated = [];
  const seenAllowed = new Set();
  for (const driver of listDrivers(pkgs)) {
    const base = path.basename(driver);
    const stats = importedFileStats(driver, pureVocabularyLeaves);
    const overBudget = stats.counted.length > BUDGET_FILES;
    const forbidden = findForbiddenImports(root, driver);
    if (base in ALLOWLIST) {
      seenAllowed.add(base);
      if (!overBudget && forbidden.length === 0) {
        graduated.push(
          `${base}: now imports ${formatImportStats(stats)} (counted budget ${BUDGET_FILES}) and has no forbidden imports. Remove it from ALLOWLIST to lock the win.`,
        );
      }
      continue;
    }
    if (overBudget) failures.push(formatOverBudget(root, base, stats));
    for (const finding of forbidden) {
      failures.push(formatForbiddenImport(root, base, finding));
    }
  }
  for (const base of Object.keys(ALLOWLIST)) {
    if (!seenAllowed.has(base))
      graduated.push(
        `${base}: no longer present. Remove its stale ALLOWLIST entry.`,
      );
  }
  return { failures, graduated };
}

function checkForbiddenWitnessProtocolStorage(root) {
  const runtimeDir = path.join(root, "packages/battle-runtime");
  const failures = [];
  for (const witness of listDrivers(runtimeDir)) {
    const text = fs.readFileSync(witness, "utf8");
    for (const { label, pattern } of FORBIDDEN_WITNESS_PROTOCOL_STORAGE) {
      const match = pattern.exec(text);
      if (match) {
        const line = text.slice(0, match.index).split("\n").length;
        failures.push(
          `${toRepoPath(root, witness)}:${line}: forbidden witness protocol ${label}. Use battle-runtime-witness-protocol.qnt's WitnessProtocol record and helper constructors.`,
        );
      }
    }
  }
  return failures;
}

function checkForbiddenScenarioOutcomeStorage(root) {
  const runtimeDir = path.join(root, "packages/battle-runtime");
  const failures = [];
  for (const witness of listDrivers(runtimeDir)) {
    const text = fs.readFileSync(witness, "utf8");
    for (const { label, pattern } of FORBIDDEN_SCENARIO_OUTCOME_STORAGE) {
      const match = pattern.exec(text);
      if (match) {
        const line = text.slice(0, match.index).split("\n").length;
        failures.push(
          `${toRepoPath(root, witness)}:${line}: forbidden ${label}. Use a file-local scenario outcome variant field instead of open string projection labels.`,
        );
      }
    }
  }
  return failures;
}

function withFixtureRoot(fn) {
  const fixtureRoot = fs.mkdtempSync(
    path.join(os.tmpdir(), "mbt-driver-closure-"),
  );
  try {
    fs.mkdirSync(path.join(fixtureRoot, "packages/battle-runtime"), {
      recursive: true,
    });
    fn(fixtureRoot);
  } finally {
    fs.rmSync(fixtureRoot, { recursive: true, force: true });
  }
}

function fixtureModuleName(rel) {
  return path.basename(rel, ".qnt").replace(/[^A-Za-z0-9]/g, "_");
}

function writeVocabularyLeafFixtures(root) {
  for (const rel of PURE_VOCABULARY_LEAF_MODULES.keys()) {
    const file = repoPathToFile(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      `module ${fixtureModuleName(rel)} { type FixtureLeaf = FixtureLeaf }\n`,
    );
  }
}

// Writes a battle-runtime fixture module that imports the named siblings.
function writeBattleFixture(root, name, { imports = [], body = [] } = {}) {
  fs.writeFileSync(
    path.join(root, "packages/battle-runtime", `${name}.qnt`),
    [
      `module ${fixtureModuleName(name)} {`,
      ...imports.map((dep) => `  import x.* from "./${dep}"`),
      ...body.map((line) => `  ${line}`),
      "}",
      "",
    ].join("\n"),
  );
}

// Failures of a tree holding exactly these battle modules and one driver.
function fixtureDriverFailures(modules, driverImports) {
  let failures;
  withFixtureRoot((root) => {
    writeVocabularyLeafFixtures(root);
    for (const [name, spec] of Object.entries(modules)) {
      writeBattleFixture(root, name, spec);
    }
    writeBattleFixture(root, "fixture.mbt", { imports: driverImports });
    failures = checkMbtDriverClosure(root).failures;
  });
  return failures;
}

function expectFailures(label, failures, expected) {
  if (
    failures.length !== expected.length ||
    expected.some((prefix, index) => !failures[index].startsWith(prefix))
  ) {
    throw new Error(
      `Self-test failed: ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(failures)}`,
    );
  }
}

function runImportRuleSelfTest() {
  const br = "packages/battle-runtime";
  const forbidden = (culprit, reason, chain) =>
    `fixture.mbt.qnt: forbidden import: ${br}/${culprit}.qnt ${reason} (path: ${["fixture.mbt", ...chain].map((name) => `${br}/${name}.qnt`).join(" -> ")}).`;
  for (const declaration of ["var x: int", "action a = true", "run r = a"]) {
    const keyword = declaration.split(" ")[0];
    expectFailures(
      `${keyword} reached directly`,
      fixtureDriverFailures({ impure: { body: [declaration] } }, ["impure"]),
      [forbidden("impure", `has ${keyword}`, ["impure"])],
    );
  }
  expectFailures(
    "declaration sharing a line with other code",
    fixtureDriverFailures({ impure: { body: ["type T = T  var x: T"] } }, [
      "impure",
    ]),
    [forbidden("impure", "has var", ["impure"])],
  );
  expectFailures(
    "impure module reached through another module",
    fixtureDriverFailures(
      { middle: { imports: ["impure"] }, impure: { body: ["var x: int"] } },
      ["middle"],
    ),
    [forbidden("impure", "has var", ["middle", "impure"])],
  );
  // Quint reads all of these as an import of ./impure.
  for (const from of [
    'from  "./impure"',
    'from\t"./impure"',
    'from\n    "./impure"',
    'from /* here */ "./impure"',
    'from"./impure"',
    'from "impure"',
  ]) {
    expectFailures(
      `import written as ${JSON.stringify(from)}`,
      fixtureDriverFailures(
        {
          middle: { body: [`import x.* ${from}`] },
          impure: { body: ["var x: int"] },
        },
        ["middle"],
      ),
      [forbidden("impure", "has var", ["middle", "impure"])],
    );
  }
  expectFailures(
    "path with a space and a plus sign",
    fixtureDriverFailures({ "im pure+1": { body: ["var x: int"] } }, [
      "im pure+1",
    ]),
    [forbidden("im pure+1", "has var", ["im pure+1"])],
  );
  expectFailures(
    "impure module outside the battle package",
    fixtureDriverFailures({ "../impure": { body: ["var x: int"] } }, [
      "../impure",
    ]),
    [
      `fixture.mbt.qnt: forbidden import: packages/impure.qnt has var (path: ${br}/fixture.mbt.qnt -> packages/impure.qnt).`,
    ],
  );
  const [missing, ...others] = fixtureDriverFailures({}, ["absent"]);
  expectFailures(
    "missing file",
    [missing, ...others],
    [forbidden("absent", "does not exist", ["absent"])],
  );
  if (!missing.endsWith("Correct the import path.")) {
    throw new Error(`Self-test failed: missing file advice: ${missing}`);
  }
  const model = { "battle-runtime-model": {} };
  expectFailures(
    "model file reached directly",
    fixtureDriverFailures(model, ["battle-runtime-model"]),
    [
      forbidden("battle-runtime-model", "is the model file", [
        "battle-runtime-model",
      ]),
    ],
  );
  expectFailures(
    "model file reached through another module",
    fixtureDriverFailures(
      { ...model, middle: { imports: ["battle-runtime-model"] } },
      ["middle"],
    ),
    [
      forbidden("battle-runtime-model", "is the model file", [
        "middle",
        "battle-runtime-model",
      ]),
    ],
  );
  expectFailures(
    "var, action and run in comments and strings",
    fixtureDriverFailures(
      {
        pure: {
          body: [
            "// var x: int",
            "/*",
            "var y: int",
            "action a = true",
            "*/",
            'pure val label = "// not a comment: var action run"',
            'pure val multiline = "',
            "run r",
            '"',
          ],
        },
      },
      ["pure"],
    ),
    [],
  );
  expectFailures(
    "comment opener inside a string does not hide a declaration",
    fixtureDriverFailures(
      { impure: { body: ['pure val s = "/*"', "var x: int", "// */"] } },
      ["impure"],
    ),
    [forbidden("impure", "has var", ["impure"])],
  );
  // A chain of `size` modules, imported through its head.
  const chainOf = (size) =>
    Object.fromEntries(
      Array.from({ length: size }, (_, index) => [
        `link-${index}`,
        { imports: index + 1 < size ? [`link-${index + 1}`] : [] },
      ]),
    );
  expectFailures(
    "13 files",
    fixtureDriverFailures(chainOf(13), ["link-0"]),
    [],
  );
  const overBudget = fixtureDriverFailures(chainOf(14), ["link-0"]);
  expectFailures("14 files", overBudget, [
    "fixture.mbt.qnt: imports 14 files (counted budget 13).",
  ]);
  for (let index = 0; index < 14; index += 1) {
    if (!overBudget[0].includes(`${br}/link-${index}.qnt`)) {
      throw new Error(
        `Self-test failed: over-budget failure does not name link-${index}`,
      );
    }
  }
}

function runSelfTest() {
  runImportRuleSelfTest();
  withFixtureRoot((fixtureRoot) => {
    const runtimeDir = path.join(fixtureRoot, "packages/battle-runtime");
    fs.writeFileSync(
      path.join(runtimeDir, "fixture-forbidden-protocol-storage.mbt.qnt"),
      [
        "module fixtureForbiddenProtocolStorageMbt {",
        `  var ${forbiddenProtocolResultName}: str`,
        "}",
        "",
      ].join("\n"),
    );
    const protocolFailures = checkForbiddenWitnessProtocolStorage(fixtureRoot);
    const expectedProtocolFailure =
      "packages/battle-runtime/fixture-forbidden-protocol-storage.mbt.qnt:2: forbidden witness protocol string result var.";
    if (
      !protocolFailures.some((failure) =>
        failure.startsWith(expectedProtocolFailure),
      )
    ) {
      throw new Error(
        `Self-test failed: expected forbidden protocol storage failure, got ${JSON.stringify(protocolFailures)}`,
      );
    }
    fs.writeFileSync(
      path.join(runtimeDir, "fixture-forbidden-scenario-storage.mbt.qnt"),
      [
        "module fixtureForbiddenScenarioStorageMbt {",
        "  type FixtureScenarioState = {",
        `    ${forbiddenScenarioResultFieldName}: str,`,
        "  }",
        `  var ${forbiddenScenarioResultName}: str`,
        "}",
        "",
      ].join("\n"),
    );
    const scenarioOutcomeFailures =
      checkForbiddenScenarioOutcomeStorage(fixtureRoot);
    const expectedScenarioOutcomeFailure =
      "packages/battle-runtime/fixture-forbidden-scenario-storage.mbt.qnt:5: forbidden q-prefixed scenario outcome storage.";
    if (
      !scenarioOutcomeFailures.some((failure) =>
        failure.startsWith(expectedScenarioOutcomeFailure),
      )
    ) {
      throw new Error(
        `Self-test failed: expected forbidden scenario outcome storage failure, got ${JSON.stringify(scenarioOutcomeFailures)}`,
      );
    }
    const expectedLowercaseScenarioOutcomeFailure =
      "packages/battle-runtime/fixture-forbidden-scenario-storage.mbt.qnt:3: forbidden string scenario outcome field.";
    if (
      !scenarioOutcomeFailures.some((failure) =>
        failure.startsWith(expectedLowercaseScenarioOutcomeFailure),
      )
    ) {
      throw new Error(
        `Self-test failed: expected string scenario outcome field failure, got ${JSON.stringify(scenarioOutcomeFailures)}`,
      );
    }
  });
  withFixtureRoot((fixtureRoot) => {
    writeVocabularyLeafFixtures(fixtureRoot);
    const runtimeDir = path.join(fixtureRoot, "packages/battle-runtime");
    const ruleCoreDir = path.join(
      fixtureRoot,
      "packages/shared-algebras/proofs/rule-core",
    );
    fs.mkdirSync(ruleCoreDir, { recursive: true });
    fs.writeFileSync(
      path.join(ruleCoreDir, "creature-size-order.qnt"),
      [
        "module creatureSizeOrder {",
        "  type RuleSize = SmallSize | MediumSize",
        "  pure def sizeRank(creatureSize: RuleSize): int = if (creatureSize == SmallSize) 1 else 2",
        "}",
        "",
      ].join("\n"),
    );
    for (let index = 0; index <= BUDGET_FILES; index += 1) {
      fs.writeFileSync(
        path.join(ruleCoreDir, `counted-${index}.qnt`),
        `module counted${index} { type Counted${index} = Counted${index} }\n`,
      );
    }
    const imports = (countedCount) => [
      ...Array.from(
        { length: countedCount },
        (_, index) =>
          `  import counted${index}.* from "../shared-algebras/proofs/rule-core/counted-${index}"`,
      ),
      '  import creatureSizeOrder.* from "../shared-algebras/proofs/rule-core/creature-size-order"',
    ];
    fs.writeFileSync(
      path.join(runtimeDir, "fixture-pure-vocabulary-budget.mbt.qnt"),
      [
        "module fixturePureVocabularyBudgetMbt {",
        ...imports(BUDGET_FILES),
        "}",
        "",
      ].join("\n"),
    );
    const passingResult = checkMbtDriverClosure(fixtureRoot);
    if (passingResult.failures.length > 0) {
      throw new Error(
        `Self-test failed: expected pure vocabulary leaf not to consume the counted budget, got ${JSON.stringify(passingResult.failures)}`,
      );
    }
    fs.writeFileSync(
      path.join(runtimeDir, "fixture-pure-vocabulary-budget.mbt.qnt"),
      [
        "module fixturePureVocabularyBudgetMbt {",
        ...imports(BUDGET_FILES + 1),
        "}",
        "",
      ].join("\n"),
    );
    const countedFailure = checkMbtDriverClosure(fixtureRoot);
    if (
      !countedFailure.failures.some((failure) =>
        failure.includes(
          `imports ${BUDGET_FILES + 1} counted files plus 1 pure vocabulary leaves (${BUDGET_FILES + 2} total)`,
        ),
      )
    ) {
      throw new Error(
        `Self-test failed: expected only counted files to consume the budget, got ${JSON.stringify(countedFailure.failures)}`,
      );
    }
    fs.writeFileSync(
      path.join(ruleCoreDir, "creature-size-order.qnt"),
      [
        "module creatureSizeOrder {",
        "  action notVocabulary = true",
        "}",
        "",
      ].join("\n"),
    );
    const badVocabularyResult = checkMbtDriverClosure(fixtureRoot);
    if (
      !badVocabularyResult.failures.some((failure) =>
        failure.includes(
          "pure vocabulary leaf must not contain action declarations",
        ),
      )
    ) {
      throw new Error(
        `Self-test failed: expected invalid pure vocabulary leaf to fail, got ${JSON.stringify(badVocabularyResult.failures)}`,
      );
    }
  });
  console.log(
    "MBT driver closure, import purity, and forbidden witness storage self-test OK.",
  );
}

if (process.argv.includes("--self-test")) {
  runSelfTest();
} else {
  const { failures, graduated } = checkMbtDriverClosure(ROOT);
  const protocolFailures = checkForbiddenWitnessProtocolStorage(ROOT);
  const scenarioOutcomeFailures = checkForbiddenScenarioOutcomeStorage(ROOT);
  if (graduated.length) {
    console.log("MBT driver closure gate -- tighten the allowlist:");
    for (const g of graduated) console.log("  - " + g);
    console.log("");
  }
  if (failures.length) {
    console.error("MBT driver closure gate FAILED:");
    for (const f of failures) console.error("  - " + f);
    process.exit(1);
  }
  if (protocolFailures.length) {
    console.error("MBT witness protocol storage gate FAILED:");
    for (const f of protocolFailures) console.error("  - " + f);
    process.exit(1);
  }
  if (scenarioOutcomeFailures.length) {
    console.error("MBT scenario outcome storage gate FAILED:");
    for (const f of scenarioOutcomeFailures) console.error("  - " + f);
    process.exit(1);
  }
  console.log(
    `MBT driver closure gate passed (counted budget ${BUDGET_FILES} files; pure vocabulary leaves are validated and counted separately; ${Object.keys(ALLOWLIST).length} grandfathered drivers tracked for migration).`,
  );
  console.log("MBT witness protocol storage gate passed.");
  console.log("MBT scenario outcome storage gate passed.");
}
