#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const {
  createGeneratedMarkdownSnapshots,
} = require("./generated-markdown-snapshots.cjs");

const root = process.env.LEVEL_LT4_CHOICE_CLOSURE_ROOT ?? process.cwd();
const write = process.argv.includes("--write");
const selfTest = process.argv.includes("--self-test");

const outputJsonPath = path.join(
  root,
  "plans/unit-profile-coverage/level-lt4-choice-closure.json",
);
const outputMarkdownPath = path.join(
  root,
  "plans/unit-profile-coverage/LEVEL_LT4_CHOICE_CLOSURE.md",
);

const fightingStyleFeats = [
  {
    admissionScope: "Fighter 1, Paladin 2, Ranger 2 Fighting Style",
    category: "fighting_style",
    name: "Archery",
    unitId: "feat_archery",
  },
  {
    admissionScope: "Fighter 1, Paladin 2, Ranger 2 Fighting Style",
    category: "fighting_style",
    name: "Defense",
    unitId: "defense",
  },
  {
    admissionScope: "Fighter 1, Paladin 2, Ranger 2 Fighting Style",
    category: "fighting_style",
    name: "Great Weapon Fighting",
    unitId: "feat_great_weapon_fighting",
  },
  {
    admissionScope: "Fighter 1, Paladin 2, Ranger 2 Fighting Style",
    category: "fighting_style",
    name: "Two-Weapon Fighting",
    unitId: "feat_two_weapon_fighting",
  },
];

const originFeats = [
  {
    admissionScope: "Human Versatile Origin feat choice",
    category: "origin",
    name: "Alert",
    unitId: "alert",
  },
  {
    admissionScope: "Human Versatile Origin feat choice",
    category: "origin",
    name: "Magic Initiate (Cleric)",
    unitId: "feat_magic_initiate_cleric",
  },
  {
    admissionScope: "Human Versatile Origin feat choice",
    category: "origin",
    name: "Magic Initiate (Druid)",
    unitId: "feat_magic_initiate_druid",
  },
  {
    admissionScope: "Human Versatile Origin feat choice",
    category: "origin",
    name: "Magic Initiate (Wizard)",
    unitId: "feat_magic_initiate_wizard",
  },
  {
    admissionScope: "Human Versatile Origin feat choice",
    category: "origin",
    name: "Savage Attacker",
    unitId: "feat_savage_attacker",
  },
  {
    admissionScope: "Human Versatile Origin feat choice",
    category: "origin",
    name: "Skilled",
    unitId: "feat_skilled",
  },
];

const magicInitiateSpellListsByUnitId = new Map([
  ["feat_magic_initiate_cleric", "cleric"],
  ["feat_magic_initiate_druid", "druid"],
  ["feat_magic_initiate_wizard", "wizard"],
]);
const magicInitiateChoiceFinalizationObligationId =
  "CREATION.MAGIC_INITIATE.CHOICE_FINALIZATION";

const srdSpecies = [
  {
    admissionScope: "Character creation species choice",
    category: "species",
    name: "Dragonborn",
    unitId: "species_dragonborn",
  },
  {
    admissionScope: "Character creation species choice",
    category: "species",
    name: "Dwarf",
    unitId: "species_dwarf",
  },
  {
    admissionScope: "Character creation species choice",
    category: "species",
    name: "Elf",
    unitId: "species_elf",
  },
  {
    admissionScope: "Character creation species choice",
    category: "species",
    name: "Gnome",
    unitId: "species_gnome",
  },
  {
    admissionScope: "Character creation species choice",
    category: "species",
    name: "Goliath",
    unitId: "species_goliath",
  },
  {
    admissionScope: "Character creation species choice",
    category: "species",
    name: "Halfling",
    unitId: "species_halfling",
  },
  {
    admissionScope: "Character creation species choice",
    category: "species",
    name: "Human",
    unitId: "species_human",
  },
  {
    admissionScope: "Character creation species choice",
    category: "species",
    name: "Orc",
    unitId: "species_orc",
  },
  {
    admissionScope: "Character creation species choice",
    category: "species",
    name: "Tiefling",
    unitId: "species_tiefling",
  },
];

