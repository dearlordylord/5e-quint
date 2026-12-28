#!/usr/bin/env node

const fs = require("node:fs");
const { createHash } = require("node:crypto");
const path = require("node:path");
const prettier = require("prettier");
const { validateRawCoverageOwnerClaims } = require("./raw-coverage-check.cjs");

const root = process.cwd();
const pressurePath = path.join(
  root,
  "plans/stat-block-procedure-pressure/inventory.json",
);
const outputDirectory = path.join(
  root,
  "plans/stat-block-execution-reconciliation",
);
const inventoryPath = path.join(outputDirectory, "inventory.json");
const reportPath = path.join(outputDirectory, "REPORT.md");
const profilesPath = path.join(
  root,
  "plans/unit-profile-coverage/profiles.jsonl",
);
const requirementsPath = path.join(
  root,
  "plans/raw-coverage/requirements.jsonl",
);
const obligationsPath = path.join(
  root,
  "plans/rules-kernel-coverage/obligations.jsonl",
);
const rawTrackerClaimsPath = path.join(
  root,
  "plans/raw-coverage/tracker-claims.jsonl",
);
const profileTaskClaimsPath = path.join(
  root,
  "plans/unit-profile-coverage/task-claims.jsonl",
);
const evidenceClaimsPath = path.join(
  root,
  "plans/raw-coverage/evidence-claims.jsonl",
);
const qntOwnerRolesPath = path.join(
  root,
  "plans/rules-kernel-coverage/qnt-owner-roles.jsonl",
);
const generatorReadinessPath = path.join(
  root,
  "plans/rules-kernel-coverage/generator-readiness.jsonl",
);

const write = process.argv.includes("--write");
const selfTest = process.argv.includes("--self-test");

const pressureDispositionKinds = new Set([
  "executable",
  "missingOwner",
  "textOnly",
  "tableOwned",
  "initializationOwned",
  "tableWorldContinuation",
  "malformed",
]);

const semanticFamiliesByPressureOwner = new Map([
  [
    "battle-runtime Stat Block at-will spellcasting group",
    "stat-block.spellcasting.at-will-group",
  ],
  [
    "battle-runtime Stat Block limited spellcasting group",
    "stat-block.spellcasting.limited-group",
  ],
  [
    "battle-runtime Stat Block spell invocation",
    "stat-block.spell-invocation.unrestricted",
  ],
  [
    "battle-runtime self-only at-will Stat Block condition invocation",
    "stat-block.spell-invocation.restricted-self-only-at-will-condition",
  ],
  ["battle-runtime Stat Block Action lifecycle", "stat-block.action-lifecycle"],
  [
    "battle-runtime Stat Block Bonus Action lifecycle",
    "stat-block.bonus-action-lifecycle",
  ],
  [
    "battle-runtime Stat Block Legendary Action lifecycle",
    "stat-block.legendary-action-lifecycle",
  ],
  [
    "battle-runtime generic Stat Block attack procedure",
    "stat-block.attack-procedure",
  ],
  [
    "battle-runtime generic Stat Block spellcasting procedure",
    "stat-block.spellcasting.procedure",
  ],
  [
    "battle-runtime generic Stat Block Multiattack control",
    "stat-block.multiattack",
  ],
  [
    "battle-runtime Stat Block Multiattack dispatch graph",
    "stat-block.multiattack",
  ],
  ["battle-runtime Stat Block resource pool", "stat-block.resource-lifecycle"],
  ["battle-runtime Stat Block resource graph", "stat-block.resource-lifecycle"],
  [
    "battle-runtime Legendary Action resource pool",
    "stat-block.legendary-action-lifecycle",
  ],
  [
    "battle-runtime Stat Block trait attack-roll mode",
    "stat-block.attack-procedure",
  ],
  [
    "battle-runtime Stat Block trait saving-throw mode",
    "stat-block.trait.saving-throw-mode",
  ],
  [
    "battle-runtime Stat Block trait state roll mode",
    "stat-block.trait.state-roll-mode",
  ],
  [
    "battle-runtime Stat Block trait Emanation aura",
    "stat-block.trait.emanation-aura",
  ],
  [
    "battle-runtime Stat Block trait unprovoking movement",
    "stat-block.trait.unprovoking-movement",
  ],
  [
    "battle-runtime Stat Block trait Reaction on every turn",
    "stat-block.trait.reaction-on-every-turn",
  ],
  [
    "battle-runtime Stat Block trait save damage replacement",
    "stat-block.trait.save-damage-replacement",
  ],
  [
    "battle-runtime Stat Block trait constant condition",
    "stat-block.trait.constant-condition",
  ],
  [
    "battle-runtime Stat Block trait automatic magic defense",
    "stat-block.trait.automatic-magic-defense",
  ],
  [
    "battle-runtime Stat Block trait multiple heads",
    "stat-block.trait.multiple-heads",
  ],
  [
    "battle-runtime Stat Block trait Opportunity Attack Reactions",
    "stat-block.trait.opportunity-attack-reaction-per-head",
  ],
  [
    "battle-runtime Stat Block trait failed-saving-throw success",
    "stat-block.trait.failed-saving-throw-success",
  ],
  [
    "battle-runtime delegated Bonus Action procedure",
    "stat-block.bonus-action-lifecycle",
  ],
]);

const semanticFamilyDefinitions = [
  {
    id: "stat-block.action-lifecycle",
    title: "Stat Block Action lifecycle",
    state: "executable",
    rawRequirementIds: ["RAW-STAT-BLOCK-ACTION-LIFECYCLE-001"],
    profileId: "stat-block.action-lifecycle",
    obligationId: "BATTLE.STAT_BLOCK.ACTION_LIFECYCLE",
  },
  {
    id: "stat-block.bonus-action-lifecycle",
    title: "Stat Block Bonus Action lifecycle",
    state: "executable",
    rawRequirementIds: ["RAW-STAT-BLOCK-BONUS-ACTION-LIFECYCLE-001"],
    profileId: "stat-block.bonus-action-lifecycle",
    obligationId: "BATTLE.STAT_BLOCK.BONUS_ACTION_LIFECYCLE",
  },
  {
    id: "stat-block.legendary-action-lifecycle",
    title: "Stat Block Legendary Action lifecycle",
    state: "executable",
    rawRequirementIds: ["RAW-STAT-BLOCK-LEGENDARY-ACTION-LIFECYCLE-001"],
    profileId: "stat-block.legendary-action-lifecycle",
    obligationId: "BATTLE.STAT_BLOCK.LEGENDARY_ACTION_LIFECYCLE",
  },
  {
    id: "stat-block.attack-procedure",
    title: "Stat Block attack and damage procedure",
    state: "executable",
    rawRequirementIds: [
      "RAW-STAT-BLOCK-ATTACK-PROCEDURE-001",
      "RAW-STAT-BLOCK-DAMAGE-PROCEDURE-001",
    ],
    profileId: "stat-block.attack-procedure",
    obligationId: "BATTLE.STAT_BLOCK.ATTACK_PROCEDURE",
  },
  {
    id: "stat-block.multiattack",
    title: "Stat Block Multiattack control and dispatch",
    state: "executable",
    rawRequirementIds: ["RAW-STAT-BLOCK-MULTIATTACK-001"],
    profileId: "stat-block.multiattack",
    obligationId: "BATTLE.STAT_BLOCK.MULTIATTACK",
  },
  {
    id: "stat-block.spellcasting.procedure",
    title: "Stat Block spellcasting procedure",
    state: "executable",
    rawRequirementIds: ["RAW-STAT-BLOCK-SPELLCASTING-PROCEDURE-001"],
    profileId: "stat-block.spellcasting.procedure",
    obligationId: "BATTLE.STAT_BLOCK.SPELLCASTING_PROCEDURE",
  },
  {
    id: "stat-block.spell-invocation.restricted-self-only-at-will-condition",
    title: "Self-only at-will Stat Block condition invocation",
    state: "executable",
    rawRequirementIds: [
      "RAW-STAT-BLOCK-SPELL-INVOCATION-SELF-ONLY-AT-WILL-CONDITION-001",
    ],
    profileId:
      "stat-block.spell-invocation.restricted-self-only-at-will-condition",
    obligationId:
      "BATTLE.STAT_BLOCK.SPELL_INVOCATION_RESTRICTED_SELF_ONLY_AT_WILL_CONDITION",
  },
  {
    id: "stat-block.resource-lifecycle",
    title: "Stat Block limited-use and recharge resource lifecycle",
    state: "executable",
    rawRequirementIds: ["RAW-STAT-BLOCK-LIMITED-USAGE-001"],
    profileId: "stat-block.resource-lifecycle",
    obligationId: "BATTLE.STAT_BLOCK.RESOURCE_LIFECYCLE",
  },
  // The trait is one source of Advantage on the target's own saving throws, so
  // the rule every saving throw reads owns it, not a Stat Block profile.
  {
    id: "stat-block.trait.saving-throw-mode",
    title: "Stat Block trait Advantage on saving throws",
    state: "executable",
    formalEvidenceState: "covered",
    obligationId: "BATTLE.SAVING_THROW.MODIFIER_COLLECTOR",
  },
  // Every one of these traits changes attack rolls. Bloodied Frenzy's saving
  // throws, and Sunlight Weakness's, go through the collector of the family
  // above; Sunlight Sensitivity's ability checks through their own.
  {
    id: "stat-block.trait.state-roll-mode",
    title:
      "Stat Block trait roll modes a creature's own state or the light it is in decides",
    state: "executable",
    formalEvidenceState: "covered",
    obligationId: "BATTLE.ATTACK.ROLL_MODE_COLLECTOR",
  },
  {
    id: "stat-block.trait.emanation-aura",
    title: "Stat Block trait Emanation aura that gives Advantage on rolls",
    state: "executable",
    formalEvidenceState: "covered",
    obligationId: "BATTLE.STAT_BLOCK.EMANATION_AURA_ROLL_ADVANTAGE",
  },
  {
    id: "stat-block.trait.unprovoking-movement",
    title: "Stat Block trait movement that provokes no Opportunity Attacks",
    state: "executable",
    formalEvidenceState: "covered",
    obligationId: "BATTLE.STAT_BLOCK.UNPROVOKING_MOVEMENT",
  },
  {
    id: "stat-block.trait.reaction-on-every-turn",
    title: "Stat Block trait that gives one Reaction on every turn",
    state: "executable",
    formalEvidenceState: "covered",
    obligationId: "BATTLE.STAT_BLOCK.REACTION_ON_EVERY_TURN",
  },
  {
    id: "stat-block.trait.save-damage-replacement",
    title:
      "Stat Block trait that replaces what a half-damage saving throw leaves",
    state: "executable",
    formalEvidenceState: "covered",
    obligationId: "BATTLE.DAMAGE.SAVE_DAMAGE_REPLACEMENT",
  },
  {
    id: "stat-block.trait.constant-condition",
    title: "Stat Block trait that says the creature has a condition",
    state: "executable",
    formalEvidenceState: "covered",
    obligationId: "BATTLE.STAT_BLOCK.CONSTANT_CONDITION",
  },
  {
    id: "stat-block.trait.automatic-magic-defense",
    title:
      "Stat Block trait that decides magical saving throws and spell attack rolls without a roll",
    state: "executable",
    formalEvidenceState: "covered",
    obligationId: "BATTLE.STAT_BLOCK.AUTOMATIC_MAGIC_DEFENSE",
  },
  {
    id: "stat-block.trait.multiple-heads",
    title: "Stat Block trait that has the creature's heads die and grow back",
    state: "executable",
    formalEvidenceState: "covered",
    obligationId: "BATTLE.STAT_BLOCK.MULTIPLE_HEADS",
  },
  {
    id: "stat-block.trait.opportunity-attack-reaction-per-head",
    title:
      "Stat Block trait that gives a Reaction for Opportunity Attacks per extra head",
    state: "executable",
    formalEvidenceState: "covered",
    obligationId: "BATTLE.STAT_BLOCK.OPPORTUNITY_ATTACK_REACTION_PER_HEAD",
  },
  // The trait is a choice on the creature's own saving throws, which every
  // saving throw asks for, so no Stat Block profile owns it.
  {
    id: "stat-block.trait.failed-saving-throw-success",
    title: "Stat Block trait choice to succeed on a failed saving throw",
    state: "executable",
    formalEvidenceState: "covered",
    obligationId: "BATTLE.STAT_BLOCK.FAILED_SAVING_THROW_SUCCESS",
  },
];

