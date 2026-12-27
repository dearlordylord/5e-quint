#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const {
  createGeneratedMarkdownSnapshots,
} = require("./generated-markdown-snapshots.cjs");

const { readJson, toRepoPath } = require("./unit-profile-coverage-io.cjs");
const {
  battleReadinessClosureKind,
} = require("./unit-profile-coverage-config.cjs");
const { stable } = require("./unit-profile-coverage-report.cjs");

const { parseMarkdownSpells } = require("./srd521-spell-markdown-audit.cjs");
const {
  spellNameFromPressureRow,
} = require("./level1-7-mining-audit-report.cjs");

const {
  srdClassNames,
  classFeatureTableRow,
  featureTableNames,
  spellListEntries,
  classSpellLevelIsReachableByCharacterLevel,
} = require("./srd-unit-inventory.cjs");

const root = process.env.SDK_RAW_INTEGRATION_ROOT ?? process.cwd();
const write = process.argv.includes("--write");

const outputDir = path.join(root, "plans/sdk-raw-integration");
const paths = {
  level1: path.join(
    root,
    "plans/unit-profile-coverage/level1-full-support.json",
  ),
  level12: path.join(
    root,
    "plans/unit-profile-coverage/level1-2-full-support.json",
  ),
  level13: path.join(
    root,
    "plans/unit-profile-coverage/level1-3-full-support.json",
  ),
  level14: path.join(
    root,
    "plans/unit-profile-coverage/level1-4-full-support.json",
  ),
  miningAudit: path.join(
    root,
    "plans/unit-profile-coverage/level1-7-mining-audit.json",
  ),
  unitClaims: path.join(root, "plans/unit-profile-coverage/unit-claims.jsonl"),
  unitEvidence: path.join(
    root,
    "plans/unit-profile-coverage/unit-evidence.jsonl",
  ),
  characterCreationOwnerEvidence: path.join(
    root,
    "plans/unit-profile-coverage/character-creation-owner-evidence.json",
  ),
  characterSheetOwnerEvidence: path.join(
    root,
    "plans/unit-profile-coverage/character-sheet-owner-evidence.json",
  ),
  seedScenarioFiles: {
    level1BattleFeatures: path.join(
      root,
      "packages/character-battle-runtime/src/level1-sdk-raw-integration.test.ts",
    ),
    level5Tracer: path.join(
      root,
      "packages/character-battle-runtime/src/level5-sdk-tracer-bullets.test.ts",
    ),
  },
  seedEvidenceFiles: {
    scalarBuffAdmission: path.join(
      root,
      "packages/battle-runtime/src/unit-profile-admission-scalar-buff-and-heroism-spells.test.ts",
    ),
    surfaceUnitCatalog: path.join(
      root,
      "packages/surface/src/surface/unit-catalog.test.ts",
    ),
  },
  plan: path.join(root, "plans/LEVEL1_5_SDK_RAW_INTEGRATION_TEST_PLAN.md"),
  json: path.join(outputDir, "level1-5-sdk-raw-inventory.json"),
  report: path.join(outputDir, "LEVEL1_5_SDK_RAW_INVENTORY.md"),
};

const levelReportInputs = [
  { key: "level1", title: "Character Level 1", path: paths.level1 },
  { key: "level1-2", title: "Character Levels 1-2", path: paths.level12 },
  { key: "level1-3", title: "Character Levels 1-3", path: paths.level13 },
  { key: "level1-4", title: "Character Levels 1-4", path: paths.level14 },
];

const levelOneFiveBands = new Set([
  "level-1",
  "level-2",
  "level-3",
  "level-4",
  "level-5",
  "spell-level-0",
  "spell-level-1",
  "spell-level-2",
  "spell-level-3",
]);

const buildSheetRowKinds = new Set([
  "class-container",
  "core-trait",
  "multiclass-entry",
  "subclass-selection",
]);
const buildBattleRowKinds = new Set(["equipment-pressure", "mastery-pressure"]);
const sheetSpellAccessRowKinds = new Set([
  "spell-access",
  "subclass-spell-access",
]);
const futureSpellClosureKinds = new Set([
  battleReadinessClosureKind.outsideBattleRuntime,
  battleReadinessClosureKind.tableSpatialDerivation,
  battleReadinessClosureKind.companionControlBoundary,
]);
const tableOnlySpellClosureKinds = new Set([
  battleReadinessClosureKind.socialKnowledgeEffect,
  battleReadinessClosureKind.tablePerceptionExploration,
]);
const reviewedPresentationExplorationFutureSpellUnitIds = new Set([
  "major_image",
  "nondetection",
  "plant_growth",
  "speak_with_plants",
  "tiny_hut",
  "water_breathing",
  "water_walk",
]);
const characterCreationClosureKinds = new Set(["selection-grant-container"]);
const futureFeatureClosureKinds = new Set([
  "character-fact-and-runtime-detached-split",
  "resource-option-rider-boundary",
]);
const ownerProfilePrefixes = [
  ["character-creation.", "character-creation"],
  ["character-sheet.", "character-sheet"],
  ["unit-feature.", "character-battle-to-battle"],
  ["spell.", "character-battle-to-battle"],
];
const ownerPathPrefixes = [
  ["packages/character-creation-runtime/", "character-creation"],
  ["packages/character-sheet-runtime/", "character-sheet"],
  ["packages/character-battle-runtime/", "character-battle-runtime"],
  ["packages/battle-runtime/", "character-battle-to-battle"],
];
const explicitClosureRecordedDisposition = "explicit-closure-recorded";
const levelFiveClassTableSummaryClosure = Object.freeze({
  source: "sdk-class-table-summary-closure",
  taskId: "L5FULL-CLOSE-01-LEVEL5-CLASS-TABLES",
  closureKind: "sdk-scope-table-only-closure",
});