function readText(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function readJson(relativePath) {
  return JSON.parse(readText(relativePath));
}

function extractStringConstants(source) {
  return new Map(
    Array.from(
      source.matchAll(
        /const\s+([A-Z0-9_]+)\s*=\s*(?:authoredUnitId\(\s*)?"([^"]+)"(?:\s*\))?/g,
      ),
      ([, name, value]) => [name, value],
    ),
  );
}

function extractConstArrayBody(source, constName) {
  const pattern = new RegExp(
    `(?:export\\s+)?const\\s+${constName}\\s*=\\s*\\[([\\s\\S]*?)\\]\\s*(?:as const|satisfies|;)`,
  );
  return source.match(pattern)?.[1] ?? "";
}

function extractUnitIdsFromArray(source, constName, constants) {
  const body = extractConstArrayBody(source, constName);
  const ids = [];
  for (const match of body.matchAll(/"([^"]+)"/g)) ids.push(match[1]);
  for (const match of body.matchAll(/\b([A-Z0-9_]+)\b/g)) {
    const resolved = constants.get(match[1]);
    if (resolved !== undefined) ids.push(resolved);
  }
  return stableUnique(ids);
}

function extractCreationChoiceIdsFromArray(source, constName, constants) {
  const body = extractConstArrayBody(source, constName);
  const ids = [];
  for (const match of body.matchAll(/creationChoiceOptionId\("([^"]+)"\)/g)) {
    ids.push(match[1]);
  }
  for (const match of body.matchAll(
    /creationChoiceOptionId\(([A-Z0-9_]+)\)/g,
  )) {
    const resolved = constants.get(match[1]);
    if (resolved !== undefined) ids.push(resolved);
  }
  for (const match of body.matchAll(
    /\.\.\.\s*([A-Z0-9_]+)\s*\.\s*map\(\s*creationChoiceOptionId\s*\)/g,
  )) {
    ids.push(...extractUnitIdsFromArray(source, match[1], constants));
  }
  return stableUnique(ids);
}

function stableUnique(values) {
  return Array.from(new Set(values)).sort();
}

function discoverSurfaceRecords() {
  const contentDir = path.join(root, "packages/surface/content");
  return new Map(
    fs
      .readdirSync(contentDir)
      .filter((file) => file.endsWith(".json"))
      .flatMap((file) => {
        const fullPath = path.join(contentDir, file);
        const parsed = JSON.parse(fs.readFileSync(fullPath, "utf8"));
        return typeof parsed.id === "string"
          ? [
              [
                parsed.id,
                {
                  sourceRecordPath: path.relative(root, fullPath),
                  record: parsed,
                },
              ],
            ]
          : [];
      }),
  );
}