const formallyCoveredFamilyIds = new Set([
  "stat-block.action-lifecycle",
  "stat-block.bonus-action-lifecycle",
  "stat-block.legendary-action-lifecycle",
  "stat-block.multiattack",
  "stat-block.spellcasting.procedure",
  "stat-block.spell-invocation.restricted-self-only-at-will-condition",
  "stat-block.resource-lifecycle",
]);

const missingOwnerDefinitions = [
  {
    rank: 1,
    id: "stat-block.spell-invocation.unrestricted",
    title: "Unrestricted Stat Block spell invocation",
    issueNumber: 418,
    rawRequirementIds: [
      "RAW-STAT-BLOCK-SPELL-INVOCATION-UNRESTRICTED-001",
      "RAW-STAT-BLOCK-SPELLCASTING-LONG-CASTING-TIME-001",
      "RAW-STAT-BLOCK-SPELLCASTING-CONCENTRATION-001",
    ],
    profileId: "stat-block.spell-invocation.unrestricted",
    obligationId: "BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED",
  },
  {
    rank: 2,
    id: "stat-block.spellcasting.limited-group",
    title: "Limited-use Stat Block spellcasting group",
    issueNumber: 420,
    rawRequirementIds: ["RAW-STAT-BLOCK-SPELLCASTING-LIMITED-GROUP-001"],
    profileId: "stat-block.spellcasting.limited-group",
    obligationId: "BATTLE.STAT_BLOCK.SPELLCASTING_LIMITED_GROUP",
  },
  {
    rank: 3,
    id: "stat-block.save-procedure",
    title: "Stat Block save-gated procedure",
    issueNumber: 421,
    rawRequirementIds: ["RAW-STAT-BLOCK-SAVE-PROCEDURE-001"],
    profileId: "stat-block.save-procedure",
    obligationId: "BATTLE.STAT_BLOCK.SAVE_PROCEDURE",
  },
  {
    rank: 4,
    id: "stat-block.spellcasting.at-will-group",
    title: "At-will Stat Block spellcasting group",
    issueNumber: 422,
    rawRequirementIds: ["RAW-STAT-BLOCK-SPELLCASTING-AT-WILL-GROUP-001"],
    profileId: "stat-block.spellcasting.at-will-group",
    obligationId: "BATTLE.STAT_BLOCK.SPELLCASTING_AT_WILL_GROUP",
  },
  {
    rank: 5,
    id: "stat-block.reaction-lifecycle",
    title: "Stat Block reaction trigger and resource lifecycle",
    issueNumber: 423,
    rawRequirementIds: ["RAW-STAT-BLOCK-REACTION-LIFECYCLE-001"],
    profileId: "stat-block.reaction-lifecycle",
    obligationId: "BATTLE.STAT_BLOCK.REACTION_LIFECYCLE",
  },
  {
    rank: 6,
    id: "stat-block.spell-invocation.restricted",
    title: "Restricted Stat Block spell invocation",
    issueNumber: 424,
    rawRequirementIds: ["RAW-STAT-BLOCK-SPELL-INVOCATION-RESTRICTED-001"],
    profileId: "stat-block.spell-invocation.restricted",
    obligationId: "BATTLE.STAT_BLOCK.SPELL_INVOCATION_RESTRICTED",
  },
  {
    rank: 7,
    id: "stat-block.attack-additional-effect",
    title: "Typed Stat Block attack additional-effect continuation",
    issueNumber: 425,
    rawRequirementIds: ["RAW-STAT-BLOCK-ATTACK-ADDITIONAL-EFFECT-001"],
    profileId: "stat-block.attack-additional-effect",
    obligationId: "BATTLE.STAT_BLOCK.ATTACK_ADDITIONAL_EFFECT",
  },
  {
    rank: 8,
    id: "stat-block.standard-action-option",
    title: "Stat Block standard action-option delegation",
    issueNumber: 426,
    rawRequirementIds: ["RAW-STAT-BLOCK-STANDARD-ACTION-OPTION-001"],
    profileId: "stat-block.standard-action-option",
    obligationId: "BATTLE.STAT_BLOCK.STANDARD_ACTION_OPTION",
  },
].map((definition) => ({ ...definition, state: "missingOwner" }));
const admittedSpellcastingFamilyIds = new Set([
  "stat-block.spellcasting.at-will-group",
  "stat-block.spellcasting.limited-group",
  "stat-block.spell-invocation.unrestricted",
]);
for (const definition of missingOwnerDefinitions.filter((entry) =>
  admittedSpellcastingFamilyIds.has(entry.id),
)) {
  semanticFamilyDefinitions.push({
    ...definition,
    state:
      definition.id === "stat-block.spell-invocation.unrestricted"
        ? "partiallyExecutable"
        : "executable",
  });
  formallyCoveredFamilyIds.add(definition.id);
}

const armorClassIncludedFamily = {
  id: "stat-block.spell-invocation.armor-class-included",
  title: "Stat Block spell effect already included in Armor Class",
  state: "initializationOwned",
  issueNumber: 436,
};

const createdSubstanceContinuationFamily = {
  id: "stat-block.spell-invocation.created-substance-substitution",
  title: "Stat Block created-substance substitution continuation",
  state: "tableWorldContinuation",
  issueNumber: 431,
};