const seededSdkScenarioRows = [
  {
    candidateUnitId: "barbarian_rage",
    className: "Barbarian",
    levelBand: "level-1",
    label:
      "level1-sdk-raw-integration: Barbarian Rage projects from a level-1 sheet, spends a use, and applies damage and Resistance riders",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId: "srd521:classes:level-1:class-feature-grant:barbarian_rage",
    tracerNeedles: ["barbarianRageUnitId"],
  },
  {
    candidateUnitId: "bard_bardic_inspiration",
    className: "Bard",
    levelBand: "level-1",
    label:
      "level1-sdk-raw-integration: Bardic Inspiration grants a level-1 d6 die, spends a Charisma-derived use, and spends the Bonus Action",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId: "srd521:classes:level-1:class-feature-grant:bard_bardic_inspiration",
    tracerNeedles: ["bardBardicInspirationUnitId"],
  },
  {
    candidateUnitId: "fighter_second_wind",
    className: "Fighter",
    levelBand: "level-1",
    label:
      "level1-sdk-raw-integration: Fighter Second Wind heals through sheet projection and spends one Bonus Action use",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId: "srd521:classes:level-1:class-feature-grant:fighter_second_wind",
    tracerNeedles: ["fighterSecondWindUnitId"],
  },
  {
    candidateUnitId: "monk_martial_arts",
    className: "Monk",
    levelBand: "level-1",
    label:
      "level1-sdk-raw-integration: Monk Martial Arts projects a level-1 Bonus Action Unarmed Strike using the Martial Arts die and Dexterity",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId: "srd521:classes:level-1:class-feature-grant:monk_martial_arts",
    tracerNeedles: ["monkMartialArtsUnitId"],
  },
  {
    candidateUnitId: "rogue_sneak_attack",
    className: "Rogue",
    levelBand: "level-1",
    label:
      "level1-sdk-raw-integration: Rogue Sneak Attack projects as a level-1 synthetic finesse-weapon damage rider and records once-per-turn use",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId: "srd521:classes:level-1:class-feature-grant:rogue_sneak_attack",
    tracerNeedles: ["const sneakAttackProcedureRef = use.useRef;"],
  },
  {
    candidateUnitId: "sorcerer_innate_sorcery",
    className: "Sorcerer",
    levelBand: "level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer Innate Sorcery spends a use for one minute and projects Sorcerer spell bonuses",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId: "srd521:classes:level-1:class-feature-grant:sorcerer_innate_sorcery",
    tracerNeedles: ["sorcererInnateSorceryUnitId", "sorcerousBurstSpellId"],
  },
  {
    candidateUnitId: "vicious_mockery",
    className: "Bard",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Bard Vicious Mockery cantrip resolves from a level-1 sheet as a Wisdom save with Psychic damage and next Attack Roll Disadvantage",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:864-884",
      ".references/srd-5.2.1/classes.md:938-1000",
      ".references/srd-5.2.1/spells.md:5759-5770",
    ],
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:bard_spell_list_vicious_mockery",
    tracerNeedles: [
      "const bardBuild = finalizedLevelOneBardViciousMockeryBuild();",
      'sourceUnitId: "class_bard"',
      'spellcastingAbility: "cha"',
      "cantrips: expect.arrayContaining([viciousMockerySpellId])",
      "build: bardBuild,",
      "casterId: viciousMockeryBardId,",
      "expectedSpellSaveDc: 12,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneBardViciousMockeryBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneBardBuild({",
          'draftIdText: "draft:l1-sdk-bard-vicious-mockery"',
          'expectedBuildLabel: "Bard Vicious Mockery"',
          "viciousMockerySpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneBardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_bard"',
          '"class_tool_proficiency_choice"',
          '"class_cantrip_choices"',
          '"class_prepared_spell_choices"',
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneViciousMockery",
        needles: [
          "cantripCastActionSpellAct(",
          "viciousMockerySpellId",
          '"saveGatedDamage"',
          "spellTargetFill(",
          "spellSaveDcForCaster(state, input.casterId)",
          'ability: "wis"',
          'resource: { tag: "none" }',
          'targeting: { kind: "singleCombatant" }',
          'damage: { expr: { dice: 1, dieSize: 6 }, damageType: "psychic" }',
          'successDamage: "none"',
          "rangeFeet: 60",
          'kind: "nextAttackRollByTarget"',
          'mode: "disadvantage"',
          'expiresAt: "endOfTargetNextTurn"',
          "damageRollFillWithGroups(damage, [[6]])",
          "hp: Hp(7)",
          'kind: "nextAttackRollBySelf"',
          "sourceProcedureRef: act.subject.procedureRef",
          "sourceCombatantId: input.casterId",
          'expiresAt: { kind: "endOfTurn", combatantId: monsterId, round: 1 }',
          "endTurn({ state: failedSave.state, actorId: input.casterId })",
          "const monsterAttack = attackSubject(",
          'rollMode: "disadvantage"',
          "activeEffects",
          "succeeded: true",
          "hp: Hp(13)",
          "expect(snapshotBattle(successfulSave.state).turn.actionResources).toEqual([]);",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "dissonant_whispers",
    className: "Bard",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Bard Dissonant Whispers resolves from a level-1 sheet as a Wisdom save with Psychic damage and forced Reaction movement",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:874-884",
      ".references/srd-5.2.1/classes.md:158-171",
      ".references/srd-5.2.1/monsters-A-Z.md:15493-15504",
      ".references/srd-5.2.1/spells.md:1836-1847",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:bard_spell_list_dissonant_whispers",
    tracerNeedles: [
      "const bardBuild = finalizedLevelOneBardDissonantWhispersBuild();",
      'sourceUnitId: "class_bard"',
      'spellcastingAbility: "cha"',
      "preparedSpells: expect.arrayContaining([dissonantWhispersSpellId])",
      "build: bardBuild,",
      "casterId: dissonantWhispersBardId,",
      "expectedSpellSaveDc: 12,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneBardDissonantWhispersBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneBardBuild({",
          'draftIdText: "draft:l1-sdk-bard-dissonant-whispers"',
          'expectedBuildLabel: "Bard Dissonant Whispers"',
          "dissonantWhispersSpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneBardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_bard"',
          '"class_tool_proficiency_choice"',
          '"class_cantrip_choices"',
          '"class_prepared_spell_choices"',
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneDissonantWhispers",
        needles: [
          "spellSlotActForProcedure(",
          "dissonantWhispersSpellId",
          '"saveGatedDamage"',
          "spellTargetFill(",
          "spellSaveDcForCaster(state, input.casterId)",
          'ability: "wis"',
          'resource: { tag: "spellSlot", slotLevel: 1 }',
          'targeting: { kind: "singleCombatant" }',
          'damage: { expr: { dice: 3, dieSize: 6 }, damageType: "psychic" }',
          'successDamage: "half"',
          "rangeFeet: 60",
          'kind: "forcedReactionMovement"',
          'direction: "awayFromCaster"',
          'route: "safest"',
          'distance: "asFarAsPossible"',
          'cost: "targetReactionIfAvailable"',
          "damageRollFillWithGroups(failedDamage, [[3, 4, 5]])",
          '"movement"',
          'const walkMovementBudget = requireMovementSpeedBudget(movement, "walk");',
          "movementBudgetFeet: movementFeet(30)",
          "walkMovementFill(movement,",
          "distanceFeet: walkMovementBudget",
          "provokedOpportunityAttacks: []",
          "hp: Hp(1)",
          "reactionAvailable: false",
          "expect(snapshotBattle(failedSave.state).turn.actionResources).toEqual([]);",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
          "succeeded: true",
          "damageRollFillWithGroups(successDamage, [[3, 4, 5]])",
          "hp: Hp(7)",
          "reactionAvailable: true",
          "expect(snapshotBattle(successfulSave.state).turn.actionResources).toEqual([]);",
        ],
      },
      {
        anchor: "function walkMovementFill",
        needles: [
          'kind: "movement"',
          "path: ordinaryMovementPath(value.distanceFeet)",
          "provokedOpportunityAttacks: value.provokedOpportunityAttacks",
        ],
      },
    ],
  },
  {
    candidateUnitId: "acid_splash",
    className: "Sorcerer",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Acid Splash cantrips resolve from level-1 sheets as a point-origin Sphere Dexterity save without spending slots",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:sorcerer_spell_list_acid_splash",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererAcidSplashBuild();",
      'sourceUnitId: "class_sorcerer"',
      "cantrips: expect.arrayContaining([acidSplashSpellId])",
      "build: sorcererBuild,",
      "casterId: acidSplashSorcererId,",
      "expectedSpellSaveDc: 12,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererAcidSplashBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-acid-splash"',
          "acidSplashSpellId,",
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneAcidSplash",
        needles: [
          "cantripCastActionSpellAct(",
          '"saveGatedDamage"',
          'ability: "dex"',
          'targeting: { kind: "pointOriginSphere", radiusFeet: 5 }',
          'damage: { expr: { dice: 1, dieSize: 6 }, damageType: "acid" }',
          'successDamage: "none"',
          "rangeFeet: 60",
          "areaSavingThrowOutcomeFill(save, input.casterId,",
          "{ targetId: monsterId, succeeded: false, withoutRoll: true }",
          "{ targetId: secondMonsterId, succeeded: true, withoutRoll: true }",
          "damageRollFillWithGroups(damage, [[4]])",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(9));",
          "expect(requireCombatant(resolved.state, secondMonsterId).hp).toBe(Hp(13));",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "acid_splash",
    className: "Wizard",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Acid Splash cantrips resolve from level-1 sheets as a point-origin Sphere Dexterity save without spending slots",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:wizard_spell_list_acid_splash",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardAcidSplashBuild();",
      'sourceUnitId: "class_wizard"',
      "cantrips: expect.arrayContaining([acidSplashSpellId])",
      "build: wizardBuild,",
      "casterId: acidSplashWizardId,",
      "expectedSpellSaveDc: 13,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWizardAcidSplashBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWizardBuild({",
          'draftIdText: "draft:l1-sdk-wizard-acid-splash"',
          'cantrips: [acidSplashSpellId, fireBoltSpellId, "ray_of_frost"]',
        ],
      },
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneAcidSplash",
        needles: [
          "cantripCastActionSpellAct(",
          '"saveGatedDamage"',
          'ability: "dex"',
          'targeting: { kind: "pointOriginSphere", radiusFeet: 5 }',
          'damage: { expr: { dice: 1, dieSize: 6 }, damageType: "acid" }',
          'successDamage: "none"',
          "rangeFeet: 60",
          "areaSavingThrowOutcomeFill(save, input.casterId,",
          "{ targetId: monsterId, succeeded: false, withoutRoll: true }",
          "{ targetId: secondMonsterId, succeeded: true, withoutRoll: true }",
          "damageRollFillWithGroups(damage, [[4]])",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(9));",
          "expect(requireCombatant(resolved.state, secondMonsterId).hp).toBe(Hp(13));",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "sorcerous_burst",
    className: "Sorcerer",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer Sorcerous Burst cantrip resolves from a level-1 sheet with selected exploding Damage Type damage",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [".references/srd-5.2.1/spells.md:5052-5065"],
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:sorcerer_spell_list_sorcerous_burst",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererSorcerousBurstBuild();",
      'sourceUnitId: "class_sorcerer"',
      'spellcastingAbility: "cha"',
      "cantrips: expect.arrayContaining([sorcerousBurstSpellId])",
      "build: sorcererBuild,",
      "casterId: sorcerousBurstSorcererId,",
      "expectedSpellAttackBonus: 4,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererSorcerousBurstBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-sorcerous-burst"',
          'expectedBuildLabel: "Sorcerer Sorcerous Burst"',
          "sorcerousBurstSpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneSorcerousBurst",
        needles: [
          "cantripCastActionSpellAct(",
          "sorcerousBurstSpellId",
          '"damageTypeChoice"',
          '"targetChoice"',
          '"objectTargetChoice"',
          'damageTypeChoiceFill(damageType, "thunder")',
          '"acid"',
          '"cold"',
          '"fire"',
          '"lightning"',
          '"poison"',
          '"psychic"',
          '"thunder"',
          "choices: expect.arrayContaining([monsterId])",
          "requiresTableSpatialFact: true",
          "attackBonus: input.expectedSpellAttackBonus",
          'resource: { tag: "none" }',
          'attackKind: "ranged_spell_attack"',
          'targeting: { kind: "singleCreatureOrObject" }',
          "rangeFeet: 120",
          'kind: "spellAttackDamageTypeChoice"',
          "expr: { dice: 1, dieSize: 8 }",
          'damageTypeChoices: expect.arrayContaining(["thunder"])',
          "maxDieAdditionalDiceLimit: 2",
          "ordinaryAttackDamageFills({",
          "damageDice: [[8, 3]]",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(2));",
          "expect(snapshotBattle(resolved.state).turn.actionResources).toEqual([]);",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "poison_spray",
    className: "Druid",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Druid and Warlock Poison Spray cantrips resolve from level-1 sheets as ranged spell attacks with Poison damage",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:druid_spell_list_poison_spray",
    tracerNeedles: [
      "const druidBuild = finalizedLevelOneDruidPoisonSprayBuild();",
      'sourceUnitId: "class_druid"',
      "cantrips: expect.arrayContaining([poisonSpraySpellId])",
      "build: druidBuild,",
      "casterId: poisonSprayDruidId,",
      "expectedSpellAttackBonus: 4,",
      'expectedSpellSlots: [{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }],',
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneDruidPoisonSprayBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneDruidBuild({",
          'draftIdText: "draft:l1-sdk-druid-poison-spray"',
          'expectedBuildLabel: "Druid Poison Spray"',
          'cantrips: [poisonSpraySpellId, "produce_flame"]',
        ],
      },
      {
        anchor: "function finalizedLevelOneDruidBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_druid"',
          '"class_cantrip_choices"',
          '"druid_primal_order"',
          '"primal_order"',
          '"warden"',
          "const result = finalizeCharacterDraft({ draft: afterLoadout, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOnePoisonSpray",
        needles: [
          "cantripCastActionSpellAct(",
          "poisonSpraySpellId",
          'srdStatBlock("stat_block_goblin_warrior")',
          "spellTargetFill(",
          "attackBonus: input.expectedSpellAttackBonus",
          'resource: { tag: "none" }',
          'attackKind: "ranged_spell_attack"',
          'targeting: { kind: "singleCombatant" }',
          "rangeFeet: 30",
          'kind: "fixedSpellAttackDamage"',
          "expr: { dice: 1, dieSize: 12 }",
          'damageType: "poison"',
          "postDamageRiders: []",
          "ordinaryAttackDamageFills({",
          "damageDice: [[7]]",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(3));",
          "input.expectedSpellSlots",
        ],
      },
    ],
  },
  {
    candidateUnitId: "poison_spray",
    className: "Sorcerer",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Poison Spray cantrips resolve from level-1 sheets as ranged spell attacks with Poison damage",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:sorcerer_spell_list_poison_spray",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererPoisonSprayBuild();",
      'sourceUnitId: "class_sorcerer"',
      "cantrips: expect.arrayContaining([poisonSpraySpellId])",
      "build: sorcererBuild,",
      "casterId: poisonSpraySorcererId,",
      "expectedSpellAttackBonus: 4,",
      'expectedSpellSlots: [{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }],',
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererPoisonSprayBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-poison-spray"',
          'expectedBuildLabel: "Sorcerer Poison Spray"',
          "poisonSpraySpellId,",
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOnePoisonSpray",
        needles: [
          "cantripCastActionSpellAct(",
          "poisonSpraySpellId",
          'srdStatBlock("stat_block_goblin_warrior")',
          "spellTargetFill(",
          "attackBonus: input.expectedSpellAttackBonus",
          'resource: { tag: "none" }',
          'attackKind: "ranged_spell_attack"',
          'targeting: { kind: "singleCombatant" }',
          "rangeFeet: 30",
          'kind: "fixedSpellAttackDamage"',
          "expr: { dice: 1, dieSize: 12 }",
          'damageType: "poison"',
          "postDamageRiders: []",
          "ordinaryAttackDamageFills({",
          "damageDice: [[7]]",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(3));",
          "input.expectedSpellSlots",
        ],
      },
    ],
  },
  {
    candidateUnitId: "produce_flame",
    className: "Druid",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Druid Produce Flame cantrip resolves from a level-1 sheet as held light and a ranged hurl without spending slots",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:druid_spell_list_produce_flame",
    tracerNeedles: [
      "const druidBuild = finalizedLevelOneDruidProduceFlameBuild();",
      'sourceUnitId: "class_druid"',
      "cantrips: expect.arrayContaining([produceFlameSpellId])",
      "build: druidBuild,",
      "casterId: produceFlameDruidId,",
      "expectedSpellAttackBonus: 4,",
      'expectedSpellSlots: [{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }],',
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneDruidProduceFlameBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneDruidBuild({",
          'draftIdText: "draft:l1-sdk-druid-produce-flame"',
          'expectedBuildLabel: "Druid Produce Flame"',
          "cantrips: [produceFlameSpellId, poisonSpraySpellId]",
        ],
      },
      {
        anchor: "function finalizedLevelOneDruidBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_druid"',
          '"class_cantrip_choices"',
          '"druid_primal_order"',
          '"primal_order"',
          '"warden"',
          "const result = finalizeCharacterDraft({ draft: afterLoadout, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneProduceFlame",
        needles: [
          "hasCantripSpellInvocationAct(",
          '"heldLightHurl"',
          ").toBe(false)",
          "cantripCastHeldLightBonusActionSpellAct(",
          "produceFlameSpellId",
          "expect(heldLightAct.initialHoles).toEqual([])",
          'kind: "heldLight"',
          "brightRadiusFeet: 20",
          "dimAdditionalFeet: 20",
          "lightEmitters",
          "bonusActionQuotaAvailable: false",
          "litCaster.origin.spellcasting?.spellSlots",
          "cantripCastActionSpellAct(",
          '"heldLightHurl"',
          '"objectTargetChoice"',
          "requiresTableSpatialFact: true",
          "attackBonus: input.expectedSpellAttackBonus",
          'resource: { tag: "none" }',
          'attackKind: "ranged_spell_attack"',
          'targeting: { kind: "singleCreatureOrObject" }',
          "rangeFeet: 60",
          "expr: { dice: 1, dieSize: 8 }",
          'damageType: "fire"',
          "damageRollFillWithGroups(damage, [[5]])",
          "Hp(5)",
          'effect.kind === "heldLight"',
          "expect(snapshotBattle(resolved.state).lightEmitters).toEqual(\n    snapshotBattle(lit.state).lightEmitters,\n  );",
          "expect(snapshotBattle(resolved.state).turn).toMatchObject({",
          "actionResources: []",
          "bonusActionQuotaAvailable: false",
          "input.expectedSpellSlots",
        ],
      },
      {
        anchor: "function cantripCastHeldLightBonusActionSpellAct",
        needles: [
          'cantripSpellInvocationRef(spellId, "heldLight")',
          'candidate.subject.tag === "bonusActionSpell"',
          "battleActSpellPresentation(candidate)?.invocation.procedure",
          "return act;",
        ],
      },
      {
        anchor: "function hasCantripSpellInvocationAct",
        needles: [
          '"actorId" in candidate.subject',
          'battleActSpellPresentation(candidate)?.invocation.tag === "cantrip"',
          "battleActSpellPresentation(candidate)?.invocation.procedure",
          "return discoverBattleActs(session).some(",
        ],
      },
    ],
  },
  {
    candidateUnitId: "shillelagh",
    className: "Druid",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Druid Shillelagh cantrip resolves from a level-1 sheet as a Bonus Action Quarterstaff weapon override",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:druid_spell_list_shillelagh",
    tracerNeedles: [
      "const druidBuild = finalizedLevelOneDruidShillelaghBuild();",
      'sourceUnitId: "class_druid"',
      "cantrips: expect.arrayContaining([shillelaghSpellId])",
      "build: druidBuild,",
      "casterId: shillelaghDruidId,",
      'expectedSpellSlots: [{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }],',
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneDruidShillelaghBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneDruidBuild({",
          'draftIdText: "draft:l1-sdk-druid-shillelagh"',
          'expectedBuildLabel: "Druid Shillelagh"',
          "cantrips: [produceFlameSpellId, shillelaghSpellId]",
          "weaponPurchase: {",
          'unitId: "weapon_quarterstaff"',
          'loadout: "wielded_one_handed"',
        ],
      },
      {
        anchor: "function finalizedLevelOneDruidBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_druid"',
          '"class_cantrip_choices"',
          '"druid_primal_order"',
          '"primal_order"',
          '"warden"',
          "readonly weaponPurchase?: LevelOneDruidWeaponPurchase;",
          "defaultDruidWeaponPurchase",
          "(input.weaponPurchase ?? defaultDruidWeaponPurchase).unitId",
          'testLoadoutHoleId(weaponPurchase.unitId, "weapon")',
          "weaponPurchase.loadout",
          "const result = finalizeCharacterDraft({ draft: afterLoadout, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneShillelagh",
        needles: [
          "shillelaghBonusActionSpellAct(session, input.casterId)",
          'tag: "bonusActionSpell"',
          "spellId: shillelaghSpellId",
          'procedure: "weaponAttackOverride"',
          'kind: "spellWeaponAttackOverride"',
          "spellcastingAbilityModifier: abilityModifier(2)",
          "attackBonus: attackBonus(4)",
          "damage: { expr: { dice: 1, dieSize: 8 } }",
          'damageTypeChoices: ["force", "bludgeoning"]',
          "durationTicks: shillelaghDurationTicks",
          "bonusActionQuotaAvailable).toBe(",
          "spellSlotUsesThisTurn).toEqual([])",
          "caster.concentration).toBeNull()",
          "input.expectedSpellSlots",
          '"Quarterstaff (force)"',
          "attackBonus: attackBonus(4)",
          "damageDice: [[5]]",
          "expect(requireCombatant(hit.state, monsterId).hp).toBe(Hp(6));",
        ],
      },
      {
        anchor: "function shillelaghBonusActionSpellAct",
        needles: [
          "cantripSpellInvocationRef(",
          "shillelaghSpellId",
          '"weaponAttackOverride"',
          'candidate.subject.tag === "bonusActionSpell"',
          "spellProcedureComponentWeaponItemId(session.state, candidate) ===",
          "shillelaghQuarterstaffItemId",
          "return act;",
        ],
      },
    ],
  },
  {
    candidateUnitId: "sacred_flame",
    className: "Cleric",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Cleric Sacred Flame cantrip resolves from a level-1 sheet as a Dexterity save with Radiant damage",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:cleric_spell_list_sacred_flame",
    tracerNeedles: [
      "const clericBuild = finalizedLevelOneClericSacredFlameBuild();",
      'sourceUnitId: "class_cleric"',
      'spellcastingAbility: "wis"',
      "cantrips: expect.arrayContaining([sacredFlameSpellId])",
      "build: clericBuild,",
      "casterId: sacredFlameClericId,",
      "expectedSpellSaveDc: 12,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneClericSacredFlameBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneClericBuild({",
          'draftIdText: "draft:l1-sdk-cleric-sacred-flame"',
          'expectedBuildLabel: "Cleric Sacred Flame"',
          'cantrips: ["guidance", sacredFlameSpellId, thaumaturgySpellId]',
          "blessSpellId",
          "shieldOfFaithSpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneClericBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_cleric"',
          '"class_cantrip_choices"',
          '"class_prepared_spell_choices"',
          '"cleric_divine_order"',
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneSacredFlame",
        needles: [
          "cantripCastActionSpellAct(",
          '"saveGatedDamage"',
          "spellTargetFill(",
          'ability: "dex"',
          'resource: { tag: "none" }',
          'targeting: { kind: "singleCombatant" }',
          'damage: { expr: { dice: 1, dieSize: 8 }, damageType: "radiant" }',
          'successDamage: "none"',
          "rangeFeet: 60",
          "savingThrowOutcomeFill(save,",
          "{ targetId: monsterId, succeeded: false, withoutRoll: true }",
          "{ targetId: monsterId, succeeded: true, withoutRoll: true }",
          "damageRollFillWithGroups(damage, [[7]])",
          "expect(requireCombatant(failedSave.state, monsterId).hp).toBe(Hp(6));",
          "expect(requireCombatant(successfulSave.state, monsterId).hp).toBe(Hp(13));",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "thaumaturgy",
    className: "Cleric",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Cleric Thaumaturgy Booming Voice cantrip resolves from a level-1 sheet with Advantage on Charisma (Intimidation) Ability Checks",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:1800-1839",
      ".references/srd-5.2.1/classes.md:2181-2185",
      ".references/srd-5.2.1/classes.md:2271-2318",
      ".references/srd-5.2.1/spells.md:79-99",
      ".references/srd-5.2.1/spells.md:161-167",
      ".references/srd-5.2.1/spells.md:5543-5556",
    ],
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:cleric_spell_list_thaumaturgy",
    tracerNeedles: [
      "const clericBuild = finalizedLevelOneClericThaumaturgyBuild();",
      'sourceUnitId: "class_cleric"',
      'spellcastingAbility: "wis"',
      "cantrips: expect.arrayContaining([thaumaturgySpellId])",
      "build: clericBuild,",
      "casterId: thaumaturgyClericId,",
      'expectedSpellSlots: [{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }],',
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneClericThaumaturgyBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneClericBuild({",
          'draftIdText: "draft:l1-sdk-cleric-thaumaturgy"',
          'expectedBuildLabel: "Cleric Thaumaturgy"',
          "thaumaturgySpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneClericBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_cleric"',
          '"class_cantrip_choices"',
          '"class_prepared_spell_choices"',
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneThaumaturgyBoomingVoice",
        needles: [
          "cantripCastActionSpellAct(",
          "thaumaturgySpellId",
          '"temporaryAbilityCheckRollMode"',
          '"temporaryAbilityCheckRollModeActiveEffectCount"',
          "maximumActiveOneMinuteEffects: 3",
          "requiresTableSpellEffectCount: true",
          "noActiveThaumaturgyOneMinuteEffectsFill(countHole)",
          'kind: "temporaryAbilityCheckRollMode"',
          "sourceProcedureRef: act.subject.procedureRef",
          "sourceCombatantId: input.casterId",
          'kind: "duration"',
          "durationTicks: thaumaturgyDurationTicks",
          "expect(snapshotBattle(resolved.state).turn.actionResources).toEqual([]);",
          "expect(resolved.state.currentTurnResources.spellSlotUsesThisTurn).toEqual([]);",
          "expect(caster.concentration).toBeNull();",
          "input.expectedSpellSlots",
          "temporaryAbilityCheckRollModeInfluenceSkillCheck(",
          "difficultyClass(13)",
          'ability: "cha"',
          'skill: "intimidation"',
          'rollMode: "advantage"',
        ],
      },
      {
        anchor: "function noActiveThaumaturgyOneMinuteEffectsFill",
        needles: [
          'kind: "temporaryAbilityCheckRollModeActiveEffectCount"',
          "value: { activeOneMinuteEffectCount: 0 }",
        ],
      },
    ],
  },
  {
    candidateUnitId: "guiding_bolt",
    className: "Cleric",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Cleric Guiding Bolt resolves from a level-1 sheet as a ranged Spell Attack with Advantage on the next Attack Roll against the target before the caster's next turn ends",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [".references/srd-5.2.1/spells.md:2984-2995"],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:cleric_spell_list_guiding_bolt",
    tracerNeedles: [
      "const clericBuild = finalizedLevelOneClericGuidingBoltBuild();",
      'sourceUnitId: "class_cleric"',
      'spellcastingAbility: "wis"',
      "preparedSpells: expect.arrayContaining([guidingBoltSpellId])",
      "build: clericBuild,",
      "casterId: guidingBoltClericId,",
      "allyId: guidingBoltAllyId,",
      "expectedSpellAttackBonus: 4,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneClericGuidingBoltBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneClericBuild({",
          'draftIdText: "draft:l1-sdk-cleric-guiding-bolt"',
          'expectedBuildLabel: "Cleric Guiding Bolt"',
          "guidingBoltSpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneClericBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_cleric"',
          '"class_cantrip_choices"',
          '"class_prepared_spell_choices"',
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneGuidingBolt",
        needles: [
          "spellSlotActForProcedure(",
          "guidingBoltSpellId",
          '"spellAttackDamage"',
          "choices: expect.arrayContaining([monsterId])",
          "spellTargetFill(",
          "attackBonus: input.expectedSpellAttackBonus",
          'resource: { tag: "spellSlot", slotLevel: 1 }',
          'attackKind: "ranged_spell_attack"',
          'targeting: { kind: "singleCombatant" }',
          "rangeFeet: 120",
          'kind: "fixedSpellAttackDamage"',
          "expr: { dice: 4, dieSize: 6 }",
          'damageType: "radiant"',
          'kind: "nextAttackRollAgainstTarget"',
          'mode: "advantage"',
          'expiresAt: "endOfCasterNextTurn"',
          "damageRollFillWithGroups(damage, [[2, 2, 2, 2]])",
          "hp: Hp(5)",
          'kind: "nextAttackRollAgainstSelf"',
          "sourceProcedureRef: act.subject.procedureRef",
          'kind: "endOfTurn"',
          "combatantId: input.casterId",
          "round: 2",
          "expect(snapshotBattle(guided.state).turn.actionResources).toEqual([]);",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
          "const allyAttack = attackSubject(",
          'expect(allyAttackRoll).toMatchObject({ rollMode: "advantage" });',
          "expect(requireCombatant(consumed.state, monsterId).activeEffects).toEqual([]);",
        ],
      },
    ],
  },
  {
    candidateUnitId: "inflict_wounds",
    className: "Cleric",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Cleric Inflict Wounds resolves from a level-1 sheet as a Constitution save with Necrotic damage",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:2193-2201",
      ".references/srd-5.2.1/classes.md:2320-2403",
      ".references/srd-5.2.1/spells.md:83-89",
      ".references/srd-5.2.1/spells.md:161-167",
      ".references/srd-5.2.1/spells.md:177-187",
      ".references/srd-5.2.1/spells.md:3355-3366",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:cleric_spell_list_inflict_wounds",
    tracerNeedles: [
      "const clericBuild = finalizedLevelOneClericInflictWoundsBuild();",
      'sourceUnitId: "class_cleric"',
      'spellcastingAbility: "wis"',
      "preparedSpells: expect.arrayContaining([inflictWoundsSpellId])",
      "build: clericBuild,",
      "casterId: inflictWoundsClericId,",
      "expectedSpellSaveDc: 12,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneClericInflictWoundsBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneClericBuild({",
          'draftIdText: "draft:l1-sdk-cleric-inflict-wounds"',
          'expectedBuildLabel: "Cleric Inflict Wounds"',
          "inflictWoundsSpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneClericBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_cleric"',
          '"class_cantrip_choices"',
          '"class_prepared_spell_choices"',
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneInflictWounds",
        needles: [
          "spellSlotActForProcedure(",
          "inflictWoundsSpellId",
          '"saveGatedDamage"',
          "spellTargetFill(",
          "spellSaveDcForCaster(state, input.casterId)",
          'ability: "con"',
          'resource: { tag: "spellSlot", slotLevel: 1 }',
          'targeting: { kind: "singleCombatant" }',
          'damage: { expr: { dice: 2, dieSize: 10 }, damageType: "necrotic" }',
          'successDamage: "half"',
          "rangeFeet: 5",
          "savingThrowOutcomeFill(save,",
          "{ targetId: monsterId, succeeded: false, withoutRoll: true }",
          "damageRollFillWithGroups(failedDamage, [[5, 5]])",
          "expect(requireCombatant(failedSave.state, monsterId).hp).toBe(Hp(3));",
          "expect(snapshotBattle(failedSave.state).turn.actionResources).toEqual([]);",
          "failedSaveCaster.origin.spellcasting?.spellSlots",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
          "{ targetId: monsterId, succeeded: true, withoutRoll: true }",
          "damageRollFillWithGroups(successDamage, [[5, 5]])",
          "expect(requireCombatant(successfulSave.state, monsterId).hp).toBe(Hp(8));",
          "expect(snapshotBattle(successfulSave.state).turn.actionResources).toEqual([]);",
          "successfulSaveCaster.origin.spellcasting?.spellSlots",
        ],
      },
    ],
  },
  {
    candidateUnitId: "sanctuary",
    className: "Cleric",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Cleric Sanctuary resolves from a level-1 sheet as a one-minute Bonus Action ward with a Wisdom save interdiction",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:1800-2201",
      ".references/srd-5.2.1/classes.md:2320-2406",
      ".references/srd-5.2.1/spells.md:83-89",
      ".references/srd-5.2.1/spells.md:161-171",
      ".references/srd-5.2.1/spells.md:177-189",
      ".references/srd-5.2.1/spells.md:210-218",
      ".references/srd-5.2.1/spells.md:224-244",
      ".references/srd-5.2.1/spells.md:4700-4709",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:cleric_spell_list_sanctuary",
    tracerNeedles: [
      "const clericBuild = finalizedLevelOneClericSanctuaryBuild();",
      'sourceUnitId: "class_cleric"',
      'spellcastingAbility: "wis"',
      "preparedSpells: expect.arrayContaining([sanctuarySpellId])",
      "build: clericBuild,",
      "casterId: sanctuaryClericId,",
      "wardedId: sanctuaryWardedAllyId,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneClericSanctuaryBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneClericBuild({",
          'draftIdText: "draft:l1-sdk-cleric-sanctuary"',
          'expectedBuildLabel: "Cleric Sanctuary"',
          "sanctuarySpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneClericBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_cleric"',
          '"class_cantrip_choices"',
          '"class_prepared_spell_choices"',
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneSanctuary",
        needles: [
          "sanctuaryBonusActionSpellSlotAct(",
          '"targetingSaveInterdiction"',
          '"spellTargetList"',
          "minTargets: 1",
          "maxTargets: 1",
          "requiresTableSpatialFact: true",
          "choices: expect.arrayContaining([input.wardedId])",
          'access: { tag: "prepared" }',
          'resource: { tag: "spellSlot", slotLevel: 1 }',
          'actionCost: "bonusAction"',
          'targeting: { kind: "targetList", minTargets: 1, maxTargets: 1 }',
          "rangeFeet: movementFeet(30)",
          'kind: "targetingSaveInterdiction"',
          "sourceProcedureRef: act.subject.procedureRef",
          "sourceCombatantId: input.casterId",
          'save: { ability: "wis", dc: { kind: "caster_spell_save_dc" } }',
          "durationTicks: sanctuaryDurationTicks",
          "sanctuaryTargetListFill(",
          "expect(snapshotBattle(resolved.state).turn.bonusActionQuotaAvailable).toBe(",
          'kind: "committed"',
          "combatantId: input.casterId",
          "expect(caster.concentration).toBeNull();",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
        ],
      },
      {
        anchor: "function sanctuaryBonusActionSpellSlotAct",
        needles: [
          'candidate.subject.tag === "bonusActionSpell"',
          'battleActSpellPresentation(candidate)?.invocation.tag === "spellSlot"',
          "battleActSpellPresentation(candidate)?.invocation.spellId",
          "battleActSpellSlotPresentation(candidate)?.invocation.slotLevel === 1",
          '"targetingSaveInterdiction"',
          "return act;",
        ],
      },
      {
        anchor: "function sanctuaryTargetListFill",
        needles: [
          'kind: "spellTargetList"',
          "value: { targetIds: [targetId] }",
          'kind: "spellTarget"',
          "casterId",
          "targetId",
          "sourceProcedureRef: battleProcedureExecutionRefForHole(hole)",
        ],
      },
    ],
  },
  {
    candidateUnitId: "poison_spray",
    className: "Warlock",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Druid and Warlock Poison Spray cantrips resolve from level-1 sheets as ranged spell attacks with Poison damage",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:warlock_spell_list_poison_spray",
    tracerNeedles: [
      "const warlockBuild = finalizedLevelOneWarlockPoisonSprayBuild();",
      'sourceUnitId: "class_warlock"',
      "cantrips: expect.arrayContaining([poisonSpraySpellId])",
      'pactMagic: { kind: "pactMagic", slotLevel: 1, count: 1 }',
      "build: warlockBuild,",
      "casterId: poisonSprayWarlockId,",
      "expectedSpellAttackBonus: 4,",
      'expectedSpellSlots: [{ slotPool: "pactMagic", spellLevel: 1, count: 1, expended: 0 }],',
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWarlockPoisonSprayBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWarlockBuild({",
          'draftIdText: "draft:l1-sdk-warlock-poison-spray"',
          'expectedBuildLabel: "Warlock Poison Spray"',
          'cantrips: [poisonSpraySpellId, "eldritch_blast"]',
          'eldritchInvocation: "eldritch_mind"',
        ],
      },
      {
        anchor: "function finalizedLevelOneWarlockBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_warlock"',
          '"class_cantrip_choices"',
          '"warlock_eldritch_invocations"',
          '"eldritch_invocations"',
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOnePoisonSpray",
        needles: [
          "cantripCastActionSpellAct(",
          "poisonSpraySpellId",
          'srdStatBlock("stat_block_goblin_warrior")',
          "spellTargetFill(",
          "attackBonus: input.expectedSpellAttackBonus",
          'resource: { tag: "none" }',
          'attackKind: "ranged_spell_attack"',
          'targeting: { kind: "singleCombatant" }',
          "rangeFeet: 30",
          'kind: "fixedSpellAttackDamage"',
          "expr: { dice: 1, dieSize: 12 }",
          'damageType: "poison"',
          "postDamageRiders: []",
          "ordinaryAttackDamageFills({",
          "damageDice: [[7]]",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(3));",
          "input.expectedSpellSlots",
        ],
      },
    ],
  },
  {
    candidateUnitId: "poison_spray",
    className: "Wizard",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Poison Spray cantrips resolve from level-1 sheets as ranged spell attacks with Poison damage",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:wizard_spell_list_poison_spray",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardPoisonSprayBuild();",
      'sourceUnitId: "class_wizard"',
      "cantrips: expect.arrayContaining([poisonSpraySpellId])",
      "build: wizardBuild,",
      "casterId: poisonSprayWizardId,",
      "expectedSpellAttackBonus: 5,",
      'expectedSpellSlots: [{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }],',
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWizardPoisonSprayBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWizardBuild({",
          'draftIdText: "draft:l1-sdk-wizard-poison-spray"',
          'expectedBuildLabel: "Wizard Poison Spray"',
          'cantrips: [poisonSpraySpellId, fireBoltSpellId, "ray_of_frost"]',
        ],
      },
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOnePoisonSpray",
        needles: [
          "cantripCastActionSpellAct(",
          "poisonSpraySpellId",
          'srdStatBlock("stat_block_goblin_warrior")',
          "spellTargetFill(",
          "attackBonus: input.expectedSpellAttackBonus",
          'resource: { tag: "none" }',
          'attackKind: "ranged_spell_attack"',
          'targeting: { kind: "singleCombatant" }',
          "rangeFeet: 30",
          'kind: "fixedSpellAttackDamage"',
          "expr: { dice: 1, dieSize: 12 }",
          'damageType: "poison"',
          "postDamageRiders: []",
          "ordinaryAttackDamageFills({",
          "damageDice: [[7]]",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(3));",
          "input.expectedSpellSlots",
        ],
      },
    ],
  },
  {
    candidateUnitId: "chill_touch",
    className: "Sorcerer",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer, Warlock, and Wizard Chill Touch cantrips resolve from level-1 sheets as melee spell attacks with Hit Point regain prevention",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:sorcerer_spell_list_chill_touch",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererChillTouchBuild();",
      'sourceUnitId: "class_sorcerer"',
      "cantrips: expect.arrayContaining([chillTouchSpellId])",
      "build: sorcererBuild,",
      "casterId: chillTouchSorcererId,",
      "expectedSpellAttackBonus: 4,",
      'expectedSpellSlots: [{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }],',
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererChillTouchBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-chill-touch"',
          'expectedBuildLabel: "Sorcerer Chill Touch"',
          "chillTouchSpellId,",
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneChillTouch",
        needles: [
          "cantripCastActionSpellAct(",
          "chillTouchSpellId",
          'srdStatBlock("stat_block_goblin_warrior")',
          '"objectTargetChoice"',
          "spellTargetFill(",
          "attackBonus: input.expectedSpellAttackBonus",
          'resource: { tag: "none" }',
          'attackKind: "melee_spell_attack"',
          'targeting: { kind: "singleCreatureOrObject" }',
          "requiresTableSpatialFact: true",
          "rangeFeet: 5",
          'kind: "fixedSpellAttackDamage"',
          "expr: { dice: 1, dieSize: 10 }",
          'damageType: "necrotic"',
          'kind: "hitPointRegainPrevented"',
          'expiresAt: "endOfCasterNextTurn"',
          "ordinaryAttackDamageFills({",
          "damageDice: [[6]]",
          "hp: Hp(4)",
          "sourceProcedureRef: act.subject.procedureRef",
          "sourceCombatantId: input.casterId",
          "combatantId: input.casterId",
          "round: 2",
          "expect(snapshotBattle(resolved.state).turn.actionResources).toEqual([]);",
          "input.expectedSpellSlots",
        ],
      },
    ],
  },
  {
    candidateUnitId: "chill_touch",
    className: "Warlock",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer, Warlock, and Wizard Chill Touch cantrips resolve from level-1 sheets as melee spell attacks with Hit Point regain prevention",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:warlock_spell_list_chill_touch",
    tracerNeedles: [
      "const warlockBuild = finalizedLevelOneWarlockChillTouchBuild();",
      'sourceUnitId: "class_warlock"',
      "cantrips: expect.arrayContaining([chillTouchSpellId])",
      'pactMagic: { kind: "pactMagic", slotLevel: 1, count: 1 }',
      "build: warlockBuild,",
      "casterId: chillTouchWarlockId,",
      "expectedSpellAttackBonus: 4,",
      'expectedSpellSlots: [{ slotPool: "pactMagic", spellLevel: 1, count: 1, expended: 0 }],',
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWarlockChillTouchBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWarlockBuild({",
          'draftIdText: "draft:l1-sdk-warlock-chill-touch"',
          'expectedBuildLabel: "Warlock Chill Touch"',
          'cantrips: [chillTouchSpellId, "eldritch_blast"]',
          'eldritchInvocation: "eldritch_mind"',
        ],
      },
      {
        anchor: "function finalizedLevelOneWarlockBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_warlock"',
          '"class_cantrip_choices"',
          '"warlock_eldritch_invocations"',
          '"eldritch_invocations"',
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneChillTouch",
        needles: [
          "cantripCastActionSpellAct(",
          "chillTouchSpellId",
          'srdStatBlock("stat_block_goblin_warrior")',
          '"objectTargetChoice"',
          "spellTargetFill(",
          "attackBonus: input.expectedSpellAttackBonus",
          'resource: { tag: "none" }',
          'attackKind: "melee_spell_attack"',
          'targeting: { kind: "singleCreatureOrObject" }',
          "requiresTableSpatialFact: true",
          "rangeFeet: 5",
          'kind: "fixedSpellAttackDamage"',
          "expr: { dice: 1, dieSize: 10 }",
          'damageType: "necrotic"',
          'kind: "hitPointRegainPrevented"',
          'expiresAt: "endOfCasterNextTurn"',
          "ordinaryAttackDamageFills({",
          "damageDice: [[6]]",
          "hp: Hp(4)",
          "sourceProcedureRef: act.subject.procedureRef",
          "sourceCombatantId: input.casterId",
          "combatantId: input.casterId",
          "round: 2",
          "expect(snapshotBattle(resolved.state).turn.actionResources).toEqual([]);",
          "input.expectedSpellSlots",
        ],
      },
    ],
  },
  {
    candidateUnitId: "chill_touch",
    className: "Wizard",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer, Warlock, and Wizard Chill Touch cantrips resolve from level-1 sheets as melee spell attacks with Hit Point regain prevention",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:wizard_spell_list_chill_touch",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardChillTouchBuild();",
      'sourceUnitId: "class_wizard"',
      "cantrips: expect.arrayContaining([chillTouchSpellId])",
      "build: wizardBuild,",
      "casterId: chillTouchWizardId,",
      "expectedSpellAttackBonus: 5,",
      'expectedSpellSlots: [{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }],',
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWizardChillTouchBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWizardBuild({",
          'draftIdText: "draft:l1-sdk-wizard-chill-touch"',
          'expectedBuildLabel: "Wizard Chill Touch"',
          'cantrips: [chillTouchSpellId, fireBoltSpellId, "ray_of_frost"]',
        ],
      },
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneChillTouch",
        needles: [
          "cantripCastActionSpellAct(",
          "chillTouchSpellId",
          'srdStatBlock("stat_block_goblin_warrior")',
          '"objectTargetChoice"',
          "spellTargetFill(",
          "attackBonus: input.expectedSpellAttackBonus",
          'resource: { tag: "none" }',
          'attackKind: "melee_spell_attack"',
          'targeting: { kind: "singleCreatureOrObject" }',
          "requiresTableSpatialFact: true",
          "rangeFeet: 5",
          'kind: "fixedSpellAttackDamage"',
          "expr: { dice: 1, dieSize: 10 }",
          'damageType: "necrotic"',
          'kind: "hitPointRegainPrevented"',
          'expiresAt: "endOfCasterNextTurn"',
          "ordinaryAttackDamageFills({",
          "damageDice: [[6]]",
          "hp: Hp(4)",
          "sourceProcedureRef: act.subject.procedureRef",
          "sourceCombatantId: input.casterId",
          "combatantId: input.casterId",
          "round: 2",
          "expect(snapshotBattle(resolved.state).turn.actionResources).toEqual([]);",
          "input.expectedSpellSlots",
        ],
      },
    ],
  },
  {
    candidateUnitId: "eldritch_blast",
    className: "Warlock",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Warlock Eldritch Blast cantrip resolves from a level-1 sheet as a ranged one-beam Spell Attack sequence without spending slots",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:warlock_spell_list_eldritch_blast",
    tracerNeedles: [
      "const warlockBuild = finalizedLevelOneWarlockEldritchBlastBuild();",
      'sourceUnitId: "class_warlock"',
      "cantrips: expect.arrayContaining([eldritchBlastSpellId])",
      'pactMagic: { kind: "pactMagic", slotLevel: 1, count: 1 }',
      "build: warlockBuild,",
      "casterId: eldritchBlastWarlockId,",
      "expectedSpellAttackBonus: 4,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWarlockEldritchBlastBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWarlockBuild({",
          'draftIdText: "draft:l1-sdk-warlock-eldritch-blast"',
          'expectedBuildLabel: "Warlock Eldritch Blast"',
          "cantrips: [eldritchBlastSpellId, poisonSpraySpellId]",
          'eldritchInvocation: "eldritch_mind"',
        ],
      },
      {
        anchor: "function finalizedLevelOneWarlockBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_warlock"',
          '"class_cantrip_choices"',
          '"warlock_eldritch_invocations"',
          '"eldritch_invocations"',
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneEldritchBlast",
        needles: [
          "cantripCastActionSpellAct(",
          "eldritchBlastSpellId",
          '"spellAttackSequence"',
          'srdStatBlock("stat_block_goblin_warrior")',
          "expect(act.initialHoles).toHaveLength(2)",
          "requiresTableSpatialFact: true",
          "attackBonus: input.expectedSpellAttackBonus",
          'resource: { tag: "none" }',
          'attackKind: "ranged_spell_attack"',
          'kind: "spellAttackSequenceCreatureOrObject"',
          'countSource: "characterLevel"',
          "attackCount: 1",
          "rangeFeet: 120",
          "expr: { dice: 1, dieSize: 10 }",
          'damageType: "force"',
          "damageRollFillWithGroups(damage, [[6]])",
          "Hp(4)",
          "expect(snapshotBattle(resolved.state).turn.actionResources).toEqual([]);",
          '{ slotPool: "pactMagic", spellLevel: 1, count: 1, expended: 0 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "hex",
    className: "Warlock",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Warlock Hex resolves from a level-1 sheet through Pact Magic as a marked Necrotic rider and chosen Ability Check Disadvantage",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:8974-8995",
      ".references/srd-5.2.1/spells.md:3164-3178",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:warlock_spell_list_hex",
    tracerNeedles: [
      "const warlockBuild = finalizedLevelOneWarlockHexBuild();",
      'sourceUnitId: "class_warlock"',
      'spellcastingAbility: "cha"',
      "preparedSpells: expect.arrayContaining([hexSpellId])",
      'pactMagic: { kind: "pactMagic", slotLevel: 1, count: 1 }',
      "const hexSheet = characterSheet({",
      "hexBonusActionSpellSlotAct(session, hexWarlockId)",
      'abilityChoiceFill(ability, "wis")',
      'kind: "spellMarkedDamageRider"',
      'damageType: "necrotic"',
      'retargetTiming: "laterTurn"',
      "Battle handoff while active battle effects or Concentration are present is blocked",
      "breakBattleConcentration(",
      "settleCharacterSheetFromBattle({",
      "characterSheetPactSlots(settled)",
    ],
    helperNeedles: [
      {
        anchor: "function finalizedLevelOneWarlockHexBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWarlockBuild({",
          'draftIdText: "draft:l1-sdk-warlock-hex"',
          'expectedBuildLabel: "Warlock Hex"',
          "cantrips: [eldritchBlastSpellId, poisonSpraySpellId]",
          'preparedSpells: [hexSpellId, "hellish_rebuke"]',
          'eldritchInvocation: "eldritch_mind"',
        ],
      },
      {
        anchor: "function finalizedLevelOneWarlockBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          '"class_warlock"',
          '"class_prepared_spell_choices"',
          '"warlock_eldritch_invocations"',
          '"eldritch_invocations"',
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function hexBonusActionSpellSlotAct",
        needles: [
          'candidate.subject.tag === "bonusActionSpell"',
          "candidate.subject.actorId === actorId",
          'battleActSpellPresentation(candidate)?.invocation.tag === "spellSlot"',
          "battleActSpellPresentation(candidate)?.invocation.spellId",
          "battleActSpellSlotPresentation(candidate)?.invocation.slotLevel === 1",
          "battleActSpellPresentation(candidate)?.invocation.procedure",
        ],
      },
      {
        anchor: "function abilityChoiceFill",
        needles: ['kind: "abilityChoice"', "holeId: hole.holeId"],
      },
    ],
  },
  {
    candidateUnitId: "animal_friendship",
    className: "Bard",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Bard, Druid, and Ranger Animal Friendship resolve from level-1 spell-list choices as Beast-only Wisdom save Charmed effects",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:874-884",
      ".references/srd-5.2.1/classes.md:1002-1129",
      ".references/srd-5.2.1/spells.md:333-342",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:bard_spell_list_animal_friendship",
    tracerNeedles: [
      "const bardBuild = finalizedLevelOneBardAnimalFriendshipBuild();",
      'sourceUnitId: "class_bard"',
      'spellcastingAbility: "cha"',
      "preparedSpells: expect.arrayContaining([animalFriendshipSpellId])",
      "build: bardBuild,",
      "casterId: animalFriendshipBardId,",
      "expectedSpellSaveDc: 12,",
    ],
    helperNeedles: animalFriendshipSdkHelperNeedles(),
  },
  {
    candidateUnitId: "animal_friendship",
    className: "Druid",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Bard, Druid, and Ranger Animal Friendship resolve from level-1 spell-list choices as Beast-only Wisdom save Charmed effects",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:3501-3511",
      ".references/srd-5.2.1/classes.md:3713-3810",
      ".references/srd-5.2.1/spells.md:333-342",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:druid_spell_list_animal_friendship",
    tracerNeedles: [
      "const druidBuild = finalizedLevelOneDruidAnimalFriendshipBuild();",
      'sourceUnitId: "class_druid"',
      'spellcastingAbility: "wis"',
      "preparedSpells: expect.arrayContaining([animalFriendshipSpellId])",
      "build: druidBuild,",
      "casterId: animalFriendshipDruidId,",
      "expectedSpellSaveDc: 12,",
    ],
    helperNeedles: animalFriendshipSdkHelperNeedles(),
  },
  {
    candidateUnitId: "animal_friendship",
    className: "Ranger",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Bard, Druid, and Ranger Animal Friendship resolve from level-1 spell-list choices as Beast-only Wisdom save Charmed effects",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:6396-6412",
      ".references/srd-5.2.1/classes.md:6497-6574",
      ".references/srd-5.2.1/spells.md:333-342",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:ranger_spell_list_animal_friendship",
    tracerNeedles: [
      "const rangerBuild = finalizedLevelOneRangerAnimalFriendshipBuild();",
      'sourceUnitId: "class_ranger"',
      'spellcastingAbility: "wis"',
      "preparedSpells: expect.arrayContaining([animalFriendshipSpellId])",
      "build: rangerBuild,",
      "casterId: animalFriendshipRangerId,",
      "expectedSpellSaveDc: 11,",
    ],
    helperNeedles: animalFriendshipSdkHelperNeedles(),
  },
  {
    candidateUnitId: "ranger_favored_enemy",
    className: "Ranger",
    levelBand: "level-1",
    label:
      "level1-sdk-raw-integration: Ranger Favored Enemy casts Hunter's Mark from a level-1 sheet without spending a Spell Slot and restores its free-cast pool on Long Rest",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:6396-6419",
      ".references/srd-5.2.1/spells.md:3231-3245",
    ],
    rowId: "srd521:classes:level-1:class-feature-grant:ranger_favored_enemy",
    tracerNeedles: rangerFavoredEnemyHuntersMarkSdkTracerNeedles(),
    helperNeedles: rangerFavoredEnemyHuntersMarkSdkHelperNeedles(),
  },
  {
    candidateUnitId: "hunters_mark",
    className: "Ranger",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Ranger Favored Enemy keeps Hunter's Mark available through a Spell Slot at level 1",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:6396-6419",
      ".references/srd-5.2.1/classes.md:6554",
      ".references/srd-5.2.1/spells.md:3231-3245",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:ranger_spell_list_hunters_mark",
    tracerNeedles: rangerSpellListHuntersMarkSdkTracerNeedles(),
    helperNeedles: rangerSpellListHuntersMarkSdkHelperNeedles(),
  },
  {
    candidateUnitId: "bless",
    className: "Cleric",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Cleric and Paladin Bless resolve from level-1 prepared spell-list choices as Concentration Attack Roll and Saving Throw active effects",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:1805-1839",
      ".references/srd-5.2.1/classes.md:2181-2203",
      ".references/srd-5.2.1/classes.md:2320-2326",
      ".references/srd-5.2.1/spells.md:83-89",
      ".references/srd-5.2.1/spells.md:161-167",
      ".references/srd-5.2.1/spells.md:177-187",
      ".references/srd-5.2.1/spells.md:800-812",
      ".references/srd-5.2.1/rules-glossary.md:451-459",
      ".references/srd-5.2.1/rules-glossary.md:1054-1056",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:cleric_spell_list_bless",
    tracerNeedles: [
      "const clericBuild = finalizedLevelOneClericBlessBuild();",
      'sourceUnitId: "class_cleric"',
      'spellcastingAbility: "wis"',
      "preparedSpells: expect.arrayContaining([blessSpellId])",
      "build: clericBuild,",
      "casterId: blessClericId,",
      "targetId: blessTargetId,",
    ],
    helperNeedles: blessSdkHelperNeedles("Cleric"),
  },
  {
    candidateUnitId: "bless",
    className: "Paladin",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Cleric and Paladin Bless resolve from level-1 prepared spell-list choices as Concentration Attack Roll and Saving Throw active effects",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:5350-5617",
      ".references/srd-5.2.1/classes.md:5627-5643",
      ".references/srd-5.2.1/classes.md:5728-5736",
      ".references/srd-5.2.1/spells.md:83-89",
      ".references/srd-5.2.1/spells.md:161-167",
      ".references/srd-5.2.1/spells.md:177-187",
      ".references/srd-5.2.1/spells.md:800-812",
      ".references/srd-5.2.1/rules-glossary.md:451-459",
      ".references/srd-5.2.1/rules-glossary.md:1054-1056",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:paladin_spell_list_bless",
    tracerNeedles: [
      "const paladinBuild = finalizedLevelOnePaladinBlessBuild();",
      'sourceUnitId: "class_paladin"',
      'spellcastingAbility: "cha"',
      "preparedSpells: expect.arrayContaining([blessSpellId])",
      "build: paladinBuild,",
      "casterId: blessPaladinId,",
      "targetId: blessTargetId,",
    ],
    helperNeedles: blessSdkHelperNeedles("Paladin"),
  },
  {
    candidateUnitId: "shield_of_faith",
    className: "Cleric",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Cleric and Paladin Shield of Faith resolve from level-1 prepared spell-list choices as Bonus Action Concentration Armor Class active effects",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:1805-1839",
      ".references/srd-5.2.1/classes.md:2181-2203",
      ".references/srd-5.2.1/classes.md:5728-5736",
      ".references/srd-5.2.1/spells.md:83-89",
      ".references/srd-5.2.1/spells.md:161-171",
      ".references/srd-5.2.1/spells.md:177-187",
      ".references/srd-5.2.1/spells.md:191-193",
      ".references/srd-5.2.1/spells.md:4917-4926",
      ".references/srd-5.2.1/rules-glossary.md:451-459",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:cleric_spell_list_shield_of_faith",
    tracerNeedles: [
      "const clericBuild = finalizedLevelOneClericShieldOfFaithBuild();",
      'sourceUnitId: "class_cleric"',
      'spellcastingAbility: "wis"',
      "preparedSpells: expect.arrayContaining([shieldOfFaithSpellId])",
      "build: clericBuild,",
      "casterId: shieldOfFaithClericId,",
      "targetId: shieldOfFaithTargetId,",
    ],
    helperNeedles: shieldOfFaithSdkHelperNeedles("Cleric"),
    evidenceNeedles: shieldOfFaithSdkEvidenceNeedles(),
  },
  {
    candidateUnitId: "shield_of_faith",
    className: "Paladin",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Cleric and Paladin Shield of Faith resolve from level-1 prepared spell-list choices as Bonus Action Concentration Armor Class active effects",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:5350-5617",
      ".references/srd-5.2.1/classes.md:5627-5643",
      ".references/srd-5.2.1/classes.md:180-188",
      ".references/srd-5.2.1/spells.md:83-89",
      ".references/srd-5.2.1/spells.md:161-171",
      ".references/srd-5.2.1/spells.md:177-187",
      ".references/srd-5.2.1/spells.md:191-193",
      ".references/srd-5.2.1/spells.md:4917-4926",
      ".references/srd-5.2.1/rules-glossary.md:451-459",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:paladin_spell_list_shield_of_faith",
    tracerNeedles: [
      "const paladinBuild = finalizedLevelOnePaladinShieldOfFaithBuild();",
      'sourceUnitId: "class_paladin"',
      'spellcastingAbility: "cha"',
      "preparedSpells: expect.arrayContaining([shieldOfFaithSpellId])",
      "build: paladinBuild,",
      "casterId: shieldOfFaithPaladinId,",
      "targetId: shieldOfFaithTargetId,",
    ],
    helperNeedles: shieldOfFaithSdkHelperNeedles("Paladin"),
    evidenceNeedles: shieldOfFaithSdkEvidenceNeedles(),
  },
  {
    candidateUnitId: "cure_wounds",
    className: "Bard",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Bard, Cleric, Druid, Paladin, and Ranger Cure Wounds resolve from level-1 prepared spell-list choices as Magic Action Hit Point restoration",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:436-470",
      ".references/srd-5.2.1/classes.md:864-884",
      ".references/srd-5.2.1/classes.md:158-168",
      ".references/srd-5.2.1/spells.md:83-89",
      ".references/srd-5.2.1/spells.md:161-167",
      ".references/srd-5.2.1/spells.md:177-187",
      ".references/srd-5.2.1/spells.md:1592-1603",
      ".references/srd-5.2.1/rules-glossary.md:271-273",
      ".references/srd-5.2.1/rules-glossary.md:891",
      ".references/srd-5.2.1/rules-glossary.md:1191-1193",
      ".references/srd-5.2.1/rules-glossary.md:1054-1056",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:bard_spell_list_cure_wounds",
    tracerNeedles: [
      "const bardBuild = finalizedLevelOneBardCureWoundsBuild();",
      'sourceUnitId: "class_bard"',
      'spellcastingAbility: "cha"',
      "preparedSpells: expect.arrayContaining([cureWoundsSpellId])",
      "build: bardBuild,",
      "casterId: cureWoundsBardId,",
      "targetId: cureWoundsTargetId,",
      "expectedSpellcastingAbilityModifier: 2,",
      "targetCurrentHp: 4,",
      "expectedResolvedHp: 11,",
    ],
    helperNeedles: cureWoundsSdkHelperNeedles("Bard"),
  },
  {
    candidateUnitId: "cure_wounds",
    className: "Cleric",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Bard, Cleric, Druid, Paladin, and Ranger Cure Wounds resolve from level-1 prepared spell-list choices as Magic Action Hit Point restoration",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:1805-1839",
      ".references/srd-5.2.1/classes.md:2181-2201",
      ".references/srd-5.2.1/classes.md:160-166",
      ".references/srd-5.2.1/spells.md:83-89",
      ".references/srd-5.2.1/spells.md:161-167",
      ".references/srd-5.2.1/spells.md:177-187",
      ".references/srd-5.2.1/spells.md:1592-1603",
      ".references/srd-5.2.1/rules-glossary.md:271-273",
      ".references/srd-5.2.1/rules-glossary.md:891",
      ".references/srd-5.2.1/rules-glossary.md:1191-1193",
      ".references/srd-5.2.1/rules-glossary.md:1054-1056",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:cleric_spell_list_cure_wounds",
    tracerNeedles: [
      "const clericBuild = finalizedLevelOneClericCureWoundsBuild();",
      'sourceUnitId: "class_cleric"',
      'spellcastingAbility: "wis"',
      "preparedSpells: expect.arrayContaining([cureWoundsSpellId])",
      "build: clericBuild,",
      "casterId: cureWoundsClericId,",
      "targetId: cureWoundsTargetId,",
      "expectedSpellcastingAbilityModifier: 2,",
      "targetCurrentHp: 4,",
      "expectedResolvedHp: 11,",
    ],
    helperNeedles: cureWoundsSdkHelperNeedles("Cleric"),
  },
  {
    candidateUnitId: "cure_wounds",
    className: "Druid",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Bard, Cleric, Druid, Paladin, and Ranger Cure Wounds resolve from level-1 prepared spell-list choices as Magic Action Hit Point restoration",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:3075-3109",
      ".references/srd-5.2.1/classes.md:3070-3511",
      ".references/srd-5.2.1/classes.md:3713-3720",
      ".references/srd-5.2.1/spells.md:83-89",
      ".references/srd-5.2.1/spells.md:161-167",
      ".references/srd-5.2.1/spells.md:177-187",
      ".references/srd-5.2.1/spells.md:1592-1603",
      ".references/srd-5.2.1/rules-glossary.md:271-273",
      ".references/srd-5.2.1/rules-glossary.md:891",
      ".references/srd-5.2.1/rules-glossary.md:1191-1193",
      ".references/srd-5.2.1/rules-glossary.md:1054-1056",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:druid_spell_list_cure_wounds",
    tracerNeedles: [
      "const druidBuild = finalizedLevelOneDruidCureWoundsBuild();",
      'sourceUnitId: "class_druid"',
      'spellcastingAbility: "wis"',
      "preparedSpells: expect.arrayContaining([cureWoundsSpellId])",
      "build: druidBuild,",
      "casterId: cureWoundsDruidId,",
      "targetId: cureWoundsTargetId,",
      "expectedSpellcastingAbilityModifier: 2,",
      "targetCurrentHp: 8,",
      "expectedResolvedHp: 12,",
    ],
    helperNeedles: cureWoundsSdkHelperNeedles("Druid"),
  },
  {
    candidateUnitId: "cure_wounds",
    className: "Paladin",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Bard, Cleric, Druid, Paladin, and Ranger Cure Wounds resolve from level-1 prepared spell-list choices as Magic Action Hit Point restoration",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:5350-5617",
      ".references/srd-5.2.1/classes.md:5627-5643",
      ".references/srd-5.2.1/classes.md:5728-5805",
      ".references/srd-5.2.1/spells.md:83-89",
      ".references/srd-5.2.1/spells.md:161-167",
      ".references/srd-5.2.1/spells.md:177-187",
      ".references/srd-5.2.1/spells.md:1592-1603",
      ".references/srd-5.2.1/rules-glossary.md:271-273",
      ".references/srd-5.2.1/rules-glossary.md:891",
      ".references/srd-5.2.1/rules-glossary.md:1191-1193",
      ".references/srd-5.2.1/rules-glossary.md:1054-1056",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:paladin_spell_list_cure_wounds",
    tracerNeedles: [
      "const paladinBuild = finalizedLevelOnePaladinCureWoundsBuild();",
      'sourceUnitId: "class_paladin"',
      'spellcastingAbility: "cha"',
      "preparedSpells: expect.arrayContaining([cureWoundsSpellId])",
      "build: paladinBuild,",
      "casterId: cureWoundsPaladinId,",
      "targetId: cureWoundsTargetId,",
      "expectedSpellcastingAbilityModifier: 2,",
      "targetCurrentHp: 4,",
      "expectedResolvedHp: 11,",
    ],
    helperNeedles: cureWoundsSdkHelperNeedles("Paladin"),
  },
  {
    candidateUnitId: "cure_wounds",
    className: "Ranger",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Bard, Cleric, Druid, Paladin, and Ranger Cure Wounds resolve from level-1 prepared spell-list choices as Magic Action Hit Point restoration",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:6127-6394",
      ".references/srd-5.2.1/classes.md:6396-6412",
      ".references/srd-5.2.1/classes.md:6497-6574",
      ".references/srd-5.2.1/spells.md:83-89",
      ".references/srd-5.2.1/spells.md:161-167",
      ".references/srd-5.2.1/spells.md:177-187",
      ".references/srd-5.2.1/spells.md:1592-1603",
      ".references/srd-5.2.1/rules-glossary.md:271-273",
      ".references/srd-5.2.1/rules-glossary.md:891",
      ".references/srd-5.2.1/rules-glossary.md:1191-1193",
      ".references/srd-5.2.1/rules-glossary.md:1054-1056",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:ranger_spell_list_cure_wounds",
    tracerNeedles: [
      "const rangerBuild = finalizedLevelOneRangerCureWoundsBuild();",
      'sourceUnitId: "class_ranger"',
      'spellcastingAbility: "wis"',
      "preparedSpells: expect.arrayContaining([cureWoundsSpellId])",
      "build: rangerBuild,",
      "casterId: cureWoundsRangerId,",
      "targetId: cureWoundsTargetId,",
      "expectedSpellcastingAbilityModifier: 1,",
      "targetCurrentHp: 4,",
      "expectedResolvedHp: 10,",
    ],
    helperNeedles: cureWoundsSdkHelperNeedles("Ranger"),
  },
  {
    candidateUnitId: "healing_word",
    className: "Bard",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Bard, Cleric, and Druid Healing Word resolve from level-1 sheets as Bonus Action Hit Point restoration",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:874-884",
      ".references/srd-5.2.1/classes.md:174",
      ".references/srd-5.2.1/spells.md:3098-3109",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:bard_spell_list_healing_word",
    tracerNeedles: [
      "const bardBuild = finalizedLevelOneBardHealingWordBuild();",
      'sourceUnitId: "class_bard"',
      'spellcastingAbility: "cha"',
      "preparedSpells: expect.arrayContaining([healingWordSpellId])",
      "build: bardBuild,",
      "casterId: healingWordBardId,",
    ],
    helperNeedles: healingWordSdkHelperNeedles(),
  },
  {
    candidateUnitId: "healing_word",
    className: "Cleric",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Bard, Cleric, and Druid Healing Word resolve from level-1 sheets as Bonus Action Hit Point restoration",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:2191-2201",
      ".references/srd-5.2.1/classes.md:2402",
      ".references/srd-5.2.1/spells.md:3098-3109",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:cleric_spell_list_healing_word",
    tracerNeedles: [
      "const clericBuild = finalizedLevelOneClericHealingWordBuild();",
      'sourceUnitId: "class_cleric"',
      'spellcastingAbility: "wis"',
      "preparedSpells: expect.arrayContaining([healingWordSpellId])",
      "build: clericBuild,",
      "casterId: healingWordClericId,",
    ],
    helperNeedles: healingWordSdkHelperNeedles(),
  },
  {
    candidateUnitId: "healing_word",
    className: "Druid",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Bard, Cleric, and Druid Healing Word resolve from level-1 sheets as Bonus Action Hit Point restoration",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rawSources: [
      ".references/srd-5.2.1/classes.md:3501-3511",
      ".references/srd-5.2.1/classes.md:214",
      ".references/srd-5.2.1/spells.md:3098-3109",
    ],
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:druid_spell_list_healing_word",
    tracerNeedles: [
      "const druidBuild = finalizedLevelOneDruidHealingWordBuild();",
      'sourceUnitId: "class_druid"',
      'spellcastingAbility: "wis"',
      "preparedSpells: expect.arrayContaining([healingWordSpellId])",
      "build: druidBuild,",
      "casterId: healingWordDruidId,",
    ],
    helperNeedles: healingWordSdkHelperNeedles(),
  },
  {
    candidateUnitId: "ray_of_frost",
    className: "Sorcerer",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Ray of Frost cantrips resolve from level-1 sheets as ranged spell attacks with Cold damage and Speed reduction",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:sorcerer_spell_list_ray_of_frost",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererRayOfFrostBuild();",
      'sourceUnitId: "class_sorcerer"',
      "cantrips: expect.arrayContaining([rayOfFrostSpellId])",
      "build: sorcererBuild,",
      "casterId: rayOfFrostSorcererId,",
      "expectedSpellAttackBonus: 4,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererRayOfFrostBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-ray-of-frost"',
          'expectedBuildLabel: "Sorcerer Ray of Frost"',
          "rayOfFrostSpellId,",
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneRayOfFrost",
        needles: [
          "cantripCastActionSpellAct(",
          "rayOfFrostSpellId",
          "spellTargetFill(",
          "attackRollFill(attackRoll, { total: 14, naturalD20: 10 })",
          'attackKind: "ranged_spell_attack"',
          'targeting: { kind: "singleCombatant" }',
          'damage: { expr: { dice: 1, dieSize: 8 }, damageType: "cold" }',
          "rangeFeet: 60",
          "damageRollFillWithGroups(damage, [[4]])",
          "hp: Hp(9)",
          'kind: "speedModifier"',
          "sourceProcedureRef: act.subject.procedureRef",
          "deltaFeet: movementDeltaFeet(-10)",
          'kind: "startOfTurn"',
          "snapshotCombatant(resolved.state, monsterId).movement",
          "speedFeet: movementFeet(20)",
          "remainingFeet: movementFeet(20)",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }',
          "endTurn({ state: resolved.state, actorId: input.casterId })",
          "snapshotCombatant(afterCasterTurn.state, monsterId).movement",
          "endTurn({ state: afterCasterTurn.state, actorId: monsterId })",
          "activeEffects",
          "snapshotCombatant(afterSkeletonTurn.state, monsterId).movement",
          "speedFeet: movementFeet(30)",
          "remainingFeet: movementFeet(30)",
        ],
      },
    ],
  },
  {
    candidateUnitId: "ray_of_frost",
    className: "Wizard",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Ray of Frost cantrips resolve from level-1 sheets as ranged spell attacks with Cold damage and Speed reduction",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:wizard_spell_list_ray_of_frost",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardRayOfFrostBuild();",
      'sourceUnitId: "class_wizard"',
      "cantrips: expect.arrayContaining([rayOfFrostSpellId])",
      "build: wizardBuild,",
      "casterId: rayOfFrostWizardId,",
      "expectedSpellAttackBonus: 5,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWizardRayOfFrostBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWizardBuild({",
          'draftIdText: "draft:l1-sdk-wizard-ray-of-frost"',
          'expectedBuildLabel: "Wizard Ray of Frost"',
          "rayOfFrostSpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneRayOfFrost",
        needles: [
          "cantripCastActionSpellAct(",
          "rayOfFrostSpellId",
          "spellTargetFill(",
          "attackRollFill(attackRoll, { total: 14, naturalD20: 10 })",
          'attackKind: "ranged_spell_attack"',
          'targeting: { kind: "singleCombatant" }',
          'damage: { expr: { dice: 1, dieSize: 8 }, damageType: "cold" }',
          "rangeFeet: 60",
          "damageRollFillWithGroups(damage, [[4]])",
          "hp: Hp(9)",
          'kind: "speedModifier"',
          "sourceProcedureRef: act.subject.procedureRef",
          "deltaFeet: movementDeltaFeet(-10)",
          'kind: "startOfTurn"',
          "snapshotCombatant(resolved.state, monsterId).movement",
          "speedFeet: movementFeet(20)",
          "remainingFeet: movementFeet(20)",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }',
          "endTurn({ state: resolved.state, actorId: input.casterId })",
          "snapshotCombatant(afterCasterTurn.state, monsterId).movement",
          "endTurn({ state: afterCasterTurn.state, actorId: monsterId })",
          "activeEffects",
          "snapshotCombatant(afterSkeletonTurn.state, monsterId).movement",
          "speedFeet: movementFeet(30)",
          "remainingFeet: movementFeet(30)",
        ],
      },
    ],
  },
  {
    candidateUnitId: "shocking_grasp",
    className: "Sorcerer",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Shocking Grasp cantrips resolve from level-1 sheets as melee spell attacks with Lightning damage and Opportunity Attack denial",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:sorcerer_spell_list_shocking_grasp",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererShockingGraspBuild();",
      'sourceUnitId: "class_sorcerer"',
      "cantrips: expect.arrayContaining([shockingGraspSpellId])",
      "build: sorcererBuild,",
      "casterId: shockingGraspSorcererId,",
      "expectedSpellAttackBonus: 4,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererShockingGraspBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-shocking-grasp"',
          'expectedBuildLabel: "Sorcerer Shocking Grasp"',
          "shockingGraspSpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneShockingGrasp",
        needles: [
          "cantripCastActionSpellAct(",
          "shockingGraspSpellId",
          "spellTargetFill(",
          "attackRollFill(attackRoll, { total: 14, naturalD20: 10 })",
          'attackKind: "melee_spell_attack"',
          'targeting: { kind: "singleCombatant" }',
          'damage: { expr: { dice: 1, dieSize: 8 }, damageType: "lightning" }',
          "rangeFeet: 5",
          "damageRollFillWithGroups(damage, [[4]])",
          "hp: Hp(9)",
          'kind: "opportunityAttackDenied"',
          "sourceProcedureRef: act.subject.procedureRef",
          "sourceCombatantId: input.casterId",
          'expiresAt: { kind: "startOfTurn", combatantId: monsterId }',
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }',
          "endTurn({ state: resolved.state, actorId: input.casterId })",
          "afterInterveningTurnStart.state.combatants.get(monsterId)?.activeEffects",
          "state: afterInterveningTurnStart.state",
          "actorId: secondMonsterId",
          "afterTargetTurnStart.state.combatants.get(monsterId)?.activeEffects",
        ],
      },
    ],
  },
  {
    candidateUnitId: "shocking_grasp",
    className: "Wizard",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Shocking Grasp cantrips resolve from level-1 sheets as melee spell attacks with Lightning damage and Opportunity Attack denial",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:wizard_spell_list_shocking_grasp",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardShockingGraspBuild();",
      'sourceUnitId: "class_wizard"',
      "cantrips: expect.arrayContaining([shockingGraspSpellId])",
      "build: wizardBuild,",
      "casterId: shockingGraspWizardId,",
      "expectedSpellAttackBonus: 5,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWizardShockingGraspBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWizardBuild({",
          'draftIdText: "draft:l1-sdk-wizard-shocking-grasp"',
          'expectedBuildLabel: "Wizard Shocking Grasp"',
          "shockingGraspSpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneShockingGrasp",
        needles: [
          "cantripCastActionSpellAct(",
          "shockingGraspSpellId",
          "spellTargetFill(",
          "attackRollFill(attackRoll, { total: 14, naturalD20: 10 })",
          'attackKind: "melee_spell_attack"',
          'targeting: { kind: "singleCombatant" }',
          'damage: { expr: { dice: 1, dieSize: 8 }, damageType: "lightning" }',
          "rangeFeet: 5",
          "damageRollFillWithGroups(damage, [[4]])",
          "hp: Hp(9)",
          'kind: "opportunityAttackDenied"',
          "sourceProcedureRef: act.subject.procedureRef",
          "sourceCombatantId: input.casterId",
          'expiresAt: { kind: "startOfTurn", combatantId: monsterId }',
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }',
          "endTurn({ state: resolved.state, actorId: input.casterId })",
          "afterInterveningTurnStart.state.combatants.get(monsterId)?.activeEffects",
          "state: afterInterveningTurnStart.state",
          "actorId: secondMonsterId",
          "afterTargetTurnStart.state.combatants.get(monsterId)?.activeEffects",
        ],
      },
    ],
  },
  {
    candidateUnitId: "burning_hands",
    className: "Sorcerer",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer Burning Hands resolves from a level-1 sheet, applies Fire damage, and spends a spell slot",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:sorcerer_spell_list_burning_hands",
    tracerNeedles: ["levelOneSorcererBurningHandsBuild", "burningHandsSpellId"],
  },
  {
    candidateUnitId: "burning_hands",
    className: "Wizard",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Wizard Burning Hands resolves from a level-1 spellbook sheet, applies Fire damage, and spends a spell slot",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:wizard_spell_list_burning_hands",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardBurningHandsBuild();",
      "build: wizardBuild,",
      'sourceUnitId: "class_wizard"',
      "spellbook:",
      "preparedSpells:",
      "burningHandsSpellId",
    ],
    helperNeedles: [
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
    ],
  },
  {
    candidateUnitId: "mage_armor",
    className: "Sorcerer",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Mage Armor resolve from level-1 spell access as an 8-hour base AC effect",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:sorcerer_spell_list_mage_armor",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererMageArmorBuild();",
      'sourceUnitId: "class_sorcerer"',
      "preparedSpells: expect.arrayContaining([mageArmorSpellId])",
      "build: sorcererBuild,",
      "casterId: mageArmorSorcererId,",
      "expectedArmorClass: 16,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererMageArmorBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-mage-armor"',
          "preparedSpells: [mageArmorSpellId, burningHandsSpellId]",
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneMageArmor",
        needles: [
          "spellSlotActForProcedure(",
          "mageArmorSpellId",
          '"persistentArmorEffect"',
          '"targetChoice"',
          "choices: expect.arrayContaining([input.casterId])",
          "spellTargetFill(",
          "snapshotCombatant(resolved.state, input.casterId)",
          "armorClass: input.expectedArmorClass",
          'kind: "spellBaseArmorClass"',
          "sourceProcedureRef: act.subject.procedureRef",
          "sourceCombatantId: input.casterId",
          "base: 13",
          'ability: "dex"',
          "durationTicks: mageArmorDurationTicks",
          'earlyEnds: [{ kind: "targetDonsArmor" }]',
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "mage_armor",
    className: "Wizard",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Mage Armor resolve from level-1 spell access as an 8-hour base AC effect",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:wizard_spell_list_mage_armor",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardMageArmorBuild();",
      'sourceUnitId: "class_wizard"',
      "spellbook: expect.arrayContaining([mageArmorSpellId])",
      "preparedSpells: expect.arrayContaining([mageArmorSpellId])",
      "build: wizardBuild,",
      "casterId: mageArmorWizardId,",
      "expectedArmorClass: 15,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWizardMageArmorBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWizardBuild({",
          'draftIdText: "draft:l1-sdk-wizard-mage-armor"',
          "mageArmorSpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneMageArmor",
        needles: [
          "spellSlotActForProcedure(",
          "mageArmorSpellId",
          '"persistentArmorEffect"',
          '"targetChoice"',
          "choices: expect.arrayContaining([input.casterId])",
          "spellTargetFill(",
          "snapshotCombatant(resolved.state, input.casterId)",
          "armorClass: input.expectedArmorClass",
          'kind: "spellBaseArmorClass"',
          "sourceProcedureRef: act.subject.procedureRef",
          "sourceCombatantId: input.casterId",
          "base: 13",
          'ability: "dex"',
          "durationTicks: mageArmorDurationTicks",
          'earlyEnds: [{ kind: "targetDonsArmor" }]',
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "false_life",
    className: "Sorcerer",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard False Life resolve from level-1 spell access as self Temporary Hit Points",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:sorcerer_spell_list_false_life",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererFalseLifeBuild();",
      'sourceUnitId: "class_sorcerer"',
      "preparedSpells: expect.arrayContaining([falseLifeSpellId])",
      "build: sorcererBuild,",
      "casterId: falseLifeSorcererId,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererFalseLifeBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-false-life"',
          "preparedSpells: [falseLifeSpellId, burningHandsSpellId]",
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneFalseLife",
        needles: [
          "spellSlotActForProcedure(",
          "falseLifeSpellId",
          '"scalarBuff"',
          '"rolledDice"',
          'targeting: { kind: "self" }',
          'kind: "temporaryHitPoints"',
          "amount: { expr: { dice: 2, dieSize: 4, flat: 4 } }",
          "damageRollFillWithGroups(temporaryHitPoints, [[4, 3]])",
          "tempHp: 11",
          "expect(caster.activeEffects).toEqual([]);",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "false_life",
    className: "Wizard",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard False Life resolve from level-1 spell access as self Temporary Hit Points",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:wizard_spell_list_false_life",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardFalseLifeBuild();",
      'sourceUnitId: "class_wizard"',
      "spellbook: expect.arrayContaining([falseLifeSpellId])",
      "preparedSpells: expect.arrayContaining([falseLifeSpellId])",
      "build: wizardBuild,",
      "casterId: falseLifeWizardId,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWizardFalseLifeBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWizardBuild({",
          'draftIdText: "draft:l1-sdk-wizard-false-life"',
          "falseLifeSpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneFalseLife",
        needles: [
          "spellSlotActForProcedure(",
          "falseLifeSpellId",
          '"scalarBuff"',
          '"rolledDice"',
          'targeting: { kind: "self" }',
          'kind: "temporaryHitPoints"',
          "amount: { expr: { dice: 2, dieSize: 4, flat: 4 } }",
          "damageRollFillWithGroups(temporaryHitPoints, [[4, 3]])",
          "tempHp: 11",
          "expect(caster.activeEffects).toEqual([]);",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "ray_of_sickness",
    className: "Sorcerer",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Ray of Sickness resolve from level-1 spell access as Poison damage plus a turn-scoped Poisoned rider",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:sorcerer_spell_list_ray_of_sickness",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererRayOfSicknessBuild();",
      'sourceUnitId: "class_sorcerer"',
      "preparedSpells: expect.arrayContaining([rayOfSicknessSpellId])",
      "build: sorcererBuild,",
      "casterId: rayOfSicknessSorcererId,",
      "expectedSpellAttackBonus: 4,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererRayOfSicknessBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-ray-of-sickness"',
          'expectedBuildLabel: "Sorcerer Ray of Sickness"',
          "preparedSpells: [rayOfSicknessSpellId, burningHandsSpellId]",
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneRayOfSickness",
        needles: [
          "spellSlotActForProcedure(",
          "rayOfSicknessSpellId",
          '"spellAttackDamage"',
          'srdStatBlock("stat_block_goblin_warrior")',
          "requiresTableSpatialFact: true",
          "spellTargetFill(",
          "attackBonus: input.expectedSpellAttackBonus",
          'procedure: "spellAttackDamage"',
          'attackKind: "ranged_spell_attack"',
          'targeting: { kind: "singleCombatant" }',
          "rangeFeet: 60",
          'kind: "fixedSpellAttackDamage"',
          "expr: { dice: 2, dieSize: 8 }",
          'damageType: "poison"',
          'condition: "poisoned"',
          'expiresAt: "endOfCasterNextTurn"',
          "damageRollFillWithGroups(damage, [[1, 1]])",
          "expect(poisonedTarget.hp).toBe(Hp(8));",
          'kind: "condition"',
          "sourceProcedureRef: act.subject.procedureRef",
          "sourceCombatantId: input.casterId",
          'end: { kind: "expiry" }',
          "turnStartDamage: null",
          "combatantId: input.casterId",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
          "endTurn({ state: afterGoblinTurn, actorId: input.casterId })",
          ").toBe(false);",
        ],
      },
    ],
  },
  {
    candidateUnitId: "ray_of_sickness",
    className: "Wizard",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Ray of Sickness resolve from level-1 spell access as Poison damage plus a turn-scoped Poisoned rider",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:wizard_spell_list_ray_of_sickness",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardRayOfSicknessBuild();",
      'sourceUnitId: "class_wizard"',
      "spellbook: expect.arrayContaining([rayOfSicknessSpellId])",
      "preparedSpells: expect.arrayContaining([rayOfSicknessSpellId])",
      "build: wizardBuild,",
      "casterId: rayOfSicknessWizardId,",
      "expectedSpellAttackBonus: 5,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWizardRayOfSicknessBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWizardBuild({",
          'draftIdText: "draft:l1-sdk-wizard-ray-of-sickness"',
          'expectedBuildLabel: "Wizard Ray of Sickness"',
          "const rayOfSicknessWizardSpellbook = [",
          "const rayOfSicknessWizardPreparedSpells = [",
          "spellbook: rayOfSicknessWizardSpellbook",
          "preparedSpells: rayOfSicknessWizardPreparedSpells",
        ],
      },
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneRayOfSickness",
        needles: [
          "spellSlotActForProcedure(",
          "rayOfSicknessSpellId",
          '"spellAttackDamage"',
          'srdStatBlock("stat_block_goblin_warrior")',
          "requiresTableSpatialFact: true",
          "spellTargetFill(",
          "attackBonus: input.expectedSpellAttackBonus",
          'procedure: "spellAttackDamage"',
          'attackKind: "ranged_spell_attack"',
          'targeting: { kind: "singleCombatant" }',
          "rangeFeet: 60",
          'kind: "fixedSpellAttackDamage"',
          "expr: { dice: 2, dieSize: 8 }",
          'damageType: "poison"',
          'condition: "poisoned"',
          'expiresAt: "endOfCasterNextTurn"',
          "damageRollFillWithGroups(damage, [[1, 1]])",
          "expect(poisonedTarget.hp).toBe(Hp(8));",
          'kind: "condition"',
          "sourceProcedureRef: act.subject.procedureRef",
          "sourceCombatantId: input.casterId",
          'end: { kind: "expiry" }',
          "turnStartDamage: null",
          "combatantId: input.casterId",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
          "endTurn({ state: afterGoblinTurn, actorId: input.casterId })",
          ").toBe(false);",
        ],
      },
    ],
  },
  {
    candidateUnitId: "thunderwave",
    className: "Sorcerer",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Thunderwave resolve from level-1 spell access as a self-origin Cube Saving Throw with push and boom facts",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:sorcerer_spell_list_thunderwave",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererThunderwaveBuild();",
      'sourceUnitId: "class_sorcerer"',
      "preparedSpells: expect.arrayContaining([thunderwaveSpellId])",
      "build: sorcererBuild,",
      "casterId: thunderwaveSorcererId,",
      "expectedSpellSaveDc: 12,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererThunderwaveBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-thunderwave"',
          'expectedBuildLabel: "Sorcerer Thunderwave"',
          "preparedSpells: [thunderwaveSpellId, burningHandsSpellId]",
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneThunderwave",
        needles: [
          "spellSlotActForProcedure(",
          "thunderwaveSpellId",
          '"saveGatedDamage"',
          '"savingThrowOutcome"',
          "requireThunderwaveSavingThrowHole(",
          'ability: "con"',
          'dc: { kind: "fixed", dc: input.expectedSpellSaveDc }',
          'outcomeTargeting: "area"',
          "thunderwaveSavingThrowOutcomeFill(save, input.casterId",
          "expect(saveFill.value).toEqual({",
          "originAnchorId: input.casterId",
          "affectedTargetIds: [monsterId, secondMonsterId]",
          "objectId: thunderwaveUnsecuredObjectId",
          "audibleRadiusFeet: movementFeet(300)",
          "damageRollFillWithGroups(damage, [[4, 4]])",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(5));",
          "expect(requireCombatant(resolved.state, secondMonsterId).hp).toBe(Hp(9));",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
        ],
      },
      {
        anchor: "function thunderwaveSavingThrowOutcomeFill",
        needles: [
          "area: thunderwaveArea(",
          "outcomes.flatMap(",
          "originAnchorId",
        ],
      },
      {
        anchor: "function requireThunderwaveSavingThrowHole",
        needles: [
          '"outcomeTargeting" in hole',
          'hole.outcomeTargeting !== "area"',
          'hole.ability !== "con"',
          "Expected Thunderwave self-origin Cube Saving Throw hole.",
        ],
      },
      {
        anchor: "function thunderwaveArea",
        needles: [
          'kind: "selfOriginCubePushArea"',
          "creaturePushes:",
          "distanceFeet: movementFeet(10)",
          "battleTablePositionId(",
          "unsecuredObjectPushes:",
          "objectId: thunderwaveUnsecuredObjectId",
          "audibleBoom:",
          "audibleRadiusFeet: movementFeet(300)",
        ],
      },
    ],
  },
  {
    candidateUnitId: "thunderwave",
    className: "Wizard",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Thunderwave resolve from level-1 spell access as a self-origin Cube Saving Throw with push and boom facts",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:wizard_spell_list_thunderwave",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardThunderwaveBuild();",
      'sourceUnitId: "class_wizard"',
      "spellbook: expect.arrayContaining([thunderwaveSpellId])",
      "preparedSpells: expect.arrayContaining([thunderwaveSpellId])",
      "build: wizardBuild,",
      "casterId: thunderwaveWizardId,",
      "expectedSpellSaveDc: 13,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWizardThunderwaveBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWizardBuild({",
          'draftIdText: "draft:l1-sdk-wizard-thunderwave"',
          'expectedBuildLabel: "Wizard Thunderwave"',
          "const thunderwaveWizardSpellbook = [",
          "const thunderwaveWizardPreparedSpells = [",
          "spellbook: thunderwaveWizardSpellbook",
          "preparedSpells: thunderwaveWizardPreparedSpells",
        ],
      },
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneThunderwave",
        needles: [
          "spellSlotActForProcedure(",
          "thunderwaveSpellId",
          '"saveGatedDamage"',
          '"savingThrowOutcome"',
          "requireThunderwaveSavingThrowHole(",
          'ability: "con"',
          'dc: { kind: "fixed", dc: input.expectedSpellSaveDc }',
          'outcomeTargeting: "area"',
          "thunderwaveSavingThrowOutcomeFill(save, input.casterId",
          "expect(saveFill.value).toEqual({",
          "originAnchorId: input.casterId",
          "affectedTargetIds: [monsterId, secondMonsterId]",
          "objectId: thunderwaveUnsecuredObjectId",
          "audibleRadiusFeet: movementFeet(300)",
          "damageRollFillWithGroups(damage, [[4, 4]])",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(5));",
          "expect(requireCombatant(resolved.state, secondMonsterId).hp).toBe(Hp(9));",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
        ],
      },
      {
        anchor: "function thunderwaveSavingThrowOutcomeFill",
        needles: [
          "area: thunderwaveArea(",
          "outcomes.flatMap(",
          "originAnchorId",
        ],
      },
      {
        anchor: "function requireThunderwaveSavingThrowHole",
        needles: [
          '"outcomeTargeting" in hole',
          'hole.outcomeTargeting !== "area"',
          'hole.ability !== "con"',
          "Expected Thunderwave self-origin Cube Saving Throw hole.",
        ],
      },
      {
        anchor: "function thunderwaveArea",
        needles: [
          'kind: "selfOriginCubePushArea"',
          "creaturePushes:",
          "distanceFeet: movementFeet(10)",
          "battleTablePositionId(",
          "unsecuredObjectPushes:",
          "objectId: thunderwaveUnsecuredObjectId",
          "audibleBoom:",
          "audibleRadiusFeet: movementFeet(300)",
        ],
      },
    ],
  },
  {
    candidateUnitId: "chromatic_orb",
    className: "Sorcerer",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Chromatic Orb resolve from level-1 spell access with chosen damage and one duplicate-dice leap",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:sorcerer_spell_list_chromatic_orb",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererChromaticOrbBuild();",
      'sourceUnitId: "class_sorcerer"',
      "preparedSpells: expect.arrayContaining([chromaticOrbSpellId])",
      "build: sorcererBuild,",
      "casterId: chromaticOrbSorcererId,",
      "expectedSpellAttackBonus: 4,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererChromaticOrbBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-chromatic-orb"',
          'expectedBuildLabel: "Sorcerer Chromatic Orb"',
          "preparedSpells: [chromaticOrbSpellId, burningHandsSpellId]",
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneChromaticOrb",
        needles: [
          "spellSlotActForProcedure(",
          "chromaticOrbSpellId",
          '"chainedSpellAttackDamage"',
          '"damageTypeChoice"',
          'choices: ["acid", "cold", "fire", "lightning", "poison", "thunder"]',
          'resource: { tag: "spellSlot", slotLevel: 1 }',
          'targeting: { kind: "singleCombatant" }',
          'attackKind: "ranged_spell_attack"',
          "damage: { expr: { dice: 3, dieSize: 8 } }",
          "rangeFeet: 90",
          "leapRangeFeet: 30",
          'damageTypeChoiceFill(damageType, "poison")',
          "spellTargetFill(",
          "attackRollFill(primaryAttackRoll,",
          "damageRollFillWithGroups(primaryDamage,",
          "[4, 4, 1]",
          "requiresTableSpatialFact: true",
          "choices: expect.arrayContaining([secondMonsterId])",
          "expect(leapTarget.choices).not.toContain(monsterId);",
          "spellLeapTargetFill(",
          "damageRollFillWithGroups(leapDamage, [[2, 2, 2]])",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(13));",
          "expect(requireCombatant(resolved.state, secondMonsterId).hp).toBe(Hp(13));",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
        ],
      },
      {
        anchor: "function spellLeapTargetFill",
        needles: [
          'kind: "spellLeapTargetWithinRange"',
          "previousTargetId",
          "targetId",
          "spellId",
          "rangeFeet: movementFeet(30)",
        ],
      },
    ],
  },
  {
    candidateUnitId: "chromatic_orb",
    className: "Wizard",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Chromatic Orb resolve from level-1 spell access with chosen damage and one duplicate-dice leap",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:wizard_spell_list_chromatic_orb",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardChromaticOrbBuild();",
      'sourceUnitId: "class_wizard"',
      "spellbook: expect.arrayContaining([chromaticOrbSpellId])",
      "preparedSpells: expect.arrayContaining([chromaticOrbSpellId])",
      "build: wizardBuild,",
      "casterId: chromaticOrbWizardId,",
      "expectedSpellAttackBonus: 5,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWizardChromaticOrbBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWizardBuild({",
          'draftIdText: "draft:l1-sdk-wizard-chromatic-orb"',
          'expectedBuildLabel: "Wizard Chromatic Orb"',
          "chromaticOrbSpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneChromaticOrb",
        needles: [
          "spellSlotActForProcedure(",
          "chromaticOrbSpellId",
          '"chainedSpellAttackDamage"',
          '"damageTypeChoice"',
          'choices: ["acid", "cold", "fire", "lightning", "poison", "thunder"]',
          'resource: { tag: "spellSlot", slotLevel: 1 }',
          'targeting: { kind: "singleCombatant" }',
          'attackKind: "ranged_spell_attack"',
          "damage: { expr: { dice: 3, dieSize: 8 } }",
          "rangeFeet: 90",
          "leapRangeFeet: 30",
          'damageTypeChoiceFill(damageType, "poison")',
          "spellTargetFill(",
          "attackRollFill(primaryAttackRoll,",
          "damageRollFillWithGroups(primaryDamage,",
          "[4, 4, 1]",
          "requiresTableSpatialFact: true",
          "choices: expect.arrayContaining([secondMonsterId])",
          "expect(leapTarget.choices).not.toContain(monsterId);",
          "spellLeapTargetFill(",
          "damageRollFillWithGroups(leapDamage, [[2, 2, 2]])",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(13));",
          "expect(requireCombatant(resolved.state, secondMonsterId).hp).toBe(Hp(13));",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
        ],
      },
      {
        anchor: "function spellLeapTargetFill",
        needles: [
          'kind: "spellLeapTargetWithinRange"',
          "previousTargetId",
          "targetId",
          "spellId",
          "rangeFeet: movementFeet(30)",
        ],
      },
    ],
  },
  {
    candidateUnitId: "magic_missile",
    className: "Sorcerer",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Magic Missile resolve from level-1 spell access with split dart allocation",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:sorcerer_spell_list_magic_missile",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererMagicMissileBuild();",
      'sourceUnitId: "class_sorcerer"',
      "preparedSpells: expect.arrayContaining([magicMissileSpellId])",
      "build: sorcererBuild,",
      "casterId: magicMissileSorcererId,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererMagicMissileBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-magic-missile"',
          "preparedSpells: [magicMissileSpellId, burningHandsSpellId]",
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneMagicMissile",
        needles: [
          "spellSlotActForProcedure(",
          '"repeatedDamageAllocation"',
          '"spellTargetAllocation"',
          "allocationCount: 3",
          "requiresTableSpatialFact: true",
          "rangeFeet: 120",
          'damageType: "force"',
          "expr: { dice: 1, dieSize: 4, flat: 1 }",
          "expect(requireCombatant(state, monsterId).hp).toBe(Hp(13));",
          "expect(requireCombatant(state, secondMonsterId).hp).toBe(Hp(13));",
          "spellTargetAllocationFill(",
          "{ targetId: monsterId, count: 2 }",
          "{ targetId: secondMonsterId, count: 1 }",
          "damageRollFillWithGroups(damage,",
          "damageRollFillWithGroups(damage, [[2, 3], [4]])",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(6));",
          "expect(requireCombatant(resolved.state, secondMonsterId).hp).toBe(Hp(8));",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "magic_missile",
    className: "Wizard",
    levelBand: "spell-level-1",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Magic Missile resolve from level-1 spell access with split dart allocation",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-1:spell-unit-pressure:wizard_spell_list_magic_missile",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardMagicMissileBuild();",
      'sourceUnitId: "class_wizard"',
      "spellbook: expect.arrayContaining([magicMissileSpellId])",
      "preparedSpells: expect.arrayContaining([magicMissileSpellId])",
      "build: wizardBuild,",
      "casterId: magicMissileWizardId,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWizardMagicMissileBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWizardBuild({",
          'draftIdText: "draft:l1-sdk-wizard-magic-missile"',
          "magicMissileSpellId",
        ],
      },
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneMagicMissile",
        needles: [
          "spellSlotActForProcedure(",
          '"repeatedDamageAllocation"',
          '"spellTargetAllocation"',
          "allocationCount: 3",
          "requiresTableSpatialFact: true",
          "rangeFeet: 120",
          'damageType: "force"',
          "expr: { dice: 1, dieSize: 4, flat: 1 }",
          "expect(requireCombatant(state, monsterId).hp).toBe(Hp(13));",
          "expect(requireCombatant(state, secondMonsterId).hp).toBe(Hp(13));",
          "spellTargetAllocationFill(",
          "{ targetId: monsterId, count: 2 }",
          "{ targetId: secondMonsterId, count: 1 }",
          "damageRollFillWithGroups(damage,",
          "damageRollFillWithGroups(damage, [[2, 3], [4]])",
          "expect(requireCombatant(resolved.state, monsterId).hp).toBe(Hp(6));",
          "expect(requireCombatant(resolved.state, secondMonsterId).hp).toBe(Hp(8));",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "fire_bolt",
    className: "Sorcerer",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Fire Bolt cantrips resolve from level-1 sheets as ranged spell attacks without spending slots",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:sorcerer_spell_list_fire_bolt",
    tracerNeedles: [
      "const sorcererBuild = finalizedLevelOneSorcererFireBoltBuild();",
      'sourceUnitId: "class_sorcerer"',
      "cantrips: expect.arrayContaining([fireBoltSpellId])",
      "build: sorcererBuild,",
      "casterId: fireBoltSorcererId,",
      "expectedSpellAttackBonus: 4,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneSorcererFireBoltBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneSorcererBuild({",
          'draftIdText: "draft:l1-sdk-sorcerer-fire-bolt"',
          "fireBoltSpellId,",
          'preparedSpells: [burningHandsSpellId, "detect_magic"]',
        ],
      },
      {
        anchor: "function finalizedLevelOneSorcererBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneFireBolt",
        needles: [
          "cantripCastActionSpellAct(",
          '"objectTargetChoice"',
          "attackBonus: input.expectedSpellAttackBonus",
          'targeting: { kind: "singleCreatureOrObject" }',
          'attackKind: "ranged_spell_attack"',
          "rangeFeet: 120",
          "requiresTableSpatialFact: true",
          'objectHitEffect: { kind: "igniteFlammableUnattended" }',
          "expr: { dice: 1, dieSize: 10 }",
          'damageType: "fire"',
          "spellTargetFill(",
          "attackRollFill(",
          "ordinaryAttackDamageFills({",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "fire_bolt",
    className: "Wizard",
    levelBand: "spell-level-0",
    label:
      "level1-sdk-raw-integration: Sorcerer and Wizard Fire Bolt cantrips resolve from level-1 sheets as ranged spell attacks without spending slots",
    path: paths.seedScenarioFiles.level1BattleFeatures,
    rowId:
      "srd521:classes:spell-level-0:spell-unit-pressure:wizard_spell_list_fire_bolt",
    tracerNeedles: [
      "const wizardBuild = finalizedLevelOneWizardFireBoltBuild();",
      'sourceUnitId: "class_wizard"',
      "cantrips: expect.arrayContaining([fireBoltSpellId])",
      "build: wizardBuild,",
      "casterId: fireBoltWizardId,",
      "expectedSpellAttackBonus: 5,",
    ],
    helperNeedles: [
      {
        anchor:
          "function finalizedLevelOneWizardFireBoltBuild(): CharacterBuild",
        needles: [
          "finalizedLevelOneWizardBuild({",
          'draftIdText: "draft:l1-sdk-wizard-fire-bolt"',
          'expectedBuildLabel: "Wizard Fire Bolt"',
          'cantrips: ["light", fireBoltSpellId, "ray_of_frost"]',
        ],
      },
      {
        anchor: "function finalizedLevelOneWizardBuild(input:",
        needles: [
          "const draft = createCharacterDraft({",
          "fillCreationHoles({",
          "const result = finalizeCharacterDraft({ draft: afterPurchase, unitLibrary });",
          "return result.build;",
        ],
      },
      {
        anchor: "function assertLevelOneFireBolt",
        needles: [
          "cantripCastActionSpellAct(",
          '"objectTargetChoice"',
          "attackBonus: input.expectedSpellAttackBonus",
          'targeting: { kind: "singleCreatureOrObject" }',
          'attackKind: "ranged_spell_attack"',
          "rangeFeet: 120",
          "requiresTableSpatialFact: true",
          'objectHitEffect: { kind: "igniteFlammableUnattended" }',
          "expr: { dice: 1, dieSize: 10 }",
          'damageType: "fire"',
          "spellTargetFill(",
          "attackRollFill(",
          "ordinaryAttackDamageFills({",
          '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 0 }',
        ],
      },
    ],
  },
  {
    candidateUnitId: "barbarian_extra_attack",
    className: "Barbarian",
    levelBand: "level-5",
    label: "level5-sdk-tracer-bullets: Barbarian Extra Attack",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId: "srd521:classes:level-5:class-feature-grant:barbarian_extra_attack",
    tracerNeedles: ["barbarianExtraAttackUnitId"],
    helperNeedles: [
      {
        anchor: "function assertLevelFiveExtraAttackHandoff",
        needles: [
          "resolveWeaponAttackMiss({",
          'source: "classFeatureExtraAttack"',
          "unit: expect.objectContaining({ id: input.sourceUnitId })",
        ],
      },
    ],
  },
  {
    candidateUnitId: "barbarian_fast_movement",
    className: "Barbarian",
    levelBand: "level-5",
    label: "level5-sdk-tracer-bullets: Barbarian Fast Movement",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId: "srd521:classes:level-5:class-feature-grant:barbarian_fast_movement",
    tracerNeedles: ["assertLevelFiveFastMovementHandoff();"],
    helperNeedles: [
      {
        anchor: "function assertLevelFiveFastMovementHandoff",
        needles: [
          "PASSIVE_SPEED_BONUS_SUPPORT_PROFILE",
          "const fastMovementDeltaFeet = movementDeltaFeet(10)",
          "deltaFeet: fastMovementDeltaFeet",
          "condition: {",
          'kind: "notWearingArmor"',
          'categories: ["heavy"]',
          'action: "dash"',
          "dashMovementBonusFeet",
        ],
      },
    ],
  },
  {
    candidateUnitId: "fighter_extra_attack",
    className: "Fighter",
    levelBand: "level-5",
    label: "level5-sdk-tracer-bullets: Fighter Extra Attack",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId: "srd521:classes:level-5:class-feature-grant:fighter_extra_attack",
    tracerNeedles: ["fighterExtraAttackUnitId"],
    helperNeedles: [
      {
        anchor: "function assertLevelFiveExtraAttackHandoff",
        needles: [
          "resolveWeaponAttackMiss({",
          'source: "classFeatureExtraAttack"',
          "unit: expect.objectContaining({ id: input.sourceUnitId })",
        ],
      },
    ],
  },
  {
    candidateUnitId: "fighter_tactical_shift",
    className: "Fighter",
    levelBand: "level-5",
    label:
      "level5-sdk-tracer-bullets: rule-legal Fighter 5 carries Tactical Shift through sheet handoff to Second Wind",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId: "srd521:classes:level-5:class-feature-grant:fighter_tactical_shift",
    tracerNeedles: [
      "levelFiveLegalFighterBuild()",
      'battleActUnitPresentation(candidate)?.unitId === "fighter_second_wind"',
      "resolveBattleSubject({",
      'unitFeatureDecisionFill(decision, "use")',
      "expect(movement.movementBudgetFeet).toBe(movementFeet(15))",
    ],
  },
  {
    candidateUnitId: "paladin_extra_attack",
    className: "Paladin",
    levelBand: "level-5",
    label: "level5-sdk-tracer-bullets: Paladin Extra Attack",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId: "srd521:classes:level-5:class-feature-grant:paladin_extra_attack",
    tracerNeedles: ["paladinExtraAttackUnitId"],
    helperNeedles: [
      {
        anchor: "function assertLevelFiveExtraAttackHandoff",
        needles: [
          "resolveWeaponAttackMiss({",
          'source: "classFeatureExtraAttack"',
          "unit: expect.objectContaining({ id: input.sourceUnitId })",
        ],
      },
    ],
  },
  {
    candidateUnitId: "ranger_extra_attack",
    className: "Ranger",
    levelBand: "level-5",
    label: "level5-sdk-tracer-bullets: Ranger Extra Attack",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId: "srd521:classes:level-5:class-feature-grant:ranger_extra_attack",
    tracerNeedles: ["rangerExtraAttackUnitId"],
    helperNeedles: [
      {
        anchor: "function assertLevelFiveExtraAttackHandoff",
        needles: [
          "resolveWeaponAttackMiss({",
          'source: "classFeatureExtraAttack"',
          "unit: expect.objectContaining({ id: input.sourceUnitId })",
        ],
      },
    ],
  },
  {
    candidateUnitId: "monk_extra_attack",
    className: "Monk",
    levelBand: "level-5",
    label: "level5-sdk-tracer-bullets: Extra Attack",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId: "srd521:classes:level-5:class-feature-grant:monk_extra_attack",
    tracerNeedles: ["monkExtraAttackUnitId"],
  },
  {
    candidateUnitId: "monk_stunning_strike",
    className: "Monk",
    levelBand: "level-5",
    label: "level5-sdk-tracer-bullets: Stunning Strike",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId: "srd521:classes:level-5:class-feature-grant:monk_stunning_strike",
    tracerNeedles: [
      'procedure.execution.kind === "stunningStrike"',
      "sourceProcedureRef: stunningStrikeProcedureRef",
    ],
  },
  {
    candidateUnitId: "rogue_cunning_strike",
    className: "Rogue",
    levelBand: "level-5",
    label: "level5-sdk-tracer-bullets: Cunning Strike",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId: "srd521:classes:level-5:class-feature-grant:rogue_cunning_strike",
    tracerNeedles: ["Expected the Cunning Strike Trip option."],
  },
  {
    candidateUnitId: "rogue_uncanny_dodge",
    className: "Rogue",
    levelBand: "level-5",
    label:
      "level5-sdk-tracer-bullets: Rogue Uncanny Dodge projects through sheet handoff and halves visible attack-roll damage",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId: "srd521:classes:level-5:class-feature-grant:rogue_uncanny_dodge",
    tracerNeedles: [
      "rogueUncannyDodgeUnitId",
      "REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE",
      'kind: "reactionRollOrDamageReduction"',
      'modifierKind: "attackDamageReduction"',
    ],
  },
  {
    candidateUnitId: "sorcerer_sorcerous_restoration",
    className: "Sorcerer",
    levelBand: "level-5",
    label: "level5-sdk-tracer-bullets: Sorcerous Restoration",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:level-5:class-feature-grant:sorcerer_sorcerous_restoration",
    tracerNeedles: ["sorcerousRestoration"],
  },
  {
    candidateUnitId: "haste",
    className: "Wizard",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Haste",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:wizard_spell_list_haste",
    tracerNeedles: ["hasteSpellId"],
  },
  {
    candidateUnitId: "haste",
    className: "Sorcerer",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Haste",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:sorcerer_spell_list_haste",
    tracerNeedles: [
      "hasteSpellId",
      "hasteSorcererId",
      "levelFiveSorcererBuild",
      '"class_sorcerer"',
    ],
  },
  {
    candidateUnitId: "protection_from_energy",
    className: "Cleric",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Protection from Energy",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:cleric_spell_list_protection_from_energy",
    tracerNeedles: [
      "protectionFromEnergySpellId",
      "protectionFromEnergyClericId",
      "levelFiveClericBuild",
      '"class_cleric"',
    ],
  },
  {
    candidateUnitId: "protection_from_energy",
    className: "Druid",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Protection from Energy",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:druid_spell_list_protection_from_energy",
    tracerNeedles: [
      "protectionFromEnergySpellId",
      "protectionFromEnergyDruidId",
      "levelFiveDruidBuild",
      "levelFiveDruidWildShapeKnownFormStatBlockIds",
      '"class_druid"',
    ],
  },
  {
    candidateUnitId: "protection_from_energy",
    className: "Sorcerer",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Protection from Energy",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:sorcerer_spell_list_protection_from_energy",
    tracerNeedles: [
      "protectionFromEnergySpellId",
      "protectionFromEnergySorcererId",
      "levelFiveSorcererBuild",
      '"class_sorcerer"',
    ],
  },
  {
    candidateUnitId: "protection_from_energy",
    className: "Wizard",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Protection from Energy",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:wizard_spell_list_protection_from_energy",
    tracerNeedles: ["protectionFromEnergySpellId"],
  },
  {
    candidateUnitId: "sleet_storm",
    className: "Druid",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Sleet Storm projects Druid, Sorcerer, and Wizard access and applies caller-supplied Cylinder hazards",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:druid_spell_list_sleet_storm",
    tracerNeedles: [
      "sleetStormSpellId",
      "sleetStormDruidId",
      "levelFiveDruidBuild",
      "levelFiveDruidWildShapeKnownFormStatBlockIds",
      '"class_druid"',
    ],
  },
  {
    candidateUnitId: "sleet_storm",
    className: "Sorcerer",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Sleet Storm projects Druid, Sorcerer, and Wizard access and applies caller-supplied Cylinder hazards",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:sorcerer_spell_list_sleet_storm",
    tracerNeedles: [
      "sleetStormSpellId",
      "sleetStormSorcererId",
      "levelFiveSorcererBuild",
      '"class_sorcerer"',
    ],
  },
  {
    candidateUnitId: "sleet_storm",
    className: "Wizard",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Sleet Storm projects Druid, Sorcerer, and Wizard access and applies caller-supplied Cylinder hazards",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:wizard_spell_list_sleet_storm",
    tracerNeedles: [
      "sleetStormSpellId",
      "sleetStormWizardId",
      "levelFiveWizardBuild",
      '"class_wizard"',
    ],
  },
  {
    candidateUnitId: "slow",
    className: "Bard",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Slow projects Bard, Sorcerer, and Wizard access and applies failed-save active penalties",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:bard_spell_list_slow",
    tracerNeedles: [
      "slowSpellId",
      "slowBardId",
      "levelFiveBardBuild",
      '"class_bard"',
    ],
  },
  {
    candidateUnitId: "slow",
    className: "Sorcerer",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Slow projects Bard, Sorcerer, and Wizard access and applies failed-save active penalties",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:sorcerer_spell_list_slow",
    tracerNeedles: [
      "slowSpellId",
      "slowSorcererId",
      "levelFiveSorcererBuild",
      '"class_sorcerer"',
    ],
  },
  {
    candidateUnitId: "slow",
    className: "Wizard",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Slow projects Bard, Sorcerer, and Wizard access and applies failed-save active penalties",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:wizard_spell_list_slow",
    tracerNeedles: [
      "slowSpellId",
      "slowWizardId",
      "levelFiveWizardBuild",
      '"class_wizard"',
    ],
  },
  {
    candidateUnitId: "counterspell",
    className: "Sorcerer",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Counterspell",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:sorcerer_spell_list_counterspell",
    tracerNeedles: [
      "counterspellSpellId",
      "counterspellSorcererId",
      "levelFiveSorcererBuild",
      '"class_sorcerer"',
    ],
  },
  {
    candidateUnitId: "counterspell",
    className: "Warlock",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Counterspell",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:warlock_spell_list_counterspell",
    tracerNeedles: [
      "counterspellSpellId",
      "counterspellWarlockId",
      "levelFiveWarlockBuild",
      '"class_warlock"',
    ],
  },
  {
    candidateUnitId: "counterspell",
    className: "Wizard",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Counterspell",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:wizard_spell_list_counterspell",
    tracerNeedles: [
      "counterspellSpellId",
      "counterspellWizardId",
      "levelFiveWizardBuild",
      '"class_wizard"',
    ],
  },
  {
    candidateUnitId: "dispel_magic",
    className: "Bard",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Dispel Magic",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:bard_spell_list_dispel_magic",
    tracerNeedles: [
      "dispelMagicSpellId",
      "dispelMagicBardId",
      "levelFiveBardBuild",
      '"class_bard"',
    ],
  },
  {
    candidateUnitId: "dispel_magic",
    className: "Cleric",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Dispel Magic",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:cleric_spell_list_dispel_magic",
    tracerNeedles: [
      "dispelMagicSpellId",
      "dispelMagicClericId",
      "levelFiveClericBuild",
      '"class_cleric"',
    ],
  },
  {
    candidateUnitId: "dispel_magic",
    className: "Druid",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Dispel Magic",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:druid_spell_list_dispel_magic",
    tracerNeedles: [
      "dispelMagicSpellId",
      "dispelMagicDruidId",
      "levelFiveDruidBuild",
      '"class_druid"',
    ],
  },
  {
    candidateUnitId: "dispel_magic",
    className: "Sorcerer",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Dispel Magic",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:sorcerer_spell_list_dispel_magic",
    tracerNeedles: [
      "dispelMagicSpellId",
      "dispelMagicSorcererId",
      "levelFiveSorcererBuild",
      '"class_sorcerer"',
    ],
  },
  {
    candidateUnitId: "dispel_magic",
    className: "Warlock",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Dispel Magic",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:warlock_spell_list_dispel_magic",
    tracerNeedles: [
      "dispelMagicSpellId",
      "dispelMagicWarlockId",
      "levelFiveWarlockBuild",
      '"class_warlock"',
    ],
  },
  {
    candidateUnitId: "dispel_magic",
    className: "Wizard",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Dispel Magic",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:wizard_spell_list_dispel_magic",
    tracerNeedles: [
      "dispelMagicSpellId",
      "dispelMagicWizardId",
      "levelFiveWizardBuild",
      '"class_wizard"',
    ],
  },
  {
    candidateUnitId: "fireball",
    className: "Sorcerer",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Fireball",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:sorcerer_spell_list_fireball",
    tracerNeedles: [
      "fireballSpellId",
      "fireballSorcererId",
      "levelFiveSorcererBuild",
      '"class_sorcerer"',
    ],
  },
  {
    candidateUnitId: "fireball",
    className: "Wizard",
    levelBand: "spell-level-3",
    label: "level5-sdk-tracer-bullets: Fireball",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:wizard_spell_list_fireball",
    tracerNeedles: [
      "fireballSpellId",
      "fireballWizardId",
      "levelFiveWizardBuild",
      '"class_wizard"',
    ],
  },
  {
    candidateUnitId: "fly",
    className: "Sorcerer",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Fly projects Sorcerer, Warlock, and Wizard access and grants a fixed hovering Fly Speed",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:sorcerer_spell_list_fly",
    tracerNeedles: [
      "flySpellId",
      "flySorcererId",
      "levelFiveSorcererBuild",
      '"class_sorcerer"',
    ],
  },
  {
    candidateUnitId: "fly",
    className: "Warlock",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Fly projects Sorcerer, Warlock, and Wizard access and grants a fixed hovering Fly Speed",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:warlock_spell_list_fly",
    tracerNeedles: [
      "flySpellId",
      "flyWarlockId",
      "levelFiveWarlockBuild",
      '"class_warlock"',
    ],
  },
  {
    candidateUnitId: "fly",
    className: "Wizard",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Fly projects Sorcerer, Warlock, and Wizard access and grants a fixed hovering Fly Speed",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:wizard_spell_list_fly",
    tracerNeedles: [
      "flySpellId",
      "flyWizardId",
      "levelFiveWizardBuild",
      '"class_wizard"',
    ],
  },
  {
    candidateUnitId: "glyph_of_warding",
    className: "Bard",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Glyph of Warding projects Bard, Cleric, and Wizard access while one-hour creation stays outside Magic Action discovery",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:bard_spell_list_glyph_of_warding",
    tracerNeedles: [
      "glyphOfWardingSpellId",
      "glyphOfWardingBardId",
      "levelFiveBardBuild",
      '"class_bard"',
    ],
  },
  {
    candidateUnitId: "glyph_of_warding",
    className: "Cleric",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Glyph of Warding projects Bard, Cleric, and Wizard access while one-hour creation stays outside Magic Action discovery",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:cleric_spell_list_glyph_of_warding",
    tracerNeedles: [
      "glyphOfWardingSpellId",
      "glyphOfWardingClericId",
      "levelFiveClericBuild",
      '"class_cleric"',
    ],
  },
  {
    candidateUnitId: "glyph_of_warding",
    className: "Wizard",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Glyph of Warding projects Bard, Cleric, and Wizard access while one-hour creation stays outside Magic Action discovery",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:wizard_spell_list_glyph_of_warding",
    tracerNeedles: [
      "glyphOfWardingSpellId",
      "glyphOfWardingWizardId",
      "levelFiveWizardBuild",
      '"class_wizard"',
    ],
  },
  {
    candidateUnitId: "hypnotic_pattern",
    className: "Bard",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Hypnotic Pattern projects Bard, Sorcerer, Warlock, and Wizard access and applies failed-save control",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:bard_spell_list_hypnotic_pattern",
    tracerNeedles: [
      "hypnoticPatternSpellId",
      "hypnoticPatternBardId",
      "levelFiveBardBuild",
      '"class_bard"',
    ],
  },
  {
    candidateUnitId: "hypnotic_pattern",
    className: "Sorcerer",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Hypnotic Pattern projects Bard, Sorcerer, Warlock, and Wizard access and applies failed-save control",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:sorcerer_spell_list_hypnotic_pattern",
    tracerNeedles: [
      "hypnoticPatternSpellId",
      "hypnoticPatternSorcererId",
      "levelFiveSorcererBuild",
      '"class_sorcerer"',
    ],
  },
  {
    candidateUnitId: "hypnotic_pattern",
    className: "Warlock",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Hypnotic Pattern projects Bard, Sorcerer, Warlock, and Wizard access and applies failed-save control",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:warlock_spell_list_hypnotic_pattern",
    tracerNeedles: [
      "hypnoticPatternSpellId",
      "hypnoticPatternWarlockId",
      "levelFiveWarlockBuild",
      '"class_warlock"',
    ],
  },
  {
    candidateUnitId: "hypnotic_pattern",
    className: "Wizard",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Hypnotic Pattern projects Bard, Sorcerer, Warlock, and Wizard access and applies failed-save control",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:wizard_spell_list_hypnotic_pattern",
    tracerNeedles: [
      "hypnoticPatternSpellId",
      "hypnoticPatternWizardId",
      "levelFiveWizardBuild",
      '"class_wizard"',
    ],
  },
  {
    candidateUnitId: "lightning_bolt",
    className: "Sorcerer",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Lightning Bolt projects Sorcerer and Wizard access and resolves self-origin Line Lightning damage",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:sorcerer_spell_list_lightning_bolt",
    tracerNeedles: [
      "lightningBoltSpellId",
      "lightningBoltSorcererId",
      "levelFiveSorcererBuild",
      '"class_sorcerer"',
    ],
  },
  {
    candidateUnitId: "lightning_bolt",
    className: "Wizard",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Lightning Bolt projects Sorcerer and Wizard access and resolves self-origin Line Lightning damage",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:wizard_spell_list_lightning_bolt",
    tracerNeedles: [
      "lightningBoltSpellId",
      "lightningBoltWizardId",
      "levelFiveWizardBuild",
      '"class_wizard"',
    ],
  },
  {
    candidateUnitId: "mass_healing_word",
    className: "Bard",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Mass Healing Word projects Bard and Cleric access and restores a visible target list as a Bonus Action",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:bard_spell_list_mass_healing_word",
    tracerNeedles: [
      "massHealingWordSpellId",
      "massHealingWordBardId",
      "levelFiveBardBuild",
      '"class_bard"',
      "bonusActionSpellSlotActForProcedure",
      '"directHitPointRestoration"',
      "spellTargetListFill",
      "damageRollFillWithGroups",
    ],
  },
  {
    candidateUnitId: "mass_healing_word",
    className: "Cleric",
    levelBand: "spell-level-3",
    label:
      "level5-sdk-tracer-bullets: Mass Healing Word projects Bard and Cleric access and restores a visible target list as a Bonus Action",
    path: paths.seedScenarioFiles.level5Tracer,
    rowId:
      "srd521:classes:spell-level-3:spell-unit-pressure:cleric_spell_list_mass_healing_word",
    tracerNeedles: [
      "massHealingWordSpellId",
      "massHealingWordClericId",
      "levelFiveClericBuild",
      '"class_cleric"',
      "bonusActionSpellSlotActForProcedure",
      '"directHitPointRestoration"',
      "spellTargetListFill",
      "damageRollFillWithGroups",
    ],
  },
];