function indexMatrixEntries() {
  const matrix = readJson("plans/unit-profile-coverage/unit-matrix.json");
  const entriesByUnitId = new Map();
  const visit = (value) => {
    if (value === null || typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (typeof value.unitId === "string") {
      const entries = entriesByUnitId.get(value.unitId) ?? [];
      entries.push(value);
      entriesByUnitId.set(value.unitId, entries);
    }
    for (const nested of Object.values(value)) visit(nested);
  };
  visit(matrix);
  return entriesByUnitId;
}

function matrixEntryFor(entriesByUnitId, unitId) {
  const entries = entriesByUnitId.get(unitId) ?? [];
  return (
    entries.find((entry) => entry.claim !== undefined) ??
    entries.find((entry) => entry.support !== undefined) ??
    entries.find((entry) => entry.catalogAdmission !== undefined) ??
    entries.find((entry) => entry.catalogAdmissionStatus !== undefined) ??
    entries[0]
  );
}

function claimTag(entry) {
  return entry?.claim?.tag ?? entry?.support?.tag ?? "missing";
}

function closureKind(entry) {
  return (
    entry?.claim?.battleReadinessClosure?.kind ??
    entry?.claim?.deferredMechanics?.[0]?.battleReadinessClosure?.kind ??
    undefined
  );
}

function magicInitiateSelectionOwnership(obligations) {
  const matches = obligations.filter(
    (obligation) =>
      obligation?.id === magicInitiateChoiceFinalizationObligationId,
  );
  if (matches.length !== 1) return undefined;
  const obligation = matches[0];
  return obligation.runtime === "character-creation" &&
    obligation.status === "covered" &&
    Array.isArray(obligation.runtimeOwners) &&
    obligation.runtimeOwners.length > 0
    ? {
        obligationId: obligation.id,
        runtimeOwners: obligation.runtimeOwners,
      }
    : undefined;
}

function magicInitiateSpellAccessClosure(expected, record, selectionOwnership) {
  const expectedSpellList = magicInitiateSpellListsByUnitId.get(
    expected.unitId,
  );
  if (expectedSpellList === undefined || record === undefined) {
    return undefined;
  }
  if (selectionOwnership === undefined) {
    return { blocker: "missing-covered-magic-initiate-selection-owner" };
  }

  if (
    record?.mechanics?.family !== "magic_initiate" ||
    record.mechanics.spellList !== expectedSpellList
  ) {
    return { blocker: "missing-magic-initiate-spell-access-source-facts" };
  }

  return {
    value: {
      selectionOwnership,
      characterCreationRetention: {
        fact: "selected Origin feat Unit ref",
        owner: "character-creation-runtime",
      },
      selectedCantrips: {
        sourceFact: "Magic Initiate selected cantrip choices",
      },
      selectedLevelOneSpell: {
        sourceFact: "Magic Initiate selected level-1 Spell Access choice",
      },
      sourceFact: {
        kind: "surface-magic-initiate-mechanics",
        spellList: record.mechanics.spellList,
      },
      spellcastingAbility: {
        sourceFact: "Magic Initiate spellcasting ability choice",
      },
      spellDefinitionProfileOwner: {
        fact: "static execution/profile facts",
        owner: "selected Spell Definition profiles",
      },
      spellInvocationRuntimeOwner: {
        fact: "runtime Spell Invocation",
        owner: "spell invocation runtime boundary",
      },
    },
  };
}

function buildRow({
  category,
  expected,
  selectableIds,
  surfaceRecordsByUnitId,
  entriesByUnitId,
  selectionOwnership,
}) {
  const matrixEntry = matrixEntryFor(entriesByUnitId, expected.unitId);
  const authoredRecord = surfaceRecordsByUnitId.get(expected.unitId);
  const cataloged =
    authoredRecord !== undefined &&
    matrixEntry?.catalogAdmission?.status === "installed" &&
    matrixEntry.catalogAdmission.collectionId === "srd-5.2.1";
  const selectable = selectableIds.includes(expected.unitId);
  const sourceRecordPath = authoredRecord?.sourceRecordPath;
  const magicInitiateClosure = magicInitiateSpellAccessClosure(
    expected,
    authoredRecord?.record,
    selectionOwnership,
  );
  const blockers = [
    cataloged ? undefined : "missing-surface-catalog",
    selectable ? undefined : "missing-character-creation-admission",
    magicInitiateClosure?.blocker,
  ].filter(Boolean);
  return {
    admissionScope: expected.admissionScope,
    blockers,
    cataloged,
    category,
    claimTag: claimTag(matrixEntry),
    closureKind: closureKind(matrixEntry),
    magicInitiateSpellAccessClosure: magicInitiateClosure?.value,
    name: expected.name,
    provenance: authoredRecord?.record.provenance,
    selectable,
    sourceRecordPath,
    unitId: expected.unitId,
  };
}

function count(rows, predicate) {
  return rows.filter(predicate).length;
}

function buildReport() {
  const phase1Manifest = readText(
    "packages/character-creation-runtime/src/phase1-manifest.ts",
  );
  const supportGates = readText(
    "packages/character-creation-runtime/src/support-gates.ts",
  );
  const phase1Constants = extractStringConstants(phase1Manifest);
  const supportConstants = extractStringConstants(supportGates);
  const surfaceRecordsByUnitId = discoverSurfaceRecords();
  const entriesByUnitId = indexMatrixEntries();
  const selectionOwnership = magicInitiateSelectionOwnership(
    readText("plans/rules-kernel-coverage/obligations.jsonl")
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0)
      .map((line) => JSON.parse(line)),
  );
  const fightingStyleSelectableIds = extractCreationChoiceIdsFromArray(
    phase1Manifest,
    "SUPPORTED_FIGHTING_STYLE_OPTION_IDS",
    phase1Constants,
  );
  const speciesSelectableIds = extractUnitIdsFromArray(
    phase1Manifest,
    "SRD_CHARACTER_ADMISSION_SPECIES_UNIT_IDS",
    phase1Constants,
  );
  const humanOriginFeatSelectableIds = extractCreationChoiceIdsFromArray(
    supportGates,
    "SUPPORTED_HUMAN_ORIGIN_FEAT_OPTION_IDS",
    supportConstants,
  );
  const rows = [
    ...fightingStyleFeats.map((expected) =>
      buildRow({
        category: "fighting-style-feat-target",
        expected,
        selectableIds: fightingStyleSelectableIds,
        surfaceRecordsByUnitId,
        entriesByUnitId,
        selectionOwnership,
      }),
    ),
    ...originFeats.map((expected) =>
      buildRow({
        category: "human-origin-feat-target",
        expected,
        selectableIds: humanOriginFeatSelectableIds,
        surfaceRecordsByUnitId,
        entriesByUnitId,
        selectionOwnership,
      }),
    ),
    ...srdSpecies.map((expected) =>
      buildRow({
        category: "srd-species-target",
        expected,
        selectableIds: speciesSelectableIds,
        surfaceRecordsByUnitId,
        entriesByUnitId,
        selectionOwnership,
      }),
    ),
  ];
  const blockers = rows.filter((row) => row.blockers.length > 0);
  return {
    schema: "level-lt4-choice-closure.v3",
    summary: {
      blockerCount: blockers.length,
      cataloged: count(rows, (row) => row.cataloged),
      selectable: count(rows, (row) => row.selectable),
      targetCount: rows.length,
    },
    selectableSources: {
      fightingStyleSelectableIds,
      humanOriginFeatSelectableIds,
      speciesSelectableIds,
    },
    blockers,
    rows,
  };
}