const closedFamilyDefinitions = [
  createdSubstanceContinuationFamily,
  armorClassIncludedFamily,
  {
    id: "stat-block.text-only.procedure",
    title: "Text-only Stat Block procedure presentation",
    state: "textOnly",
  },
  {
    id: "stat-block.text-only.trait",
    title: "Text-only Stat Block trait presentation",
    state: "textOnly",
  },
  {
    id: "stat-block.table-owned.legendary-lair-presence",
    title: "Table-owned lair presence for Legendary Action uses",
    state: "tableOwned",
  },
  {
    id: "stat-block.table-owned.legendary-lair-section",
    title: "Table-owned lair presence for the Legendary Action section",
    state: "tableOwned",
  },
  {
    id: "stat-block.malformed",
    title: "Malformed Stat Block structural occurrence",
    state: "malformed",
  },
];

const familyDefinitions = [
  ...semanticFamilyDefinitions,
  ...missingOwnerDefinitions.filter(
    (definition) => !admittedSpellcastingFamilyIds.has(definition.id),
  ),
  ...closedFamilyDefinitions,
];

function fail(message) {
  throw new Error(message);
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function readJsonl(filePath) {
  return fs
    .readFileSync(filePath, "utf8")
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line));
}

function assertUnique(values, label) {
  const seen = new Set();
  for (const value of values) {
    if (seen.has(value)) fail(`${label} repeats ${value}.`);
    seen.add(value);
  }
}

function proposalMembership(pressure) {
  const memberships = new Map();
  assertUnique(
    pressure.capabilityProposals.map(({ rank }) => rank),
    "Capability proposal rank",
  );
  for (const proposal of pressure.capabilityProposals) {
    for (const rowId of proposal.memberRowIds) {
      if (memberships.has(rowId)) {
        fail(`Missing-owner row ${rowId} belongs to multiple proposals.`);
      }
      memberships.set(rowId, proposal.rank);
    }
  }
  return memberships;
}

function closedFamilyId(occurrence) {
  if (occurrence.disposition.kind === "tableWorldContinuation") {
    if (
      occurrence.kind !== "spellReference" ||
      occurrence.disposition.continuation?.ordinal !== 1 ||
      occurrence.disposition.continuation?.delta?.kind !==
        "created_substance_substitution"
    ) {
      fail(
        `Unknown Stat Block table/world continuation for ${occurrence.rowId}.`,
      );
    }
    return createdSubstanceContinuationFamily.id;
  }
  if (occurrence.disposition.kind === "initializationOwned") {
    if (
      occurrence.kind !== "spellReference" ||
      occurrence.disposition.effect !== "armorClassAlreadyIncludesEffect"
    ) {
      fail(
        `Unknown Stat Block initialization evidence for ${occurrence.rowId}.`,
      );
    }
    return armorClassIncludedFamily.id;
  }
  if (occurrence.disposition.kind === "malformed") {
    return "stat-block.malformed";
  }
  if (occurrence.disposition.kind === "textOnly") {
    return occurrence.kind === "trait"
      ? "stat-block.text-only.trait"
      : "stat-block.text-only.procedure";
  }
  if (occurrence.disposition.kind === "tableOwned") {
    return occurrence.kind === "section"
      ? "stat-block.table-owned.legendary-lair-section"
      : "stat-block.table-owned.legendary-lair-presence";
  }
  fail(`No closed family for ${occurrence.rowId}.`);
}

function familyIdForOccurrence(occurrence, missingMemberships) {
  if (!pressureDispositionKinds.has(occurrence.disposition.kind)) {
    fail(
      `Occurrence ${occurrence.rowId} has unknown disposition ${occurrence.disposition.kind}.`,
    );
  }
  if (occurrence.disposition.kind === "executable") {
    const familyId = semanticFamiliesByPressureOwner.get(
      occurrence.disposition.owner,
    );
    if (familyId === undefined) {
      fail(
        `Executable occurrence ${occurrence.rowId} has unmapped owner ${occurrence.disposition.owner}.`,
      );
    }
    return familyId;
  }
  if (occurrence.disposition.kind === "missingOwner") {
    if (!missingMemberships.has(occurrence.rowId))
      fail(`Missing-owner occurrence ${occurrence.rowId} has no proposal.`);
    const shape = occurrence.disposition.surfaceShape;
    const familyId =
      shape.kind === "spellReference"
        ? shape.restrictionPresence === "absent"
          ? "stat-block.spell-invocation.unrestricted"
          : "stat-block.spell-invocation.restricted"
        : shape.kind === "spellcastingGroup"
          ? shape.groupKind === "at_will"
            ? "stat-block.spellcasting.at-will-group"
            : "stat-block.spellcasting.limited-group"
          : shape.kind === "procedure"
            ? shape.procedureKind === "save"
              ? "stat-block.save-procedure"
              : shape.procedureKind === "attack_roll"
                ? "stat-block.attack-additional-effect"
                : shape.procedureKind === "action_option"
                  ? "stat-block.standard-action-option"
                  : undefined
            : shape.kind === "reactionSection"
              ? "stat-block.reaction-lifecycle"
              : undefined;
    if (familyId === undefined)
      fail(
        `Missing-owner row ${occurrence.rowId} has unclassified structural shape ${JSON.stringify(shape)}.`,
      );
    return familyId;
  }
  return closedFamilyId(occurrence);
}

// Nothing shipped is malformed, and every authored attack's hit effects run.
// An attack authored ahead of its runtime lands in this family again.
const familyIdsThatMayBeEmpty = new Set([
  "stat-block.malformed",
  "stat-block.attack-additional-effect",
]);