function animalFriendshipSdkHelperNeedles() {
  return [
    {
      anchor:
        "function finalizedLevelOneBardAnimalFriendshipBuild(): CharacterBuild",
      needles: [
        "finalizedLevelOneBardBuild({",
        'draftIdText: "draft:l1-sdk-bard-animal-friendship"',
        'expectedBuildLabel: "Bard Animal Friendship"',
        "animalFriendshipSpellId",
      ],
    },
    {
      anchor:
        "function finalizedLevelOneDruidAnimalFriendshipBuild(): CharacterBuild",
      needles: [
        "finalizedLevelOneDruidBuild({",
        'draftIdText: "draft:l1-sdk-druid-animal-friendship"',
        'expectedBuildLabel: "Druid Animal Friendship"',
        "animalFriendshipSpellId",
      ],
    },
    {
      anchor:
        "function finalizedLevelOneRangerAnimalFriendshipBuild(): CharacterBuild",
      needles: [
        "finalizedLevelOneRangerBuild({",
        'draftIdText: "draft:l1-sdk-ranger-animal-friendship"',
        'expectedBuildLabel: "Ranger Animal Friendship"',
        "animalFriendshipSpellId",
      ],
    },
    {
      anchor: "function assertLevelOneAnimalFriendship",
      needles: [
        'srdStatBlock("stat_block_wolf")',
        'srdStatBlock("stat_block_skeleton")',
        "spellSlotActForProcedure(",
        "animalFriendshipSpellId",
        '"saveGatedCondition"',
        "spellSaveDcForCaster(state, input.casterId)",
        "choices: expect.arrayContaining([animalFriendshipBeastId])",
        "expect(targetList.choices).not.toContain(animalFriendshipNonBeastId);",
        'targetCreatureTypes: ["beast"]',
        'condition: "charmed"',
        "durationTicks: animalFriendshipDurationTicks",
        'escape: { kind: "targetDamagedByCasterOrAlly" }',
        "rangeFeet: movementFeet(30)",
        "animalFriendshipTargetListFill(",
        "savingThrowOutcomeFill(save,",
        "targetId: animalFriendshipBeastId",
        "succeeded: false",
        "withoutRoll: true",
        'hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, beast), "charmed")',
        "expect(snapshotBattle(resolved.state).turn.actionResources).toEqual([]);",
        "spellSlotUsesThisTurn",
        '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
      ],
    },
    {
      anchor: "function animalFriendshipTargetListFill",
      needles: [
        'kind: "spellTargetList"',
        "value: { targetIds: [targetId] }",
        'kind: "spellTarget"',
        "sourceProcedureRef: battleProcedureExecutionRefForHole(hole)",
      ],
    },
  ];
}