function renderMarkdown(report) {
  const lines = [
    "# Level <4 Choice Closure Gate",
    "",
    "Generated target-admission and selection-ownership facts.",
    "",
    "## Summary",
    "",
    `- Targets: ${report.summary.targetCount}`,
    `- Cataloged: ${report.summary.cataloged}/${report.summary.targetCount}`,
    `- Character-creation selectable: ${report.summary.selectable}/${report.summary.targetCount}`,
    `- Current blockers: ${report.summary.blockerCount}`,
    "",
    "## Current Blockers",
    "",
  ];
  if (report.blockers.length === 0) {
    lines.push("None.");
  } else {
    lines.push(
      "| Unit | Domain | Missing | Authored provenance |",
      "| --- | --- | --- | --- |",
    );
    for (const row of report.blockers) {
      lines.push(
        `| \`${row.unitId}\` | ${row.category} | ${row.blockers.join(", ")} | ${row.sourceRecordPath ?? ""}: ${row.provenance?.kind ?? ""} ${row.provenance?.section ?? ""} |`,
      );
    }
  }
  lines.push(
    "",
    "## Target Rows",
    "",
    "| Unit | Domain | Cataloged | Selectable | Claim | Closure | Authored provenance |",
    "| --- | --- | --- | --- | --- | --- | --- |",
  );
  for (const row of report.rows) {
    lines.push(
      `| \`${row.unitId}\` | ${row.category} | ${yesNo(row.cataloged)} | ${yesNo(row.selectable)} | ${row.claimTag} | ${row.closureKind ?? ""} | ${row.sourceRecordPath ?? ""}: ${row.provenance?.kind ?? ""} ${row.provenance?.section ?? ""} |`,
    );
  }
  const magicInitiateRows = report.rows.filter(
    (row) => row.magicInitiateSpellAccessClosure !== undefined,
  );
  if (magicInitiateRows.length > 0) {
    lines.push(
      "",
      "## Magic Initiate Spell Access Closure",
      "",
      "| Unit | Spell list | Character-creation retained fact | Selected cantrips | Selected level 1 spell | Spellcasting ability | Selection ownership | Selected Spell Definition owner | Spell Invocation runtime owner |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    );
    for (const row of magicInitiateRows) {
      const closure = row.magicInitiateSpellAccessClosure;
      lines.push(
        `| \`${row.unitId}\` | ${closure.sourceFact.spellList} | ${closure.characterCreationRetention.owner}: ${closure.characterCreationRetention.fact} | ${closure.selectedCantrips.sourceFact} | ${closure.selectedLevelOneSpell.sourceFact} | ${closure.spellcastingAbility.sourceFact} | ${closure.selectionOwnership.obligationId}: ${closure.selectionOwnership.runtimeOwners.join(", ")} | ${closure.spellDefinitionProfileOwner.owner}: ${closure.spellDefinitionProfileOwner.fact} | ${closure.spellInvocationRuntimeOwner.owner}: ${closure.spellInvocationRuntimeOwner.fact} |`,
      );
    }
  }
  lines.push("");
  return `${lines.join("\n")}\n`;
}

function yesNo(value) {
  return value ? "yes" : "no";
}

function writeOrCompare(filePath, content) {
  if (write) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content);
    return [];
  }
  if (!fs.existsSync(filePath)) return [`missing generated file ${filePath}`];
  const actual = fs.readFileSync(filePath, "utf8");
  return actual === content ? [] : [`stale generated file ${filePath}`];
}