function buildReconciliation(pressure, requirePopulatedFamilies = true) {
  if (
    pressure.kind !== "statBlockProcedurePressureReport" ||
    pressure.recordCount !== 330 ||
    pressure.recordCount !== pressure.records.length ||
    pressure.occurrenceCount !== pressure.occurrences.length
  ) {
    fail("#350 pressure inventory denominator or kind changed.");
  }
  assertUnique(
    pressure.occurrences.map(({ rowId }) => rowId),
    "Pressure row ID",
  );
  assertUnique(
    pressure.records.map(({ recordOrdinal }) => recordOrdinal),
    "Pressure record ordinal",
  );
  assertUnique(
    pressure.records.map(({ statBlockId }) => statBlockId),
    "Pressure Stat Block ID",
  );
  for (const record of pressure.records) {
    const members = pressure.occurrences.filter(
      ({ witness }) => witness.recordOrdinal === record.recordOrdinal,
    );
    if (
      !Number.isInteger(record.recordOrdinal) ||
      record.recordOrdinal < 1 ||
      record.recordOrdinal > pressure.recordCount ||
      record.occurrenceCount !== members.length ||
      members.some(
        ({ kind, witness, rowId }) =>
          witness.statBlockId !== record.statBlockId ||
          witness.statBlockName !== record.statBlockName ||
          JSON.stringify(witness.source) !== JSON.stringify(record.source) ||
          witness.location.kind !== kind ||
          rowId !==
            `stat-block-${record.recordOrdinal}:${JSON.stringify(witness.location)}`,
      )
    ) {
      fail(`Pressure record ${record.recordOrdinal} has inconsistent rows.`);
    }
  }
  if (
    pressure.records.reduce(
      (total, record) => total + record.occurrenceCount,
      0,
    ) !== pressure.occurrenceCount
  ) {
    fail(
      "Pressure record counts do not cover the current occurrence population.",
    );
  }
  for (const [kind, count] of Object.entries(pressure.occurrenceCounts)) {
    if (
      pressure.occurrences.filter((row) => row.kind === kind).length !== count
    )
      fail(`Pressure occurrence kind ${kind} has inconsistent count.`);
  }
  if (
    pressure.occurrences.some(
      ({ kind }) => !Object.hasOwn(pressure.occurrenceCounts, kind),
    )
  )
    fail("Pressure occurrence kinds do not cover the current population.");
  assertUnique(
    familyDefinitions.map(({ id }) => id),
    "Reconciliation family ID",
  );
  const missingMemberships = proposalMembership(pressure);
  const missingRowIds = pressure.occurrences
    .filter(({ disposition }) => disposition.kind === "missingOwner")
    .map(({ rowId }) => rowId);
  if (!sameMembers([...missingMemberships.keys()], missingRowIds)) {
    fail("Capability proposals do not cover exactly the missing-owner rows.");
  }
  const assignments = pressure.occurrences.map((occurrence) => ({
    rowId: occurrence.rowId,
    familyId: familyIdForOccurrence(occurrence, missingMemberships),
  }));
  assertUnique(
    assignments.map(({ rowId }) => rowId),
    "Reconciled row ID",
  );

  const occurrenceByRowId = new Map(
    pressure.occurrences.map((occurrence) => [occurrence.rowId, occurrence]),
  );
  const families = familyDefinitions.map((definition) => {
    const memberRowIds = assignments
      .filter(({ familyId }) => familyId === definition.id)
      .map(({ rowId }) => rowId);
    const statBlockCount = new Set(
      memberRowIds.map(
        (rowId) => occurrenceByRowId.get(rowId).witness.recordOrdinal,
      ),
    ).size;
    return {
      ...definition,
      occurrenceCount: memberRowIds.length,
      dispositionCounts: Object.fromEntries(
        [...pressureDispositionKinds].map((state) => [
          state,
          memberRowIds.filter(
            (rowId) => occurrenceByRowId.get(rowId).disposition.kind === state,
          ).length,
        ]),
      ),
      statBlockCount,
      memberRowIds,
    };
  });

  for (const family of families) {
    const allowed =
      family.state === "partiallyExecutable"
        ? new Set(["executable", "missingOwner"])
        : new Set([family.state]);
    for (const [state, count] of Object.entries(family.dispositionCounts)) {
      if (count > 0 && !allowed.has(state))
        fail(
          `${family.id} state ${family.state} contradicts ${count} ${state} rows.`,
        );
    }
  }
  if (requirePopulatedFamilies) {
    const invocation = families.find(
      (family) => family.id === "stat-block.spell-invocation.unrestricted",
    );
    const spellReferences = pressure.occurrences.filter(
      ({ kind }) => kind === "spellReference",
    );
    const unrestrictedRowIds = spellReferences
      .filter(
        ({ structuralShape }) =>
          !Object.hasOwn(JSON.parse(structuralShape), "restriction"),
      )
      .map(({ rowId }) => rowId);
    if (!sameMembers(invocation.memberRowIds, unrestrictedRowIds))
      fail(
        "Unrestricted invocation partition does not match current spell-reference shapes.",
      );
    const selfOnly = families.find(
      (family) =>
        family.id ===
        "stat-block.spell-invocation.restricted-self-only-at-will-condition",
    );
    const restricted = families.find(
      (family) => family.id === "stat-block.spell-invocation.restricted",
    );
    const armorClassIncluded = families.find(
      (family) => family.id === armorClassIncludedFamily.id,
    );
    const createdSubstance = families.find(
      (family) => family.id === createdSubstanceContinuationFamily.id,
    );
    const restrictedRowIds = spellReferences
      .filter(({ structuralShape }) =>
        Object.hasOwn(JSON.parse(structuralShape), "restriction"),
      )
      .map(({ rowId }) => rowId);
    if (
      !sameMembers(
        [selfOnly, armorClassIncluded, createdSubstance, restricted].flatMap(
          ({ memberRowIds }) => memberRowIds,
        ),
        restrictedRowIds,
      )
    )
      fail(
        "Restricted invocation partition does not match current spell-reference shapes.",
      );
    if (
      selfOnly.occurrenceCount !== 1 ||
      armorClassIncluded.occurrenceCount !== 2 ||
      createdSubstance.occurrenceCount !== 1 ||
      restricted.occurrenceCount !== 19
    )
      fail(
        "Restricted invocation partition must contain 1 self-only at-will condition, 2 initialization-owned effects, 1 table/world continuation and 19 typed unsupported.",
      );
    for (const [groupKind, familyId] of [
      ["limited", "stat-block.spellcasting.limited-group"],
      ["at_will", "stat-block.spellcasting.at-will-group"],
    ]) {
      const expectedRowIds = pressure.occurrences
        .filter(
          ({ kind, structuralShape }) =>
            kind === "spellcastingGroup" &&
            JSON.parse(structuralShape).kind === groupKind,
        )
        .map(({ rowId }) => rowId);
      const family = families.find(({ id }) => id === familyId);
      if (!sameMembers(family.memberRowIds, expectedRowIds))
        fail(
          `Canonical ${groupKind} group partition does not match current structural shapes.`,
        );
    }
  }

  const emptyFamilies = families.filter(
    (family) =>
      family.occurrenceCount === 0 && !familyIdsThatMayBeEmpty.has(family.id),
  );
  if (requirePopulatedFamilies && emptyFamilies.length > 0) {
    fail(
      `Reconciliation contains empty families: ${emptyFamilies.map(({ id }) => id).join(", ")}.`,
    );
  }
  const assignedRowCount = families.reduce(
    (total, family) => total + family.occurrenceCount,
    0,
  );
  if (assignedRowCount !== pressure.occurrenceCount) {
    fail(
      `Reconciliation assigns ${assignedRowCount}/${pressure.occurrenceCount} rows.`,
    );
  }
  const stateCounts = Object.fromEntries(
    [...pressureDispositionKinds].map((state) => [
      state,
      families.reduce(
        (total, family) => total + family.dispositionCounts[state],
        0,
      ),
    ]),
  );
  for (const [state, count] of Object.entries(stateCounts)) {
    if (count !== pressure.dispositionCounts[state]) {
      fail(
        `Reconciliation assigns ${count} ${state} rows; #350 reports ${pressure.dispositionCounts[state]}.`,
      );
    }
  }

  return {
    kind: "statBlockExecutionReconciliation",
    source: {
      kind: pressure.kind,
      path: "plans/stat-block-procedure-pressure/inventory.json",
      recordCount: pressure.recordCount,
      occurrenceCount: pressure.occurrenceCount,
    },
    stateCounts,
    assignments,
    families,
  };
}

function readCoverageJoinInputs() {
  return {
    requirements: readJsonl(requirementsPath),
    profiles: readJsonl(profilesPath),
    obligations: readJsonl(obligationsPath),
    rawTrackerClaims: readJsonl(rawTrackerClaimsPath),
    profileTaskClaims: readJsonl(profileTaskClaimsPath),
    evidenceClaims: readJsonl(evidenceClaimsPath),
    qntOwnerRoles: readJsonl(qntOwnerRolesPath),
    generatorReadiness: readJsonl(generatorReadinessPath),
  };
}

function sameMembers(actual, expected) {
  return (
    actual.length === expected.length &&
    expected.every((member) => actual.includes(member))
  );
}

function verificationOwnerKey(owner) {
  return `${owner.kind}:${owner.ownerPath}`;
}

function sameVerificationOwners(actual, expected) {
  return sameMembers(
    actual.map(verificationOwnerKey),
    expected.map(verificationOwnerKey),
  );
}

function memberUnion(collections) {
  return [...new Set(collections.flat())];
}

function verificationOwnerUnion(collections) {
  return [
    ...new Map(
      collections.flat().map((owner) => [verificationOwnerKey(owner), owner]),
    ).values(),
  ];
}

function evidenceMetricForVerificationKind(kind) {
  if (kind === "qnt-proof") return "qnt-proof";
  if (kind === "focused-mbt") return "runtime-parity";
  if (kind === "runtime-test") return "runtime-test";
  fail(`Unknown verification owner kind ${kind}.`);
}

function validateRetiredExecutionIdentities(texts) {
  for (const [ownerPath, text] of Object.entries(texts)) {
    if (/\bQMBT6\b/.test(text)) {
      fail(`Retired omnibus identity QMBT6 survives in ${ownerPath}.`);
    }
  }
}

function currentExecutionIdentityTexts() {
  const ownerPaths = [
    "packages/battle-runtime/rule-core-stat-block-multiattack.mbt.qnt",
    "packages/battle-runtime/src/rule-core-stat-block-multiattack.mbt.test.ts",
  ];
  return Object.fromEntries(
    ownerPaths.map((ownerPath) => [
      ownerPath,
      fs.readFileSync(path.join(root, ownerPath), "utf8"),
    ]),
  );
}

function assertFamilyOwnerSeparation(reconciliation, profiles) {
  const coveredFamilies = reconciliation.families
    .filter((family) => formallyCoveredFamilyIds.has(family.id))
    .map((family) => ({
      family,
      profile: profiles.get(family.profileId),
    }));
  for (const { family, profile } of coveredFamilies) {
    if (profile === undefined) {
      fail(`${family.id} references missing profile ${family.profileId}.`);
    }
  }
  for (const [index, left] of coveredFamilies.entries()) {
    for (const right of coveredFamilies.slice(index + 1)) {
      const sharedQntOwners = left.profile.qntOwners.filter((ownerPath) =>
        right.profile.qntOwners.includes(ownerPath),
      );
      if (sharedQntOwners.length > 0) {
        fail(
          `${left.family.id} and ${right.family.id} share forbidden semantic owner ${sharedQntOwners[0]}.`,
        );
      }
      const leftProofOwners = left.profile.verificationOwners
        .filter((owner) => owner.kind === "qnt-proof")
        .map((owner) => owner.ownerPath);
      const rightProofOwners = right.profile.verificationOwners
        .filter((owner) => owner.kind === "qnt-proof")
        .map((owner) => owner.ownerPath);
      const sharedProofOwners = leftProofOwners.filter((ownerPath) =>
        rightProofOwners.includes(ownerPath),
      );
      if (sharedProofOwners.length > 0) {
        fail(
          `${left.family.id} and ${right.family.id} share forbidden qnt-proof owner ${sharedProofOwners[0]}.`,
        );
      }
    }
  }
}