function healingWordSdkHelperNeedles() {
  return [
    {
      anchor:
        "function finalizedLevelOneBardHealingWordBuild(): CharacterBuild",
      needles: [
        "finalizedLevelOneBardBuild({",
        'draftIdText: "draft:l1-sdk-bard-healing-word"',
        'expectedBuildLabel: "Bard Healing Word"',
        "healingWordSpellId",
      ],
    },
    {
      anchor:
        "function finalizedLevelOneClericHealingWordBuild(): CharacterBuild",
      needles: [
        "finalizedLevelOneClericBuild({",
        'draftIdText: "draft:l1-sdk-cleric-healing-word"',
        'expectedBuildLabel: "Cleric Healing Word"',
        "healingWordSpellId",
      ],
    },
    {
      anchor:
        "function finalizedLevelOneDruidHealingWordBuild(): CharacterBuild",
      needles: [
        "finalizedLevelOneDruidBuild({",
        'draftIdText: "draft:l1-sdk-druid-healing-word"',
        'expectedBuildLabel: "Druid Healing Word"',
        "healingWordSpellId",
      ],
    },
    {
      anchor: "function assertLevelOneHealingWord",
      needles: [
        "healingWordBonusActionSpellSlotAct(session, input.casterId)",
        "requiresTableSpatialFact: true",
        "healing: { expr: { dice: 2, dieSize: 4, flat: 2 } }",
        "rangeFeet: 60",
        'targeting: { kind: "targetList", minTargets: 1, maxTargets: 1 }',
        "damageRollFillWithGroups(healingRoll, [[2, 3]])",
        "expect(requireCombatant(resolved.state, input.targetId).hp).toBe(Hp(10));",
        '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
      ],
    },
    {
      anchor: "function healingWordBonusActionSpellSlotAct",
      needles: [
        'candidate.subject.tag === "bonusActionSpell"',
        "candidate.subject.actorId === actorId",
        'battleActSpellPresentation(candidate)?.invocation.tag === "spellSlot"',
        "battleActSpellPresentation(candidate)?.invocation.spellId",
        "battleActSpellSlotPresentation(candidate)?.invocation.slotLevel === 1",
        "battleActSpellPresentation(candidate)?.invocation.procedure",
      ],
    },
  ];
}