async function formatGeneratedMarkdown(filePath, content) {
  const prettier = await import("prettier");
  return prettier.format(content, { filepath: filePath });
}

function runSelfTest() {
  const source = `
    const FIRST = "alpha";
    const WRAPPED = authoredUnitId("wrapped");
    export const VALUES = [
      FIRST,
      "beta",
    ] as const satisfies ReadonlyArray<string>;
    const CHOICE_UNITS = [
      "delta",
      "epsilon",
      WRAPPED,
    ] as const;
    const CHOICES = [
      creationChoiceOptionId(FIRST),
      creationChoiceOptionId("gamma"),
      ...CHOICE_UNITS.map(creationChoiceOptionId),
    ] as const;
  `;
  const constants = extractStringConstants(source);
  const values = extractUnitIdsFromArray(source, "VALUES", constants);
  const choices = extractCreationChoiceIdsFromArray(
    source,
    "CHOICES",
    constants,
  );
  const issues = [];
  if (values.join(",") !== "alpha,beta") {
    issues.push(`expected VALUES alpha,beta; received ${values.join(",")}`);
  }
  if (choices.join(",") !== "alpha,delta,epsilon,gamma,wrapped") {
    issues.push(
      `expected CHOICES alpha,delta,epsilon,gamma,wrapped; received ${choices.join(",")}`,
    );
  }
  const fixtureRecord = {
    id: "fixture_unit",
    provenance: {
      kind: "fixture-source",
      section: "fixture-a.md:1-2; fixture-b.md:3-4",
    },
  };
  const fixtureInput = {
    category: "fixture-target",
    expected: { unitId: "fixture_unit", name: "Synthetic fixture" },
    selectableIds: ["fixture_unit"],
    surfaceRecordsByUnitId: new Map([
      [
        "fixture_unit",
        {
          sourceRecordPath: "fixture/unrelated-filename.json",
          record: fixtureRecord,
        },
      ],
    ]),
    entriesByUnitId: new Map([
      [
        "fixture_unit",
        [
          {
            unitId: "fixture_unit",
            catalogAdmission: {
              collectionId: "srd-5.2.1",
              status: "installed",
            },
          },
        ],
      ],
    ]),
  };
  const projected = buildRow(fixtureInput);
  if (
    projected.sourceRecordPath !== "fixture/unrelated-filename.json" ||
    projected.provenance !== fixtureRecord.provenance ||
    projected.blockers.length !== 0
  ) {
    issues.push(
      "source projection must follow Unit identity to its complete canonical record provenance",
    );
  }
  const missingSource = buildRow({
    ...fixtureInput,
    surfaceRecordsByUnitId: new Map(),
  });
  if (
    missingSource.cataloged ||
    missingSource.provenance !== undefined ||
    !missingSource.blockers.includes("missing-surface-catalog")
  ) {
    issues.push(
      "missing authored source must remain a catalog blocker, with no fabricated provenance",
    );
  }
  const missingAdmission = buildRow({
    ...fixtureInput,
    entriesByUnitId: new Map(),
  });
  if (
    missingAdmission.cataloged ||
    !missingAdmission.blockers.includes("missing-surface-catalog")
  ) {
    issues.push(
      "an authored record alone must not establish catalog admission",
    );
  }
  const coveredOwner = {
    id: magicInitiateChoiceFinalizationObligationId,
    runtime: "character-creation",
    status: "covered",
    runtimeOwners: ["fixture/choice-finalization.ts"],
  };
  if (
    magicInitiateSelectionOwnership([coveredOwner])?.obligationId !==
    magicInitiateChoiceFinalizationObligationId
  ) {
    issues.push("expected the canonical covered selection obligation");
  }
  for (const obligations of [
    [],
    [coveredOwner, coveredOwner],
    [{ ...coveredOwner, status: "needs-parity-witness" }],
    [{ ...coveredOwner, runtime: "battle" }],
    [{ ...coveredOwner, runtimeOwners: [] }],
  ]) {
    const selectionOwnership = magicInitiateSelectionOwnership(obligations);
    const closure = magicInitiateSpellAccessClosure(
      { unitId: "feat_magic_initiate_cleric" },
      {},
      selectionOwnership,
    );
    if (closure?.blocker !== "missing-covered-magic-initiate-selection-owner") {
      issues.push("unproved selection ownership must remain a blocker");
    }
  }
  return issues;
}