function validateCoverageJoin(
  reconciliation,
  inputs = readCoverageJoinInputs(),
) {
  validateRawCoverageOwnerClaims(inputs.requirements, root);
  const requirements = new Map(
    inputs.requirements.map((requirement) => [requirement.id, requirement]),
  );
  const profiles = new Map(
    inputs.profiles.map((profile) => [profile.id, profile]),
  );
  const obligations = new Map(
    inputs.obligations.map((obligation) => [obligation.id, obligation]),
  );
  const rawTrackerClaims = new Map(
    inputs.rawTrackerClaims.map((claim) => [claim.trackerId, claim]),
  );
  const profileTaskClaims = new Map(
    inputs.profileTaskClaims.map((claim) => [claim.taskId, claim]),
  );
  const evidenceClaims = new Map(
    inputs.evidenceClaims.map((claim) => [claim.evidenceId, claim]),
  );
  const qntOwnerRoles = new Map(
    inputs.qntOwnerRoles.map((owner) => [owner.ownerPath, owner.role]),
  );
  const generatorReadiness = new Map(
    inputs.generatorReadiness.map((readiness) => [
      readiness.obligationId,
      readiness,
    ]),
  );
  if (requirements.has("RAW-QCORE11-STAT-BLOCK-CONTROLS-001")) {
    fail("Retired catch-all RAW-QCORE11-STAT-BLOCK-CONTROLS-001 still exists.");
  }
  if (profiles.has("stat-block.attack-control")) {
    fail("Retired catch-all profile stat-block.attack-control still exists.");
  }
  if (obligations.has("BATTLE.STAT_BLOCK.ATTACK_CONTROL")) {
    fail(
      "Retired catch-all obligation BATTLE.STAT_BLOCK.ATTACK_CONTROL still exists.",
    );
  }
  assertFamilyOwnerSeparation(reconciliation, profiles);
  for (const family of reconciliation.families) {
    for (const requirementId of family.rawRequirementIds ?? []) {
      if (!requirements.has(requirementId)) {
        fail(
          `${family.id} references missing RAW requirement ${requirementId}.`,
        );
      }
    }
    if (family.profileId === undefined) {
      if (
        family.obligationId !== undefined &&
        obligations.get(family.obligationId)?.status !== "covered"
      ) {
        fail(
          `${family.id} references uncovered obligation ${family.obligationId}.`,
        );
      }
      continue;
    }
    const profile = profiles.get(family.profileId);
    if (profile === undefined) {
      fail(`${family.id} references missing profile ${family.profileId}.`);
    }
    const obligation = obligations.get(family.obligationId);
    if (obligation === undefined) {
      fail(
        `${family.id} references missing obligation ${family.obligationId}.`,
      );
    }
    const familyRequirements = (family.rawRequirementIds ?? []).map((id) =>
      requirements.get(id),
    );
    if (familyRequirements.length > 0) {
      const familyQntOwners = memberUnion(
        familyRequirements.map((requirement) => requirement.qntOwners),
      );
      const familyRuntimeOwners = memberUnion(
        familyRequirements.map((requirement) => requirement.runtimeOwners),
      );
      const familyVerificationOwners = verificationOwnerUnion(
        familyRequirements.map((requirement) => requirement.verificationOwners),
      );
      if (
        !sameMembers(profile.qntOwners, familyQntOwners) ||
        !sameMembers(obligation.qntOwners, familyQntOwners) ||
        !sameMembers(profile.runtimeOwners, familyRuntimeOwners) ||
        !sameMembers(obligation.runtimeOwners, familyRuntimeOwners) ||
        !sameVerificationOwners(
          profile.verificationOwners,
          familyVerificationOwners,
        ) ||
        !sameVerificationOwners(
          obligation.parityWitnesses,
          familyVerificationOwners.filter(
            (owner) => owner.kind !== "qnt-proof",
          ),
        )
      ) {
        fail(`${family.id} cross-layer owner join is not exact.`);
      }
    }
    if (
      family.state === "executable" ||
      family.state === "partiallyExecutable"
    ) {
      if (
        profile.runtimeOwners.length === 0 ||
        profile.verificationOwners.length === 0 ||
        obligation.runtimeOwners.length === 0 ||
        familyRequirements.some(
          (requirement) => requirement.runtimeOwners.length === 0,
        )
      ) {
        fail(`${family.id} executable runtime ownership is incomplete.`);
      }
      if (family.formalEvidenceState === "needs-qnt-owner") {
        const trackerId = `GH-${family.proofFollowUpIssueNumber}`;
        const rawTrackerClaim = rawTrackerClaims.get(trackerId);
        const profileTaskClaim = profileTaskClaims.get(trackerId);
        if (
          profile.qntOwnershipStatus !== "needs-qnt-owner" ||
          profile.qntOwners.length > 0 ||
          obligation.status !== "needs-qnt-owner" ||
          obligation.qntOwners.length > 0 ||
          !sameMembers(obligation.followUpTaskIds ?? [], [trackerId]) ||
          familyRequirements.some(
            (requirement) => requirement.qntOwners.length > 0,
          ) ||
          rawTrackerClaim?.coverageMetric !== "missing-qnt-owner" ||
          !sameMembers(
            rawTrackerClaim?.requirementIds ?? [],
            family.rawRequirementIds,
          ) ||
          profileTaskClaim?.claimKind !== "missing-qnt-owner" ||
          !sameMembers(profileTaskClaim?.profileIds ?? [], [
            family.profileId,
          ]) ||
          !(profile.taskRefs ?? []).includes(trackerId)
        ) {
          fail(`${family.id} does not expose formal gap ${trackerId} exactly.`);
        }
      } else if (
        profile.qntOwnershipStatus === "needs-qnt-owner" ||
        profile.qntOwners.length === 0 ||
        !profile.verificationOwners.some(
          (owner) => owner.kind === "qnt-proof",
        ) ||
        obligation.status !== "covered" ||
        obligation.qntOwners.length === 0 ||
        obligation.parityWitnesses.length === 0 ||
        familyRequirements.some(
          (requirement) =>
            requirement.qntOwners.length === 0 ||
            !requirement.verificationOwners.some(
              (owner) => owner.kind === "qnt-proof",
            ),
        )
      ) {
        fail(`${family.id} covered formal ownership is incomplete.`);
      }
      if (family.formalEvidenceState !== "needs-qnt-owner") {
        const readiness = generatorReadiness.get(family.obligationId);
        if (
          readiness === undefined ||
          !sameMembers(readiness.semanticCore, obligation.qntOwners) ||
          !sameMembers(
            readiness.bridgeOwners ?? [],
            obligation.bridgeOwners ?? [],
          ) ||
          obligation.qntOwners.some(
            (ownerPath) => qntOwnerRoles.get(ownerPath) !== "semantic-core",
          ) ||
          (obligation.bridgeOwners ?? []).some(
            (ownerPath) => qntOwnerRoles.get(ownerPath) !== "bridge",
          )
        ) {
          fail(`${family.id} semantic/bridge owner partition is not exact.`);
        }
        const proofOwners = profile.verificationOwners.filter(
          (owner) => owner.kind === "qnt-proof",
        );
        const readinessSemanticAndBridgeOwners = new Set([
          ...readiness.semanticCore,
          ...(readiness.bridgeOwners ?? []),
        ]);
        if (
          proofOwners.some(
            (owner) =>
              qntOwnerRoles.get(owner.ownerPath) !== "proof-only" ||
              !readiness.proofOnly.includes(owner.ownerPath),
          ) ||
          readiness.proofOnly.some((ownerPath) => {
            const role = qntOwnerRoles.get(ownerPath);
            return (
              (role !== "proof-only" && role !== "mbt-fixture") ||
              readinessSemanticAndBridgeOwners.has(ownerPath)
            );
          })
        ) {
          fail(`${family.id} qnt-proof owner partition is not exact.`);
        }
      }
      const evidenceForFamily = profile.verificationOwners.map((owner) => {
        const metric = evidenceMetricForVerificationKind(owner.kind);
        return [...evidenceClaims.values()].find(
          (claim) =>
            claim.coverageMetric === metric &&
            claim.ownerPath === owner.ownerPath &&
            familyRequirements
              .filter((requirement) =>
                requirement.verificationOwners.some(
                  (declaredOwner) =>
                    verificationOwnerKey(declaredOwner) ===
                    verificationOwnerKey(owner),
                ),
              )
              .every((requirement) =>
                claim.requirementIds.includes(requirement.id),
              ),
        );
      });
      if (
        evidenceForFamily.some((claim) => claim === undefined) ||
        evidenceForFamily.some(
          (claim) => !profile.taskRefs.includes(claim.evidenceId),
        )
      ) {
        fail(`${family.id} verification evidence identity join is not exact.`);
      }
    }
    if (
      family.state === "missingOwner" &&
      (profile.qntOwnershipStatus !== "needs-qnt-owner" ||
        profile.qntOwners.length > 0 ||
        profile.runtimeOwners.length > 0 ||
        profile.verificationOwners.length > 0 ||
        obligation.qntOwners.length > 0 ||
        obligation.runtimeOwners.length > 0 ||
        obligation.parityWitnesses.length > 0 ||
        obligation.status === "covered")
    ) {
      fail(`${family.id} missing-owner state contradicts coverage metadata.`);
    }
    if (family.state === "missingOwner") {
      const taskId = `GH-${family.issueNumber}`;
      const rawTrackerClaim = rawTrackerClaims.get(taskId);
      const profileTaskClaim = profileTaskClaims.get(taskId);
      if (
        profile.taskRefs.length !== 1 ||
        profile.taskRefs[0] !== taskId ||
        obligation.followUpTaskIds.length !== 1 ||
        obligation.followUpTaskIds[0] !== taskId ||
        rawTrackerClaim?.coverageMetric !== "missing-runtime-owner" ||
        !sameMembers(
          rawTrackerClaim?.requirementIds ?? [],
          family.rawRequirementIds,
        ) ||
        profileTaskClaim?.claimKind !== "missing-runtime-owner" ||
        profileTaskClaim.profileIds.length !== 1 ||
        profileTaskClaim.profileIds[0] !== family.profileId
      ) {
        fail(`${family.id} does not join exactly to tracker task ${taskId}.`);
      }
    }
  }
}