function blessSdkHelperNeedles(className) {
  return [
    blessBuildHelperNeedle(className),
    ...(className === "Paladin" ? [levelOnePaladinBuildHelperNeedle()] : []),
    blessResolutionHelperNeedle(),
    blessActiveEffectHelperNeedle(),
    blessTargetListFillHelperNeedle(),
  ];
}

function blessBuildHelperNeedle(className) {
  const specs = {
    Cleric: {
      anchor: "function finalizedLevelOneClericBlessBuild(): CharacterBuild",
      buildHelper: "finalizedLevelOneClericBuild({",
      draftIdText: "draft:l1-sdk-cleric-bless",
      expectedBuildLabel: "Cleric Bless",
      preparedNeedle: "blessSpellId",
    },
    Paladin: {
      anchor: "function finalizedLevelOnePaladinBlessBuild(): CharacterBuild",
      buildHelper: "finalizedLevelOnePaladinBuild({",
      draftIdText: "draft:l1-sdk-paladin-bless",
      expectedBuildLabel: "Paladin Bless",
      preparedNeedle: "preparedSpells: [blessSpellId, cureWoundsSpellId]",
    },
  };
  const spec = specs[className];
  if (spec === undefined) {
    throw new Error(`Unsupported Bless seed class ${className}.`);
  }
  return {
    anchor: spec.anchor,
    needles: [
      spec.buildHelper,
      `draftIdText: "${spec.draftIdText}"`,
      `expectedBuildLabel: "${spec.expectedBuildLabel}"`,
      spec.preparedNeedle,
    ],
  };
}