async function main() {
  const strict = process.argv.includes("--strict");
  if (selfTest) {
    const issues = runSelfTest();
    for (const issue of issues)
      console.error(`level-lt4-choice-closure: ${issue}`);
    process.exitCode = issues.length > 0 ? 1 : 0;
    return;
  }
  const report = buildReport();
  const json = `${JSON.stringify(report, null, 2)}\n`;
  const markdown = await formatGeneratedMarkdown(
    outputMarkdownPath,
    renderMarkdown(report),
  );
  const snapshots = createGeneratedMarkdownSnapshots({
    root,
    receiptPath: path.join(
      root,
      "plans/unit-profile-coverage/level-lt4-choice-closure.sha256",
    ),
    write,
    render: process.argv.includes("--render-reports"),
  });
  snapshots.record(outputMarkdownPath, markdown);
  const issues = [
    ...writeOrCompare(outputJsonPath, json),
    ...snapshots.finish(),
  ];
  if (strict && report.blockers.length > 0) {
    issues.push(
      `strict level <4 choice closure has ${report.blockers.length} blocker(s).`,
    );
  }
  for (const issue of issues)
    console.error(`level-lt4-choice-closure: ${issue}`);
  process.exitCode = issues.length > 0 ? 1 : 0;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { runSelfTest };