function renderReport(reconciliation) {
  const lines = [
    "# Stat Block Execution Reconciliation",
    "",
    "> Generated planning and coverage evidence. Production code must not import this directory. Regenerate with `pnpm generate:stat-block-execution-reconciliation`.",
    "",
    `Every one of the **${reconciliation.source.occurrenceCount}** #350 structural rows is assigned exactly once. The checked state remains distinct from authored catalog presence and from GitHub execution status.`,
    "",
    "## State totals",
    "",
    "| State | Rows |",
    "| --- | ---: |",
    ...Object.entries(reconciliation.stateCounts).map(
      ([state, count]) => `| ${state} | ${count} |`,
    ),
    "",
    "## Generic families",
    "",
    "| Family | Runtime state | Formal evidence | Rows | Executable / unsupported | Stat Blocks | Profile | Obligation | Follow-up |",
    "| --- | --- | --- | ---: | --- | ---: | --- | --- | ---: |",
    ...reconciliation.families.map(
      (family) =>
        `| ${family.id} | ${family.state} | ${family.formalEvidenceState ?? (formallyCoveredFamilyIds.has(family.id) ? "covered" : "not-applicable")} | ${family.occurrenceCount} | ${family.dispositionCounts.executable} / ${family.dispositionCounts.missingOwner} | ${family.statBlockCount} | ${family.profileId ?? "—"} | ${family.obligationId ?? "—"} | ${family.issueNumber === undefined ? (family.proofFollowUpIssueNumber === undefined ? "—" : `#${family.proofFollowUpIssueNumber}`) : `#${family.issueNumber}`} |`,
    ),
    "",
    "The JSON companion owns the complete row-to-family assignments, disposition counts, and member-row lists. Partially executable invocation support retains explicit unsupported child rows; admitted procedure and group ownership do not imply whole-parent actor support.",
    "",
  ];
  return lines.join("\n");
}

function assertCurrent(filePath, expected) {
  if (
    !fs.existsSync(filePath) ||
    fs.readFileSync(filePath, "utf8") !== expected
  ) {
    fail(
      `${path.relative(root, filePath)} is stale. Run pnpm generate:stat-block-execution-reconciliation.`,
    );
  }
}

function reportDigest(report) {
  return `${createHash("sha256").update(report).digest("hex")}\n`;
}

function writeArtifacts(directory, inventory, report) {
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, "inventory.json"), inventory);
  fs.writeFileSync(path.join(directory, "REPORT.sha256"), reportDigest(report));
  const rendered = path.join(directory, "REPORT.md");
  if (fs.existsSync(rendered)) fs.writeFileSync(rendered, report);
}

function assertArtifacts(directory, inventory, report) {
  assertCurrent(path.join(directory, "inventory.json"), inventory);
  assertCurrent(path.join(directory, "REPORT.sha256"), reportDigest(report));
  const rendered = path.join(directory, "REPORT.md");
  if (fs.existsSync(rendered)) assertCurrent(rendered, report);
}

async function formatArtifact(contents, filePath) {
  const configuration = await prettier.resolveConfig(filePath);
  return prettier.format(contents, { ...configuration, filepath: filePath });
}

function assertThrowsWith(label, fn, expectedMessage) {
  try {
    fn();
  } catch (error) {
    if (error.message.includes(expectedMessage)) return;
    fail(`${label} threw the wrong error: ${error.message}`);
  }
  fail(`${label} did not throw.`);
}