function blessResolutionHelperNeedle() {
  return {
    anchor: "function assertLevelOneBless",
    needles: [
      "const act = spellSlotActForProcedure(",
      "const expectedEffectFacts = expectedLevelOneBlessEffectFacts(",
      "maxTargets: 3",
      'procedure: "rollModifier"',
      'actionCost: "magicAction"',
      "rangeFeet: movementFeet(30)",
      "effect: discoveryEffect",
      "blessTargetListFill(",
      "activeEffects",
      "...expectedEffectFacts,",
      "effectRef: expect.any(String)",
      "caster.concentration",
      'effectKind: "spellEffect"',
      "expect(snapshotBattle(resolved.state).turn.actionResources).toEqual([]);",
      "expect(snapshotBattle(resolved.state).turn.bonusActionQuotaAvailable).toBe(",
      '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
    ],
  };
}

function blessActiveEffectHelperNeedle() {
  return {
    anchor: "function expectedLevelOneBlessEffectFacts",
    needles: [
      'kind: "d20RollModifier"',
      "sourceProcedureRef,",
      'on: ["attack_roll", "saving_throw"]',
      'delta: { sign: "+", dice: 1, dieSize: 4 }',
      'skillFilter: { kind: "none" }',
      "expiresAt: {",
      'kind: "concentration"',
      "combatantId: casterId",
    ],
  };
}

function blessTargetListFillHelperNeedle() {
  return {
    anchor: "function blessTargetListFill",
    needles: [
      'kind: "spellTargetList"',
      "value: { targetIds: [targetId] }",
      'kind: "spellTarget"',
      "casterId",
      "targetId",
      "sourceProcedureRef: battleProcedureExecutionRefForHole(hole)",
    ],
  };
}

function shieldOfFaithSdkHelperNeedles(className) {
  return [
    shieldOfFaithBuildHelperNeedle(className),
    ...(className === "Paladin" ? [levelOnePaladinBuildHelperNeedle()] : []),
    shieldOfFaithResolutionHelperNeedle(),
    shieldOfFaithActiveEffectHelperNeedle(),
    shieldOfFaithBonusActionSpellSlotActHelperNeedle(),
  ];
}

function shieldOfFaithBuildHelperNeedle(className) {
  const specs = {
    Cleric: {
      anchor:
        "function finalizedLevelOneClericShieldOfFaithBuild(): CharacterBuild",
      buildHelper: "finalizedLevelOneClericBuild({",
      draftIdText: "draft:l1-sdk-cleric-shield-of-faith",
      expectedBuildLabel: "Cleric Shield of Faith",
      preparedNeedle: "shieldOfFaithSpellId",
    },
    Paladin: {
      anchor:
        "function finalizedLevelOnePaladinShieldOfFaithBuild(): CharacterBuild",
      buildHelper: "finalizedLevelOnePaladinBuild({",
      draftIdText: "draft:l1-sdk-paladin-shield-of-faith",
      expectedBuildLabel: "Paladin Shield of Faith",
      preparedNeedle: "shieldOfFaithSpellId",
    },
  };
  const spec = specs[className];
  if (spec === undefined) {
    throw new Error(`Unsupported Shield of Faith seed class ${className}.`);
  }
  return {
    anchor: spec.anchor,
    needles: [
      spec.buildHelper,
      `draftIdText: "${spec.draftIdText}"`,
      `expectedBuildLabel: "${spec.expectedBuildLabel}"`,
      spec.preparedNeedle,
    ],
  };
}

function shieldOfFaithResolutionHelperNeedle() {
  return {
    anchor: "function assertLevelOneShieldOfFaith",
    needles: [
      "shieldOfFaithBonusActionSpellSlotAct(session, input.casterId)",
      "snapshotCombatant(",
      "const expectedEffectFacts = expectedLevelOneShieldOfFaithEffectFacts(",
      'tag: "bonusActionSpell"',
      "spellId: shieldOfFaithSpellId",
      'procedure: "scalarBuff"',
      "requiresTableSpatialFact: true",
      "choices: expect.arrayContaining([input.casterId, input.targetId])",
      "spellTargetFill(",
      "activeEffects",
      "...expectedEffectFacts,",
      "effectRef: expect.any(String)",
      "initialTargetArmorClass + 2",
      "caster.concentration",
      'effectKind: "spellEffect"',
      "expectedPreservedActionResources",
      "expect(initialActionResources).toEqual(expectedPreservedActionResources)",
      "turn.bonusActionQuotaAvailable).toBe(",
      "spellSlotUsesThisTurn",
      '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
    ],
  };
}

function shieldOfFaithActiveEffectHelperNeedle() {
  return {
    anchor: "function expectedLevelOneShieldOfFaithEffectFacts",
    needles: [
      'kind: "spellArmorClassBonus"',
      "sourceProcedureRef,",
      "bonus: 2",
      "negatesRepeatedDamageAllocation: false",
      "expiresAt: {",
      'kind: "concentration"',
      "combatantId: casterId",
    ],
  };
}

function shieldOfFaithBonusActionSpellSlotActHelperNeedle() {
  return {
    anchor: "function shieldOfFaithBonusActionSpellSlotAct",
    needles: [
      "discoverBattleActs(session).find(",
      "CastBonusActionSpellAct",
      "actorId",
      "shieldOfFaithSpellId",
      '"scalarBuff"',
      "Expected Shield of Faith Bonus Action spell-slot act.",
    ],
  };
}

function shieldOfFaithSdkEvidenceNeedles() {
  return [
    {
      path: paths.seedEvidenceFiles.surfaceUnitCatalog,
      testTitle:
        "keeps Shield of Faith's creature target and Armor Class bonus explicit",
      needles: [
        "shieldOfFaithInput",
        'id: "shield_of_faith"',
        'targetKinds: ["creature"]',
        'kind: "modify_ac"',
      ],
    },
    {
      path: paths.seedEvidenceFiles.scalarBuffAdmission,
      testTitle:
        "scalar buff admission rejects explicit non-creature target selections",
      needles: [
        "shieldOfFaithWithObjectTarget()",
        "inspectRegisteredSpellMechanicsForTest(spell).tag",
        'toBe("rejected")',
      ],
    },
  ];
}

const seededSdkScenarioRecords = seededSdkScenarioRows.map((row) => ({
  rowId: row.rowId,
  rowKey: seedScenarioRowKey(row),
  levelBand: row.levelBand,
  className: row.className,
  candidateUnitId: row.candidateUnitId,
  tracerNeedles: row.tracerNeedles,
  helperNeedles: row.helperNeedles ?? [],
  evidenceNeedles: (row.evidenceNeedles ?? []).map((evidence) => ({
    path: toRepoPath(root, evidence.path),
    testTitle: evidence.testTitle,
    needles: evidence.needles,
  })),
  existingSdkScenario: {
    label: row.label,
    path: toRepoPath(root, row.path),
    ...(row.rawSources === undefined ? {} : { rawSources: row.rawSources }),
  },
}));
const seededSdkScenarioByRowId = new Map(
  seededSdkScenarioRecords.map((row) => [row.rowId, row.existingSdkScenario]),
);

function countValues(values) {
  return Object.fromEntries(
    Array.from(
      values.reduce((counts, value) => {
        counts.set(value, (counts.get(value) ?? 0) + 1);
        return counts;
      }, new Map()),
    ).sort(([left], [right]) => String(left).localeCompare(String(right))),
  );
}

function md(value) {
  return String(value).replace(/\|/g, "\\|").replace(/\n/g, "<br>");
}

function uniqueSorted(values) {
  return Array.from(new Set(values)).sort();
}

function readJsonl(filePath) {
  const text = fs.readFileSync(filePath, "utf8").trim();
  if (text === "") return [];
  return text.split("\n").map((line) => JSON.parse(line));
}

function indexUnitClaims(records) {
  const claimsByUnitId = new Map();
  for (const record of records) {
    if (claimsByUnitId.has(record.unitId)) {
      throw new Error(`Duplicate unit claim for ${record.unitId}`);
    }
    claimsByUnitId.set(record.unitId, record.claim);
  }
  return claimsByUnitId;
}

function indexUnitEvidence(records) {
  return records.reduce((evidenceByUnitId, record) => {
    const entries = evidenceByUnitId.get(record.unitId) ?? [];
    entries.push(record.evidence);
    evidenceByUnitId.set(record.unitId, entries);
    return evidenceByUnitId;
  }, new Map());
}

function evidenceRowsByRowId(filePath) {
  return new Map(Object.entries(readJson(filePath).rows ?? {}));
}

function cureWoundsSdkHelperNeedles(className) {
  return [
    cureWoundsBuildHelperNeedle(className),
    ...(className === "Paladin" ? [levelOnePaladinBuildHelperNeedle()] : []),
    ...(className === "Ranger" ? [levelOneRangerBuildHelperNeedle()] : []),
    cureWoundsResolutionHelperNeedle(),
  ];
}

function cureWoundsBuildHelperNeedle(className) {
  const specs = {
    Bard: {
      anchor: "function finalizedLevelOneBardCureWoundsBuild(): CharacterBuild",
      buildHelper: "finalizedLevelOneBardBuild({",
      draftIdText: "draft:l1-sdk-bard-cure-wounds",
      expectedBuildLabel: "Bard Cure Wounds",
      preparedNeedle: "cureWoundsSpellId",
    },
    Cleric: {
      anchor:
        "function finalizedLevelOneClericCureWoundsBuild(): CharacterBuild",
      buildHelper: "finalizedLevelOneClericBuild({",
      draftIdText: "draft:l1-sdk-cleric-cure-wounds",
      expectedBuildLabel: "Cleric Cure Wounds",
      preparedNeedle: "cureWoundsSpellId",
    },
    Druid: {
      anchor:
        "function finalizedLevelOneDruidCureWoundsBuild(): CharacterBuild",
      buildHelper: "finalizedLevelOneDruidBuild({",
      draftIdText: "draft:l1-sdk-druid-cure-wounds",
      expectedBuildLabel: "Druid Cure Wounds",
      preparedNeedle: "cureWoundsSpellId",
    },
    Paladin: {
      anchor:
        "function finalizedLevelOnePaladinCureWoundsBuild(): CharacterBuild",
      buildHelper: "finalizedLevelOnePaladinBuild({",
      draftIdText: "draft:l1-sdk-paladin-cure-wounds",
      expectedBuildLabel: "Paladin Cure Wounds",
      preparedNeedle: "preparedSpells: [cureWoundsSpellId,",
    },
    Ranger: {
      anchor:
        "function finalizedLevelOneRangerCureWoundsBuild(): CharacterBuild",
      buildHelper: "finalizedLevelOneRangerBuild({",
      draftIdText: "draft:l1-sdk-ranger-cure-wounds",
      expectedBuildLabel: "Ranger Cure Wounds",
      preparedNeedle: "preparedSpells: [cureWoundsSpellId,",
    },
  };
  const spec = specs[className];
  if (spec === undefined) {
    throw new Error(`Unsupported Cure Wounds seed class ${className}.`);
  }
  return {
    anchor: spec.anchor,
    needles: [
      spec.buildHelper,
      `draftIdText: "${spec.draftIdText}"`,
      `expectedBuildLabel: "${spec.expectedBuildLabel}"`,
      spec.preparedNeedle,
    ],
  };
}

function cureWoundsResolutionHelperNeedle() {
  return {
    anchor: "function assertLevelOneCureWounds",
    needles: [
      "spellSlotActForProcedure(",
      "cureWoundsSpellId",
      '"directHitPointRestoration"',
      'tag: "actionSpell"',
      "requiresTableSpatialFact: true",
      "expectedSpellcastingAbilityModifier",
      'actionCost: "magicAction"',
      "flat: input.expectedSpellcastingAbilityModifier",
      "rangeFeet: 5",
      "targetCurrentHp",
      "expectedResolvedHp",
      "damageRollFillWithGroups(healingRoll,",
      "expect(requireCombatant(resolved.state, input.targetId).hp).toBe(",
      "Hp(input.expectedResolvedHp)",
      "expect(snapshotBattle(resolved.state).turn.actionResources).toEqual([]);",
      "expect(snapshotBattle(resolved.state).turn.bonusActionQuotaAvailable).toBe(",
      '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
    ],
  };
}

function rangerFavoredEnemyHuntersMarkSdkTracerNeedles() {
  return [
    "const rangerBuild = finalizedLevelOneRangerHuntersMarkBuild();",
    'sourceUnitId: "class_ranger"',
    'spellcastingAbility: "wis"',
    '"cure_wounds"',
    '"ensnaring_strike"',
    "expect(rangerSpellcasting?.preparedSpells).not.toContain(",
    "huntersMarkSpellId",
    "slots: [{ spellLevel: 1, count: 2 }]",
    "assertLevelOneHuntersMark({",
    "casterId: huntersMarkRangerId",
  ];
}

function rangerSpellListHuntersMarkSdkTracerNeedles() {
  return [
    "const rangerBuild = finalizedLevelOneRangerHuntersMarkBuild();",
    'sourceUnitId: "class_ranger"',
    'spellcastingAbility: "wis"',
    'preparedSpells: expect.arrayContaining(["cure_wounds", "ensnaring_strike"])',
    "expect(rangerSpellcasting?.preparedSpells).not.toContain(",
    "huntersMarkSpellId",
    "slots: [{ spellLevel: 1, count: 2 }]",
    "assertLevelOneHuntersMarkSpellSlot({",
    "casterId: huntersMarkSpellSlotRangerId",
  ];
}

function rangerFavoredEnemyHuntersMarkSdkHelperNeedles() {
  return [
    {
      anchor:
        "function finalizedLevelOneRangerHuntersMarkBuild(): CharacterBuild",
      needles: [
        "finalizedLevelOneRangerBuild({",
        'draftIdText: "draft:l1-sdk-ranger-hunters-mark"',
        'expectedBuildLabel: "Ranger Hunter\'s Mark"',
        'preparedSpells: ["cure_wounds", "ensnaring_strike"]',
      ],
    },
    levelOneRangerBuildHelperNeedle(),
    {
      anchor: "function assertLevelOneHuntersMark",
      needles: [
        "const act = huntersMarkFavoredEnemyBonusActionSpellAct(",
        "usesRemaining: 2",
        'tag: "spellAccessFreeCast"',
        "requiresTableSpatialFact: true",
        "spellSlotUsesThisTurn).toEqual([])",
        "usesRemaining: 1",
        "expectLevelOneHuntersMarkActiveEffect({",
        "Battle handoff while active battle effects or Concentration are present is blocked",
        "breakBattleConcentration(",
        "settleCharacterSheetFromBattle({",
        "characterSheetSpellSlots(settled)",
        'sourceUnitId: authoredUnitId("ranger_favored_enemy")',
        "characterSheetResources(settled, unitLibrary)",
        "startLongRest({",
        'timing: { tag: "noPriorLongRest" }',
        "finishLongRest({",
        "restedTicks: longRest.requiredRestTicks",
        "completeLongRest({ completion: longRestCompletion, unitLibrary })",
        "characterSheetResources(rested, unitLibrary)",
      ],
    },
    rangerHuntersMarkActiveEffectHelperNeedle(),
    {
      anchor: "function huntersMarkFavoredEnemyBonusActionSpellAct",
      needles: [
        'candidate.subject.tag === "bonusActionSpell"',
        'invocation?.tag === "spellAccessFreeCast"',
        "invocation.spellId === huntersMarkSpellId",
        "rangerFavoredEnemyUnitId",
        'invocation.procedure === "markedDamageRider"',
      ],
    },
  ];
}

function rangerSpellListHuntersMarkSdkHelperNeedles() {
  return [
    {
      anchor:
        "function finalizedLevelOneRangerHuntersMarkBuild(): CharacterBuild",
      needles: [
        "finalizedLevelOneRangerBuild({",
        'draftIdText: "draft:l1-sdk-ranger-hunters-mark"',
        'expectedBuildLabel: "Ranger Hunter\'s Mark"',
        'preparedSpells: ["cure_wounds", "ensnaring_strike"]',
      ],
    },
    levelOneRangerBuildHelperNeedle(),
    {
      anchor: "function assertLevelOneHuntersMarkSpellSlot",
      needles: [
        'tag: "spellAccessFreeCast"',
        "expended: resourceCount(2)",
        "huntersMarkSpellSlotBonusActionSpellAct(session, input.casterId)",
        "usesRemaining: 0",
        'tag: "spellSlot"',
        "slotLevel: 1",
        "requiresTableSpatialFact: true",
        "spellSlotUsesThisTurn).toEqual([",
        '{ kind: "committed", combatantId: input.casterId }',
        '{ slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 }',
        "expectLevelOneHuntersMarkActiveEffect({",
        "characterSheetSpellSlots(settled)",
        'sourceUnitId: authoredUnitId("ranger_favored_enemy")',
      ],
    },
    rangerHuntersMarkActiveEffectHelperNeedle(),
    {
      anchor: "function huntersMarkSpellSlotBonusActionSpellAct",
      needles: [
        'candidate.subject.tag === "bonusActionSpell"',
        'battleActSpellPresentation(candidate)?.invocation.tag === "spellSlot"',
        "battleActSpellPresentation(candidate)?.invocation.spellId",
        "battleActSpellSlotPresentation(candidate)?.invocation.slotLevel === 1",
        "battleActSpellPresentation(candidate)?.invocation.procedure",
      ],
    },
  ];
}

function levelOneRangerBuildHelperNeedle() {
  return {
    anchor: "function finalizedLevelOneRangerBuild(input:",
    needles: [
      "createCharacterDraft({",
      "draftId: characterDraftId(input.draftIdText)",
      '"class_ranger"',
      '"class_prepared_spell_choices"',
      "...input.preparedSpells",
      '"ranger_weapon_mastery"',
      '"weapon_longsword"',
      '"weapon_spear"',
      '"background_criminal"',
      '"class_equipment_choice"',
      '"equipment_purchase"',
      '"wielded_one_handed"',
      "input.expectedBuildLabel",
      "return result.build;",
    ],
  };
}

function levelOnePaladinBuildHelperNeedle() {
  return {
    anchor: "function finalizedLevelOnePaladinBuild(input:",
    needles: [
      "createCharacterDraft({",
      "draftId: characterDraftId(input.draftIdText)",
      '"class_paladin"',
      '"class_prepared_spell_choices"',
      "...input.preparedSpells",
      '"paladin_weapon_mastery"',
      '"weapon_longsword"',
      '"weapon_spear"',
      '"background_criminal"',
      '"class_equipment_choice"',
      '"equipment_purchase"',
      '"wielded_one_handed"',
      "input.expectedBuildLabel",
      "return result.build;",
    ],
  };
}