async function runSelfTest() {
  const realPressure = readJson(pressurePath);
  const expanded = structuredClone(realPressure);
  const extraRow = structuredClone(
    expanded.occurrences.find(
      ({ kind, disposition }) =>
        kind === "spellcastingGroup" &&
        disposition.owner ===
          "battle-runtime Stat Block at-will spellcasting group",
    ),
  );
  extraRow.witness.location.procedureOrdinal = 999;
  extraRow.rowId = `stat-block-${extraRow.witness.recordOrdinal}:${JSON.stringify(extraRow.witness.location)}`;
  expanded.occurrences.push(extraRow);
  expanded.occurrenceCount++;
  expanded.occurrenceCounts.spellcastingGroup++;
  expanded.dispositionCounts.executable++;
  expanded.records.find(
    ({ recordOrdinal }) => recordOrdinal === extraRow.witness.recordOrdinal,
  ).occurrenceCount++;
  const expandedReconciliation = buildReconciliation(expanded);
  if (
    expandedReconciliation.assignments.length !== expanded.occurrences.length ||
    !expandedReconciliation.families
      .find(({ id }) => id === "stat-block.spellcasting.at-will-group")
      .memberRowIds.includes(extraRow.rowId)
  )
    fail("Expanded current population did not preserve exact membership.");
  assertThrowsWith(
    "mismatched current occurrence count",
    () =>
      buildReconciliation({
        ...expanded,
        occurrenceCount: expanded.occurrenceCount - 1,
      }),
    "#350 pressure inventory denominator or kind changed",
  );
  assertThrowsWith(
    "wrong pressure kind",
    () => buildReconciliation({ ...realPressure, kind: "other" }),
    "denominator or kind changed",
  );
  assertThrowsWith(
    "wrong catalog scope",
    () => buildReconciliation({ ...realPressure, recordCount: 331 }),
    "denominator or kind changed",
  );
  const wrongRecord = structuredClone(realPressure);
  wrongRecord.occurrences[0].witness.statBlockId = "foreign-record";
  assertThrowsWith(
    "wrong record witness",
    () => buildReconciliation(wrongRecord),
    "has inconsistent rows",
  );
  const wrongRecordCount = structuredClone(realPressure);
  wrongRecordCount.records[0].occurrenceCount++;
  assertThrowsWith(
    "wrong record occurrence count",
    () => buildReconciliation(wrongRecordCount),
    "has inconsistent rows",
  );
  const wrongKindCount = structuredClone(realPressure);
  wrongKindCount.occurrenceCounts.spellcastingGroup++;
  assertThrowsWith(
    "wrong occurrence-kind count",
    () => buildReconciliation(wrongKindCount),
    "has inconsistent count",
  );
  const wrongDispositionCount = structuredClone(realPressure);
  wrongDispositionCount.dispositionCounts.executable++;
  assertThrowsWith(
    "wrong disposition count",
    () => buildReconciliation(wrongDispositionCount),
    "executable rows; #350 reports",
  );
  const duplicateRow = structuredClone(realPressure);
  duplicateRow.occurrences[1].rowId = duplicateRow.occurrences[0].rowId;
  assertThrowsWith(
    "duplicate occurrence row",
    () => buildReconciliation(duplicateRow),
    "Pressure row ID repeats",
  );
  const missingMembership = structuredClone(realPressure);
  missingMembership.capabilityProposals[0].memberRowIds.pop();
  assertThrowsWith(
    "missing proposal row",
    () => buildReconciliation(missingMembership),
    "cover exactly the missing-owner rows",
  );
  const extraMembership = structuredClone(realPressure);
  extraMembership.capabilityProposals[0].memberRowIds.push(
    realPressure.occurrences[0].rowId,
  );
  assertThrowsWith(
    "extraneous proposal row",
    () => buildReconciliation(extraMembership),
    "cover exactly the missing-owner rows",
  );
  const wrongOwner = structuredClone(realPressure);
  wrongOwner.occurrences.find(
    ({ disposition }) => disposition.kind === "executable",
  ).disposition.owner = "unsupported owner";
  assertThrowsWith(
    "unmapped executable owner",
    () => buildReconciliation(wrongOwner),
    "has unmapped owner",
  );
  const unknownDisposition = structuredClone(realPressure);
  unknownDisposition.occurrences[0].disposition.kind = "unknown";
  assertThrowsWith(
    "unknown disposition",
    () => buildReconciliation(unknownDisposition),
    "has unknown disposition",
  );
  const contradictoryFamily = structuredClone(realPressure);
  const group = contradictoryFamily.occurrences.find(
    ({ kind, structuralShape }) =>
      kind === "spellcastingGroup" &&
      JSON.parse(structuralShape).kind === "at_will",
  );
  group.disposition = {
    kind: "missingOwner",
    surfaceShape: { kind: "spellcastingGroup", groupKind: "at_will" },
  };
  contradictoryFamily.capabilityProposals[0].memberRowIds.push(group.rowId);
  contradictoryFamily.dispositionCounts.executable--;
  contradictoryFamily.dispositionCounts.missingOwner++;
  assertThrowsWith(
    "executable group family with missing owner",
    () => buildReconciliation(contradictoryFamily),
    "state executable contradicts",
  );
  const wrongGroupPartition = structuredClone(realPressure);
  const groupRows = wrongGroupPartition.occurrences.filter(
    ({ kind }) => kind === "spellcastingGroup",
  );
  const atWill = groupRows.find(
    ({ disposition }) =>
      disposition.owner ===
      "battle-runtime Stat Block at-will spellcasting group",
  );
  const limited = groupRows.find(
    ({ disposition }) =>
      disposition.owner ===
      "battle-runtime Stat Block limited spellcasting group",
  );
  [atWill.disposition.owner, limited.disposition.owner] = [
    limited.disposition.owner,
    atWill.disposition.owner,
  ];
  assertThrowsWith(
    "swapped group owners preserve counts",
    () => buildReconciliation(wrongGroupPartition),
    "group partition does not match current structural shapes",
  );
  const wrongInvocationPartition = structuredClone(realPressure);
  const unrestricted = wrongInvocationPartition.occurrences.find(
    ({ disposition }) =>
      disposition.kind === "missingOwner" &&
      disposition.surfaceShape.kind === "spellReference" &&
      disposition.surfaceShape.restrictionPresence === "absent",
  );
  const restricted = wrongInvocationPartition.occurrences.find(
    ({ disposition }) =>
      disposition.kind === "missingOwner" &&
      disposition.surfaceShape.kind === "spellReference" &&
      disposition.surfaceShape.restrictionPresence === "present",
  );
  [unrestricted.disposition.surfaceShape, restricted.disposition.surfaceShape] =
    [
      restricted.disposition.surfaceShape,
      unrestricted.disposition.surfaceShape,
    ];
  assertThrowsWith(
    "swapped restriction metadata preserves counts",
    () => buildReconciliation(wrongInvocationPartition),
    "Unrestricted invocation partition does not match current spell-reference shapes",
  );
  const wrongFamilyDisposition = structuredClone(realPressure);
  wrongFamilyDisposition.occurrences.find(
    ({ kind, disposition }) =>
      kind === "trait" && disposition.kind === "textOnly",
  ).disposition = {
    kind: "executable",
    owner: "battle-runtime Stat Block spell invocation",
  };
  wrongFamilyDisposition.dispositionCounts.textOnly--;
  wrongFamilyDisposition.dispositionCounts.executable++;
  assertThrowsWith(
    "wrong family occurrence kind",
    () => buildReconciliation(wrongFamilyDisposition),
    "Unrestricted invocation partition does not match current spell-reference shapes",
  );
  const realReconciliation = buildReconciliation(realPressure);
  const oniBonusSpell = realPressure.occurrences.find(
    ({ kind, witness }) =>
      kind === "spellReference" &&
      witness.statBlockId === "stat_block_oni" &&
      witness.location.section === "bonusActions",
  );
  if (
    oniBonusSpell === undefined ||
    realReconciliation.assignments.find(
      ({ rowId }) => rowId === oniBonusSpell.rowId,
    )?.familyId !==
      "stat-block.spell-invocation.restricted-self-only-at-will-condition"
  ) {
    fail(
      "The Oni Bonus Action must join the restricted self-only at-will condition family.",
    );
  }
  const reorderedProposals = structuredClone(realPressure);
  reorderedProposals.capabilityProposals.reverse();
  reorderedProposals.capabilityProposals.forEach((proposal, index) => {
    proposal.rank = index + 100;
  });
  const structurallyReconciled = buildReconciliation(reorderedProposals);
  if (
    JSON.stringify(structurallyReconciled.assignments) !==
    JSON.stringify(realReconciliation.assignments)
  )
    fail("Proposal rank changed semantic family assignments.");
  const realCoverage = readCoverageJoinInputs();
  validateRetiredExecutionIdentities(currentExecutionIdentityTexts());
  validateCoverageJoin(realReconciliation, realCoverage);

  assertThrowsWith(
    "retired execution identity",
    () =>
      validateRetiredExecutionIdentities({
        "synthetic.qnt": "// retired QMBT6 catch-all",
      }),
    "Retired omnibus identity QMBT6 survives",
  );

  const catchallCoverage = structuredClone(realCoverage);
  catchallCoverage.requirements.push({
    id: "RAW-QCORE11-STAT-BLOCK-CONTROLS-001",
  });
  assertThrowsWith(
    "retired catch-all survival",
    () => validateCoverageJoin(realReconciliation, catchallCoverage),
    "Retired catch-all RAW-QCORE11-STAT-BLOCK-CONTROLS-001 still exists",
  );

  const contradictoryCoverage = structuredClone(realCoverage);
  contradictoryCoverage.profiles.find(
    ({ id }) => id === "stat-block.action-lifecycle",
  ).qntOwnershipStatus = "needs-qnt-owner";
  assertThrowsWith(
    "contradictory covered profile",
    () => validateCoverageJoin(realReconciliation, contradictoryCoverage),
    "stat-block.action-lifecycle covered formal ownership is incomplete",
  );

  const missingCoveredProfileCoverage = structuredClone(realCoverage);
  missingCoveredProfileCoverage.profiles =
    missingCoveredProfileCoverage.profiles.filter(
      ({ id }) => id !== "stat-block.action-lifecycle",
    );
  assertThrowsWith(
    "missing covered family profile",
    () =>
      validateCoverageJoin(realReconciliation, missingCoveredProfileCoverage),
    "stat-block.action-lifecycle references missing profile stat-block.action-lifecycle",
  );

  const sharedSemanticOwnerCoverage = structuredClone(realCoverage);
  sharedSemanticOwnerCoverage.profiles.find(
    ({ id }) => id === "stat-block.bonus-action-lifecycle",
  ).qntOwners = structuredClone(
    sharedSemanticOwnerCoverage.profiles.find(
      ({ id }) => id === "stat-block.action-lifecycle",
    ).qntOwners,
  );
  assertThrowsWith(
    "shared family semantic owner",
    () => validateCoverageJoin(realReconciliation, sharedSemanticOwnerCoverage),
    "share forbidden semantic owner",
  );

  const sharedProofOwnerCoverage = structuredClone(realCoverage);
  const actionProofOwner = sharedProofOwnerCoverage.profiles
    .find(({ id }) => id === "stat-block.action-lifecycle")
    .verificationOwners.find(({ kind }) => kind === "qnt-proof");
  const bonusProfile = sharedProofOwnerCoverage.profiles.find(
    ({ id }) => id === "stat-block.bonus-action-lifecycle",
  );
  bonusProfile.verificationOwners = bonusProfile.verificationOwners.map(
    (owner) => (owner.kind === "qnt-proof" ? actionProofOwner : owner),
  );
  assertThrowsWith(
    "shared family qnt-proof owner",
    () => validateCoverageJoin(realReconciliation, sharedProofOwnerCoverage),
    "share forbidden qnt-proof owner",
  );

  const mismatchedSemanticOwnerCoverage = structuredClone(realCoverage);
  mismatchedSemanticOwnerCoverage.profiles.find(
    ({ id }) => id === "stat-block.action-lifecycle",
  ).qntOwners = [
    "packages/shared-algebras/proofs/rule-core/attack-damage-composition.qnt",
  ];
  assertThrowsWith(
    "wrong but nonempty semantic owner",
    () =>
      validateCoverageJoin(realReconciliation, mismatchedSemanticOwnerCoverage),
    "stat-block.action-lifecycle cross-layer owner join is not exact",
  );

  const mismatchedRuntimeOwnerCoverage = structuredClone(realCoverage);
  mismatchedRuntimeOwnerCoverage.profiles.find(
    ({ id }) => id === "stat-block.action-lifecycle",
  ).runtimeOwners = ["packages/battle-runtime/src/stat-block-execution.ts"];
  assertThrowsWith(
    "wrong but nonempty runtime owner",
    () =>
      validateCoverageJoin(realReconciliation, mismatchedRuntimeOwnerCoverage),
    "stat-block.action-lifecycle cross-layer owner join is not exact",
  );

  const swappedAttackDamageOwnersCoverage = structuredClone(realCoverage);
  const swappedAttackRequirement =
    swappedAttackDamageOwnersCoverage.requirements.find(
      ({ id }) => id === "RAW-STAT-BLOCK-ATTACK-PROCEDURE-001",
    );
  const swappedDamageRequirement =
    swappedAttackDamageOwnersCoverage.requirements.find(
      ({ id }) => id === "RAW-STAT-BLOCK-DAMAGE-PROCEDURE-001",
    );
  [
    swappedAttackRequirement.runtimeOwners,
    swappedDamageRequirement.runtimeOwners,
  ] = [
    swappedDamageRequirement.runtimeOwners,
    swappedAttackRequirement.runtimeOwners,
  ];
  assertThrowsWith(
    "swapped attack and damage runtime owners",
    () =>
      validateCoverageJoin(
        realReconciliation,
        swappedAttackDamageOwnersCoverage,
      ),
    "cites RAW-STAT-BLOCK-ATTACK-PROCEDURE-001 as runtime-owner, but requirements.jsonl does not list that owner",
  );

  const wrongRequirementRuntimeOwnerCoverage = structuredClone(realCoverage);
  wrongRequirementRuntimeOwnerCoverage.requirements.find(
    ({ id }) => id === "RAW-STAT-BLOCK-ATTACK-PROCEDURE-001",
  ).runtimeOwners[0] = "packages/battle-runtime/src/stat-block-execution.ts";
  assertThrowsWith(
    "wrong but nonempty requirement runtime owner",
    () =>
      validateCoverageJoin(
        realReconciliation,
        wrongRequirementRuntimeOwnerCoverage,
      ),
    "cites RAW-STAT-BLOCK-ATTACK-PROCEDURE-001 as runtime-owner, but requirements.jsonl does not list that owner",
  );

  const missingRequirementRuntimeOwnerCoverage = structuredClone(realCoverage);
  missingRequirementRuntimeOwnerCoverage.requirements
    .find(({ id }) => id === "RAW-STAT-BLOCK-ATTACK-PROCEDURE-001")
    .runtimeOwners.pop();
  assertThrowsWith(
    "missing requirement runtime owner",
    () =>
      validateCoverageJoin(
        realReconciliation,
        missingRequirementRuntimeOwnerCoverage,
      ),
    "cites RAW-STAT-BLOCK-ATTACK-PROCEDURE-001 as runtime-owner, but requirements.jsonl does not list that owner",
  );

  const extraRequirementRuntimeOwnerCoverage = structuredClone(realCoverage);
  extraRequirementRuntimeOwnerCoverage.requirements
    .find(({ id }) => id === "RAW-STAT-BLOCK-ATTACK-PROCEDURE-001")
    .runtimeOwners.push("packages/battle-runtime/src/stat-block-execution.ts");
  assertThrowsWith(
    "extra requirement runtime owner",
    () =>
      validateCoverageJoin(
        realReconciliation,
        extraRequirementRuntimeOwnerCoverage,
      ),
    "lists runtime owner packages/battle-runtime/src/stat-block-execution.ts, but that artifact does not cite it with RAW-COVERAGE: runtime-owner",
  );

  const mismatchedVerificationOwnerCoverage = structuredClone(realCoverage);
  mismatchedVerificationOwnerCoverage.profiles.find(
    ({ id }) => id === "stat-block.action-lifecycle",
  ).verificationOwners[0].ownerPath =
    "packages/shared-algebras/proofs/rule-core/attack-damage-composition-inductive.qnt";
  assertThrowsWith(
    "wrong but nonempty verification owner",
    () =>
      validateCoverageJoin(
        realReconciliation,
        mismatchedVerificationOwnerCoverage,
      ),
    "stat-block.action-lifecycle cross-layer owner join is not exact",
  );

  const mismatchedEvidenceOwnerCoverage = structuredClone(realCoverage);
  mismatchedEvidenceOwnerCoverage.evidenceClaims.find(
    ({ evidenceId }) => evidenceId === "SB-ACTION-LIFECYCLE-INDUCTIVE",
  ).ownerPath =
    "packages/shared-algebras/proofs/rule-core/attack-damage-composition-inductive.qnt";
  assertThrowsWith(
    "wrong but nonempty evidence owner",
    () =>
      validateCoverageJoin(realReconciliation, mismatchedEvidenceOwnerCoverage),
    "stat-block.action-lifecycle verification evidence identity join is not exact",
  );

  const mismatchedBridgeOwnerCoverage = structuredClone(realCoverage);
  mismatchedBridgeOwnerCoverage.obligations.find(
    ({ id }) => id === "BATTLE.STAT_BLOCK.MULTIATTACK",
  ).bridgeOwners = [
    "packages/battle-runtime/battle-runtime-stat-block-recharge-bridge.qnt",
  ];
  assertThrowsWith(
    "wrong but nonempty bridge owner",
    () =>
      validateCoverageJoin(realReconciliation, mismatchedBridgeOwnerCoverage),
    "stat-block.multiattack semantic/bridge owner partition is not exact",
  );

  const brokenRuntimeTrackerCoverage = structuredClone(realCoverage);
  brokenRuntimeTrackerCoverage.rawTrackerClaims.find(
    ({ trackerId }) => trackerId === "GH-421",
  ).requirementIds = [];
  assertThrowsWith(
    "broken missing-runtime tracker join",
    () =>
      validateCoverageJoin(realReconciliation, brokenRuntimeTrackerCoverage),
    "does not join exactly to tracker task GH-421",
  );

  const missingAttackFormalOwnershipCoverage = structuredClone(realCoverage);
  missingAttackFormalOwnershipCoverage.obligations.find(
    ({ id }) => id === "BATTLE.STAT_BLOCK.ATTACK_PROCEDURE",
  ).qntOwners = [];
  assertThrowsWith(
    "missing covered attack formal ownership",
    () =>
      validateCoverageJoin(
        realReconciliation,
        missingAttackFormalOwnershipCoverage,
      ),
    "cross-layer owner join is not exact",
  );

  const duplicateRankPressure = structuredClone(realPressure);
  duplicateRankPressure.capabilityProposals[1].rank =
    duplicateRankPressure.capabilityProposals[0].rank;
  assertThrowsWith(
    "duplicate proposal rank",
    () => buildReconciliation(duplicateRankPressure),
    "Capability proposal rank repeats",
  );

  const duplicateMembershipPressure = structuredClone(realPressure);
  duplicateMembershipPressure.capabilityProposals[1].memberRowIds.push(
    duplicateMembershipPressure.capabilityProposals[0].memberRowIds[0],
  );
  assertThrowsWith(
    "duplicate proposal row membership",
    () => buildReconciliation(duplicateMembershipPressure),
    "belongs to multiple proposals",
  );

  const expectedInventory = await formatArtifact(
    `${JSON.stringify(realReconciliation, null, 2)}\n`,
    inventoryPath,
  );
  const expectedReport = await formatArtifact(
    renderReport(realReconciliation),
    reportPath,
  );
  assertArtifacts(outputDirectory, expectedInventory, expectedReport);

  const staleFixtureDirectory = fs.mkdtempSync(
    path.join(root, ".stat-block-reconciliation-self-test-"),
  );
  try {
    const fixtureInventory = path.join(staleFixtureDirectory, "inventory.json");
    const fixtureDigest = path.join(staleFixtureDirectory, "REPORT.sha256");
    const fixtureReport = path.join(staleFixtureDirectory, "REPORT.md");
    const check = () =>
      assertArtifacts(staleFixtureDirectory, expectedInventory, expectedReport);
    writeArtifacts(staleFixtureDirectory, expectedInventory, expectedReport);
    if (
      JSON.stringify(fs.readdirSync(staleFixtureDirectory).sort()) !==
      JSON.stringify(["REPORT.sha256", "inventory.json"])
    ) {
      fail(
        "Default writer must retain JSON and exact report digest without Markdown.",
      );
    }
    check();
    fs.writeFileSync(fixtureInventory, "{}\n");
    assertThrowsWith("stale inventory", check, "is stale");
    fs.writeFileSync(fixtureInventory, expectedInventory);
    fs.unlinkSync(fixtureDigest);
    assertThrowsWith("missing report digest", check, "is stale");
    fs.writeFileSync(fixtureDigest, "stale\n");
    assertThrowsWith("stale report digest", check, "is stale");
    fs.writeFileSync(fixtureDigest, reportDigest(expectedReport));
    fs.writeFileSync(fixtureReport, "stale\n");
    assertThrowsWith("stale optional Markdown", check, "is stale");
    writeArtifacts(staleFixtureDirectory, expectedInventory, expectedReport);
    check();
    assertThrowsWith(
      "changed rendered bytes",
      () =>
        assertArtifacts(
          staleFixtureDirectory,
          expectedInventory,
          expectedReport + "changed",
        ),
      "is stale",
    );
  } finally {
    fs.rmSync(staleFixtureDirectory, { recursive: true, force: true });
  }
}

async function main() {
  if (selfTest) {
    await runSelfTest();
    console.log("Stat Block execution reconciliation self-test passed.");
    return;
  }
  const reconciliation = buildReconciliation(readJson(pressurePath));
  validateRetiredExecutionIdentities(currentExecutionIdentityTexts());
  validateCoverageJoin(reconciliation);
  const inventory = await formatArtifact(
    `${JSON.stringify(reconciliation, null, 2)}\n`,
    inventoryPath,
  );
  const report = await formatArtifact(renderReport(reconciliation), reportPath);
  if (process.argv.includes("--render-report")) {
    process.stdout.write(report);
    return;
  }
  if (write) {
    writeArtifacts(outputDirectory, inventory, report);
  } else {
    assertArtifacts(outputDirectory, inventory, report);
  }
  console.log(
    `Stat Block execution reconciliation current: ${reconciliation.assignments.length} rows across ${reconciliation.families.length} families.`,
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