function rangerHuntersMarkActiveEffectHelperNeedle() {
  return {
    anchor: "function expectLevelOneHuntersMarkActiveEffect",
    needles: [
      'kind: "spellMarkedDamageRider"',
      "sourceProcedureRef: input.sourceProcedureRef",
      "sourceCombatantId: input.casterId",
      "targetCombatantId: monsterId",
      'kind: "findingAdvantage"',
      'skills: ["perception", "survival"]',
      'damageType: "force"',
      "durationTicks: huntersMarkDurationTicks",
      'retargetTiming: "sameTurn"',
    ],
  };
}

function writeSdkRawArtifact(filePath, text) {
  if (write) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, text);
    return;
  }
  const actual = fs.existsSync(filePath)
    ? fs.readFileSync(filePath, "utf8")
    : "";
  if (actual !== text) {
    throw new Error(
      `${toRepoPath(root, filePath)} is stale. Run node scripts/sdk-raw-integration-inventory.cjs --write.`,
    );
  }
}

function duplicateValues(values) {
  const counts = values.reduce((acc, value) => {
    acc.set(value, (acc.get(value) ?? 0) + 1);
    return acc;
  }, new Map());
  return Array.from(counts.entries())
    .filter(([, count]) => count > 1)
    .map(([value]) => value)
    .sort();
}

function sourceRef(source) {
  return `${source.path}:${source.lineStart}`;
}

function supportSnapshotLabel(snapshot, valueKey) {
  return snapshot.state === "recorded" ? snapshot[valueKey] : snapshot.state;
}

function hasSupportedRuntimeProfile(row) {
  const unitProfile = row.supportSnapshot.unitProfile;
  if (unitProfile.state !== "recorded") return false;
  const disposition = unitProfile.disposition;
  return (
    disposition === "supported-profile" ||
    disposition === "profile-subset-supported"
  );
}

function battleReadinessStatusIs(row, status) {
  const battleReadiness = row.supportSnapshot.battleReadiness;
  return (
    battleReadiness.state === "recorded" && battleReadiness.status === status
  );
}

function battleReadinessStateIs(row, state) {
  const battleReadiness = row.supportSnapshot.battleReadiness;
  return battleReadiness.state === state;
}

function isLevelFiveClassTableSummaryRow(row) {
  return row.levelBand === "level-5" && row.rowKind === "class-table-summary";
}

const levelFiveProgressionObligationGroups = {
  proficiency: ["SHEET.ABILITY_CHECK.PROFICIENCY_BONUS"],
  handoff: [
    "CHARACTER.BATTLE.HANDOFF.INIT_PROJECTION",
    "CHARACTER.BATTLE.HANDOFF.SETTLEMENT",
    "CHARACTER.BATTLE.HANDOFF.IDENTITY_CONFLICTS",
  ],
  spellcasting: [
    "SHEET.SPELL_SLOTS.TABLE_DERIVATION",
    "SHEET.SPELL_SLOTS_PACT_SLOTS.TRANSITIONS",
    "SHEET.SPELL_ACCESS.CLASS_FEATURE_PREPARED_PROJECTION",
  ],
  invocations: ["CREATION.ELDRITCH_INVOCATION.CHOICE_LIFECYCLE"],
  pactMagic: ["CREATION.SPELL_ACCESS.PACT_MAGIC_PROGRESSION"],
  weaponMastery: [
    "CREATION.WEAPON_MASTERY.CHOICE_FINALIZATION",
    "CREATION.WEAPON_MASTERY.CLASS_LEVEL_ADVANCEMENT",
    "SHEET.WEAPON_MASTERY.RESELECTION",
    "SHEET.WEAPON_MASTERY.CLASS_LEVEL_RESELECTION",
  ],
  featureResources: [
    "CREATION.CLASS_FEATURE_RESOURCE.PROJECTION",
    "SHEET.FEATURE_RESOURCES.TRANSITIONS",
  ],
  spellbook: ["CREATION.WIZARD_SPELLBOOK_LEARNING.CHOICE_FINALIZATION"],
};
const levelFiveClassProgressionGroups = {
  Barbarian: ["weaponMastery", "featureResources"],
  Bard: ["spellcasting", "featureResources"],
  Cleric: ["spellcasting", "featureResources"],
  Druid: ["spellcasting", "featureResources"],
  Fighter: ["weaponMastery", "featureResources"],
  Monk: ["featureResources"],
  Paladin: ["spellcasting", "weaponMastery", "featureResources"],
  Ranger: ["spellcasting", "weaponMastery", "featureResources"],
  Rogue: ["weaponMastery"],
  Sorcerer: ["spellcasting", "featureResources"],
  Warlock: ["invocations", "pactMagic"],
  Wizard: ["spellcasting", "spellbook"],
};

function levelFiveClassTableSummaryRecordedClosureEvidence(
  row,
  disposition,
  progressionObligations,
) {
  if (disposition !== explicitClosureRecordedDisposition) return undefined;
  if (
    !isLevelFiveClassTableSummaryRow(row) ||
    row.supportSnapshot.finalDisposition !== "non-runtime"
  ) {
    throw new Error(
      `Internal invariant failed: ${explicitClosureRecordedDisposition} must be restricted to non-runtime level-5 class-table summary rows.`,
    );
  }
  const groups = levelFiveClassProgressionGroups[row.className];
  if (groups === undefined)
    throw new Error(
      `Missing level-5 progression owner mapping: ${row.className}`,
    );
  const obligationIds = uniqueSorted(
    ["proficiency", "handoff", ...groups].flatMap(
      (group) => levelFiveProgressionObligationGroups[group],
    ),
  );
  for (const id of obligationIds) {
    if (!progressionObligations.has(id))
      throw new Error(`Missing progression obligation: ${id}`);
  }
  return {
    ...levelFiveClassTableSummaryClosure,
    className: row.className,
    rawSources: [sourceRef(row.source)],
    obligationIds,
  };
}

function profileOwnerBoundary(profileId) {
  const matched = ownerProfilePrefixes.find(([prefix]) =>
    profileId.startsWith(prefix),
  );
  return matched?.[1];
}

function ownerPathBoundary(ownerPath) {
  const matched = ownerPathPrefixes.find(([prefix]) =>
    ownerPath.startsWith(prefix),
  );
  return matched?.[1];
}

function rowEvidenceOwnerBoundaries(row, ownerEvidence) {
  return uniqueSorted([
    ...(ownerEvidence.characterCreationRowsByRowId.has(row.rowId)
      ? ["character-creation"]
      : []),
    ...(ownerEvidence.characterSheetRowsByRowId.has(row.rowId)
      ? ["character-sheet"]
      : []),
  ]);
}

function classFeatureOwnerResult(row, ownerEvidence) {
  const claim = ownerEvidence.unitClaimsByUnitId.get(row.candidateUnitId);
  const profileIds = claim?.profileIds ?? [];
  const profileOwnerBoundaries = uniqueSorted(
    profileIds.map(profileOwnerBoundary).filter(Boolean),
  );
  const unclassifiedProfileIds = profileIds.filter(
    (profileId) => profileOwnerBoundary(profileId) === undefined,
  );
  const unitEvidence =
    ownerEvidence.unitEvidenceByUnitId.get(row.candidateUnitId) ?? [];
  const unitEvidenceOwnerPaths = uniqueSorted(
    unitEvidence.map((evidence) => evidence.ownerPath).filter(Boolean),
  );
  const unitEvidenceOwnerBoundaries = uniqueSorted(
    unitEvidenceOwnerPaths.map(ownerPathBoundary).filter(Boolean),
  );
  const rowEvidenceBoundaries = rowEvidenceOwnerBoundaries(row, ownerEvidence);
  const evidenceOwnerBoundaries = unitEvidenceOwnerBoundaries.filter(
    (boundary) => boundary !== "character-battle-runtime",
  );
  const classificationBoundaries = uniqueSorted(
    profileOwnerBoundaries.length > 0
      ? [...profileOwnerBoundaries, ...evidenceOwnerBoundaries]
      : [...rowEvidenceBoundaries, ...evidenceOwnerBoundaries],
  );
  const proposedOwnerBoundary =
    unclassifiedProfileIds.length > 0 || classificationBoundaries.length === 0
      ? "class-feature-owner-review"
      : classificationBoundaries.length === 1
        ? classificationBoundaries[0]
        : "multi-owner-sdk-split";

  return {
    proposedOwnerBoundary,
    ownerBoundaryEvidence: {
      source: "unit-profile-owner-evidence",
      claimTag: claim?.tag,
      profileIds,
      profileOwnerBoundaries,
      unclassifiedProfileIds,
      rowEvidenceOwnerBoundaries: rowEvidenceBoundaries,
      unitEvidenceOwnerBoundaries,
      unitEvidenceOwnerPaths,
      evidenceTags: uniqueSorted(
        unitEvidence.map((evidence) => evidence.tag).filter(Boolean),
      ),
      ...(claim?.selectedIdentityEvidenceDisposition === undefined
        ? {}
        : {
            selectedIdentityEvidenceDisposition:
              claim.selectedIdentityEvidenceDisposition,
          }),
    },
  };
}

function spellEffectOwnerResult(row) {
  const closure = row.supportSnapshot.battleReadinessClosure;
  if (closure?.state !== "recorded") {
    return {
      proposedOwnerBoundary: "spell-effect-owner-review",
      ownerBoundaryEvidence: {
        source: "battle-readiness-closure",
        closureState: closure?.state ?? "missing",
      },
    };
  }
  if (futureSpellClosureKinds.has(closure.kind)) {
    return {
      proposedOwnerBoundary: "future-runtime-owner-before-sdk",
      ownerBoundaryEvidence: {
        source: "battle-readiness-closure",
        closure,
      },
    };
  }
  if (tableOnlySpellClosureKinds.has(closure.kind)) {
    return {
      proposedOwnerBoundary: "table-only-closure",
      ownerBoundaryEvidence: {
        source: "battle-readiness-closure",
        closure,
      },
    };
  }
  if (
    closure.kind ===
    battleReadinessClosureKind.outsideRuntimePresentationExploration
  ) {
    if (
      reviewedPresentationExplorationFutureSpellUnitIds.has(row.candidateUnitId)
    ) {
      return {
        proposedOwnerBoundary: "future-runtime-owner-before-sdk",
        ownerBoundaryEvidence: {
          source: "battle-readiness-closure",
          closure,
        },
      };
    }
    return {
      proposedOwnerBoundary: "spell-effect-owner-review",
      ownerBoundaryEvidence: {
        source: "battle-readiness-closure",
        closure,
      },
    };
  }
  return {
    proposedOwnerBoundary: "spell-effect-owner-review",
    ownerBoundaryEvidence: {
      source: "battle-readiness-closure",
      closure,
    },
  };
}

function unsupportedClassFeatureOwnerResult(row, ownerEvidence) {
  const rowEvidenceBoundaries = rowEvidenceOwnerBoundaries(row, ownerEvidence);
  if (rowEvidenceBoundaries.length > 0) {
    return {
      proposedOwnerBoundary:
        rowEvidenceBoundaries.length === 1
          ? rowEvidenceBoundaries[0]
          : "multi-owner-sdk-split",
      ownerBoundaryEvidence: {
        source: "row-owner-evidence",
        rowEvidenceOwnerBoundaries: rowEvidenceBoundaries,
      },
    };
  }
  const closure = row.supportSnapshot.battleReadinessClosure;
  if (closure?.state !== "recorded") {
    return {
      proposedOwnerBoundary: "class-feature-closure-review",
      ownerBoundaryEvidence: {
        source: "battle-readiness-closure",
        closureState: closure?.state ?? "missing",
      },
    };
  }
  if (characterCreationClosureKinds.has(closure.kind)) {
    return {
      proposedOwnerBoundary: "character-creation",
      ownerBoundaryEvidence: {
        source: "battle-readiness-closure",
        closure,
      },
    };
  }
  if (futureFeatureClosureKinds.has(closure.kind)) {
    return {
      proposedOwnerBoundary: "future-runtime-owner-before-sdk",
      ownerBoundaryEvidence: {
        source: "battle-readiness-closure",
        closure,
      },
    };
  }
  return {
    proposedOwnerBoundary: "class-feature-closure-review",
    ownerBoundaryEvidence: {
      source: "battle-readiness-closure",
      closure,
    },
  };
}

function slug(value) {
  const result = String(value ?? "none")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return result === "" ? "none" : result;
}

function seedScenarioRowKey(row) {
  return `${row.levelBand}:${row.className}:${row.candidateUnitId}`;
}

function seedScenarioTitle(row) {
  return row.label.replace(/^[^:]+:\s*/, "");
}

function levelReportFrontier(report) {
  return report.frontierRows.map((row) => ({
    unitId: row.unitId,
    kind: row.kind,
    status: row.status,
    claimTag: row.claimTag,
    sourceRows: (row.sourceRows ?? []).map((sourceRow) => ({
      battleReadinessStatus: sourceRow.battleReadinessStatus,
      catalogAdmissionState: sourceRow.catalogAdmissionState,
      category: sourceRow.category,
      concept: sourceRow.concept,
      finalDisposition: sourceRow.finalDisposition,
      id: sourceRow.id,
      levelBand: sourceRow.levelBand,
      rowKind: sourceRow.rowKind,
      source: sourceRow.source,
      unitProfileDisposition: sourceRow.unitProfileDisposition,
    })),
    reason: row.reason,
  }));
}

function levelReportSummary(input) {
  const report = readJson(input.path);
  return {
    key: input.key,
    title: input.title,
    sourcePath: toRepoPath(root, input.path),
    levelBands: report.scope.levelBands,
    strictTargetClosure: report.metrics.strictTargetClosure,
    strictRuntimeProfileSupport: report.metrics.strictRuntimeProfileSupport,
    productReadiness: report.metrics.productReadiness,
    summary: report.summary,
    frontierRows: levelReportFrontier(report),
  };
}

function ownerBoundaryForMiningRow(row, ownerEvidence) {
  if (row.rowKind === "class-table-summary") {
    return "build-progression";
  }
  if (buildSheetRowKinds.has(row.rowKind)) return "character-build-to-sheet";
  if (buildBattleRowKinds.has(row.rowKind)) return "character-build-to-battle";
  if (sheetSpellAccessRowKinds.has(row.rowKind)) {
    return "character-sheet-spell-access";
  }
  if (row.supportSnapshot.finalDisposition === "non-runtime") {
    return "non-runtime-closure";
  }
  if (
    battleReadinessStatusIs(row, "battle-runtime-required") ||
    row.supportSnapshot.finalDisposition.endsWith("owner-evidence-required") ||
    row.supportSnapshot.finalDisposition ===
      "catalog-authored-executable-follow-up"
  ) {
    return "future-runtime-owner-before-sdk";
  }
  if (row.rowKind === "class-feature-grant") {
    if (
      hasSupportedRuntimeProfile(row) &&
      (battleReadinessStatusIs(row, "accepted") ||
        battleReadinessStatusIs(row, "partial-battle-runtime") ||
        battleReadinessStateIs(row, "not-applicable"))
    ) {
      return classFeatureOwnerResult(row, ownerEvidence);
    }
    return unsupportedClassFeatureOwnerResult(row, ownerEvidence);
  }
  if (row.rowKind === "spell-unit-pressure") {
    if (battleReadinessStatusIs(row, "accepted-no-battle-effect")) {
      return spellEffectOwnerResult(row);
    }
    return battleReadinessStatusIs(row, "accepted")
      ? "character-battle-to-battle"
      : "spell-access-or-battle";
  }
  if (battleReadinessStatusIs(row, "accepted")) {
    return "character-battle-to-battle";
  }
  return "character-sheet-or-build-closure";
}

function normalizeOwnerBoundaryResult(result) {
  return typeof result === "string"
    ? { proposedOwnerBoundary: result }
    : result;
}

function ownerBoundaryStatus(boundary, disposition) {
  return boundary.endsWith("-review") || disposition === "closure-review-needed"
    ? "unresolved-review"
    : "resolved";
}

function implementationTaskForLevelBand(levelBand) {
  if (
    levelBand === "level-1" ||
    levelBand === "spell-level-0" ||
    levelBand === "spell-level-1"
  ) {
    return "L15-SDK-RAW-03";
  }
  if (levelBand === "level-2") return "L15-SDK-RAW-04";
  if (levelBand === "level-3" || levelBand === "spell-level-2") {
    return "L15-SDK-RAW-05";
  }
  if (levelBand === "level-4") return "L15-SDK-RAW-06";
  if (levelBand === "level-5" || levelBand === "spell-level-3") {
    return "L15-SDK-RAW-07";
  }
  return "L15-SDK-RAW-01";
}

function scenarioLaneForRow(row) {
  if (row.sdkInventoryDisposition === "seed-scenario-present") {
    return "seed-present";
  }
  if (row.sdkInventoryDisposition === "future-owner-before-sdk") {
    return "future-owner-before-sdk";
  }
  if (row.sdkInventoryDisposition === explicitClosureRecordedDisposition) {
    return "explicit-closure";
  }
  if (row.sdkInventoryDisposition === "explicit-closure-needed") {
    return "explicit-closure";
  }
  if (row.sdkInventoryDisposition === "sdk-scenario-or-owner-closure-needed") {
    return "owner-review";
  }
  if (row.sdkInventoryDisposition === "closure-review-needed") {
    if (row.proposedOwnerBoundary === "spell-effect-owner-review") {
      return "spell-effect-owner-review";
    }
    if (row.proposedOwnerBoundary === "class-feature-closure-review") {
      return "feature-owner-review";
    }
    return "sheet-build-closure";
  }
  if (row.sdkInventoryDisposition === "table-only-closure-needed") {
    return "table-only-closure";
  }
  if (row.proposedOwnerBoundary === "character-build-to-sheet") {
    return "build-sheet-sdk";
  }
  if (row.proposedOwnerBoundary === "character-build-to-battle") {
    return "build-battle-sdk";
  }
  if (row.proposedOwnerBoundary === "character-sheet-spell-access") {
    return "sheet-spell-access-sdk";
  }
  if (
    row.proposedOwnerBoundary === "class-feature-owner-review" ||
    row.proposedOwnerBoundary === "class-feature-closure-review"
  ) {
    return "feature-owner-review";
  }
  if (row.proposedOwnerBoundary === "character-creation") {
    return "character-creation-sdk";
  }
  if (row.proposedOwnerBoundary === "character-sheet") {
    return "character-sheet-sdk";
  }
  if (row.proposedOwnerBoundary === "multi-owner-sdk-split") {
    return "multi-owner-feature-sdk";
  }
  if (
    row.proposedOwnerBoundary === "character-battle-to-battle" &&
    row.rowKind === "spell-unit-pressure"
  ) {
    return "battle-spell-sdk";
  }
  if (row.proposedOwnerBoundary === "character-battle-to-battle") {
    return "battle-feature-sdk";
  }
  return "inventory-review";
}

function scenarioGroupParts(row) {
  const taskId = implementationTaskForLevelBand(row.levelBand);
  const lane = scenarioLaneForRow(row);
  if (lane === "seed-present") {
    return [taskId, lane, seedScenarioRowKey(row)];
  }
  if (
    lane === "battle-spell-sdk" ||
    lane === "spell-effect-owner-review" ||
    lane === "table-only-closure" ||
    lane === "future-owner-before-sdk" ||
    lane === "owner-review"
  ) {
    return [taskId, lane, row.candidateUnitId];
  }
  if (lane === "build-sheet-sdk") {
    return [taskId, lane, row.className];
  }
  if (lane === "build-battle-sdk") {
    return [taskId, lane, row.className];
  }
  if (lane === "sheet-spell-access-sdk") {
    return [taskId, lane, row.className, row.rowKind];
  }
  if (
    lane === "feature-owner-review" ||
    lane === "battle-feature-sdk" ||
    lane === "character-creation-sdk" ||
    lane === "character-sheet-sdk" ||
    lane === "multi-owner-feature-sdk" ||
    lane === "sheet-build-closure"
  ) {
    return [taskId, lane, row.candidateUnitId];
  }
  if (lane === "explicit-closure") {
    return [taskId, lane, row.className, row.rowKind, row.candidateUnitId];
  }
  return [taskId, lane, row.proposedOwnerBoundary, row.candidateUnitId];
}

function scenarioGroupRawKey(row) {
  return JSON.stringify(scenarioGroupParts(row));
}

function scenarioGroupDisplayId(row) {
  return scenarioGroupParts(row).map(slug).join(":");
}

function buildScenarioGroups(rows) {
  const groupedRows = rows.reduce((groups, row) => {
    const key = scenarioGroupRawKey(row);
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
    return groups;
  }, new Map());

  return Array.from(groupedRows.entries())
    .map(([, groupRows]) => {
      const first = groupRows[0];
      const levelBands = uniqueSorted(groupRows.map((row) => row.levelBand));
      const classNames = uniqueSorted(
        groupRows.map((row) => row.className).filter(Boolean),
      );
      const candidateUnitIds = uniqueSorted(
        groupRows.map((row) => row.candidateUnitId),
      );
      const lane = scenarioLaneForRow(first);
      const group = {
        groupId: scenarioGroupDisplayId(first),
        rawGroupKey: scenarioGroupRawKey(first),
        taskId: implementationTaskForLevelBand(first.levelBand),
        lane,
        proposedOwnerBoundaries: uniqueSorted(
          groupRows.map((row) => row.proposedOwnerBoundary),
        ),
        ownerBoundaryStatuses: uniqueSorted(
          groupRows.map((row) => row.ownerBoundaryStatus),
        ),
        sdkInventoryDispositions: uniqueSorted(
          groupRows.map((row) => row.sdkInventoryDisposition),
        ),
        levelBands,
        rowKinds: uniqueSorted(groupRows.map((row) => row.rowKind)),
        categories: uniqueSorted(groupRows.map((row) => row.category)),
        classNames,
        candidateUnitIds,
        rowCount: groupRows.length,
        sampleConcepts: uniqueSorted(groupRows.map((row) => row.concept)).slice(
          0,
          8,
        ),
        rawSources: uniqueSorted(
          groupRows.flatMap((row) => [
            sourceRef(row.source),
            ...(row.spellDescriptionSource === undefined
              ? []
              : [sourceRef(row.spellDescriptionSource)]),
            ...(row.existingSdkScenario?.rawSources ?? []),
          ]),
        ),
        rows: groupRows.map((row) => ({
          rowId: row.rowId,
          levelBand: row.levelBand,
          className: row.className,
          concept: row.concept,
          candidateUnitId: row.candidateUnitId,
          source: row.source,
          ...(row.spellDescriptionSource === undefined
            ? {}
            : { spellDescriptionSource: row.spellDescriptionSource }),
          sdkInventoryDisposition: row.sdkInventoryDisposition,
          proposedOwnerBoundary: row.proposedOwnerBoundary,
          ownerBoundaryStatus: row.ownerBoundaryStatus,
        })),
      };
      return group;
    })
    .sort((left, right) => left.groupId.localeCompare(right.groupId));
}

function assertLocalRawSources(rows) {
  const invalidRows = rows.filter(
    (row) =>
      !row.source.path.startsWith(".references/srd-5.2.1/") ||
      !Number.isInteger(row.source.lineStart),
  );
  if (invalidRows.length === 0) return;
  const details = invalidRows
    .slice(0, 10)
    .map((row) => `${row.rowId} -> ${sourceRef(row.source)}`)
    .join("\n");
  throw new Error(
    `SDK RAW inventory requires local SRD 5.2.1 source anchors. Invalid rows: ${invalidRows.length}\n${details}`,
  );
}

function seedNeedleMatches(sourceText, needle) {
  const canonical = (text) =>
    text
      .replace(
        /\bauthored(?:Unit|StatBlock)Id\(\s*("(?:[^"\\]|\\.)*"|[A-Za-z_]\w*)\s*\)/g,
        "$1",
      )
      .replace(/\s+/g, "")
      .replace(/,\]/g, "]");
  return (
    sourceText.includes(needle) ||
    canonical(sourceText).includes(canonical(needle))
  );
}

function assertSeedScenarios(seedScenarioSources, rows) {
  const rowsById = new Map(rows.map((row) => [row.rowId, row]));
  const errors = seededSdkScenarioRows.flatMap((seed) => {
    const matchedRow = rowsById.get(seed.rowId);
    const seedErrors = [];
    if (matchedRow === undefined) {
      seedErrors.push(`${seed.rowId} is absent from mined rows`);
    } else if (seedScenarioRowKey(matchedRow) !== seedScenarioRowKey(seed)) {
      seedErrors.push(
        `${seed.rowId} no longer matches ${seedScenarioRowKey(seed)}`,
      );
    }
    const seedSourceText = seedScenarioSources.get(seed.path);
    if (seedSourceText === undefined) {
      seedErrors.push(
        `${seed.rowId} seed file ${toRepoPath(root, seed.path)} was not read`,
      );
    }
    const title = seedScenarioTitle(seed);
    if (seedSourceText !== undefined && !seedSourceText.includes(title)) {
      seedErrors.push(
        `${seed.rowId} scenario title "${title}" is absent from ${toRepoPath(root, seed.path)}`,
      );
    }
    const scenarioText =
      seedSourceText === undefined
        ? undefined
        : seedScenarioSourceText(seedSourceText, title);
    for (const needle of seed.tracerNeedles) {
      if (
        scenarioText === undefined ||
        !seedNeedleMatches(scenarioText, needle)
      ) {
        seedErrors.push(
          `${seed.rowId} tracer needle "${needle}" is absent from scenario "${title}"`,
        );
      }
    }
    for (const helper of seed.helperNeedles ?? []) {
      const helperText =
        seedSourceText === undefined
          ? undefined
          : seedHelperSourceText(seedSourceText, helper.anchor);
      if (helperText === undefined) {
        seedErrors.push(
          `${seed.rowId} helper anchor "${helper.anchor}" is absent from ${toRepoPath(root, seed.path)}`,
        );
        continue;
      }
      for (const needle of helper.needles) {
        if (!seedNeedleMatches(helperText, needle)) {
          seedErrors.push(
            `${seed.rowId} helper needle "${needle}" is absent from helper "${helper.anchor}"`,
          );
        }
      }
    }
    for (const evidence of seed.evidenceNeedles ?? []) {
      const evidenceSourceText = seedScenarioSources.get(evidence.path);
      if (evidenceSourceText === undefined) {
        seedErrors.push(
          `${seed.rowId} evidence file ${toRepoPath(root, evidence.path)} was not read`,
        );
        continue;
      }
      const evidenceText = seedScenarioSourceText(
        evidenceSourceText,
        evidence.testTitle,
      );
      if (evidenceText === undefined) {
        seedErrors.push(
          `${seed.rowId} evidence test "${evidence.testTitle}" is absent from ${toRepoPath(root, evidence.path)}`,
        );
        continue;
      }
      for (const needle of evidence.needles) {
        if (!seedNeedleMatches(evidenceText, needle)) {
          seedErrors.push(
            `${seed.rowId} evidence needle "${needle}" is absent from test "${evidence.testTitle}"`,
          );
        }
      }
    }
    return seedErrors;
  });
  if (errors.length === 0) return;
  throw new Error(
    `SDK seed scenario declarations are stale:\n${errors.join("\n")}`,
  );
}

function spellLevelFromLevelBand(levelBand) {
  const match = /^spell-level-(\d+)$/.exec(levelBand);
  return match == null ? undefined : Number(match[1]);
}

function classContentPath(className) {
  return path.join(
    root,
    "packages/surface/content",
    `class_${slug(className).replace(/-/g, "_")}.json`,
  );
}

function spellAccessIncludesSpell(spells, spellId, spellLevel) {
  return (spells ?? []).some(
    (spell) => spell.spellId === spellId && spell.spellLevel === spellLevel,
  );
}

function surfaceClassSpellAccessCoversRow(row) {
  const spellLevel = spellLevelFromLevelBand(row.levelBand);
  if (spellLevel == null) return true;

  const className = String(row.className ?? "").toLowerCase();
  const classRecord = readJson(classContentPath(className));
  const spellcasting = classRecord.spellcasting;
  if (spellcasting == null) return false;

  if (spellLevel === 0) {
    return (spellcasting.cantripAccess?.spellIds ?? []).includes(
      row.candidateUnitId,
    );
  }

  if (spellcasting.kind === "wizard_spellcasting_creation") {
    return (
      spellAccessIncludesSpell(
        spellcasting.spellbookAccess?.spells,
        row.candidateUnitId,
        spellLevel,
      ) &&
      (spellcasting.preparedAccess?.spellIds ?? []).includes(
        row.candidateUnitId,
      )
    );
  }

  return spellAccessIncludesSpell(
    spellcasting.preparedAccess?.spells,
    row.candidateUnitId,
    spellLevel,
  );
}

function assertLevelFiveSpellAccessPaths(rows, classLines) {
  const expected = new Set(
    srdClassNames.flatMap((className) =>
      classSpellLevelIsReachableByCharacterLevel(classLines, className, 3, 5)
        ? spellListEntries(classLines, className, 3).map((spell) =>
            JSON.stringify([className, spell.name]),
          )
        : [],
    ),
  );
  const actual = rows
    .filter(
      (row) =>
        row.rowKind === "spell-unit-pressure" &&
        row.levelBand === "spell-level-3",
    )
    .map((row) =>
      JSON.stringify([row.className, spellNameFromPressureRow(row)]),
    );
  assertSourceDenominator({
    label: "Level-5 SRD spell access paths",
    expected,
    actual,
  });
}

function assertSourceDenominator({ label, expected, actual }) {
  const actualSet = new Set(actual);
  const missing = [...expected].filter((key) => !actualSet.has(key));
  const unexpected = [...actualSet].filter((key) => !expected.has(key));
  const duplicates = actual.length - actualSet.size;
  if (
    expected.size === 0 ||
    missing.length > 0 ||
    unexpected.length > 0 ||
    duplicates > 0
  ) {
    throw new Error(
      `${label} differ: missing ${JSON.stringify(missing)}, unexpected ${JSON.stringify(unexpected)}, duplicate paths ${duplicates}; expected ${expected.size}.`,
    );
  }
}

function assertLevelFiveCharacterRows(rows, classLines) {
  const expected = new Set(
    srdClassNames.flatMap((className) => {
      const table = classFeatureTableRow(classLines, className, 5);
      if (table === undefined)
        throw new Error(`Missing level-5 class table: ${className}`);
      return [
        JSON.stringify([
          className,
          "class-table-summary",
          `${className} level 5 feature table row`,
        ]),
        ...featureTableNames(table).map((feature) =>
          JSON.stringify([
            className,
            "class-feature-grant",
            `${className} ${feature}`,
          ]),
        ),
      ];
    }),
  );
  const actual = rows
    .filter((row) => row.levelBand === "level-5")
    .map((row) => JSON.stringify([row.className, row.rowKind, row.concept]));
  assertSourceDenominator({
    label: "Level-5 SRD character rows",
    expected,
    actual,
  });
}

function assertSeedOwnerBoundaries(rows) {
  const premature = rows.filter(
    (row) =>
      row.existingSdkScenario !== undefined &&
      row.proposedOwnerBoundary === "future-runtime-owner-before-sdk",
  );
  if (premature.length > 0)
    throw new Error(
      `SDK seeds require an existing owner: ${premature.map((row) => row.rowId).join(", ")}`,
    );
}

function assertSurfaceClassSpellAccessCoversMinedRows(rows) {
  const missing = rows
    .filter((row) => row.rowKind === "spell-unit-pressure")
    .filter((row) => !surfaceClassSpellAccessCoversRow(row));

  if (missing.length === 0) return;

  throw new Error(
    [
      `Surface class spell access is missing ${missing.length} mined SRD level 1-5 spell-list rows.`,
      ...missing
        .slice(0, 40)
        .map(
          (row) =>
            `- ${row.className} ${row.levelBand} ${row.candidateUnitId} (${row.rowId})`,
        ),
      ...(missing.length > 40
        ? [`- ... ${missing.length - 40} more missing rows`]
        : []),
    ].join("\n"),
  );
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function seedScenarioSourceText(tracerText, title) {
  const titlePattern = new RegExp(
    `\\btest\\(\\s*["'\`]${escapeRegExp(title)}\\b`,
  );
  const match = titlePattern.exec(tracerText);
  if (match === null) return undefined;
  const rest = tracerText.slice(match.index);
  const endMatch =
    /\n\s+test\(|\n\}\);\n\n(?:type|function|const|class)\b/.exec(
      rest.slice(1),
    );
  return endMatch === null ? rest : rest.slice(0, endMatch.index + 1);
}

function seedHelperSourceText(tracerText, anchor) {
  const anchorIndex = tracerText.indexOf(anchor);
  if (anchorIndex === -1) return undefined;
  const rest = tracerText.slice(anchorIndex);
  const endMatch = /\nfunction\s+\w|\ntype\s+\w|\nconst\s+\w|\nclass\s+\w/.exec(
    rest.slice(1),
  );
  return endMatch === null ? rest : rest.slice(0, endMatch.index + 1);
}

function assertUniqueScenarioGroupIds(groups) {
  const duplicateGroupIds = duplicateValues(
    groups.map((group) => group.groupId),
  );
  if (duplicateGroupIds.length === 0) return;
  throw new Error(
    `SDK scenario group display ids must be unique. Duplicates: ${duplicateGroupIds.join(", ")}`,
  );
}

function sdkInventoryDisposition(row, proposedOwnerBoundary) {
  if (seededSdkScenarioByRowId.has(row.rowId)) {
    return "seed-scenario-present";
  }
  if (row.supportSnapshot.finalDisposition === "non-runtime") {
    if (isLevelFiveClassTableSummaryRow(row)) {
      return explicitClosureRecordedDisposition;
    }
    return "explicit-closure-needed";
  }
  if (proposedOwnerBoundary === "future-runtime-owner-before-sdk") {
    return "future-owner-before-sdk";
  }
  if (proposedOwnerBoundary === "table-only-closure") {
    return "table-only-closure-needed";
  }
  if (proposedOwnerBoundary.endsWith("-review")) {
    return "closure-review-needed";
  }
  if (
    proposedOwnerBoundary === "character-creation" ||
    proposedOwnerBoundary === "character-sheet" ||
    proposedOwnerBoundary === "multi-owner-sdk-split"
  ) {
    return "sdk-scenario-needed";
  }
  if (
    proposedOwnerBoundary === "character-sheet-or-build-closure" &&
    row.supportSnapshot.finalDisposition ===
      "catalog-installed-owner-evidence-present"
  ) {
    return "sdk-scenario-or-owner-closure-needed";
  }
  if (battleReadinessStatusIs(row, "accepted")) {
    return "sdk-scenario-needed";
  }
  if (
    row.supportSnapshot.finalDisposition === "catalog-only/dead-for-now" ||
    battleReadinessStatusIs(row, "accepted-no-battle-effect")
  ) {
    return "closure-review-needed";
  }
  if (
    row.supportSnapshot.finalDisposition ===
    "catalog-installed-owner-evidence-present"
  ) {
    return "sdk-scenario-or-owner-closure-needed";
  }
  return "inventory-review-needed";
}

function projectMiningRow(
  row,
  { ownerEvidence, spellDescriptions, progressionObligations },
) {
  const seedScenario = seededSdkScenarioByRowId.get(row.rowId);
  const ownerBoundary = normalizeOwnerBoundaryResult(
    ownerBoundaryForMiningRow(row, ownerEvidence),
  );
  const { proposedOwnerBoundary } = ownerBoundary;
  const disposition = sdkInventoryDisposition(row, proposedOwnerBoundary);
  const recordedClosure = levelFiveClassTableSummaryRecordedClosureEvidence(
    row,
    disposition,
    progressionObligations,
  );
  const ownerBoundaryEvidence =
    recordedClosure ?? ownerBoundary.ownerBoundaryEvidence;
  return {
    rowId: row.rowId,
    levelBand: row.levelBand,
    axis: row.axis,
    rowKind: row.rowKind,
    category: row.category,
    className: row.className,
    concept: row.concept,
    candidateUnitId: row.candidateUnitId,
    source: row.source,
    ...(row.rowKind === "spell-unit-pressure"
      ? {
          spellDescriptionSource: spellDescriptionSource(
            row,
            spellDescriptions,
          ),
        }
      : {}),
    supportSnapshot: row.supportSnapshot,
    finalDisposition: row.supportSnapshot.finalDisposition,
    proposedOwnerBoundary,
    sdkInventoryDisposition: disposition,
    ownerBoundaryStatus: ownerBoundaryStatus(
      proposedOwnerBoundary,
      disposition,
    ),
    ...(ownerBoundaryEvidence === undefined
      ? {}
      : {
          ownerBoundaryEvidence,
        }),
    ...(seedScenario === undefined
      ? {}
      : {
          existingSdkScenario: seedScenario,
        }),
  };
}

function spellDescriptionSource(row, descriptions) {
  const name = spellNameFromPressureRow(row);
  const matches = descriptions.filter((spell) => spell.name === name);
  if (matches.length !== 1) {
    throw new Error(
      `${row.rowId}: expected one SRD spell heading for ${name}; found ${matches.length}`,
    );
  }
  const spell = matches[0];
  return { path: spell.file, lineStart: spell.line, lineEnd: spell.line };
}

function buildInventory() {
  const spellDescriptions = parseMarkdownSpells(
    path.join(root, ".references/srd-5.2.1/spells.md"),
  );
  const progressionObligations = new Set(
    readJsonl(
      path.join(root, "plans/rules-kernel-coverage/obligations.jsonl"),
    ).map((entry) => entry.id),
  );
  const levelReports = levelReportInputs.map(levelReportSummary);
  const miningAudit = readJson(paths.miningAudit);
  const ownerEvidence = {
    unitClaimsByUnitId: indexUnitClaims(readJsonl(paths.unitClaims)),
    unitEvidenceByUnitId: indexUnitEvidence(readJsonl(paths.unitEvidence)),
    characterCreationRowsByRowId: evidenceRowsByRowId(
      paths.characterCreationOwnerEvidence,
    ),
    characterSheetRowsByRowId: evidenceRowsByRowId(
      paths.characterSheetOwnerEvidence,
    ),
  };
  const seedScenarioSources = new Map(
    [
      ...Object.values(paths.seedScenarioFiles),
      ...Object.values(paths.seedEvidenceFiles),
    ].map((seedPath) => [seedPath, fs.readFileSync(seedPath, "utf8")]),
  );
  const miningRows = miningAudit.rows
    .filter((row) => levelOneFiveBands.has(row.levelBand))
    .map((row) =>
      projectMiningRow(row, {
        ownerEvidence,
        spellDescriptions,
        progressionObligations,
      }),
    )
    .sort((left, right) => left.rowId.localeCompare(right.rowId));
  assertLocalRawSources(miningRows);
  assertSeedOwnerBoundaries(miningRows);
  assertSeedScenarios(seedScenarioSources, miningRows);
  assertSurfaceClassSpellAccessCoversMinedRows(miningRows);
  const classLines = fs
    .readFileSync(path.join(root, ".references/srd-5.2.1/classes.md"), "utf8")
    .split(/\r?\n/);
  assertLevelFiveSpellAccessPaths(miningRows, classLines);
  assertLevelFiveCharacterRows(miningRows, classLines);
  const levelOneFourRows = miningRows.filter(
    (row) => row.levelBand !== "level-5" && row.levelBand !== "spell-level-3",
  );
  const level5CompletionRows = miningRows.filter(
    (row) => row.levelBand === "level-5" || row.levelBand === "spell-level-3",
  );
  const seededRows = level5CompletionRows.filter(
    (row) => row.existingSdkScenario !== undefined,
  );
  const scenarioGroups = buildScenarioGroups(miningRows);
  assertUniqueScenarioGroupIds(scenarioGroups);
  const level5ScenarioGroups = scenarioGroups.filter((group) =>
    group.levelBands.some(
      (levelBand) => levelBand === "level-5" || levelBand === "spell-level-3",
    ),
  );
  const level4FrontierUnits = uniqueSorted(
    levelReports.flatMap((report) =>
      report.frontierRows.map((row) => row.unitId),
    ),
  );

  return stable({
    schemaVersion: 5,
    generatedBy: "scripts/sdk-raw-integration-inventory.cjs",
    sourceArtifacts: {
      plan: toRepoPath(root, paths.plan),
      levelReports: Object.fromEntries(
        levelReportInputs.map((input) => [
          input.key,
          toRepoPath(root, input.path),
        ]),
      ),
      miningAudit: toRepoPath(root, paths.miningAudit),
      unitClaims: toRepoPath(root, paths.unitClaims),
      unitEvidence: toRepoPath(root, paths.unitEvidence),
      characterCreationOwnerEvidence: toRepoPath(
        root,
        paths.characterCreationOwnerEvidence,
      ),
      characterSheetOwnerEvidence: toRepoPath(
        root,
        paths.characterSheetOwnerEvidence,
      ),
      seedScenarioFiles: Object.values(paths.seedScenarioFiles).map(
        (seedPath) => toRepoPath(root, seedPath),
      ),
      seedEvidenceFiles: Object.values(paths.seedEvidenceFiles).map(
        (evidencePath) => toRepoPath(root, evidencePath),
      ),
    },
    scope: {
      title: "Level 1-5 SDK RAW Integration Inventory",
      levelBands: Array.from(levelOneFiveBands),
    },
    metrics: {
      cumulativeReports: Object.fromEntries(
        levelReports.map((report) => [
          report.key,
          {
            strictDenominator: report.summary.strictDenominator,
            nonSupportedFrontier: report.summary.nonSupportedFrontier,
            strictTargetClosure: report.strictTargetClosure,
            productReadiness: report.productReadiness,
          },
        ]),
      ),
      level4CumulativeFrontierUnitCount: level4FrontierUnits.length,
      levelOneFiveMinedRows: miningRows.length,
      levelOneFourRows: levelOneFourRows.length,
      level5CompletionRows: level5CompletionRows.length,
      level5SeedScenarioRows: seededRows.length,
      levelOneFiveRowsByLevelBand: countValues(
        miningRows.map((row) => row.levelBand),
      ),
      levelOneFiveRowsByRowKind: countValues(
        miningRows.map((row) => row.rowKind),
      ),
      levelOneFiveRowsBySdkInventoryDisposition: countValues(
        miningRows.map((row) => row.sdkInventoryDisposition),
      ),
      levelOneFiveRowsByOwnerBoundary: countValues(
        miningRows.map((row) => row.proposedOwnerBoundary),
      ),
      levelOneFiveRowsByOwnerBoundaryStatus: countValues(
        miningRows.map((row) => row.ownerBoundaryStatus),
      ),
      scenarioGroups: scenarioGroups.length,
      scenarioGroupsByTask: countValues(
        scenarioGroups.map((group) => group.taskId),
      ),
      scenarioGroupsByLane: countValues(
        scenarioGroups.map((group) => group.lane),
      ),
      level5CompletionRowsByLevelBand: countValues(
        level5CompletionRows.map((row) => row.levelBand),
      ),
      level5CompletionRowsBySdkInventoryDisposition: countValues(
        level5CompletionRows.map((row) => row.sdkInventoryDisposition),
      ),
      level5CompletionRowsByOwnerBoundary: countValues(
        level5CompletionRows.map((row) => row.proposedOwnerBoundary),
      ),
      level5CompletionRowsByOwnerBoundaryStatus: countValues(
        level5CompletionRows.map((row) => row.ownerBoundaryStatus),
      ),
      level5ScenarioGroups: level5ScenarioGroups.length,
      level5ScenarioGroupsByLane: countValues(
        level5ScenarioGroups.map((group) => group.lane),
      ),
    },
    levelReports,
    level4CumulativeFrontierUnits: level4FrontierUnits,
    seededSdkScenarioRows: seededSdkScenarioRecords,
    levelOneFiveRows: miningRows,
    scenarioGroups,
    level5ScenarioGroups,
    level5CompletionRows,
  });
}

function renderMetricBlock(inventory) {
  return [
    "| Metric | Value |",
    "| --- | ---: |",
    `| Level 1-4 cumulative frontier units | ${inventory.metrics.level4CumulativeFrontierUnitCount} |`,
    `| Level 1-5 mined rows | ${inventory.metrics.levelOneFiveMinedRows} |`,
    `| Level 1-4 row-grained inventory rows | ${inventory.metrics.levelOneFourRows} |`,
    `| Level 5 completion rows | ${inventory.metrics.level5CompletionRows} |`,
    `| Existing level-5 SDK seed scenario rows | ${inventory.metrics.level5SeedScenarioRows} |`,
    `| Scenario groups | ${inventory.metrics.scenarioGroups} |`,
    `| Level 5 scenario groups | ${inventory.metrics.level5ScenarioGroups} |`,
  ];
}

function renderCountRows(counts) {
  return Object.entries(counts).map(
    ([key, count]) => `| ${md(key)} | ${count} |`,
  );
}

function renderLevelReportRows(inventory) {
  return inventory.levelReports.map((report) => {
    const strict = report.strictTargetClosure;
    const product = report.productReadiness;
    const cells = [
      report.title,
      report.levelBands.join(", "),
      report.summary.strictDenominator,
      report.summary.nonSupportedFrontier,
      `${strict.numerator}/${strict.denominator} (${strict.percent})`,
      `${product.numerator}/${product.denominator} (${product.percent})`,
      report.sourcePath,
    ];
    return `| ${cells.map(md).join(" | ")} |`;
  });
}

function renderLevel5Rows(rows) {
  return rows.map((row) => {
    const cells = [
      row.levelBand,
      row.concept,
      `\`${row.candidateUnitId}\``,
      `\`${sourceRef(row.source)}\``,
      row.finalDisposition,
      supportSnapshotLabel(row.supportSnapshot.battleReadiness, "status"),
      row.proposedOwnerBoundary,
      row.ownerBoundaryStatus,
      row.sdkInventoryDisposition,
      row.existingSdkScenario?.label ?? "",
    ];
    return `| ${cells.map(md).join(" | ")} |`;
  });
}

function renderScenarioGroupRows(groups) {
  return groups.map((group) => {
    const cells = [
      group.taskId,
      group.lane,
      group.rowCount,
      group.levelBands.join(", "),
      group.classNames.join(", "),
      group.candidateUnitIds.map((unitId) => `\`${unitId}\``).join(", "),
      group.sampleConcepts.join("<br>"),
    ];
    return `| ${cells.map(md).join(" | ")} |`;
  });
}

function renderInventory(inventory) {
  const level5Rows = inventory.level5CompletionRows;
  const level5ScenarioGroups = inventory.level5ScenarioGroups;
  return `${[
    "# Level 1-5 SDK RAW Inventory",
    "",
    "Generated by `scripts/sdk-raw-integration-inventory.cjs`.",
    "",
    "## Metrics",
    "",
    ...renderMetricBlock(inventory),
    "",
    "### All Level 1-5 Rows by Level Band",
    "",
    "| Level band | Rows |",
    "| --- | ---: |",
    ...renderCountRows(inventory.metrics.levelOneFiveRowsByLevelBand),
    "",
    "### All Level 1-5 Rows by SDK Disposition",
    "",
    "| SDK disposition | Rows |",
    "| --- | ---: |",
    ...renderCountRows(
      inventory.metrics.levelOneFiveRowsBySdkInventoryDisposition,
    ),
    "",
    "### All Level 1-5 Rows by Proposed Owner Boundary",
    "",
    "| Proposed owner boundary | Rows |",
    "| --- | ---: |",
    ...renderCountRows(inventory.metrics.levelOneFiveRowsByOwnerBoundary),
    "",
    "### All Level 1-5 Rows by Owner Boundary Status",
    "",
    "| Owner boundary status | Rows |",
    "| --- | ---: |",
    ...renderCountRows(inventory.metrics.levelOneFiveRowsByOwnerBoundaryStatus),
    "",
    "### Scenario Groups by Task",
    "",
    "| Task | Groups |",
    "| --- | ---: |",
    ...renderCountRows(inventory.metrics.scenarioGroupsByTask),
    "",
    "### Scenario Groups by Lane",
    "",
    "| Lane | Groups |",
    "| --- | ---: |",
    ...renderCountRows(inventory.metrics.scenarioGroupsByLane),
    "",
    "### Level 5 Completion Rows by SDK Disposition",
    "",
    "| SDK disposition | Rows |",
    "| --- | ---: |",
    ...renderCountRows(
      inventory.metrics.level5CompletionRowsBySdkInventoryDisposition,
    ),
    "",
    "### Level 5 Completion Rows by Proposed Owner Boundary",
    "",
    "| Proposed owner boundary | Rows |",
    "| --- | ---: |",
    ...renderCountRows(inventory.metrics.level5CompletionRowsByOwnerBoundary),
    "",
    "### Level 5 Completion Rows by Owner Boundary Status",
    "",
    "| Owner boundary status | Rows |",
    "| --- | ---: |",
    ...renderCountRows(
      inventory.metrics.level5CompletionRowsByOwnerBoundaryStatus,
    ),
    "",
    "### Level 5 Scenario Groups by Lane",
    "",
    "| Lane | Groups |",
    "| --- | ---: |",
    ...renderCountRows(inventory.metrics.level5ScenarioGroupsByLane),
    "",
    "## Cumulative Level 1-4 Source Reports",
    "",
    "| Report | Bands | Strict denominator | Non-supported frontier | Strict target closure | Product readiness | Source |",
    "| --- | --- | ---: | ---: | --- | --- | --- |",
    ...renderLevelReportRows(inventory),
    "",
    "## Existing SDK Seed Scenario Rows",
    "",
    ...inventory.seededSdkScenarioRows.map(
      (row) =>
        `- \`${row.rowId}\` / \`${row.rowKey}\`: ${row.existingSdkScenario.label}`,
    ),
    "",
    "## Level 5 Scenario Groups",
    "",
    "| Task | Lane | Rows | Bands | Classes | Units | Sample concepts |",
    "| --- | --- | ---: | --- | --- | --- | --- |",
    ...renderScenarioGroupRows(level5ScenarioGroups),
    "",
    "## Level 5 and Spell-Level-3 Completion Rows",
    "",
    "| Band | Concept | Unit | RAW source | Generated disposition | Battle readiness | Proposed owner boundary | Owner boundary status | SDK disposition | Existing SDK scenario |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...renderLevel5Rows(level5Rows),
    "",
  ].join("\n")}`;
}

async function checkOrWriteGeneratedArtifacts() {
  const { format } = await import("prettier");
  const inventory = buildInventory();
  const [json, report] = await Promise.all([
    format(JSON.stringify(inventory, null, 2), { filepath: paths.json }),
    format(renderInventory(inventory), { filepath: paths.report }),
  ]);

  writeSdkRawArtifact(paths.json, json);
  const markdown = createGeneratedMarkdownSnapshots({
    root,
    receiptPath: path.join(outputDir, "generated-reports.sha256"),
    write,
    render: process.argv.includes("--render-reports"),
  });
  markdown.record(paths.report, report);
  const reportIssues = markdown.finish();
  if (reportIssues.length > 0) throw new Error(reportIssues.join("\n"));
}

if (require.main === module) {
  checkOrWriteGeneratedArtifacts().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {
  assertLevelFiveSpellAccessPaths,
  assertLevelFiveCharacterRows,
  assertSeedOwnerBoundaries,
  spellDescriptionSource,
  levelFiveClassTableSummaryRecordedClosureEvidence,
};
