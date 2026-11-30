const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const {
  battleReadinessClosureKind,
  battleReadinessClosureKinds,
  deterministicAdmissionProjectionEvidenceTag,
  isUnitFeatureProfileId,
  selectedIdentityReplayEvidenceTag,
} = require("./unit-profile-coverage-config.cjs");

const classSourcePath = ".references/srd-5.2.1/classes.md";
const spellSourcePath = ".references/srd-5.2.1/spells.md";
const sourceCompletenessPaths = [
  classSourcePath,
  spellSourcePath,
  ".references/srd-5.2.1/character-creation.md",
  ".references/srd-5.2.1/feats.md",
];
const classOrder = [
  "Barbarian",
  "Bard",
  "Cleric",
  "Druid",
  "Fighter",
  "Monk",
  "Paladin",
  "Ranger",
  "Rogue",
  "Sorcerer",
  "Warlock",
  "Wizard",
];

const nonRuntimeKinds = new Set(["class-narrative", "class-table-summary"]);

const exactSurfaceKinds = new Set([
  "class-container",
  "subclass-selection",
  "subclass-feature-grant",
  "subclass-spell-access",
  "core-trait",
  "multiclass-entry",
  "class-feature-grant",
  "spell-access",
  "spell-unit-pressure",
  "equipment-pressure",
]);

const characterCreationEvidenceRequiredRowKinds = new Set([
  "class-feature-grant",
  "core-trait",
  "equipment-pressure",
  "mastery-pressure",
  "multiclass-entry",
  "spell-access",
]);

const classContainerOwnedCreationRowKinds = new Set([
  "core-trait",
  "equipment-pressure",
  "multiclass-entry",
]);

const characterCreationProfileIdPrefix = "character-creation.";
const characterSheetProfileIdPrefix = "character-sheet.";
const unitFeatureProfileIdPrefix = "unit-feature.";
const unitEvidenceProfileOwners = [
  {
    profileIdPrefix: characterCreationProfileIdPrefix,
    owner: "character-creation-runtime",
  },
  {
    profileIdPrefix: characterSheetProfileIdPrefix,
    owner: "character-sheet-runtime",
  },
  {
    profileIdPrefix: unitFeatureProfileIdPrefix,
    owner: "battle-runtime",
  },
];
const unitEvidenceOwnerPathFragments = [
  {
    pathFragment: "packages/character-creation-runtime/",
    owner: "character-creation-runtime",
  },
  {
    pathFragment: "packages/character-sheet-runtime/",
    owner: "character-sheet-runtime",
  },
  {
    pathFragment: "packages/battle-runtime/",
    owner: "battle-runtime",
  },
];
const characterCreationOwnerEvidenceSchema =
  "dnd.srd-character-creation-owner-evidence.v1";
const characterSheetOwnerEvidenceSchema =
  "dnd.srd-character-sheet-owner-evidence.v1";
const sharedAlgebraOwnerEvidenceSchema =
  "dnd.srd-shared-algebra-owner-evidence.v1";
const sharedMulticlassPrimaryAbilityOwner =
  "shared-algebras/multiclass-prerequisite-algebra";
const characterCreationOwnerEvidenceKinds = [
  "discovery",
  "fill",
  "finalization",
  "buildProjection",
];
const characterSheetOwnerEvidenceKinds = ["runtimeProjection", "tests"];
const catalogAuthoredReviewRequiredDisposition =
  "catalog-authored-review-required";
const missingAuthoredRuntimeClosureKind = "missing-authored-runtime-closure";
const missingAuthoredRuntimeClosedDisposition =
  "missing-authored-runtime-closed";
const levelThreeFollowUpRequiredDisposition = "level-3-follow-up-required";
const levelFourFollowUpRequiredDisposition = "level-4-follow-up-required";
const classProgressionFollowUpRequiredDisposition =
  "class-progression-follow-up-required";
const subclassSelectionLevel = 3;
const maxMiningCharacterLevel = 20;
const maxInventoriedClassFeatureLevel = maxMiningCharacterLevel;
const expectedLevelSixSpellPressureClassListRows = 63;
const expectedLevelSixSpellPressureUniqueUnits = 31;
const expectedLevelElevenSubclassFeatureOwners = new Map([
  ["monk_fleet_step", "subclass_monk_warrior_of_the_open_hand"],
  ["ranger_superior_hunters_prey", "subclass_ranger_hunter"],
]);
const expectedSubclassSpellAccessOwners = new Map([
  ["cleric_life_domain_spells", "subclass_cleric_life_domain"],
  ["druid_circle_of_the_land_spells", "subclass_druid_circle_of_the_land"],
  ["paladin_oath_of_devotion_spells", "subclass_paladin_oath_of_devotion"],
  ["sorcerer_draconic_spells", "subclass_sorcerer_draconic_sorcery"],
  ["warlock_fiend_spells", "subclass_warlock_fiend_patron"],
]);
const subclassOwnedRowKinds = new Set([
  "subclass-feature-grant",
  "subclass-spell-access",
]);
const characterLevelBandRange = (firstLevel, lastLevel) =>
  Array.from(
    { length: lastLevel - firstLevel + 1 },
    (_, index) => `level-${firstLevel + index}`,
  );
const inventoriedClassFeatureLevels = Array.from(
  { length: maxInventoriedClassFeatureLevel },
  (_, index) => index + 1,
);
const classProgressionFrontierLevelBands = new Set(
  characterLevelBandRange(5, maxInventoriedClassFeatureLevel),
);
const classTableSummaryClosureLevelBands = new Set(
  characterLevelBandRange(7, maxInventoriedClassFeatureLevel),
);
const expectedLevelEightProgressionDeltaSignatures = new Map([
  ["Barbarian", []],
  [
    "Bard",
    ["class-table-column:Prepared Spells:11->12", "spell-slot-count:4:1->2"],
  ],
  [
    "Cleric",
    ["class-table-column:Prepared Spells:11->12", "spell-slot-count:4:1->2"],
  ],
  [
    "Druid",
    ["class-table-column:Prepared Spells:11->12", "spell-slot-count:4:1->2"],
  ],
  ["Fighter", []],
  ["Monk", ["class-table-column:Focus Points:7->8"]],
  ["Paladin", []],
  ["Ranger", []],
  ["Rogue", []],
  [
    "Sorcerer",
    [
      "class-table-column:Prepared Spells:11->12",
      "class-table-column:Sorcery Points:7->8",
      "spell-slot-count:4:1->2",
    ],
  ],
  ["Warlock", ["class-table-column:Prepared Spells:8->9"]],
  [
    "Wizard",
    ["class-table-column:Prepared Spells:11->12", "spell-slot-count:4:1->2"],
  ],
]);
const expectedDruidLevelEightWildShapeThreshold = {
  candidateUnitId: "druid_wild_shape",
  flySpeed: "Yes",
  knownForms: "8",
  level: 8,
  maxCr: "1",
};
const expectedLevelNineProgressionDeltaSignatures = new Map([
  [
    "Barbarian",
    [
      "class-table-column:Proficiency Bonus:+3->+4",
      "class-table-column:Rage Damage:+2->+3",
    ],
  ],
  [
    "Bard",
    [
      "class-table-column:Prepared Spells:12->14",
      "class-table-column:Proficiency Bonus:+3->+4",
      "spell-slot-count:4:2->3",
      "spell-slot-count:5:—->1",
    ],
  ],
  [
    "Cleric",
    [
      "class-table-column:Prepared Spells:12->14",
      "class-table-column:Proficiency Bonus:+3->+4",
      "spell-slot-count:4:2->3",
      "spell-slot-count:5:—->1",
    ],
  ],
  [
    "Druid",
    [
      "class-table-column:Prepared Spells:12->14",
      "class-table-column:Proficiency Bonus:+3->+4",
      "spell-slot-count:4:2->3",
      "spell-slot-count:5:—->1",
    ],
  ],
  ["Fighter", ["class-table-column:Proficiency Bonus:+3->+4"]],
  [
    "Monk",
    [
      "class-table-column:Focus Points:8->9",
      "class-table-column:Proficiency Bonus:+3->+4",
    ],
  ],
  [
    "Paladin",
    [
      "class-table-column:Prepared Spells:7->9",
      "class-table-column:Proficiency Bonus:+3->+4",
      "spell-slot-count:3:—->2",
    ],
  ],
  [
    "Ranger",
    [
      "class-table-column:Favored Enemy:3->4",
      "class-table-column:Prepared Spells:7->9",
      "class-table-column:Proficiency Bonus:+3->+4",
      "spell-slot-count:3:—->2",
    ],
  ],
  [
    "Rogue",
    [
      "class-table-column:Proficiency Bonus:+3->+4",
      "class-table-column:Sneak Attack:4d6->5d6",
    ],
  ],
  [
    "Sorcerer",
    [
      "class-table-column:Prepared Spells:12->14",
      "class-table-column:Proficiency Bonus:+3->+4",
      "class-table-column:Sorcery Points:8->9",
      "spell-slot-count:4:2->3",
      "spell-slot-count:5:—->1",
    ],
  ],
  [
    "Warlock",
    [
      "class-table-column:Eldritch Invocations:6->7",
      "class-table-column:Prepared Spells:9->10",
      "class-table-column:Proficiency Bonus:+3->+4",
      "class-table-column:Slot Level:4->5",
    ],
  ],
  [
    "Wizard",
    [
      "class-table-column:Prepared Spells:12->14",
      "class-table-column:Proficiency Bonus:+3->+4",
      "spell-slot-count:4:2->3",
      "spell-slot-count:5:—->1",
    ],
  ],
]);
const expectedLevelTenProgressionDeltaSignatures = new Map([
  ["Barbarian", ["class-table-column:Weapon Mastery:3->4"]],
  [
    "Bard",
    [
      "class-table-column:Bardic Die:D8->D10",
      "class-table-column:Cantrips:3->4",
      "class-table-column:Prepared Spells:14->15",
      "spell-slot-count:5:1->2",
    ],
  ],
  [
    "Cleric",
    [
      "class-table-column:Cantrips:4->5",
      "class-table-column:Prepared Spells:14->15",
      "spell-slot-count:5:1->2",
    ],
  ],
  [
    "Druid",
    [
      "class-table-column:Cantrips:3->4",
      "class-table-column:Prepared Spells:14->15",
      "spell-slot-count:5:1->2",
    ],
  ],
  [
    "Fighter",
    [
      "class-table-column:Second Wind:3->4",
      "class-table-column:Weapon Mastery:4->5",
    ],
  ],
  [
    "Monk",
    [
      "class-table-column:Focus Points:9->10",
      "class-table-column:Unarmored Movement:+15 ft.->+20 ft.",
    ],
  ],
  ["Paladin", []],
  ["Ranger", []],
  ["Rogue", []],
  [
    "Sorcerer",
    [
      "class-table-column:Cantrips:5->6",
      "class-table-column:Prepared Spells:14->15",
      "class-table-column:Sorcery Points:9->10",
      "spell-slot-count:5:1->2",
    ],
  ],
  ["Warlock", ["class-table-column:Cantrips:3->4"]],
  [
    "Wizard",
    [
      "class-table-column:Cantrips:4->5",
      "class-table-column:Prepared Spells:14->15",
      "spell-slot-count:5:1->2",
    ],
  ],
]);
const expectedLevelElevenProgressionDeltaSignatures = new Map([
  ["Barbarian", []],
  [
    "Bard",
    ["class-table-column:Prepared Spells:15->16", "spell-slot-count:6:—->1"],
  ],
  [
    "Cleric",
    ["class-table-column:Prepared Spells:15->16", "spell-slot-count:6:—->1"],
  ],
  [
    "Druid",
    ["class-table-column:Prepared Spells:15->16", "spell-slot-count:6:—->1"],
  ],
  ["Fighter", []],
  [
    "Monk",
    [
      "class-table-column:Focus Points:10->11",
      "class-table-column:Martial Arts:1d8->1d10",
    ],
  ],
  [
    "Paladin",
    [
      "class-table-column:Channel Divinity:2->3",
      "class-table-column:Prepared Spells:9->10",
      "spell-slot-count:3:2->3",
    ],
  ],
  [
    "Ranger",
    ["class-table-column:Prepared Spells:9->10", "spell-slot-count:3:2->3"],
  ],
  ["Rogue", ["class-table-column:Sneak Attack:5d6->6d6"]],
  [
    "Sorcerer",
    [
      "class-table-column:Prepared Spells:15->16",
      "class-table-column:Sorcery Points:10->11",
      "spell-slot-count:6:—->1",
    ],
  ],
  [
    "Warlock",
    [
      "class-table-column:Prepared Spells:10->11",
      "class-table-column:Spell Slots:2->3",
    ],
  ],
  [
    "Wizard",
    ["class-table-column:Prepared Spells:15->16", "spell-slot-count:6:—->1"],
  ],
]);
const expectedLevelTwelveProgressionDeltaSignatures = new Map([
  ["Barbarian", ["class-table-column:Rages:4->5"]],
  ["Bard", []],
  ["Cleric", []],
  ["Druid", []],
  ["Fighter", []],
  ["Monk", ["class-table-column:Focus Points:11->12"]],
  ["Paladin", []],
  ["Ranger", []],
  ["Rogue", []],
  ["Sorcerer", ["class-table-column:Sorcery Points:11->12"]],
  ["Warlock", ["class-table-column:Eldritch Invocations:7->8"]],
  ["Wizard", []],
]);
const subclassSpellAccessFeatureNames = new Set([
  "Circle of the Land Spells",
  "Draconic Spells",
  "Fiend Spells",
  "Life Domain Spells",
  "Oath of Devotion Spells",
]);

const battleRuntimeExecutableEvidenceRequirementsByUnitId = new Map([
  [
    "fighter_remarkable_athlete",
    [
      {
        tag: selectedIdentityReplayEvidenceTag,
        taskId: "L3CF-01-FIGHTER-REMARKABLE-ATHLETE-ROLL-MODES",
      },
      {
        tag: selectedIdentityReplayEvidenceTag,
        taskId: "L3CF-02-FIGHTER-REMARKABLE-ATHLETE-CRITICAL-MOVEMENT",
      },
    ],
  ],
  [
    "rogue_steady_aim",
    [
      {
        tag: selectedIdentityReplayEvidenceTag,
        taskId: "L3PUTB-01-ROGUE-STEADY-AIM-RUNTIME",
      },
    ],
  ],
  [
    "rogue_cunning_strike",
    [
      {
        tag: selectedIdentityReplayEvidenceTag,
        taskId: "L5-A13-ROGUE-CUNNING-STRIKE-BATTLE-RUNTIME",
      },
    ],
  ],
]);

const ownerEvidenceRequired = new Map([
  [
    "srd521:classes:level-1:class-container:fighter_class_container",
    {
      owner: "Surface class container plus character-creation-runtime",
      requirement:
        "Class-container admission must not stand in for every class fact; keep using narrower trait, feature, equipment, mastery, and multiclass rows as the executable evidence boundary.",
    },
  ],
  [
    "srd521:classes:level-1:class-container:wizard_class_container",
    {
      owner: "Surface class container plus character-creation-runtime",
      requirement:
        "Class-container admission must not stand in for every class fact; keep using narrower trait, feature, spell-access, equipment, and multiclass rows as the executable evidence boundary.",
    },
  ],
  [
    "srd521:classes:level-1:class-feature-grant:warlock_eldritch_invocations",
    {
      owner:
        "character-creation-runtime plus future Eldritch Invocation option catalog",
      requirement:
        "Character creation retains the Eldritch Invocations feature Unit reference, but feature-choice owner evidence still requires discoverable invocation option Units before fill, finalization, and build projection can be completed without treating a retained ref as choice evidence.",
    },
  ],
  [
    "srd521:classes:level-1:class-feature-grant:wizard_ritual_adept",
    {
      owner: "future spell-access/invocation runtime",
      requirement:
        "Character creation retains the feature Unit reference, but ritual casting execution is not a promoted runtime owner yet.",
    },
  ],
]);

const catalogOnlyClosures = new Map([
  [
    "srd521:classes:level-1:class-feature-grant:barbarian_unarmored_defense",
    {
      owner: "catalog-only/dead-for-now",
      reason:
        "Barbarian Unarmored Defense is a character-sheet AC formula, and no promoted character-sheet AC derivation runtime owns class-derived Armor Class formulas yet.",
    },
  ],
  [
    "srd521:classes:level-1:class-feature-grant:monk_unarmored_defense",
    {
      owner: "catalog-only/dead-for-now",
      reason:
        "Monk Unarmored Defense is a character-sheet AC formula, and no promoted character-sheet AC derivation runtime owns class-derived Armor Class formulas yet.",
    },
  ],
  [
    "srd521:classes:level-1:class-feature-grant:wizard_arcane_recovery",
    {
      owner: "catalog-only/dead-for-now",
      reason:
        "Spell Slot recovery after a Short Rest belongs to a future character-sheet/rest runtime, not the current character-creation or battle-runtime boundary.",
    },
  ],
]);

const levelThreeClassFeatureOwnerSplits = new Map([
  [
    "srd521:classes:level-3:class-feature-grant:barbarian_primal_knowledge",
    {
      owner:
        "character-creation-runtime skill-choice owner plus battle/character-sheet Rage skill ability-substitution owner",
      requirement:
        "Promote Primal Knowledge as a split between a durable Barbarian skill proficiency choice over the Barbarian level-1 skill list and a Rage-active Ability Check substitution for Acrobatics, Intimidation, Perception, Stealth, and Survival that uses Strength without duplicating the underlying Skill proficiency facts.",
    },
  ],
  [
    "srd521:classes:level-3:class-feature-grant:paladin_channel_divinity",
    {
      owner:
        "character-sheet-runtime Channel Divinity resource owner plus runtime-detached Divine Sense detection owner",
      requirement:
        "Promote Paladin Channel Divinity as a split between a two-use Short Rest/Long Rest resource that later Paladin effects spend, with Paladin level 11 use scaling deferred as later-level work, and a Divine Sense detection closure for creature-type, consecrated-place, and desecrated-object knowledge outside promoted battle state.",
    },
  ],
  [
    "srd521:classes:level-3:subclass-feature-grant:rogue_fast_hands",
    {
      owner:
        "battle-runtime action-economy owner plus runtime-detached object/trap and magic-item-use owners",
      requirement:
        "Promote Fast Hands as a split between a Bonus Action action-economy permission, runtime-detached Sleight of Hand lock/trap/pocket adjudication, Utilize action support, and Magic Item Magic Action support that reuses item-owned activation facts instead of adding Thief-specific item execution state.",
    },
  ],
  [
    "srd521:classes:level-3:subclass-feature-grant:rogue_second_story_work",
    {
      owner: "character-sheet Speed projection plus movement/jump owner",
      requirement:
        "Promote Second-Story Work by projecting Climb Speed equal to Speed and by adding a jump-distance ability substitution that uses Dexterity rather than Strength, without storing duplicated climb or jump values beside the base Speed and Ability Score facts.",
    },
  ],
  [
    "srd521:classes:level-3:subclass-feature-grant:sorcerer_draconic_resilience",
    {
      owner: "character-sheet Hit Point Maximum and Armor Class formula owner",
      requirement:
        "Promote Draconic Resilience as durable Character Sheet facts: Hit Point Maximum increases by 3 at acquisition and by 1 for each later Sorcerer level, and unarmored base Armor Class equals 10 plus Dexterity and Charisma modifiers with the existing explicit base-formula selection boundary.",
    },
  ],
  [
    "srd521:classes:level-3:subclass-feature-grant:wizard_evocation_savant",
    {
      owner: "character-creation-runtime and character-sheet spellbook owner",
      requirement:
        "Promote Evocation Savant as spellbook acquisition facts: choose two Wizard Evocation spells no higher than level 2 for free at acquisition, then add one Wizard Evocation spell for free whenever the Wizard gains access to a new Spell Slot level, with the chosen spell no higher than an available slot level.",
    },
  ],
]);

const spellUnitExecutableFollowUpBatches = [];

const spellUnitExecutableFollowUps = new Map(
  spellUnitExecutableFollowUpBatches.flatMap((batch) =>
    batch.unitIds.map((unitId) => [unitId, batch]),
  ),
);

function characterLevelBands(maxCharacterLevel) {
  const maxSpellLevel = Math.min(9, Math.floor((maxCharacterLevel + 1) / 2));
  return [
    ...Array.from(
      { length: maxCharacterLevel },
      (_, index) => `level-${index + 1}`,
    ),
    ...Array.from(
      { length: maxSpellLevel + 1 },
      (_, spellLevel) => `spell-level-${spellLevel}`,
    ),
  ];
}

const levelOneBattleReadinessLevelBands = new Set(characterLevelBands(1));
const levelOneTwoBattleReadinessLevelBands = new Set(characterLevelBands(2));
const levelOneThreeBattleReadinessLevelBands = new Set(characterLevelBands(3));
const levelOneFourBattleReadinessLevelBands = new Set(characterLevelBands(4));
const levelThreeClassBattleReadinessLevelBands = new Set(["level-3"]);
const levelFourClassBattleReadinessLevelBands = new Set(["level-4"]);
const spellLevelBand = (spellLevel) => `spell-level-${spellLevel}`;
const levelOneSpellPressureLevels = [0, 1];
const spellPressureLevels = [0, 1, 2];
const levelThreeSpellPressureLevels = [3];
const levelFourSpellPressureLevels = [4];
const levelFiveSpellPressureLevels = [5];
const levelSixSpellPressureLevels = [6];
const highLevelSpellPressureLevels = [7, 8, 9];
const laterFrontierSpellPressureLevels = [
  ...levelThreeSpellPressureLevels,
  ...levelFourSpellPressureLevels,
  ...levelFiveSpellPressureLevels,
  ...levelSixSpellPressureLevels,
  ...highLevelSpellPressureLevels,
];
const inventoriedSpellPressureLevels = [
  ...spellPressureLevels,
  ...laterFrontierSpellPressureLevels,
];
const levelOneSpellPressureLevelBands = new Set(
  levelOneSpellPressureLevels.map(spellLevelBand),
);
const spellPressureLevelBands = new Set(
  spellPressureLevels.map(spellLevelBand),
);
const levelThreeSpellPressureLevelBands = new Set(
  levelThreeSpellPressureLevels.map(spellLevelBand),
);
const levelFourSpellPressureLevelBands = new Set(
  levelFourSpellPressureLevels.map(spellLevelBand),
);
const levelFiveSpellPressureLevelBands = new Set(
  levelFiveSpellPressureLevels.map(spellLevelBand),
);
const levelSixSpellPressureLevelBands = new Set(
  levelSixSpellPressureLevels.map(spellLevelBand),
);
const laterFrontierSpellPressureLevelBands = new Set(
  laterFrontierSpellPressureLevels.map(spellLevelBand),
);
const inventoriedSpellPressureLevelBands = new Set([
  ...spellPressureLevelBands,
  ...laterFrontierSpellPressureLevelBands,
]);
const rowBattleReadinessLevelBands = new Set([
  ...levelOneFourBattleReadinessLevelBands,
  ...laterFrontierSpellPressureLevelBands,
  ...classProgressionFrontierLevelBands,
]);
const authoredNotInstalledSpellReviewRequiredLevelBands = new Set([
  ...levelOneSpellPressureLevelBands,
  ...laterFrontierSpellPressureLevelBands,
]);

const battleRuntimeRelevantFeatureUnitIds = new Set([
  "barbarian_danger_sense",
  "barbarian_weapon_mastery",
  "bard_bardic_inspiration",
  "cleric_disciple_of_life",
  "druid_wild_companion",
  "druid_wild_shape",
  "fighter_fighting_style",
  "fighter_remarkable_athlete",
  "fighter_weapon_mastery",
  "monk_martial_arts",
  "monk_monks_focus",
  "monk_unarmored_movement",
  "paladin_fighting_style",
  "paladin_paladins_smite",
  "paladin_weapon_mastery",
  "ranger_favored_enemy",
  "ranger_fighting_style",
  "ranger_weapon_mastery",
  "rogue_steady_aim",
  "rogue_weapon_mastery",
  "sorcerer_innate_sorcery",
  "sorcerer_metamagic",
  "warlock_eldritch_invocations",
]);

const levelTwoBattleRuntimeOwnerEvidenceUnitIds = new Set([
  "barbarian_danger_sense",
  "barbarian_reckless_attack",
  "druid_wild_shape",
  "fighter_action_surge",
  "fighter_tactical_mind",
  "monk_monks_focus",
  "monk_unarmored_movement",
  "paladin_paladins_smite",
  "rogue_cunning_action",
  "sorcerer_metamagic",
]);

const classContainerSurfaceBlockers = new Map();

const classFeatureSurfaceBlockers = new Map();

const spellAccessSurfaceBlockers = new Map();

const installedSpellUnitCatalogOnlyClosures = new Map([
  [
    "illusory_script",
    {
      kind: "catalog-only-closure",
      owner: "document/exploration adjudication",
      reason:
        "Written-message presentation, designated readers, Truesight reading, and erasure on dispel are document effects outside promoted runtime owners.",
    },
  ],
]);

const spellUnitMissingClassifications = new Map([
  [
    "create_or_destroy_water",
    {
      kind: "catalog-only-closure",
      reason:
        "Creation/destruction of water, rain extinguishing exposed flames, and fog removal are exploration/environment effects outside the current promoted character-creation and battle-runtime owners.",
    },
  ],
  [
    "floating_disk",
    {
      kind: "catalog-only-closure",
      reason:
        "Created carrying disk, load capacity, terrain-following, and distance-based end behavior are object/exploration state outside promoted runtime owners.",
    },
  ],
  [
    "goodberry",
    {
      kind: "catalog-only-closure",
      reason:
        "Created consumable berries, nourishment, inventory persistence, and later Bonus Action consumption are item/character-sheet pressure outside current promoted runtime owners.",
    },
  ],
  [
    "black_tentacles",
    {
      kind: missingAuthoredRuntimeClosureKind,
      reason:
        "Ground-area Difficult Terrain, Strength save damage, Restrained application, once-per-turn area triggers, and Athletics escape require a future active area-control hazard owner plus table/spatial membership facts.",
    },
  ],
  [
    "divination",
    {
      kind: missingAuthoredRuntimeClosureKind,
      reason:
        "Question content, GM truthful reply, future-event uncertainty, consumed incense, Ritual casting, and repeated-cast no-answer chance are runtime-detached divination/session adjudication facts.",
    },
  ],
  [
    "faithful_hound",
    {
      kind: missingAuthoredRuntimeClosureKind,
      reason:
        "Phantom watchdog placement, password barking, Truesight detection, caster-distance expiry, start-turn enemy bite saves, and Magic Action movement require a future placed watchdog occurrence owner plus table/spatial detection facts.",
    },
  ],
  [
    "giant_insect",
    {
      kind: missingAuthoredRuntimeClosureKind,
      reason:
        "Summoned creature lifecycle, form choice, slot-scaled embedded stat block, Initiative sharing, command/default behavior, attacks, and condition/speed riders require a future summoned-creature lifecycle/control owner.",
    },
  ],
  [
    "guardian_of_faith",
    {
      kind: missingAuthoredRuntimeClosureKind,
      reason:
        "Placed invulnerable guardian occupancy, enemy proximity triggers, Dexterity save Radiant damage, cumulative damage dealt, and vanish threshold require a future placed hazard Spell Effect plus table/spatial membership owner.",
    },
  ],
  [
    "hallucinatory_terrain",
    {
      kind: missingAuthoredRuntimeClosureKind,
      reason:
        "Natural-terrain sensory illusion, unchanged tactile facts, Study/Investigation disbelief, and per-observer superimposed presentation are runtime-detached terrain illusion and presentation adjudication.",
    },
  ],
  [
    "locate_creature",
    {
      kind: missingAuthoredRuntimeClosureKind,
      reason:
        "Familiarity, named/described creature matching, nearest-kind selection, direction and movement-direction disclosure, form-change exclusion, range, and lead blocking are runtime-detached creature-location sensing facts.",
    },
  ],
  [
    "private_sanctum",
    {
      kind: missingAuthoredRuntimeClosureKind,
      reason:
        "Area security properties for sound, vision, Divination sensors and targeting, teleportation, planar travel, daily permanence, and slot-scaled size are runtime-detached ward/interdiction facts.",
    },
  ],
  [
    "resilient_sphere",
    {
      kind: missingAuthoredRuntimeClosureKind,
      reason:
        "Barrier containment, inside/outside effect blocking, damage immunity, breathing exception, push/roll movement, external movement, and Disintegrate destruction require a future barrier Spell Effect plus table/spatial owner.",
    },
  ],
  [
    "secret_chest",
    {
      kind: missingAuthoredRuntimeClosureKind,
      reason:
        "Costly chest identity, contents, Ethereal storage, replica-mediated recall/send actions, elapsed-day ending chance, recast replacement, replica destruction, and lost chest persistence are inventory/object/plane facts.",
    },
  ],
  [
    "stone_shape",
    {
      kind: missingAuthoredRuntimeClosureKind,
      reason:
        "Stone object or terrain-section reshaping, object geometry, passage/door/hinge/latch outcomes, and mechanical-detail limits are runtime-detached object and terrain-shaping facts.",
    },
  ],
  [
    "purify_food_and_drink",
    {
      kind: "catalog-only-closure",
      reason:
        "Removing poison and rot from nonmagical food and drink is exploration/inventory state outside promoted runtime owners.",
    },
  ],
  [
    "unseen_servant",
    {
      kind: "catalog-only-closure",
      reason:
        "Created servant stat block, object-interaction commands, Bonus Action control, HP, and distance-based expiry are summoned helper/exploration state outside promoted runtime owners.",
    },
  ],
]);

function rowNeedsSurfaceWidening(row, ownerEvidenceSources, installedIds) {
  const installedClassification = installedOwnerClassification(
    row,
    ownerEvidenceSources,
    installedIds,
  );
  return (
    classContainerSurfaceBlockers.has(row.id) ||
    classFeatureSurfaceBlockers.has(row.id) ||
    spellAccessSurfaceBlockers.has(row.id) ||
    installedClassification?.kind === "needs-surface-widening" ||
    spellUnitMissingClassifications.get(row.candidateUnitId)?.kind ===
      "needs-surface-widening"
  );
}

function slug(text) {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function withoutTrailingPeriod(text) {
  return text.replace(/\.+$/, "");
}

function isBattleReadinessClosure(value) {
  return (
    isRecord(value) &&
    battleReadinessClosureKinds.has(value.kind) &&
    typeof value.owner === "string" &&
    value.owner.length > 0
  );
}

function claimClosedDeferredMechanics(claim) {
  if (
    claim?.tag !== "profile-subset-supported" ||
    !claim.profileIds?.some(isUnitFeatureProfileId)
  ) {
    return undefined;
  }
  return battleReadinessClosureFromUnitClaim(claim);
}

function claimFollowUpTasks(claim) {
  return Array.isArray(claim?.followUpTasks) ? claim.followUpTasks : [];
}

function followUpTaskOwners(tasks) {
  return [...new Set(tasks.map((task) => task.owner))].join("; ");
}

function followUpTaskRequirement(tasks) {
  return `Promote follow-up split ${tasks
    .map((task) => task.id)
    .join(", ")}: ${tasks
    .map(
      (task) =>
        `${task.id} owns ${task.mechanic} Required output: ${task.requiredOutput}`,
    )
    .join("; ")}`;
}

function isAuthoredSpellUnitCatalogOnlyClosure(row) {
  return (
    row.rowKind === "spell-unit-pressure" &&
    inventoriedSpellPressureLevelBands.has(row.levelBand) &&
    row.authoredContent?.state === "authored-record-present" &&
    row.catalogAdmission?.state === "not-installed" &&
    row.unitProfileDisposition === "unsupported-profile" &&
    row.battleReadinessClosure?.source === "unit-claim" &&
    row.finalDisposition !== "catalog-authored-executable-follow-up"
  );
}

function isAuthoredNotInstalledSpellReviewRow(row) {
  return (
    row.rowKind === "spell-unit-pressure" &&
    authoredNotInstalledSpellReviewRequiredLevelBands.has(row.levelBand) &&
    row.authoredContent?.state === "authored-record-present" &&
    row.catalogAdmission?.state === "not-installed"
  );
}

function hasAuthoredNotInstalledSpellReview(row) {
  return (
    row.battleReadinessClosure !== undefined ||
    isAuthoredSpellUnitCatalogOnlyClosure(row) ||
    spellUnitExecutableFollowUps.has(row.candidateUnitId) ||
    row.finalDisposition === "catalog-authored-executable-follow-up" ||
    row.finalDisposition === "needs-surface-widening"
  );
}

function readLines(root, relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8").split(/\r?\n/);
}

function sectionRange(lines, headingLine) {
  const heading = lines[headingLine - 1] ?? "";
  const depth = heading.match(/^(#+)\s/)?.[1].length ?? 1;
  let end = lines.length;
  for (let index = headingLine; index < lines.length; index += 1) {
    const match = lines[index].match(/^(#+)\s/);
    if (match && match[1].length <= depth) {
      end = index;
      break;
    }
  }
  return { startLine: headingLine, endLine: end };
}

function headingLine(lines, pattern) {
  const index = lines.findIndex((line) => pattern.test(line));
  return index === -1 ? undefined : index + 1;
}

function tableRows(lines, headingPattern) {
  const start = headingLine(lines, headingPattern);
  if (start === undefined) return [];
  const tableEnd = lines.findIndex(
    (line, index) => index >= start && line.trim() === "</table>",
  );
  if (tableEnd !== -1) {
    const rows = [];
    let rowStart;
    let rowLines = [];
    for (let index = start; index <= tableEnd; index += 1) {
      if (lines[index].includes("<tr")) {
        rowStart = index + 1;
        rowLines = [];
      }
      if (rowStart !== undefined) rowLines.push(lines[index]);
      if (rowStart === undefined || !lines[index].includes("</tr>")) continue;
      const rowMarkup = rowLines.join("\n");
      const cells = [
        ...rowMarkup.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g),
      ].map((match) =>
        match[1]
          .replace(/<br\s*\/?\s*>/gi, " ")
          .replace(/<[^>]+>/g, "")
          .replace(/&(?:mdash|#8212);/g, "—")
          .replace(/&(?:nbsp|emsp);/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/\s+/g, " ")
          .trim(),
      );
      if (cells.length > 0) {
        rows.push({
          line: rowStart,
          cells,
          header: /<th(?:\s|>)/i.test(rowMarkup),
        });
      }
      rowStart = undefined;
      rowLines = [];
    }
    return rows;
  }
  const rows = [];
  for (let index = start; index < lines.length; index += 1) {
    const line = lines[index];
    if (index > start && /^#{1,6}\s/.test(line)) break;
    if (!line.startsWith("|")) continue;
    if (/^\|\s*-+/.test(line)) continue;
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (cells.length > 0) rows.push({ line: index + 1, cells });
  }
  return rows;
}

function classFeatureTableRow(lines, className, level) {
  const rows = tableRows(
    lines,
    new RegExp(`^(?:#{2,4} |\\*\\*)${className} Features(?:\\*\\*)?$`),
  );
  const header = classFeatureTableHeader(rows);
  const row = rows.find((entry) => entry.cells[0] === String(level));
  return row ? { header, row } : undefined;
}

function classFeatureTableHeader(rows) {
  const firstHeader = rows[0]?.cells ?? [];
  const secondHeader = rows[1]?.header ? rows[1].cells : [];
  const spellSlotsColumn = firstHeader.findIndex((cell) =>
    cell.includes("Spell Slots per Spell Level"),
  );
  return spellSlotsColumn === -1
    ? firstHeader
    : [
        ...firstHeader.slice(0, spellSlotsColumn),
        ...secondHeader.filter((cell) => cell.length > 0),
      ];
}

function levelFeatureHeadings(lines, level, className) {
  const prefix = new RegExp(`^#{3,4} Level ${level}: `);
  const subclassPrefix = new RegExp(`^#{2,3} ${className} Subclass: (.+)$`);
  let subclassName;
  const headings = [];
  for (const [index, line] of lines.entries()) {
    const subclassMatch = line.match(subclassPrefix);
    if (subclassMatch) subclassName = subclassMatch[1].trim();
    if (!prefix.test(line)) continue;
    headings.push({
      name: line.replace(prefix, "").trim(),
      lineNumber: index + 1,
      ...(subclassName === undefined ? {} : { subclassName }),
    });
  }
  return headings;
}

function featureTableNames(featureTable) {
  const classFeaturesColumn = featureTable.header.indexOf("Class Features");
  if (classFeaturesColumn === -1) return [];
  const featureCell = featureTable.row.cells[classFeaturesColumn] ?? "";
  if (featureCell === "—") return [];
  return featureCell
    .split(",")
    .map((name) => featureIdentity(name))
    .filter(
      (name) => name.length > 0 && name.toLowerCase() !== "subclass feature",
    );
}

function featureIdentity(name) {
  return name.replace(/\s*\([^)]*\)/g, "").trim();
}

function spellListEntries(lines, className, spellLevel) {
  const title =
    spellLevel === 0
      ? /^#{3,4} Cantrips \(Level 0 .* Spells\)$/
      : new RegExp(`^#{3,4} Level ${spellLevel} ${className} Spells$`);
  return tableRows(lines, title)
    .slice(1)
    .map((entry) => ({
      lineNumber: entry.line,
      name: entry.cells[0]?.replace(/\*/g, "") ?? "",
      spellLevel,
      school: entry.cells[1],
      special: entry.cells[2],
    }))
    .filter((entry) => entry.name.length > 0);
}

const supplementalSpellDescriptionPressureEntries = [
  {
    className: "Bard",
    spellLevel: 2,
    name: "Phantasmal Force",
    school: "Illusion",
    special: "C",
    sourcePath: spellSourcePath,
  },
  {
    className: "Sorcerer",
    spellLevel: 2,
    name: "Phantasmal Force",
    school: "Illusion",
    special: "C",
    sourcePath: spellSourcePath,
  },
  {
    className: "Wizard",
    spellLevel: 2,
    name: "Phantasmal Force",
    school: "Illusion",
    special: "C",
    sourcePath: spellSourcePath,
  },
];

function numericTableCell(cell) {
  if (typeof cell !== "string" || cell.trim() === "") return undefined;
  const value = Number(cell);
  return Number.isInteger(value) ? value : undefined;
}

function spellSlotCellHasSlots(cell) {
  const value = numericTableCell(cell);
  return value !== undefined && value > 0;
}

function classSpellLevelIsReachableByCharacterLevel(
  lines,
  className,
  spellLevel,
  maxCharacterLevel,
) {
  return (
    (classSpellAccessFromTable(lines, className, spellLevel)?.classLevel ??
      Infinity) <= maxCharacterLevel
  );
}

function classSpellAccessFromTable(lines, className, spellLevel) {
  const rows = tableRows(
    lines,
    new RegExp(`^(?:#{2,4} |\\*\\*)${className} Features(?:\\*\\*)?$`),
  );
  const header = classFeatureTableHeader(rows);
  const bodyRows = rows.filter((entry) => {
    const level = numericTableCell(entry.cells[0]);
    return level !== undefined;
  });
  if (spellLevel === 0) {
    const first = bodyRows[0];
    return first === undefined
      ? undefined
      : { classLevel: 1, source: sourceReference(classSourcePath, first.line) };
  }
  const pactSlotLevelColumn = header.indexOf("Slot Level");
  if (pactSlotLevelColumn !== -1) {
    if (spellLevel >= 6 && spellLevel <= 9) {
      const arcanumLevel = 2 * spellLevel - 1;
      const classFeaturesColumn = header.indexOf("Class Features");
      const entry =
        classFeaturesColumn === -1
          ? undefined
          : bodyRows.find(
              (entry) =>
                numericTableCell(entry.cells[0]) === arcanumLevel &&
                entry.cells[classFeaturesColumn]?.includes(
                  `Mystic Arcanum (level ${spellLevel} spell)`,
                ),
            );
      return entry === undefined
        ? undefined
        : {
            classLevel: arcanumLevel,
            source: sourceReference(classSourcePath, entry.line),
          };
    }
    const entry = bodyRows.find((entry) => {
      const slotLevel = numericTableCell(entry.cells[pactSlotLevelColumn]);
      return slotLevel !== undefined && slotLevel >= spellLevel;
    });
    return entry === undefined
      ? undefined
      : {
          classLevel: numericTableCell(entry.cells[0]),
          source: sourceReference(classSourcePath, entry.line),
        };
  }
  const spellSlotColumn = header.indexOf(String(spellLevel));
  if (spellSlotColumn === -1) return undefined;
  const entry = bodyRows.find((entry) =>
    spellSlotCellHasSlots(entry.cells[spellSlotColumn]),
  );
  return entry === undefined
    ? undefined
    : {
        classLevel: numericTableCell(entry.cells[0]),
        source: sourceReference(classSourcePath, entry.line),
      };
}

const spellListLevelsByClass = new Map([
  ...["Bard", "Cleric", "Druid", "Sorcerer", "Warlock", "Wizard"].map(
    (className) => [className, Array.from({ length: 10 }, (_, level) => level)],
  ),
  ["Paladin", [1, 2, 3, 4, 5]],
  ["Ranger", [1, 2, 3, 4, 5]],
]);
const expectedHighSpellListRows = new Map([
  ["Bard", [11, 6, 5]],
  ["Cleric", [8, 5, 5]],
  ["Druid", [6, 8, 4]],
  ["Sorcerer", [8, 6, 5]],
  ["Warlock", [4, 5, 7]],
  ["Wizard", [15, 12, 12]],
]);

function sourceCompleteness(root) {
  const issues = [];
  const sourceDigests = {};
  const crossChapterPressure = {};
  const supplementalSpellSources = {};
  const linesByPath = new Map();
  for (const sourcePath of sourceCompletenessPaths) {
    let content;
    try {
      content = fs.readFileSync(path.join(root, sourcePath), "utf8");
    } catch (error) {
      issues.push(`Unreadable SRD source ${sourcePath}: ${error.message}`);
      continue;
    }
    sourceDigests[sourcePath] = crypto
      .createHash("sha256")
      .update(content)
      .digest("hex");
    linesByPath.set(sourcePath, content.split(/\r?\n/));
  }
  const allLines = linesByPath.get(classSourcePath);
  if (allLines !== undefined) {
    for (const className of classOrder) {
      const starts = allLines.flatMap((line, index) =>
        line === `## ${className}` ? [index] : [],
      );
      if (starts.length !== 1) {
        issues.push(
          `${className} must have one class section; got ${starts.length}.`,
        );
        continue;
      }
      const end = allLines.findIndex(
        (line, index) => index > starts[0] && /^## [^#]/.test(line),
      );
      const section = allLines.slice(starts[0], end === -1 ? undefined : end);
      const tableHeading = new RegExp(
        `^(?:#{2,4} |\\*\\*)${className} Features(?:\\*\\*)?$`,
      );
      const tableHeadings = section.filter((line) => tableHeading.test(line));
      if (tableHeadings.length !== 1) {
        issues.push(
          `${className} must have one Features table heading; got ${tableHeadings.length}.`,
        );
        continue;
      }
      const tableStart = section.findIndex((line) => tableHeading.test(line));
      const tableEnd = section.findIndex(
        (line, index) => index > tableStart && line.trim() === "</table>",
      );
      const nextHeading = section.findIndex(
        (line, index) => index > tableStart && /^#{2,4} /.test(line),
      );
      if (tableEnd === -1 || (nextHeading !== -1 && tableEnd > nextHeading)) {
        issues.push(
          `${className} Features table has missing or misplaced closing markup.`,
        );
        continue;
      }
      const markup = section.slice(tableStart, tableEnd + 1).join("\n");
      if (
        (markup.match(/<tr(?:\s|>)/g) ?? []).length !==
          (markup.match(/<\/tr>/g) ?? []).length ||
        (markup.match(/<t[dh](?:\s|>)/g) ?? []).length !==
          (markup.match(/<\/t[dh]>/g) ?? []).length
      ) {
        issues.push(
          `${className} Features table has truncated row or cell markup.`,
        );
      }
      const parsed = tableRows(section, tableHeading);
      const body = parsed.filter((entry) => !entry.header);
      const levels = body.map((entry) => numericTableCell(entry.cells[0]));
      for (let level = 1; level <= 20; level += 1) {
        const count = levels.filter((candidate) => candidate === level).length;
        if (count !== 1)
          issues.push(
            `${className} Features table level ${level} must occur once; got ${count}.`,
          );
      }
      if (body.length !== 20)
        issues.push(
          `${className} Features table must have 20 parsed body rows; got ${body.length}.`,
        );
      const expectedWidth = body[0]?.cells.length;
      for (const row of body) {
        const allowBlankTrailingCell =
          className === "Bard" || className === "Druid";
        const requiredCells = allowBlankTrailingCell
          ? row.cells.slice(0, -1)
          : row.cells;
        if (
          row.cells.length !== expectedWidth ||
          requiredCells.some((cell) => cell.length === 0)
        )
          issues.push(
            `${className} Features table row at source line ${starts[0] + row.line} has missing cells.`,
          );
      }
      const dedicatedLevels = section.flatMap((line) => {
        const match = line.match(/^#{3,4} Level (\d+): /);
        return match === null ? [] : [Number(match[1])];
      });
      for (const level of dedicatedLevels) {
        if (level < 1 || level > 20 || !levels.includes(level))
          issues.push(
            `${className} dedicated level ${level} lacks a matching table row.`,
          );
      }
      for (const spellLevel of spellListLevelsByClass.get(className) ?? []) {
        const title =
          spellLevel === 0
            ? new RegExp(`^#{3,4} Cantrips \\(Level 0 ${className} Spells\\)$`)
            : new RegExp(`^#{3,4} Level ${spellLevel} ${className} Spells$`);
        const headings = section.filter((line) => title.test(line));
        if (headings.length !== 1) {
          issues.push(
            `${className} spell level ${spellLevel} must have one list section; got ${headings.length}.`,
          );
          continue;
        }
        const headingIndex = section.findIndex((line) => title.test(line));
        const nextSection = section.findIndex(
          (line, index) => index > headingIndex && /^#{2,4} /.test(line),
        );
        const spellSection = section.slice(
          headingIndex,
          nextSection === -1 ? undefined : nextSection,
        );
        const spellMarkup = spellSection.join("\n");
        if (
          (spellMarkup.match(/<table>/g) ?? []).length !== 1 ||
          (spellMarkup.match(/<\/table>/g) ?? []).length !== 1 ||
          (spellMarkup.match(/<tr(?:\s|>)/g) ?? []).length !==
            (spellMarkup.match(/<\/tr>/g) ?? []).length ||
          (spellMarkup.match(/<t[dh](?:\s|>)/g) ?? []).length !==
            (spellMarkup.match(/<\/t[dh]>/g) ?? []).length
        ) {
          issues.push(
            `${className} spell level ${spellLevel} has truncated list markup.`,
          );
        }
        const entries = tableRows(section, title);
        if (
          entries.length < 2 ||
          entries[0].cells[0] !== "Spell" ||
          entries
            .slice(1)
            .some(
              (entry) =>
                entry.cells.length !== 3 || !entry.cells[0] || !entry.cells[1],
            )
        ) {
          issues.push(
            `${className} spell level ${spellLevel} has an unparsed or truncated list table.`,
          );
        }
        const names = entries.slice(1).map((entry) => entry.cells[0]);
        if (new Set(names).size !== names.length)
          issues.push(
            `${className} spell level ${spellLevel} has duplicate list rows.`,
          );
        const expectedHighCount =
          expectedHighSpellListRows.get(className)?.[spellLevel - 7];
        if (
          expectedHighCount !== undefined &&
          names.length !== expectedHighCount
        )
          issues.push(
            `${className} spell level ${spellLevel} must have ${expectedHighCount} list rows; got ${names.length}.`,
          );
      }
    }
  }
  for (const [name, entries] of Map.groupBy(
    supplementalSpellDescriptionPressureEntries,
    (entry) => entry.name,
  )) {
    const sourcePath = entries[0].sourcePath;
    const lines = linesByPath.get(sourcePath);
    if (lines === undefined) continue;
    const heading = `#### ${name}`;
    const matches = lines.flatMap((line, index) =>
      line === heading ? [index] : [],
    );
    if (matches.length !== 1) {
      issues.push(
        `${sourcePath} must have one supplemental ${name} heading; got ${matches.length}.`,
      );
      continue;
    }
    const descriptor = lines
      .slice(matches[0] + 1)
      .find((line) => line.trim() !== "");
    const nextHeading = lines.findIndex(
      (line, index) => index > matches[0] && /^#### /.test(line),
    );
    const section = lines.slice(
      matches[0],
      nextHeading === -1 ? undefined : nextHeading,
    );
    const expectedClasses = entries.map((entry) => entry.className).sort();
    const expectedLevel = entries[0].spellLevel;
    const expectedSchool = entries[0].school;
    const descriptorMatch = descriptor?.match(
      /^_Level (\d+) ([^(]+) \(([^)]+)\)_$/,
    );
    const actualClasses = descriptorMatch?.[3].split(", ").sort();
    if (
      Number(descriptorMatch?.[1]) !== expectedLevel ||
      descriptorMatch?.[2] !== expectedSchool ||
      JSON.stringify(actualClasses) !== JSON.stringify(expectedClasses) ||
      (entries[0].special === "C" &&
        !section.some((line) => line.startsWith("**Duration:** Concentration")))
    ) {
      issues.push(
        `${sourcePath} supplemental ${name} has divergent level, school, class access, or concentration.`,
      );
      continue;
    }
    supplementalSpellSources[name] = sourceReference(
      sourcePath,
      matches[0] + 1,
    );
  }
  for (const [kind, sourcePath, anchor] of [
    [
      "class-advancement",
      ".references/srd-5.2.1/character-creation.md",
      "**3: Record New Class Features.**",
    ],
    [
      "multiclassing",
      ".references/srd-5.2.1/character-creation.md",
      "## Multiclassing",
    ],
    [
      "epic-boon-feat-prerequisites",
      ".references/srd-5.2.1/feats.md",
      "### Epic Boon Feats",
    ],
  ]) {
    const line = linesByPath
      .get(sourcePath)
      ?.findIndex((candidate) => candidate.includes(anchor));
    if (line === undefined || line === -1)
      issues.push(
        `${sourcePath} lacks required cross-chapter pressure anchor ${anchor}.`,
      );
    else
      crossChapterPressure[kind] = {
        path: sourcePath,
        lineStart: line + 1,
        lineEnd: line + 1,
      };
  }
  return {
    status: issues.length === 0 ? "complete" : "unresolved",
    sourceDigests,
    crossChapterPressure,
    supplementalSpellSources,
    issues,
  };
}

function inventoriedSpellListEntries(lines, className, spellLevel) {
  const entries = spellListEntries(lines, className, spellLevel);
  if (!laterFrontierSpellPressureLevels.includes(spellLevel)) return entries;
  return classSpellLevelIsReachableByCharacterLevel(
    lines,
    className,
    spellLevel,
    maxMiningCharacterLevel,
  )
    ? entries
    : [];
}

function findAuthored(root) {
  const contentDir = path.join(root, "packages/surface/content");
  return new Map(
    fs
      .readdirSync(contentDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .map((entry) => {
        const relativePath = `packages/surface/content/${entry.name}`;
        const record = JSON.parse(
          fs.readFileSync(path.join(root, relativePath), "utf8"),
        );
        return [
          record.id,
          {
            unitId: record.id,
            kind: record.kind,
            sourceRecordPath: relativePath,
            provenance: record.provenance,
            executableMechanics: Boolean(record.mechanics),
            rawRecord: record,
          },
        ];
      }),
  );
}

function rowWithCanonicalFeatGrantOccurrence(row, authored) {
  if (
    row.rowKind !== "class-feature-grant" ||
    authored.has(row.candidateUnitId)
  ) {
    return row;
  }
  const classUnit = authored.get(`class_${slug(row.className)}`)?.rawRecord;
  const level = Number(row.levelBand.replace(/^level-/, ""));
  if (
    classUnit?.kind !== "class" ||
    classUnit.className !== slug(row.className) ||
    !Number.isInteger(level)
  )
    return row;
  const matching = classUnit.featureGrants
    .filter((grant) => grant.level === level)
    .flatMap((grant) => {
      const feature = authored.get(grant.unitId)?.rawRecord;
      // This report joins a source-mined identity to its authored acquisition
      // grant. Runtime dispatch remains owned by the selected feat's mechanics.
      return feature?.kind === "class_feature" &&
        feature.className === classUnit.className &&
        feature.mechanics?.family === "passive" &&
        feature.mechanics.grants.some(
          (effect) => effect.kind === "grant_feat",
        ) &&
        row.concept === `${row.className} ${feature.name}`
        ? [feature.id]
        : [];
    });
  return matching.length === 1 ? { ...row, candidateUnitId: matching[0] } : row;
}

function authoredUnitForRow(row, authored) {
  if (!row.candidateUnitId) return undefined;
  if (row.rowKind === "subclass-selection") {
    return subclassSelectionFactForRow(row, authored)?.classUnit;
  }
  const authoredUnit = authored.get(row.candidateUnitId);
  if (authoredUnit === undefined) return undefined;
  if (
    row.rowKind === "spell-access" &&
    authoredUnit.rawRecord?.spellcasting === undefined
  ) {
    return undefined;
  }
  return authoredUnit;
}

function catalogAdmissionForRow(row, authored, installedIds) {
  if (!row.candidateUnitId) return { state: "not-applicable" };
  if (row.rowKind === "subclass-selection") {
    const selectionFact = subclassSelectionFactForRow(row, authored);
    if (selectionFact === undefined) {
      return { state: "not-installed", unitId: row.candidateUnitId };
    }
    return installedIds.has(row.candidateUnitId) &&
      selectionFact.optionIds.every((optionId) => installedIds.has(optionId))
      ? { state: "installed", unitId: row.candidateUnitId }
      : { state: "not-installed", unitId: row.candidateUnitId };
  }
  if (
    row.rowKind === "spell-access" &&
    authoredUnitForRow(row, authored) === undefined
  ) {
    return { state: "not-installed", unitId: row.candidateUnitId };
  }
  return installedIds.has(row.candidateUnitId)
    ? { state: "installed", unitId: row.candidateUnitId }
    : { state: "not-installed", unitId: row.candidateUnitId };
}

function subclassSelectionFactForRow(row, authored) {
  const audit = subclassSelectionAuditForRow(row, authored);
  return audit.state === "level-3-choice-and-options-authored"
    ? {
        classUnit: audit.classUnit,
        optionIds: audit.optionUnitIds,
        optionUnits: audit.optionUnits,
      }
    : undefined;
}

function subclassSelectionStateForRow(row, authored, installedIds) {
  if (row.rowKind !== "subclass-selection") return undefined;
  const audit = subclassSelectionAuditForRow(row, authored);
  if (audit.state !== "level-3-choice-and-options-authored") {
    return audit;
  }
  return {
    state:
      installedIds.has(row.candidateUnitId) &&
      audit.optionUnitIds.every((optionId) => installedIds.has(optionId))
        ? "choice-and-options-installed"
        : "choice-authored-options-not-installed",
    optionUnitIds: audit.optionUnitIds,
  };
}

function subclassSelectionAuditForRow(row, authored) {
  if (row.rowKind !== "subclass-selection" || !row.candidateUnitId) {
    return { state: "not-subclass-selection-row" };
  }
  const classUnit = authored.get(row.candidateUnitId);
  if (classUnit === undefined) return { state: "missing-class-record" };
  const choices = classUnit.rawRecord?.subclassChoices;
  if (!Array.isArray(choices)) {
    return { state: "missing-subclass-choice-list" };
  }
  const choice = choices.find(
    (candidate) => candidate?.level === subclassSelectionLevel,
  );
  if (choice === undefined) return { state: "missing-level-3-choice" };
  if (!Array.isArray(choice.options)) {
    return { state: "level-3-choice-options-not-authored" };
  }
  if (choice.options.length === 0) {
    return { state: "level-3-choice-empty-options" };
  }
  if (
    choice.options.some(
      (optionId) => typeof optionId !== "string" || optionId.length === 0,
    )
  ) {
    return { state: "level-3-choice-invalid-option-ids" };
  }
  const missingOptionUnitIds = choice.options.filter(
    (optionId) => !authored.has(optionId),
  );
  if (missingOptionUnitIds.length > 0) {
    return {
      state: "level-3-choice-missing-option-records",
      optionUnitIds: choice.options,
      missingOptionUnitIds,
    };
  }
  return {
    state: "level-3-choice-and-options-authored",
    classUnit,
    optionUnitIds: choice.options,
    optionUnits: choice.options.map((optionId) => authored.get(optionId)),
  };
}

function sourceReference(sourcePath, startLine, endLine = startLine) {
  return {
    path: sourcePath,
    lineStart: startLine,
    lineEnd: endLine,
  };
}

function classifyFeature(name) {
  if (name === "Spellcasting") return "spell-access";
  if (subclassSpellAccessFeatureNames.has(name)) return "subclass-spell-access";
  if (name === "Weapon Mastery") return "mastery-pressure";
  return "class-feature";
}

function candidateUnitIdForFeature(classSlug, featureName, level) {
  if (featureName === "Ability Score Improvement") {
    return `${classSlug}_ability_score_improvement_l${level}`;
  }
  if (featureName === "Spellcasting" || featureName === "Pact Magic") {
    return `class_${classSlug}`;
  }
  return `${classSlug}_${slug(featureName)}`;
}

function rowCategory(rowKind) {
  const categories = {
    "class-container": "class container",
    "class-narrative": "fluff/non-runtime text",
    "class-table-summary": "character-creation or progression mechanic",
    "subclass-selection": "subclass selection",
    "subclass-feature-grant": "subclass feature",
    "subclass-spell-access": "spell access/list pressure",
    "core-trait": "character-creation or progression mechanic",
    "multiclass-entry": "character-creation or progression mechanic",
    "class-feature-grant": "class feature",
    "spell-access": "spell access/list pressure",
    "spell-unit-pressure": "spell Unit pressure",
    "equipment-pressure": "equipment/weapon/armor pressure",
    "mastery-pressure": "mastery pressure",
  };
  return categories[rowKind] ?? "unsupported/out of promoted scope";
}

function classContainerRowId(row) {
  return `srd521:classes:level-1:class-container:${slug(row.className)}_class_container`;
}

function characterCreationOwnership(row) {
  if (classContainerOwnedCreationRowKinds.has(row.rowKind)) {
    return {
      state: "class-container-owned-source-fact",
      owner: "Surface class container",
      evidenceBoundary:
        "Character-creation-runtime evidence is row-level only after the SRD class container is authored, installed, and exercised by a support profile.",
      classContainerRowId: classContainerRowId(row),
    };
  }
  if (row.rowKind === "class-table-summary") {
    return {
      state: "non-runtime-table-summary",
      owner: "not-applicable",
      evidenceBoundary:
        "The feature table summarizes level progression; narrower class trait, feature, spell-access, mastery, and equipment rows own executable evidence.",
    };
  }
  return undefined;
}

function surfaceGate(row, ownerEvidenceSources, installedIds) {
  const installedClassification = installedOwnerClassification(
    row,
    ownerEvidenceSources,
    installedIds,
  );
  if (installedClassification?.kind === "needs-surface-widening") {
    return {
      state: "current-surface-cannot-express-mechanics-yet",
      missingConstruct: installedClassification.missingConstruct,
    };
  }
  if (
    row.rowKind === "spell-unit-pressure" &&
    installedClassification?.kind === "catalog-only-closure"
  ) {
    return {
      state: "outside-surface-runtime-mechanics",
      missingConstruct: undefined,
    };
  }
  const spellUnitClassification = spellUnitMissingClassifications.get(
    row.candidateUnitId,
  );
  if (spellUnitClassification?.kind === "needs-surface-widening") {
    return {
      state: "current-surface-cannot-express-mechanics-yet",
      missingConstruct: spellUnitClassification.missingConstruct,
    };
  }
  if (
    spellUnitClassification?.kind === "catalog-only-closure" ||
    spellUnitClassification?.kind === missingAuthoredRuntimeClosureKind
  ) {
    return {
      state: "outside-surface-runtime-mechanics",
      missingConstruct: undefined,
    };
  }
  const classContainerBlocker = classContainerSurfaceBlockers.get(row.id);
  if (classContainerBlocker !== undefined) {
    return {
      state: "current-surface-cannot-express-mechanics-yet",
      missingConstruct: classContainerBlocker,
    };
  }
  const classFeatureBlocker = classFeatureSurfaceBlockers.get(row.id);
  if (classFeatureBlocker !== undefined) {
    return {
      state: "current-surface-cannot-express-mechanics-yet",
      missingConstruct: classFeatureBlocker,
    };
  }
  const spellAccessBlocker = spellAccessSurfaceBlockers.get(row.id);
  if (spellAccessBlocker !== undefined) {
    return {
      state: "current-surface-cannot-express-mechanics-yet",
      missingConstruct: spellAccessBlocker,
    };
  }
  if (nonRuntimeKinds.has(row.rowKind)) {
    return {
      state: "outside-surface-runtime-mechanics",
      missingConstruct: undefined,
    };
  }
  if (exactSurfaceKinds.has(row.rowKind)) {
    return {
      state: "current-surface-can-express-source-facts",
      missingConstruct: undefined,
    };
  }
  if (row.rowKind === "mastery-pressure") {
    return {
      state: "current-surface-can-express-source-facts",
      missingConstruct: undefined,
    };
  }
  return {
    state: "current-surface-cannot-express-mechanics-yet",
    missingConstruct: `missing ${row.rowKind} Surface construct`,
  };
}

function finalDisposition(row, authored, installedIds, ownerEvidenceSources) {
  if (nonRuntimeKinds.has(row.rowKind)) return "non-runtime";
  if (rowNeedsSurfaceWidening(row, ownerEvidenceSources, installedIds))
    return "needs-surface-widening";
  const levelThreeClassification = levelThreeClassOwnerClassification(
    row,
    ownerEvidenceSources,
  );
  if (levelThreeClassification?.kind === "catalog-only-closure") {
    return "catalog-only/dead-for-now";
  }
  const levelFourClassification = levelFourClassOwnerClassification(
    row,
    ownerEvidenceSources,
  );
  if (levelFourClassification?.kind === "catalog-only-closure") {
    return "catalog-only/dead-for-now";
  }
  const classProgressionClassification = classProgressionOwnerClassification(
    row,
    ownerEvidenceSources,
  );
  if (classProgressionClassification?.kind === "catalog-only-closure") {
    return "catalog-only/dead-for-now";
  }
  const spellUnitClassification = spellUnitMissingClassifications.get(
    row.candidateUnitId,
  );
  if (spellUnitClassification?.kind === "catalog-only-closure") {
    if (hasMissingAuthoredRuntimeClosure(row, authored, ownerEvidenceSources)) {
      return missingAuthoredRuntimeClosedDisposition;
    }
    return "catalog-only/dead-for-now";
  }
  if (spellUnitClassification?.kind === missingAuthoredRuntimeClosureKind) {
    if (hasMissingAuthoredRuntimeClosure(row, authored, ownerEvidenceSources)) {
      return missingAuthoredRuntimeClosedDisposition;
    }
    return "missing-authored-record";
  }
  if (!row.candidateUnitId) return "needs-surface-widening";
  if (authoredUnitForRow(row, authored) === undefined) {
    if (levelThreeClassification?.kind === "evidence-required") {
      return levelThreeFollowUpRequiredDisposition;
    }
    if (levelFourClassification?.kind === "evidence-required") {
      return levelFourFollowUpRequiredDisposition;
    }
    if (classProgressionClassification?.kind === "evidence-required") {
      return classProgressionFollowUpRequiredDisposition;
    }
    return "missing-authored-record";
  }
  if (
    catalogAdmissionForRow(row, authored, installedIds).state !== "installed"
  ) {
    if (levelThreeClassification?.kind === "evidence-required") {
      return levelThreeFollowUpRequiredDisposition;
    }
    if (levelFourClassification?.kind === "evidence-required") {
      return levelFourFollowUpRequiredDisposition;
    }
    if (classProgressionClassification?.kind === "evidence-required") {
      return classProgressionFollowUpRequiredDisposition;
    }
    const claim = row.candidateUnitId
      ? ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim
      : undefined;
    const battleReadinessClosure = battleReadinessClosureFromUnitClaim(claim);
    if (
      row.rowKind === "spell-unit-pressure" &&
      battleReadinessClosure !== undefined
    ) {
      return "catalog-only/dead-for-now";
    }
    if (
      row.rowKind === "spell-unit-pressure" &&
      (spellUnitExecutableFollowUps.has(row.candidateUnitId) ||
        claimFollowUpTasks(claim).length > 0)
    ) {
      return "catalog-authored-executable-follow-up";
    }
    if (
      row.rowKind === "spell-unit-pressure" &&
      laterFrontierSpellPressureLevelBands.has(row.levelBand)
    ) {
      return catalogAuthoredReviewRequiredDisposition;
    }
    return "catalog-only/dead-for-now";
  }
  const installedClassification = installedOwnerClassification(
    row,
    ownerEvidenceSources,
    installedIds,
  );
  if (installedClassification?.kind === "evidence-present") {
    return "catalog-installed-owner-evidence-present";
  }
  if (installedClassification?.kind === "evidence-required") {
    return "catalog-installed-owner-evidence-required";
  }
  if (installedClassification?.kind === "catalog-only-closure") {
    return "catalog-only/dead-for-now";
  }
  return "catalog-installed-needs-owner-evidence";
}

function hasMissingAuthoredRuntimeClosure(row, authored, ownerEvidenceSources) {
  if (row.rowKind !== "spell-unit-pressure") return false;
  if (authoredUnitForRow(row, authored) !== undefined) return false;
  const claim = row.candidateUnitId
    ? ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim
    : undefined;
  return battleReadinessClosureFromUnitClaim(claim) !== undefined;
}

function nextAction(
  row,
  disposition,
  gate,
  ownerEvidenceSources,
  installedIds,
) {
  const installedClassification = installedOwnerClassification(
    row,
    ownerEvidenceSources,
    installedIds,
  );
  if (disposition === "catalog-installed-owner-evidence-present") {
    return "Owner-specific operational evidence is classified and present.";
  }
  if (disposition === "catalog-installed-owner-evidence-required") {
    return installedClassification.requirement;
  }
  if (disposition === "catalog-installed-needs-owner-evidence") {
    return "Classify the operational owner and add owner-specific evidence, or explicitly close as catalog-only.";
  }
  if (disposition === "catalog-authored-executable-follow-up") {
    const followUp = spellUnitExecutableFollowUps.get(row.candidateUnitId);
    if (followUp !== undefined) {
      return `Promote follow-up batch ${followUp.id}: ${followUp.nextAction}`;
    }
    const claim = row.candidateUnitId
      ? ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim
      : undefined;
    const followUpTasks = claimFollowUpTasks(claim);
    if (followUpTasks.length > 0) {
      return followUpTaskRequirement(followUpTasks);
    }
    return "Promote the executable follow-up split named by the Unit claim.";
  }
  if (disposition === levelThreeFollowUpRequiredDisposition) {
    return installedClassification.requirement;
  }
  if (disposition === levelFourFollowUpRequiredDisposition) {
    return installedClassification.requirement;
  }
  if (disposition === classProgressionFollowUpRequiredDisposition) {
    return installedClassification.requirement;
  }
  if (disposition === catalogAuthoredReviewRequiredDisposition) {
    return "Record a checker-visible runtime-detached closure or split a precise executable follow-up before counting this later-frontier spell row as accepted.";
  }
  if (disposition === missingAuthoredRuntimeClosedDisposition) {
    const spellUnitClassification = spellUnitMissingClassifications.get(
      row.candidateUnitId,
    );
    return (
      spellUnitClassification?.reason ??
      "Missing authored Surface record is explicitly closed outside current battle-runtime support."
    );
  }
  if (
    disposition === "catalog-only/dead-for-now" &&
    installedClassification?.kind === "catalog-only-closure"
  )
    return installedClassification.reason;
  if (disposition === "non-runtime")
    return "No runtime work; keep classification as explicit closure.";
  if (disposition === "catalog-only/dead-for-now") {
    const catalogOnlyClosure = catalogOnlyClosures.get(row.id);
    if (catalogOnlyClosure !== undefined) return catalogOnlyClosure.reason;
    const spellUnitClassification = spellUnitMissingClassifications.get(
      row.candidateUnitId,
    );
    if (spellUnitClassification?.kind === "catalog-only-closure") {
      return spellUnitClassification.reason;
    }
    const claim = row.candidateUnitId
      ? ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim
      : undefined;
    const battleReadinessClosure = battleReadinessClosureFromUnitClaim(claim);
    if (battleReadinessClosure !== undefined) {
      return battleReadinessClosure.reason;
    }
    return "Decide whether to admit/support, or keep catalog-only closure counted.";
  }
  if (disposition === "missing-authored-record") {
    const spellUnitClassification = spellUnitMissingClassifications.get(
      row.candidateUnitId,
    );
    if (spellUnitClassification?.kind === "authoring-ready") {
      return spellUnitClassification.nextAction;
    }
    const ownership = characterCreationOwnership(row);
    if (ownership?.state === "class-container-owned-source-fact") {
      const classContainerBlocker = classContainerSurfaceBlockers.get(
        ownership.classContainerRowId,
      );
      if (classContainerBlocker !== undefined) {
        return `Do not author a standalone record for this character-creation fact; unblock the SRD class container by widening Surface: ${classContainerBlocker}.`;
      }
      return "Do not author a standalone record for this character-creation fact; author the SRD class container record and let row-level character-creation evidence come from runtime support-profile coverage.";
    }
    return "Author an SRD-provenance Surface record or explicitly close the row.";
  }
  if (disposition === "needs-surface-widening")
    return `Widen Surface: ${withoutTrailingPeriod(gate.missingConstruct)}.`;
  return "Classify owner-specific evidence before implementation.";
}

function installedOwnerClassification(row, ownerEvidenceSources, installedIds) {
  const spellUnitClassification = installedSpellUnitOwnerClassification(
    row,
    ownerEvidenceSources,
    installedIds,
  );
  if (spellUnitClassification !== undefined) return spellUnitClassification;
  const classProgressionClassification = classProgressionOwnerClassification(
    row,
    ownerEvidenceSources,
  );
  if (classProgressionClassification !== undefined)
    return classProgressionClassification;
  const levelFourClassClassification = levelFourClassOwnerClassification(
    row,
    ownerEvidenceSources,
  );
  if (levelFourClassClassification !== undefined)
    return levelFourClassClassification;
  const levelThreeClassClassification = levelThreeClassOwnerClassification(
    row,
    ownerEvidenceSources,
  );
  if (levelThreeClassClassification !== undefined)
    return levelThreeClassClassification;
  const levelTwoClassFeatureClassification =
    installedLevelTwoClassFeatureOwnerClassification(row, ownerEvidenceSources);
  if (levelTwoClassFeatureClassification !== undefined)
    return levelTwoClassFeatureClassification;
  return installedLevelOneOwnerClassification(row, ownerEvidenceSources);
}

function classProgressionOwnerClassification(row, ownerEvidenceSources) {
  if (
    !classProgressionFrontierLevelBands.has(row.levelBand) ||
    row.rowKind === "class-table-summary" ||
    row.rowKind === "spell-unit-pressure"
  ) {
    return undefined;
  }
  const characterCreationEvidence = ownerEvidenceSources.characterCreation.get(
    row.id,
  );
  if (characterCreationEvidence) {
    return {
      kind: "evidence-present",
      owner: "character-creation-runtime",
      evidence: characterCreationEvidence,
    };
  }
  const characterSheetEvidence = ownerEvidenceSources.characterSheet.get(
    row.id,
  );
  if (characterSheetEvidence) {
    return {
      kind: "evidence-present",
      owner: "character-sheet-runtime",
      evidence: characterSheetEvidence,
    };
  }
  const claim = row.candidateUnitId
    ? ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim
    : undefined;
  const unitLevelOperationalEvidence = row.candidateUnitId
    ? ownerEvidenceSources.battleRuntime.get(row.candidateUnitId)
    : undefined;
  if (unitLevelOperationalEvidence) {
    return {
      kind: "evidence-present",
      owner: unitLevelOperationalEvidenceOwner(
        claim,
        unitLevelOperationalEvidence,
      ),
      evidence: unitLevelOperationalEvidence,
    };
  }
  if (claim?.tag === "needs-surface-widening") {
    return {
      kind: "needs-surface-widening",
      owner: "Surface class progression feature plus promoted runtime owner",
      missingConstruct: claim.issue,
    };
  }
  const followUpTasks = claimFollowUpTasks(claim);
  if (claim?.tag === "unsupported-profile" && followUpTasks.length > 0) {
    return {
      kind: "evidence-required",
      owner: followUpTaskOwners(followUpTasks),
      requirement: followUpTaskRequirement(followUpTasks),
    };
  }
  if (
    claim?.tag === "unsupported-profile" &&
    isBattleReadinessClosure(claim.battleReadinessClosure)
  ) {
    return {
      kind: "catalog-only-closure",
      owner: claim.battleReadinessClosure.owner,
      reason: claim.battleReadinessClosure.reason ?? claim.reason,
    };
  }
  return {
    kind: "evidence-required",
    owner: "future class progression feature owner",
    requirement:
      "Promote or explicitly close this class progression feature by authoring the SRD feature record when missing, identifying the Character Sheet, character-creation, or battle-runtime owner, and adding checker-readable owner evidence before treating this mined row as supported.",
  };
}

function unitLevelOperationalEvidenceOwner(claim, evidence) {
  const profileOwners = unitEvidenceOwnersFromClaimProfiles(claim);
  if (profileOwners.length > 0) {
    return profileOwners.join("; ");
  }
  const pathOwners = unitEvidenceOwnersFromPaths(evidence);
  if (pathOwners.length > 0) {
    return pathOwners.join("; ");
  }
  return "unit-level operational evidence";
}

function unitEvidenceOwnersFromClaimProfiles(claim) {
  if (!Array.isArray(claim?.profileIds) || claim.profileIds.length === 0) {
    return [];
  }
  if (
    !claim.profileIds.every((profileId) =>
      unitEvidenceProfileOwners.some(({ profileIdPrefix }) =>
        profileId.startsWith(profileIdPrefix),
      ),
    )
  ) {
    return [];
  }
  return unitEvidenceProfileOwners
    .filter(({ profileIdPrefix }) =>
      claim.profileIds.some((profileId) =>
        profileId.startsWith(profileIdPrefix),
      ),
    )
    .map(({ owner }) => owner);
}

function unitEvidenceOwnersFromPaths(evidence) {
  return unitEvidenceOwnerPathFragments
    .filter(({ pathFragment }) => evidence.includes(pathFragment))
    .map(({ owner }) => owner);
}

function levelFourClassOwnerClassification(row, ownerEvidenceSources) {
  if (
    row.levelBand !== "level-4" ||
    row.rowKind === "class-table-summary" ||
    row.rowKind === "spell-unit-pressure"
  ) {
    return undefined;
  }
  const characterCreationEvidence = ownerEvidenceSources.characterCreation.get(
    row.id,
  );
  if (characterCreationEvidence) {
    return {
      kind: "evidence-present",
      owner: "character-creation-runtime",
      evidence: characterCreationEvidence,
    };
  }
  const characterSheetEvidence = ownerEvidenceSources.characterSheet.get(
    row.id,
  );
  if (characterSheetEvidence) {
    return {
      kind: "evidence-present",
      owner: "character-sheet-runtime",
      evidence: characterSheetEvidence,
    };
  }
  const claim = row.candidateUnitId
    ? ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim
    : undefined;
  const battleRuntimeEvidence = row.candidateUnitId
    ? ownerEvidenceSources.battleRuntime.get(row.candidateUnitId)
    : undefined;
  if (battleRuntimeEvidence) {
    return {
      kind: "evidence-present",
      owner: "battle-runtime",
      evidence: battleRuntimeEvidence,
    };
  }
  if (claim?.tag === "needs-surface-widening") {
    return {
      kind: "needs-surface-widening",
      owner: "Surface class feature plus promoted runtime owner",
      missingConstruct: claim.issue,
    };
  }
  const followUpTasks = claimFollowUpTasks(claim);
  if (claim?.tag === "unsupported-profile" && followUpTasks.length > 0) {
    return {
      kind: "evidence-required",
      owner: followUpTaskOwners(followUpTasks),
      requirement: followUpTaskRequirement(followUpTasks),
    };
  }
  if (
    claim?.tag === "unsupported-profile" &&
    isBattleReadinessClosure(claim.battleReadinessClosure)
  ) {
    return {
      kind: "catalog-only-closure",
      owner: claim.battleReadinessClosure.owner,
      reason: claim.battleReadinessClosure.reason ?? claim.reason,
    };
  }
  return {
    kind: "evidence-required",
    owner: "future level-4 class feature owner",
    requirement:
      "Promote or explicitly close this level-4 class feature by authoring the SRD feature record when missing, identifying the Character Sheet, character-creation, or battle-runtime owner, and adding checker-readable owner evidence before treating this row as supported.",
  };
}

function levelThreeClassOwnerClassification(row, ownerEvidenceSources) {
  if (
    row.levelBand !== "level-3" ||
    row.rowKind === "class-table-summary" ||
    row.rowKind === "spell-unit-pressure"
  ) {
    return undefined;
  }
  if (row.rowKind === "subclass-selection") {
    const characterCreationEvidence =
      ownerEvidenceSources.characterCreation.get(row.id);
    if (characterCreationEvidence) {
      return {
        kind: "evidence-present",
        owner: "character-creation-runtime",
        evidence: characterCreationEvidence,
      };
    }
    return {
      kind: "evidence-required",
      owner: "future selected-subclass progression/finalization owner",
      requirement:
        "Promote class-specific level-3 selected-subclass progression and finalization support that retains the selected subclass identity in Character Creation without treating catalog admission as runtime support; split any subclass Spell Access or subclass feature ownership into its own executable row before projecting those mechanics.",
    };
  }
  if (row.rowKind === "subclass-spell-access") {
    const claim = row.candidateUnitId
      ? ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim
      : undefined;
    const characterSheetEvidence = ownerEvidenceSources.characterSheet.get(
      row.id,
    );
    const profileOwnerClassification =
      claimedLevelTwoClassFeatureProfileOwnerClassification(claim, [
        {
          profileIdPrefix: characterSheetProfileIdPrefix,
          owner: "character-sheet-runtime",
          evidence: characterSheetEvidence,
          requirement:
            "Add checker-readable character-sheet owner evidence before treating this subclass Spell Access row as operationally supported.",
        },
      ]);
    if (profileOwnerClassification !== undefined) {
      return profileOwnerClassification;
    }
    const followUpTasks = claimFollowUpTasks(claim);
    if (claim?.tag === "unsupported-profile" && followUpTasks.length > 0) {
      return {
        kind: "evidence-required",
        owner: followUpTaskOwners(followUpTasks),
        requirement: followUpTaskRequirement(followUpTasks),
      };
    }
    if (
      claim?.tag === "unsupported-profile" &&
      isBattleReadinessClosure(claim.battleReadinessClosure)
    ) {
      return {
        kind: "catalog-only-closure",
        owner: claim.battleReadinessClosure.owner,
        reason: claim.battleReadinessClosure.reason ?? claim.reason,
      };
    }
    if (
      row.id ===
      "srd521:classes:level-3:subclass-spell-access:druid_circle_of_the_land_spells"
    ) {
      return {
        kind: "evidence-required",
        owner: "future Druid land-choice Spell Access owner",
        requirement:
          "Promote a Druid Circle of the Land Spell Access progression split that preserves the Long Rest land-type choice before deriving the prepared spells for the character's Druid level and lower; keep this character-owned Spell Access separate from individual Spell Definition spell-list pressure and spell invocation runtime support.",
      };
    }
    return {
      kind: "evidence-required",
      owner: "future subclass always-prepared Spell Access owner",
      requirement:
        "Promote a subclass Spell Access progression split that models level-gated always-prepared subclass spells as character-owned Spell Access, separate from individual Spell Definition spell-list pressure and spell invocation runtime support.",
    };
  }
  if (
    row.rowKind === "class-feature-grant" ||
    row.rowKind === "subclass-feature-grant"
  ) {
    const characterCreationEvidence =
      ownerEvidenceSources.characterCreation.get(row.id);
    if (characterCreationEvidence) {
      return {
        kind: "evidence-present",
        owner: "character-creation-runtime",
        evidence: characterCreationEvidence,
      };
    }
    const characterSheetEvidence = ownerEvidenceSources.characterSheet.get(
      row.id,
    );
    if (characterSheetEvidence) {
      return {
        kind: "evidence-present",
        owner: "character-sheet-runtime",
        evidence: characterSheetEvidence,
      };
    }
    const claim = row.candidateUnitId
      ? ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim
      : undefined;
    const battleRuntimeEvidence = row.candidateUnitId
      ? ownerEvidenceSources.battleRuntime.get(row.candidateUnitId)
      : undefined;
    const closedDeferredMechanics = claimClosedDeferredMechanics(claim);
    if (battleRuntimeEvidence && closedDeferredMechanics !== undefined) {
      return {
        kind: "evidence-present",
        owner: "battle-runtime admission plus closed delegated owners",
        evidence: `${battleRuntimeEvidence}; residual delegated owners closed by Unit claim: ${closedDeferredMechanics.owner} (${closedDeferredMechanics.reason})`,
      };
    }
    const levelThreeClassFeatureSplit = levelThreeClassFeatureOwnerSplits.get(
      row.id,
    );
    if (levelThreeClassFeatureSplit !== undefined) {
      return {
        kind: "evidence-required",
        ...levelThreeClassFeatureSplit,
      };
    }
  }
  const claim = row.candidateUnitId
    ? ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim
    : undefined;
  const battleRuntimeEvidence = row.candidateUnitId
    ? ownerEvidenceSources.battleRuntime.get(row.candidateUnitId)
    : undefined;
  if (battleRuntimeEvidence) {
    return {
      kind: "evidence-present",
      owner: "battle-runtime",
      evidence: battleRuntimeEvidence,
    };
  }
  if (
    claim?.tag === "unsupported-profile" &&
    isBattleReadinessClosure(claim.battleReadinessClosure)
  ) {
    return {
      kind: "catalog-only-closure",
      owner: claim.battleReadinessClosure.owner,
      reason: claim.battleReadinessClosure.reason ?? claim.reason,
    };
  }
  if (claim?.tag === "needs-surface-widening") {
    return {
      kind: "needs-surface-widening",
      owner: "Surface class/subclass feature plus promoted runtime owner",
      missingConstruct: claim.issue,
    };
  }
  const followUpTasks = claimFollowUpTasks(claim);
  if (claim?.tag === "unsupported-profile" && followUpTasks.length > 0) {
    return {
      kind: "evidence-required",
      owner: followUpTaskOwners(followUpTasks),
      requirement: followUpTaskRequirement(followUpTasks),
    };
  }
  return {
    kind: "evidence-required",
    owner: "future class/subclass feature owner",
    requirement:
      "Promote a focused level-3 class or subclass feature split that authors the SRD feature record when missing, identifies the character-creation or battle-runtime owner, and adds checker-readable owner evidence before treating this row as supported.",
  };
}

function installedLevelTwoClassFeatureOwnerClassification(
  row,
  ownerEvidenceSources,
) {
  if (row.levelBand !== "level-2" || row.rowKind !== "class-feature-grant") {
    return undefined;
  }
  const claim = row.candidateUnitId
    ? ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim
    : undefined;
  const characterSheetEvidence = ownerEvidenceSources.characterSheet.get(
    row.id,
  );
  const characterCreationEvidence = ownerEvidenceSources.characterCreation.get(
    row.id,
  );
  const battleRuntimeEvidence = ownerEvidenceSources.battleRuntime.get(
    row.candidateUnitId,
  );
  const followUpTasks = claimFollowUpTasks(claim);
  if (claim?.tag === "unsupported-profile" && followUpTasks.length > 0) {
    return {
      kind: "evidence-required",
      owner: followUpTaskOwners(followUpTasks),
      requirement: followUpTaskRequirement(followUpTasks),
    };
  }
  const profileOwnerClassification =
    claimedLevelTwoClassFeatureProfileOwnerClassification(claim, [
      {
        profileIdPrefix: characterCreationProfileIdPrefix,
        owner: "character-creation-runtime",
        evidence: characterCreationEvidence,
        requirement:
          "Add checker-readable character-creation owner evidence before treating this level-2 class feature as operationally supported.",
      },
      {
        profileIdPrefix: characterSheetProfileIdPrefix,
        owner: "character-sheet-runtime",
        evidence: characterSheetEvidence,
        requirement:
          "Add checker-readable character-sheet owner evidence before treating this level-2 class feature as operationally supported.",
      },
      ...(levelTwoBattleRuntimeOwnerEvidenceUnitIds.has(row.candidateUnitId)
        ? [
            {
              profileIdPrefix: unitFeatureProfileIdPrefix,
              owner: "battle-runtime",
              evidence: battleRuntimeEvidence,
              requirement:
                "Add a supported-profile Unit claim plus deterministic admission/projection evidence before treating this level-2 class feature as operationally supported.",
            },
          ]
        : []),
    ]);
  if (profileOwnerClassification !== undefined) {
    return profileOwnerClassification;
  }
  if (!levelTwoBattleRuntimeOwnerEvidenceUnitIds.has(row.candidateUnitId)) {
    return undefined;
  }
  if (battleRuntimeEvidence) {
    return {
      kind: "evidence-present",
      owner: "battle-runtime",
      evidence: battleRuntimeEvidence,
    };
  }
  return {
    kind: "evidence-required",
    owner: "battle-runtime",
    requirement:
      "Add a supported-profile Unit claim plus deterministic admission/projection evidence before treating this level-2 class feature as operationally supported.",
  };
}

function claimedLevelTwoClassFeatureProfileOwnerClassification(
  claim,
  ownerProfiles,
) {
  if (
    !Array.isArray(claim?.profileIds) ||
    claim.profileIds.length === 0 ||
    !claim.profileIds.every((profileId) =>
      ownerProfiles.some(({ profileIdPrefix }) =>
        profileId.startsWith(profileIdPrefix),
      ),
    )
  ) {
    return undefined;
  }
  const claimedOwners = ownerProfiles.filter(({ profileIdPrefix }) =>
    claim.profileIds.some((profileId) => profileId.startsWith(profileIdPrefix)),
  );
  const missingOwners = claimedOwners.filter(({ evidence }) => !evidence);
  if (missingOwners.length > 0) {
    return {
      kind: "evidence-required",
      owner: missingOwners.map(({ owner }) => owner).join("; "),
      requirement: missingOwners
        .map(({ owner, requirement }) => `${owner}: ${requirement}`)
        .join(" "),
    };
  }
  const entries = claimedOwners.map(({ owner, evidence }) => ({
    owner,
    evidence,
  }));
  return {
    kind: "evidence-present",
    owner: entries.map(({ owner }) => owner).join("; "),
    evidence: entries.map(({ evidence }) => evidence).join(" "),
    entries,
  };
}

function installedSpellUnitOwnerClassification(
  row,
  ownerEvidenceSources,
  installedIds,
) {
  if (
    row.rowKind !== "spell-unit-pressure" ||
    !inventoriedSpellPressureLevelBands.has(row.levelBand) ||
    !row.candidateUnitId
  ) {
    return undefined;
  }
  const isInstalled = installedIds?.has(row.candidateUnitId) ?? false;
  if (
    !isInstalled &&
    !ownerEvidenceSources.unitClaims.has(row.candidateUnitId)
  ) {
    return undefined;
  }
  const characterSheetEvidence = ownerEvidenceSources.characterSheet.get(
    row.id,
  );
  if (characterSheetEvidence) {
    return {
      kind: "evidence-present",
      owner: "character-sheet-runtime",
      evidence: characterSheetEvidence,
    };
  }
  const battleRuntimeEvidence = ownerEvidenceSources.battleRuntime.get(
    row.candidateUnitId,
  );
  if (battleRuntimeEvidence) {
    return {
      kind: "evidence-present",
      owner: "battle-runtime spell invocation/projection",
      evidence: battleRuntimeEvidence,
    };
  }
  const claim = ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim;
  if (claim?.tag === "needs-surface-widening") {
    return {
      kind: "needs-surface-widening",
      owner:
        "Surface Spell Definition plus battle-runtime spell invocation/projection",
      missingConstruct: claim.issue,
    };
  }
  const battleReadinessClosure =
    claim?.tag === "unsupported-profile" &&
    isBattleReadinessClosure(claim.battleReadinessClosure)
      ? claim.battleReadinessClosure
      : undefined;
  const catalogOnlyClosure = installedSpellUnitCatalogOnlyClosures.get(
    row.candidateUnitId,
  );
  if (isInstalled && claim === undefined && catalogOnlyClosure !== undefined) {
    return catalogOnlyClosure;
  }
  const followUpTasks = claimFollowUpTasks(claim);
  if (battleReadinessClosure && isInstalled) {
    return {
      kind: "catalog-only-closure",
      owner: battleReadinessClosure.owner,
      reason: battleReadinessClosure.reason ?? claim.reason,
    };
  }
  if (claim?.tag === "unsupported-profile" && followUpTasks.length > 0) {
    return {
      kind: "evidence-required",
      owner: followUpTaskOwners(followUpTasks),
      requirement: followUpTaskRequirement(followUpTasks),
    };
  }
  if (battleReadinessClosure) {
    return {
      kind: "catalog-only-closure",
      owner: battleReadinessClosure.owner,
      reason: battleReadinessClosure.reason ?? claim.reason,
    };
  }
  if (claim?.tag === "unsupported-profile") {
    return {
      kind: "evidence-required",
      owner: "battle-runtime spell invocation/projection",
      requirement: `Unit matrix records unsupported-profile: ${withoutTrailingPeriod(
        claim.reason,
      )}. Add runtime support and deterministic admission/projection evidence before treating this installed Spell Definition as operationally supported.`,
    };
  }
  return {
    kind: "evidence-required",
    owner: "battle-runtime spell invocation/projection",
    requirement:
      "Add a supported-profile Unit claim plus deterministic admission/projection evidence before treating this installed Spell Definition as operationally supported.",
  };
}

function installedLevelOneOwnerClassification(row, ownerEvidenceSources) {
  if (row.levelBand !== "level-1") return undefined;
  const characterSheetEvidence = ownerEvidenceSources.characterSheet.get(
    row.id,
  );
  if (characterSheetEvidence) {
    return {
      kind: "evidence-present",
      owner: "character-sheet-runtime",
      evidence: characterSheetEvidence,
    };
  }
  const claim = row.candidateUnitId
    ? ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim
    : undefined;
  const characterCreationEvidence = ownerEvidenceSources.characterCreation.get(
    row.id,
  );
  if (
    characterCreationEvidence &&
    claimUsesOnlyProfilePrefix(claim, characterCreationProfileIdPrefix)
  ) {
    return {
      kind: "evidence-present",
      owner: "character-creation-runtime",
      evidence: characterCreationEvidence,
    };
  }
  const battleRuntimeEvidence = row.candidateUnitId
    ? ownerEvidenceSources.battleRuntime.get(row.candidateUnitId)
    : undefined;
  if (battleRuntimeEvidence) {
    return {
      kind: "evidence-present",
      owner: "battle-runtime",
      evidence: battleRuntimeEvidence,
    };
  }
  if (characterCreationEvidence) {
    return {
      kind: "evidence-present",
      owner: "character-creation-runtime",
      evidence: characterCreationEvidence,
    };
  }
  if (isPrimaryAbilityRow(row)) {
    const evidence = ownerEvidenceSources.sharedMulticlassPrimaryAbility;
    if (evidence !== undefined) {
      return {
        kind: "evidence-present",
        owner: sharedMulticlassPrimaryAbilityOwner,
        evidence,
      };
    }
    return {
      kind: "evidence-required",
      owner: sharedMulticlassPrimaryAbilityOwner,
      requirement:
        "Primary Ability source facts feed multiclass prerequisite checks; close this through the shared algebra rather than character-creation build projection.",
    };
  }
  const required = ownerEvidenceRequired.get(row.id);
  if (required) {
    return {
      kind: "evidence-required",
      ...required,
    };
  }
  const closure = catalogOnlyClosures.get(row.id);
  if (closure) {
    return {
      kind: "catalog-only-closure",
      ...closure,
    };
  }
  if (row.rowKind === "class-container") {
    return {
      kind: "evidence-required",
      owner: "Surface class container plus character-creation-runtime",
      requirement:
        "Class-container admission must not stand in for every class fact; keep using narrower trait, feature, spell-access, equipment, mastery, and multiclass rows where applicable as executable evidence boundaries.",
    };
  }
  if (characterCreationEvidenceRequiredRowKinds.has(row.rowKind)) {
    return {
      kind: "evidence-required",
      owner: "character-creation-runtime",
      requirement:
        "Add a checker-readable character-creation owner-evidence artifact that maps this SRD inventory row to discovery, fill, finalization, and build projection coverage; until then, tests alone are not durable row-level evidence.",
    };
  }
  return undefined;
}

function claimUsesOnlyProfilePrefix(claim, prefix) {
  return (
    Array.isArray(claim?.profileIds) &&
    claim.profileIds.length > 0 &&
    claim.profileIds.every((profileId) => profileId.startsWith(prefix))
  );
}

function isPrimaryAbilityRow(row) {
  return row.rowKind === "core-trait" && row.id.endsWith("_primary_ability");
}

function makeRow(input) {
  return {
    id: `srd521:${input.sourcePath
      .replace(/^\.references\/srd-5\.2\.1\//, "")
      .replace(/\.md$/, "")
      .toLowerCase()}:${input.levelBand}:${input.rowKind}:${slug(input.concept)}`,
    source: sourceReference(input.sourcePath, input.lineStart, input.lineEnd),
    className: input.className,
    levelBand: input.levelBand,
    rowKind: input.rowKind,
    category: rowCategory(input.rowKind),
    concept: input.concept,
    detail: input.detail,
    candidateUnitId: input.candidateUnitId,
    ...(input.progressionDeltas === undefined
      ? {}
      : { progressionDeltas: input.progressionDeltas }),
    ...(input.thresholdFacts === undefined
      ? {}
      : { thresholdFacts: input.thresholdFacts }),
    ...(input.relatedSources === undefined
      ? {}
      : { relatedSources: input.relatedSources }),
    ...(input.classAccess === undefined
      ? {}
      : { classAccess: input.classAccess }),
    ...(input.subclassUnitId === undefined
      ? {}
      : { subclassUnitId: input.subclassUnitId }),
  };
}

function classTableDeltaKind(columnName) {
  return /^\d+$/.test(columnName)
    ? { kind: "spell-slot-count", spellLevel: Number(columnName) }
    : { kind: "class-table-column", column: columnName };
}

function classTableProgressionDeltas({
  currentFeatureTable,
  previousFeatureTable,
}) {
  if (previousFeatureTable === undefined) return [];
  return currentFeatureTable.header
    .map((columnName, columnIndex) => {
      if (columnName === "Level" || columnName === "Class Features") {
        return undefined;
      }
      const previousValue = previousFeatureTable.row.cells[columnIndex];
      const currentValue = currentFeatureTable.row.cells[columnIndex];
      if (
        previousValue === undefined ||
        currentValue === undefined ||
        previousValue === currentValue
      ) {
        return undefined;
      }
      return {
        ...classTableDeltaKind(columnName),
        previousValue,
        currentValue,
        previousSource: sourceReference(
          classSourcePath,
          previousFeatureTable.row.line,
        ),
        currentSource: sourceReference(
          classSourcePath,
          currentFeatureTable.row.line,
        ),
      };
    })
    .filter(Boolean);
}

function progressionDeltaSignature(delta) {
  const label =
    delta.kind === "spell-slot-count"
      ? `${delta.kind}:${delta.spellLevel}`
      : `${delta.kind}:${delta.column}`;
  return `${label}:${delta.previousValue}->${delta.currentValue}`;
}

function sameStrings(left, right) {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function druidWildShapeThresholdFacts({ className, lines, level, sourcePath }) {
  if (className !== "Druid" || level !== 8) return undefined;
  const rows = tableRows(lines, /^(?:#### |\*\*)Beast Shapes(?:\*\*)?$/);
  const header = rows[0]?.cells ?? [];
  const levelColumn = header.indexOf("Druid Level");
  const knownFormsColumn = header.indexOf("Known Forms");
  const maxCrColumn = header.indexOf("Max CR");
  const flySpeedColumn = header.indexOf("Fly Speed");
  const thresholdRow = rows.find(
    (entry) => numericTableCell(entry.cells[levelColumn]) === level,
  );
  if (
    thresholdRow === undefined ||
    knownFormsColumn === -1 ||
    maxCrColumn === -1 ||
    flySpeedColumn === -1
  ) {
    return undefined;
  }
  return [
    {
      kind: "druid-wild-shape-beast-shapes-threshold",
      candidateUnitId: "druid_wild_shape",
      level,
      knownForms: thresholdRow.cells[knownFormsColumn],
      maxCr: thresholdRow.cells[maxCrColumn],
      flySpeed: thresholdRow.cells[flySpeedColumn],
      source: sourceReference(sourcePath, thresholdRow.line),
    },
  ];
}

function classRows(
  root,
  className,
  crossChapterPressure,
  supplementalSpellSources,
) {
  const sourcePath = classSourcePath;
  const allLines = readLines(root, sourcePath);
  const classStart = headingLine(allLines, new RegExp(`^## ${className}$`));
  if (classStart === undefined)
    throw new Error(`Missing ${className} class section`);
  const classEndIndex = allLines.findIndex(
    (line, index) => index >= classStart && /^## [^#]/.test(line),
  );
  const lines = allLines.map((line, index) =>
    index >= classStart - 1 && (classEndIndex === -1 || index < classEndIndex)
      ? line
      : "",
  );
  const classSlug = slug(className);
  const rows = [];
  const coreLine = headingLine(lines, /^(?:## |\*\*)Core .* Traits(?:\*\*)?$/);
  const becomingLine = headingLine(lines, /^#{2,3} Becoming a /);
  const featureHeadingsByLevel = new Map(
    inventoriedClassFeatureLevels.map((level) => [
      level,
      levelFeatureHeadings(lines, level, className),
    ]),
  );
  const previouslyMinedFeatureNames = new Set();
  const featureSourceByIdentity = new Map();

  rows.push(
    makeRow({
      sourcePath,
      className,
      levelBand: "level-1",
      rowKind: "class-container",
      concept: `${className} class container`,
      detail:
        "SRD class identity, core traits, level-1 feature grants, and class progression entry.",
      lineStart: coreLine ?? 1,
      lineEnd: becomingLine
        ? sectionRange(lines, becomingLine).endLine
        : coreLine,
      candidateUnitId: `class_${classSlug}`,
    }),
  );

  const coreTraitRows = tableRows(
    lines,
    /^(?:## |\*\*)Core .* Traits(?:\*\*)?$/,
  );
  for (const entry of coreTraitRows[0]?.header
    ? coreTraitRows.slice(1)
    : coreTraitRows) {
    const trait = entry.cells[0].replace(/\*/g, "");
    const rowKind =
      trait === "Starting Equipment" ? "equipment-pressure" : "core-trait";
    rows.push(
      makeRow({
        sourcePath,
        className,
        levelBand: "level-1",
        rowKind,
        concept: `${className} ${trait}`,
        detail: entry.cells[1],
        lineStart: entry.line,
        candidateUnitId: `class_${classSlug}`,
      }),
    );
  }

  const multiclassLine = headingLine(
    lines,
    /^#{3,4} As a Multiclass Character$/,
  );
  if (multiclassLine !== undefined) {
    rows.push(
      makeRow({
        sourcePath,
        className,
        levelBand: "level-1",
        rowKind: "multiclass-entry",
        concept: `${className} multiclass entry traits`,
        detail:
          "Multiclass entry grants listed under the class's level-1 onboarding section.",
        lineStart: multiclassLine,
        lineEnd: sectionRange(lines, multiclassLine).endLine,
        relatedSources: [
          { kind: "multiclassing", source: crossChapterPressure.multiclassing },
        ],
        candidateUnitId: `class_${classSlug}`,
      }),
    );
  }

  for (const level of inventoriedClassFeatureLevels) {
    const featureTable = classFeatureTableRow(lines, className, level);
    const featureHeadings = featureHeadingsByLevel.get(level) ?? [];
    const featureNamesWithSameLevelHeading = new Set(
      featureHeadings.map((feature) => featureIdentity(feature.name)),
    );
    if (featureTable) {
      const previousFeatureTable =
        level > 1
          ? classFeatureTableRow(lines, className, level - 1)
          : undefined;
      rows.push(
        makeRow({
          sourcePath,
          className,
          levelBand: `level-${level}`,
          rowKind: "class-table-summary",
          concept: `${className} level ${level} feature table row`,
          detail: featureTable.row.cells.join(" | "),
          lineStart: featureTable.row.line,
          relatedSources:
            level === 19
              ? [
                  {
                    kind: "class-advancement",
                    source: crossChapterPressure["class-advancement"],
                  },
                  {
                    kind: "epic-boon-feat-prerequisites",
                    source:
                      crossChapterPressure["epic-boon-feat-prerequisites"],
                  },
                ]
              : undefined,
          candidateUnitId: `class_${classSlug}`,
          progressionDeltas:
            level >= 8
              ? classTableProgressionDeltas({
                  currentFeatureTable: featureTable,
                  previousFeatureTable,
                })
              : undefined,
          thresholdFacts: druidWildShapeThresholdFacts({
            className,
            lines,
            level,
            sourcePath,
          }),
        }),
      );
      for (const featureName of featureTableNames(featureTable)) {
        if (
          featureNamesWithSameLevelHeading.has(featureName) ||
          !previouslyMinedFeatureNames.has(featureName)
        ) {
          continue;
        }
        const featureKind = classifyFeature(featureName);
        const featureSource = featureSourceByIdentity.get(featureName);
        rows.push(
          makeRow({
            sourcePath,
            className,
            levelBand: `level-${level}`,
            rowKind:
              featureKind === "class-feature"
                ? "class-feature-grant"
                : featureKind,
            concept: `${className} ${featureName}`,
            detail: `Level ${level} table-derived repeated class feature; the feature's dedicated rule text appears at an earlier level.`,
            lineStart: featureTable.row.line,
            relatedSources:
              featureSource === undefined
                ? undefined
                : [
                    {
                      kind: "dedicated-rule-text",
                      source: featureSource,
                    },
                  ],
            candidateUnitId: candidateUnitIdForFeature(
              classSlug,
              featureName,
              level,
            ),
          }),
        );
      }
    }

    for (const feature of featureHeadings) {
      const featureKind = classifyFeature(feature.name);
      const candidateUnitId =
        feature.name === `${className} Subclass`
          ? `class_${classSlug}`
          : candidateUnitIdForFeature(classSlug, feature.name, level);
      const rowKind =
        feature.name === `${className} Subclass`
          ? "subclass-selection"
          : featureKind === "subclass-spell-access"
            ? featureKind
            : feature.subclassName !== undefined
              ? "subclass-feature-grant"
              : featureKind === "class-feature"
                ? "class-feature-grant"
                : featureKind;
      const concept =
        rowKind === "subclass-selection"
          ? feature.name
          : `${className} ${feature.name}`;
      const detail =
        rowKind === "subclass-selection"
          ? `Level ${level} subclass selection.`
          : rowKind === "subclass-spell-access"
            ? `Level ${level} subclass Spell Access.`
            : feature.subclassName === undefined
              ? `Level ${level} class feature.`
              : `Level ${level} ${feature.subclassName} subclass feature.`;
      rows.push(
        makeRow({
          sourcePath,
          className,
          levelBand: `level-${level}`,
          rowKind,
          concept,
          detail,
          lineStart: feature.lineNumber,
          lineEnd: sectionRange(lines, feature.lineNumber).endLine,
          relatedSources:
            level === 19
              ? [
                  {
                    kind: "epic-boon-feat-prerequisites",
                    source:
                      crossChapterPressure["epic-boon-feat-prerequisites"],
                  },
                ]
              : undefined,
          candidateUnitId,
          subclassUnitId:
            feature.subclassName === undefined
              ? undefined
              : `subclass_${classSlug}_${slug(feature.subclassName)}`,
        }),
      );
    }
    for (const feature of featureHeadings) {
      const identity = featureIdentity(feature.name);
      previouslyMinedFeatureNames.add(identity);
      if (!featureSourceByIdentity.has(identity)) {
        featureSourceByIdentity.set(
          identity,
          sourceReference(
            sourcePath,
            feature.lineNumber,
            sectionRange(lines, feature.lineNumber).endLine,
          ),
        );
      }
    }
  }

  const inventoriedClassSpellEntries = inventoriedSpellPressureLevels.flatMap(
    (spellLevel) => inventoriedSpellListEntries(lines, className, spellLevel),
  );
  const inventoriedClassSpellUnitIds = new Set(
    inventoriedClassSpellEntries.map((spell) => slug(spell.name)),
  );
  const supplementalSpellEntries = supplementalSpellDescriptionPressureEntries
    .filter(
      (spell) =>
        spell.className === className &&
        inventoriedSpellPressureLevels.includes(spell.spellLevel) &&
        classSpellLevelIsReachableByCharacterLevel(
          lines,
          className,
          spell.spellLevel,
          maxMiningCharacterLevel,
        ) &&
        !inventoriedClassSpellUnitIds.has(slug(spell.name)),
    )
    .map((spell) => ({
      ...spell,
      lineNumber: supplementalSpellSources[spell.name].lineStart,
    }));

  for (const spell of [
    ...inventoriedClassSpellEntries.map((spell) => ({
      ...spell,
      sourcePath,
    })),
    ...supplementalSpellEntries,
  ]) {
    rows.push(
      makeRow({
        sourcePath: spell.sourcePath,
        className,
        levelBand: `spell-level-${spell.spellLevel}`,
        rowKind: "spell-unit-pressure",
        concept: `${className} spell list ${spell.name}`,
        detail: `${spell.name} (${spell.school}; ${spell.special})`,
        lineStart: spell.lineNumber,
        classAccess: classSpellAccessFromTable(
          lines,
          className,
          spell.spellLevel,
        ),
        candidateUnitId: slug(spell.name),
      }),
    );
  }

  return rows;
}

function buildOwnerEvidenceSources({
  root,
  unitClaims,
  unitEvidence,
  characterCreationOwnerEvidence,
  characterSheetOwnerEvidence,
  sharedAlgebraOwnerEvidence,
}) {
  const admissionEvidenceEligibleSrdUnitIds = new Set(
    unitClaims
      .filter(
        (row) =>
          row.collectionId === "srd-5.2.1" &&
          (row.claim?.tag === "supported-profile" ||
            row.claim?.tag === "profile-subset-supported"),
      )
      .map((row) => row.unitId),
  );
  const unitClaimsByUnitId = new Map(
    unitClaims
      .filter((row) => row.collectionId === "srd-5.2.1")
      .map((row) => [row.unitId, row]),
  );
  const unitEvidenceByUnitId = unitEvidence.reduce((rowsByUnitId, row) => {
    if (row?.unitId === undefined || row.evidence === undefined) {
      return rowsByUnitId;
    }
    const rows = rowsByUnitId.get(row.unitId) ?? [];
    rows.push(row);
    rowsByUnitId.set(row.unitId, rows);
    return rowsByUnitId;
  }, new Map());
  const battleRuntimeEvidenceByUnitId = new Map();
  for (const row of unitEvidence) {
    if (row.evidence?.tag !== deterministicAdmissionProjectionEvidenceTag) {
      continue;
    }
    if (!admissionEvidenceEligibleSrdUnitIds.has(row.unitId)) continue;
    const executableEvidence = requiredBattleRuntimeExecutableEvidence(
      row.unitId,
      unitEvidenceByUnitId,
    );
    if (executableEvidence === undefined) continue;
    battleRuntimeEvidenceByUnitId.set(
      row.unitId,
      [
        "plans/unit-profile-coverage/unit-claims.jsonl records this SRD Unit as supported or subset-supported",
        `plans/unit-profile-coverage/unit-evidence.jsonl records ${deterministicAdmissionProjectionEvidenceTag} evidence`,
        `${row.evidence.taskId} at ${row.evidence.ownerPath}`,
        ...executableEvidence,
      ].join("; "),
    );
  }
  return {
    battleRuntime: battleRuntimeEvidenceByUnitId,
    unitClaims: unitClaimsByUnitId,
    characterCreation: buildCharacterCreationEvidenceSources(
      root,
      characterCreationOwnerEvidence,
    ),
    characterSheet: buildCharacterSheetEvidenceSources(
      root,
      characterSheetOwnerEvidence,
    ),
    sharedMulticlassPrimaryAbility: buildSharedAlgebraEvidenceSource(
      root,
      sharedAlgebraOwnerEvidence,
    ),
  };
}

function requiredBattleRuntimeExecutableEvidence(unitId, unitEvidenceByUnitId) {
  const requirements =
    battleRuntimeExecutableEvidenceRequirementsByUnitId.get(unitId);
  if (requirements === undefined) {
    return [];
  }
  const unitEvidence = unitEvidenceByUnitId.get(unitId) ?? [];
  const matchedRows = requirements.map((requirement) =>
    unitEvidence.find(
      (row) =>
        row.evidence?.tag === requirement.tag &&
        row.evidence.taskId === requirement.taskId,
    ),
  );
  if (matchedRows.some((row) => row === undefined)) {
    return undefined;
  }
  return [
    `plans/unit-profile-coverage/unit-evidence.jsonl records required ${selectedIdentityReplayEvidenceTag} executable evidence`,
    ...matchedRows.map(
      (row) => `${row.evidence.taskId} at ${row.evidence.ownerPath}`,
    ),
  ];
}

function buildCharacterCreationEvidenceSources(root, manifest) {
  if (
    manifest == null ||
    manifest.schema !== characterCreationOwnerEvidenceSchema
  ) {
    return new Map();
  }
  const rows = manifest.rows ?? {};
  if (!isRecord(rows)) {
    return new Map();
  }
  return new Map(
    Object.entries(rows)
      .filter(([, evidence]) =>
        hasCompleteCharacterCreationOwnerEvidence(evidence),
      )
      .filter(
        ([rowId, evidence]) =>
          characterCreationOwnerEvidenceReferenceIssues(root, rowId, evidence)
            .length === 0,
      )
      .map(([rowId, evidence]) => [
        rowId,
        [
          "plans/unit-profile-coverage/character-creation-owner-evidence.json records row-level discovery, fill, finalization, and build projection evidence",
          `${evidence.taskId} ${evidence.profile}`,
          evidence.summary,
        ].join("; "),
      ]),
  );
}

function buildCharacterSheetEvidenceSources(root, manifest) {
  if (
    manifest == null ||
    manifest.schema !== characterSheetOwnerEvidenceSchema
  ) {
    return new Map();
  }
  const rows = manifest.rows ?? {};
  if (!isRecord(rows)) {
    return new Map();
  }
  return new Map(
    Object.entries(rows)
      .filter(([, evidence]) =>
        hasCompleteCharacterSheetOwnerEvidence(evidence),
      )
      .filter(
        ([rowId, evidence]) =>
          characterSheetOwnerEvidenceReferenceIssues(root, rowId, evidence)
            .length === 0,
      )
      .map(([rowId, evidence]) => [
        rowId,
        [
          "plans/unit-profile-coverage/character-sheet-owner-evidence.json records row-level runtime projection evidence",
          `${evidence.taskId} ${evidence.profile}`,
          evidence.summary,
        ].join("; "),
      ]),
  );
}

function buildSharedAlgebraEvidenceSource(root, manifest) {
  const issues = sharedAlgebraOwnerEvidenceIssues(root, manifest);
  if (issues.length > 0) {
    return undefined;
  }
  return [
    "plans/unit-profile-coverage/shared-algebra-owner-evidence.json records shared-algebra owner evidence",
    `${manifest.taskId} ${manifest.profile}`,
    manifest.summary,
  ].join("; ");
}

function sharedAlgebraOwnerEvidenceIssues(root, manifest) {
  const issues = [];
  if (manifest == null) {
    return ["Shared-algebra owner evidence manifest is missing."];
  }
  if (manifest.schema !== sharedAlgebraOwnerEvidenceSchema) {
    issues.push(
      `Shared-algebra owner evidence manifest schema must be ${sharedAlgebraOwnerEvidenceSchema}.`,
    );
  }
  if (manifest.owner !== sharedMulticlassPrimaryAbilityOwner) {
    issues.push(
      `Shared-algebra owner evidence manifest owner must be ${sharedMulticlassPrimaryAbilityOwner}.`,
    );
  }
  if (manifest.appliesTo?.rowKind !== "core-trait") {
    issues.push(
      "Shared-algebra owner evidence manifest appliesTo.rowKind must be core-trait.",
    );
  }
  if (manifest.appliesTo?.rowIdSuffix !== "_primary_ability") {
    issues.push(
      "Shared-algebra owner evidence manifest appliesTo.rowIdSuffix must be _primary_ability.",
    );
  }
  if (!manifest.taskId) {
    issues.push("Shared-algebra owner evidence manifest lacks taskId.");
  }
  if (!manifest.profile) {
    issues.push("Shared-algebra owner evidence manifest lacks profile.");
  }
  if (!manifest.summary) {
    issues.push("Shared-algebra owner evidence manifest lacks summary.");
  }
  if (!isRecord(manifest.evidence)) {
    issues.push(
      "Shared-algebra owner evidence manifest evidence must be an object.",
    );
    return issues;
  }
  for (const kind of [
    "sourceProjection",
    "surfaceSource",
    "runtimeTests",
    "qntProof",
  ]) {
    if (!Array.isArray(manifest.evidence[kind])) {
      issues.push(
        `Shared-algebra owner evidence manifest lacks ${kind} evidence.`,
      );
      continue;
    }
    if (manifest.evidence[kind].length === 0) {
      issues.push(
        `Shared-algebra owner evidence manifest ${kind} evidence is empty.`,
      );
    }
    for (const reference of manifest.evidence[kind]) {
      issues.push(...evidenceReferenceIssues(root, reference, kind));
    }
  }
  return issues;
}

function summarizeSharedAlgebraOwnerEvidence(root, manifest) {
  return {
    schema: manifest?.schema ?? sharedAlgebraOwnerEvidenceSchema,
    owner: manifest?.owner,
    issues: sharedAlgebraOwnerEvidenceIssues(root, manifest),
  };
}

function hasCompleteCharacterCreationOwnerEvidence(evidence) {
  return (
    isRecord(evidence) &&
    characterCreationOwnerEvidenceKinds.every((kind) =>
      hasNonEmptyEvidenceList(evidence, kind),
    )
  );
}

function hasCompleteCharacterSheetOwnerEvidence(evidence) {
  return (
    isRecord(evidence) &&
    characterSheetOwnerEvidenceKinds.every((kind) =>
      hasNonEmptyEvidenceList(evidence, kind),
    )
  );
}

function hasNonEmptyEvidenceList(evidence, kind) {
  return (
    isRecord(evidence) &&
    Array.isArray(evidence[kind]) &&
    evidence[kind].length > 0
  );
}

function summarizeCharacterSheetOwnerEvidence(root, manifest) {
  if (manifest == null) {
    return {
      schema: characterSheetOwnerEvidenceSchema,
      rowIds: [],
      issues: ["Character-sheet owner evidence manifest is missing."],
    };
  }
  const issues = [];
  if (manifest.schema !== characterSheetOwnerEvidenceSchema) {
    issues.push(
      `Character-sheet owner evidence manifest schema must be ${characterSheetOwnerEvidenceSchema}.`,
    );
  }
  if (manifest.owner !== "character-sheet-runtime") {
    issues.push(
      "Character-sheet owner evidence manifest owner must be character-sheet-runtime.",
    );
  }
  const rows = manifest.rows ?? {};
  if (!isRecord(rows)) {
    issues.push(
      "Character-sheet owner evidence manifest rows must be an object keyed by SRD inventory row id.",
    );
    return {
      schema: manifest.schema,
      rowIds: [],
      issues,
    };
  }
  for (const [rowId, evidence] of Object.entries(rows)) {
    if (!isRecord(evidence)) {
      issues.push(
        ...characterSheetOwnerEvidenceReferenceIssues(root, rowId, evidence),
      );
      continue;
    }
    if (!evidence.taskId) {
      issues.push(`${rowId} lacks taskId.`);
    }
    if (!evidence.profile) {
      issues.push(`${rowId} lacks profile.`);
    }
    if (!evidence.summary) {
      issues.push(`${rowId} lacks summary.`);
    }
    for (const kind of characterSheetOwnerEvidenceKinds) {
      if (!hasNonEmptyEvidenceList(evidence, kind)) {
        issues.push(`${rowId} lacks ${kind} evidence.`);
      }
    }
    issues.push(
      ...characterSheetOwnerEvidenceReferenceIssues(root, rowId, evidence),
    );
  }
  return {
    schema: manifest.schema,
    rowIds: Object.keys(rows).sort(),
    issues,
  };
}

function summarizeCharacterCreationOwnerEvidence(root, manifest) {
  if (manifest == null) {
    return {
      schema: characterCreationOwnerEvidenceSchema,
      rowIds: [],
      issues: ["Character-creation owner evidence manifest is missing."],
    };
  }
  const issues = [];
  if (manifest.schema !== characterCreationOwnerEvidenceSchema) {
    issues.push(
      `Character-creation owner evidence manifest schema must be ${characterCreationOwnerEvidenceSchema}.`,
    );
  }
  if (manifest.owner !== "character-creation-runtime") {
    issues.push(
      "Character-creation owner evidence manifest owner must be character-creation-runtime.",
    );
  }
  const rows = manifest.rows ?? {};
  if (!isRecord(rows)) {
    issues.push(
      "Character-creation owner evidence manifest rows must be an object keyed by SRD inventory row id.",
    );
    return {
      schema: manifest.schema,
      rowIds: [],
      issues,
    };
  }
  for (const [rowId, evidence] of Object.entries(rows)) {
    if (!isRecord(evidence)) {
      issues.push(
        ...characterCreationOwnerEvidenceReferenceIssues(root, rowId, evidence),
      );
      continue;
    }
    if (!evidence.taskId) {
      issues.push(`${rowId} lacks taskId.`);
    }
    if (!evidence.profile) {
      issues.push(`${rowId} lacks profile.`);
    }
    if (!evidence.summary) {
      issues.push(`${rowId} lacks summary.`);
    }
    for (const kind of characterCreationOwnerEvidenceKinds) {
      if (!hasNonEmptyEvidenceList(evidence, kind)) {
        issues.push(`${rowId} lacks ${kind} evidence.`);
      }
    }
    issues.push(
      ...characterCreationOwnerEvidenceReferenceIssues(root, rowId, evidence),
    );
  }
  return {
    schema: manifest.schema,
    rowIds: Object.keys(rows).sort(),
    issues,
  };
}

function characterCreationOwnerEvidenceReferenceIssues(root, rowId, evidence) {
  const issues = [];
  if (!isRecord(evidence)) {
    return [`${rowId} manifest evidence must be an object.`];
  }
  for (const kind of characterCreationOwnerEvidenceKinds) {
    const references = evidence[kind];
    if (!Array.isArray(references)) continue;
    for (const reference of references) {
      issues.push(
        ...characterCreationOwnerEvidenceReferenceIssue(
          root,
          rowId,
          kind,
          reference,
        ),
      );
    }
  }
  return issues;
}

function characterSheetOwnerEvidenceReferenceIssues(root, rowId, evidence) {
  const issues = [];
  if (!isRecord(evidence)) {
    return [`${rowId} manifest evidence must be an object.`];
  }
  for (const kind of characterSheetOwnerEvidenceKinds) {
    const references = evidence[kind];
    if (!Array.isArray(references)) continue;
    for (const reference of references) {
      issues.push(
        ...characterSheetOwnerEvidenceReferenceIssue(
          root,
          rowId,
          kind,
          reference,
        ),
      );
    }
  }
  return issues;
}

function characterSheetOwnerEvidenceReferenceIssue(
  root,
  rowId,
  kind,
  reference,
) {
  if (typeof reference !== "string" || reference.length === 0) {
    return [`${rowId} has non-string ${kind} evidence reference.`];
  }
  const separator = reference.lastIndexOf(":");
  if (separator === -1) {
    return [
      `${rowId} ${kind} evidence reference must be path:symbol: ${reference}`,
    ];
  }
  const relativePath = reference.slice(0, separator);
  const symbolName = reference.slice(separator + 1);
  if (
    !isAllowedCharacterSheetEvidencePath(kind, relativePath) ||
    !relativePath.endsWith(".ts")
  ) {
    return [
      `${rowId} ${kind} evidence reference must point under packages/character-sheet-runtime/src, with packages/character-creation-runtime/src allowed only for runtimeProjection evidence: ${reference}`,
    ];
  }
  if (!/^[A-Za-z_$][\w$]*$/.test(symbolName)) {
    return [
      `${rowId} ${kind} evidence reference has invalid symbol path: ${reference}`,
    ];
  }
  const absolutePath = path.join(root, relativePath);
  if (!fs.existsSync(absolutePath)) {
    return [
      `${rowId} ${kind} evidence reference points to missing file: ${reference}`,
    ];
  }
  if (
    !characterSheetEvidenceSymbolExists(root, kind, relativePath, symbolName)
  ) {
    return [
      `${rowId} ${kind} evidence reference points to missing symbol ${symbolName}: ${reference}`,
    ];
  }
  if (
    kind === "tests" &&
    !characterSheetTestNameSymbolIsUsed(root, relativePath, symbolName)
  ) {
    return [
      `${rowId} tests evidence reference must identify a test name symbol used by test()/it(): ${reference}`,
    ];
  }
  return [];
}

function isAllowedCharacterSheetEvidencePath(kind, relativePath) {
  const isCharacterSheetRuntimePath = relativePath.startsWith(
    "packages/character-sheet-runtime/src/",
  );
  const isCharacterCreationRuntimePath = relativePath.startsWith(
    "packages/character-creation-runtime/src/",
  );
  return (
    isCharacterSheetRuntimePath ||
    (kind === "runtimeProjection" && isCharacterCreationRuntimePath)
  );
}

function characterSheetEvidenceSymbolExists(
  root,
  kind,
  relativePath,
  symbolName,
  visited = new Set(),
) {
  const visitKey = `${relativePath}:${symbolName}`;
  if (visited.has(visitKey)) return false;
  visited.add(visitKey);

  const absolutePath = path.join(root, relativePath);
  if (!fs.existsSync(absolutePath)) return false;
  const content = fs.readFileSync(absolutePath, "utf8");
  if (sourceDeclaresSymbol(content, symbolName)) return true;

  for (const source of localNamedSymbolSources(content, symbolName)) {
    const sourceRelativePath = resolveLocalEvidenceModule(
      root,
      relativePath,
      source.moduleSpecifier,
    );
    if (
      sourceRelativePath === undefined ||
      !isAllowedCharacterSheetEvidencePath(kind, sourceRelativePath)
    ) {
      continue;
    }
    if (
      characterSheetEvidenceSymbolExists(
        root,
        kind,
        sourceRelativePath,
        source.importedName,
        visited,
      )
    ) {
      return true;
    }
  }

  return false;
}

function characterSheetTestNameSymbolIsUsed(root, relativePath, symbolName) {
  const absolutePath = path.join(root, relativePath);
  if (!fs.existsSync(absolutePath)) return false;
  const content = fs.readFileSync(absolutePath, "utf8");
  const testNamePattern = new RegExp(
    `\\b(?:test|it)(?:\\s*\\.\\s*[A-Za-z_$][\\w$]*)*\\s*\\(\\s*${escapeRegExp(symbolName)}\\b`,
  );
  return testNamePattern.test(content);
}

function sourceDeclaresSymbol(content, symbolName) {
  const symbolPattern = new RegExp(
    `(?:^|\\n)\\s*(?:export\\s+)?(?:const|let|var|function|class|type|interface|enum)\\s+${escapeRegExp(symbolName)}\\b`,
  );
  return symbolPattern.test(content);
}

function localNamedSymbolSources(content, symbolName) {
  const sources = [];
  for (const pattern of [
    /\bimport\s*{([\s\S]*?)}\s*from\s*(["'])([^"']+)\2/g,
    /\bexport\s*{([\s\S]*?)}\s*from\s*(["'])([^"']+)\2/g,
  ]) {
    let match = pattern.exec(content);
    while (match !== null) {
      const clause = match[1];
      const moduleSpecifier = match[3];
      for (const binding of namedSymbolBindings(clause)) {
        if (binding.localName === symbolName) {
          sources.push({
            moduleSpecifier,
            importedName: binding.importedName,
          });
        }
      }
      match = pattern.exec(content);
    }
  }
  return sources;
}

function namedSymbolBindings(clause) {
  return clause
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => part.replace(/^type\s+/, "").trim())
    .map((part) => {
      const [importedName, localName] = part
        .split(/\s+as\s+/)
        .map((name) => name.trim());
      return {
        importedName,
        localName: localName ?? importedName,
      };
    })
    .filter(
      (binding) =>
        /^[A-Za-z_$][\w$]*$/.test(binding.importedName) &&
        /^[A-Za-z_$][\w$]*$/.test(binding.localName),
    );
}

function resolveLocalEvidenceModule(root, fromRelativePath, moduleSpecifier) {
  if (!moduleSpecifier.startsWith(".")) return undefined;
  const absoluteBase = path.resolve(
    path.dirname(path.join(root, fromRelativePath)),
    moduleSpecifier,
  );
  const candidates = path.extname(absoluteBase)
    ? [absoluteBase]
    : [`${absoluteBase}.ts`, path.join(absoluteBase, "index.ts")];
  const absolutePath = candidates.find((candidate) => fs.existsSync(candidate));
  if (absolutePath === undefined) return undefined;
  const relativePath = path.relative(root, absolutePath);
  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    return undefined;
  }
  return relativePath.split(path.sep).join("/");
}

function characterCreationOwnerEvidenceReferenceIssue(
  root,
  rowId,
  kind,
  reference,
) {
  if (typeof reference !== "string" || reference.length === 0) {
    return [`${rowId} has non-string ${kind} evidence reference.`];
  }
  const separator = reference.lastIndexOf(":");
  if (separator === -1) {
    return [
      `${rowId} ${kind} evidence reference must be path:symbol: ${reference}`,
    ];
  }
  const relativePath = reference.slice(0, separator);
  const symbolPath = reference.slice(separator + 1);
  if (
    !relativePath.startsWith("packages/character-creation-runtime/src/") ||
    !relativePath.endsWith(".ts")
  ) {
    return [
      `${rowId} ${kind} evidence reference must point under packages/character-creation-runtime/src: ${reference}`,
    ];
  }
  if (!/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/.test(symbolPath)) {
    return [
      `${rowId} ${kind} evidence reference has invalid symbol path: ${reference}`,
    ];
  }
  const absolutePath = path.join(root, relativePath);
  if (!fs.existsSync(absolutePath)) {
    return [
      `${rowId} ${kind} evidence reference points to missing file: ${reference}`,
    ];
  }
  const content = fs.readFileSync(absolutePath, "utf8");
  const [symbolName, ...propertyPath] = symbolPath.split(".");
  const symbolPattern = new RegExp(
    `(?:^|\\n)\\s*(?:export\\s+)?(?:const|let|var|function|class|type|interface|enum)\\s+${escapeRegExp(symbolName)}\\b`,
  );
  if (!symbolPattern.test(content)) {
    return [
      `${rowId} ${kind} evidence reference points to missing symbol ${symbolName}: ${reference}`,
    ];
  }
  for (const propertyName of propertyPath) {
    const propertyPattern = new RegExp(
      `\\b${escapeRegExp(propertyName)}\\b\\s*:`,
    );
    if (!propertyPattern.test(content)) {
      return [
        `${rowId} ${kind} evidence reference points to missing property ${propertyName}: ${reference}`,
      ];
    }
  }
  return [];
}

function evidenceReferenceIssues(root, reference, kind) {
  if (typeof reference !== "string" || reference.length === 0) {
    return [`Shared-algebra ${kind} evidence reference must be a string.`];
  }
  const separator = reference.lastIndexOf(":");
  if (separator === -1) {
    return [
      `Shared-algebra ${kind} evidence reference must be path:searchText: ${reference}`,
    ];
  }
  const relativePath = reference.slice(0, separator);
  const searchText = reference.slice(separator + 1);
  if (
    !relativePath.startsWith("packages/shared-algebras/") &&
    !relativePath.startsWith("packages/surface/")
  ) {
    return [
      `Shared-algebra ${kind} evidence reference must point under packages/shared-algebras or packages/surface: ${reference}`,
    ];
  }
  const absolutePath = path.join(root, relativePath);
  if (!fs.existsSync(absolutePath)) {
    return [
      `Shared-algebra ${kind} evidence reference points to missing file: ${reference}`,
    ];
  }
  const content = fs.readFileSync(absolutePath, "utf8");
  if (!content.includes(searchText)) {
    return [
      `Shared-algebra ${kind} evidence reference points to missing text ${searchText}: ${reference}`,
    ];
  }
  return [];
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isRecord(value) {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

function withState(rows, authored, installedIds, ownerEvidenceSources) {
  return rows.map((row) => {
    const authoredUnit = authoredUnitForRow(row, authored);
    const unitClaim = row.candidateUnitId
      ? ownerEvidenceSources.unitClaims.get(row.candidateUnitId)?.claim
      : undefined;
    const gate = surfaceGate(row, ownerEvidenceSources, installedIds);
    const disposition = finalDisposition(
      row,
      authored,
      installedIds,
      ownerEvidenceSources,
    );
    const catalogAdmission = catalogAdmissionForRow(
      row,
      authored,
      installedIds,
    );
    const subclassSelection = subclassSelectionStateForRow(
      row,
      authored,
      installedIds,
    );
    const installedClassification = installedOwnerClassification(
      row,
      ownerEvidenceSources,
      installedIds,
    );
    const battleReadinessClosure =
      battleReadinessClosureFromUnitClaim(unitClaim) ??
      battleReadinessClosureFromSpellUnitMissingClassification(row) ??
      classTableSummaryClosure(row, disposition);
    const missingClassificationEvidence =
      ownerEvidenceFromSpellUnitMissingClassification(row, disposition);
    const rowWithState = {
      ...row,
      surface: gate,
      authoredContent: authoredUnit
        ? {
            state: "authored-record-present",
            unitId: authoredUnit.unitId,
            sourceRecordPath: authoredUnit.sourceRecordPath,
          }
        : { state: "missing-authored-record" },
      catalogAdmission,
      ...(subclassSelection === undefined ? {} : { subclassSelection }),
      characterCreationOwnership: characterCreationOwnership(row),
      unitProfileDisposition: unitClaim?.tag,
      finalDisposition: disposition,
      battleReadinessClosure,
      ownerEvidence:
        catalogAdmission.state === "installed" &&
        (disposition === "catalog-installed-needs-owner-evidence" ||
          installedClassification !== undefined)
          ? [
              {
                owner: "Unit catalog/admission",
                evidence: `candidate Unit ${row.candidateUnitId} is installed in srdUnitCollection`,
                status:
                  installedClassification === undefined
                    ? "catalog-only evidence; operational owner evidence still required"
                    : "catalog evidence",
              },
              ...(installedClassification === undefined
                ? []
                : ownerEvidenceEntries(installedClassification)),
            ]
          : missingClassificationEvidence,
      nextAction: nextAction(
        row,
        disposition,
        gate,
        ownerEvidenceSources,
        installedIds,
      ),
    };
    return {
      ...rowWithState,
      battleReadinessStatus: battleReadinessStatus(
        rowWithState,
        rowBattleReadinessLevelBands,
      ),
    };
  });
}

function ownerEvidenceEntry(classification) {
  if (classification.kind === "evidence-present") {
    return {
      owner: classification.owner,
      evidence: classification.evidence,
      status: "owner evidence present",
    };
  }
  if (classification.kind === "evidence-required") {
    return {
      owner: classification.owner,
      evidence: classification.requirement,
      status: "owner evidence required",
    };
  }
  if (classification.kind === "needs-surface-widening") {
    return {
      owner: classification.owner,
      evidence: classification.missingConstruct,
      status: "Surface widening required before owner evidence can be present",
    };
  }
  return {
    owner: classification.owner,
    evidence: classification.reason,
    status: "catalog-only/dead-for-now closure",
  };
}

function ownerEvidenceEntries(classification) {
  if (
    classification.kind === "evidence-present" &&
    Array.isArray(classification.entries)
  ) {
    return classification.entries.map((entry) => ({
      owner: entry.owner,
      evidence: entry.evidence,
      status: "owner evidence present",
    }));
  }
  return [ownerEvidenceEntry(classification)];
}

function spellUnitMissingClassificationForRow(row) {
  return row.rowKind === "spell-unit-pressure" && row.candidateUnitId
    ? spellUnitMissingClassifications.get(row.candidateUnitId)
    : undefined;
}

function battleReadinessClosureFromSpellUnitMissingClassification(row) {
  const classification = spellUnitMissingClassificationForRow(row);
  if (
    classification?.kind !== "needs-surface-widening" ||
    !isBattleReadinessClosure(classification.battleReadinessClosure)
  ) {
    return undefined;
  }
  return {
    source: "spell-unit-missing-classification",
    kind: classification.battleReadinessClosure.kind,
    owner: classification.battleReadinessClosure.owner,
    reason:
      classification.battleReadinessClosure.reason ??
      classification.missingConstruct,
  };
}

function classTableSummaryClosure(row, disposition) {
  if (
    disposition !== "non-runtime" ||
    row.rowKind !== "class-table-summary" ||
    !classTableSummaryClosureLevelBands.has(row.levelBand)
  ) {
    return undefined;
  }
  return {
    source: classTableSummaryClosureSource(row.levelBand),
    kind: battleReadinessClosureKind.outsideBattleRuntime,
    owner: "class-progression-accounting",
    reason:
      "The SRD class table row is a progression summary. Narrower feature, spell-access, resource, and table-derived rows own executable obligations; no battle runtime state is introduced for the summary row.",
  };
}

function classTableSummaryClosureSource(levelBand) {
  return `srd-unit-inventory:${levelBand}-class-table-summary`;
}

function ownerEvidenceFromSpellUnitMissingClassification(row, disposition) {
  if (disposition !== "needs-surface-widening") return [];
  const classification = spellUnitMissingClassificationForRow(row);
  if (
    classification?.kind !== "needs-surface-widening" ||
    typeof classification.owner !== "string" ||
    classification.owner.length === 0
  ) {
    return [];
  }
  return ownerEvidenceEntries(classification);
}

function countBy(rows, key) {
  return rows.reduce((counts, row) => {
    const value = row[key];
    counts[value] = (counts[value] ?? 0) + 1;
    return counts;
  }, {});
}

function countCharacterCreationOwnership(rows) {
  return rows
    .filter((row) => row.characterCreationOwnership !== undefined)
    .reduce((counts, row) => {
      const value = row.characterCreationOwnership.state;
      counts[value] = (counts[value] ?? 0) + 1;
      return counts;
    }, {});
}

function metricPercent(numerator, denominator) {
  if (denominator === 0) return "n/a";
  return `${Math.round((numerator / denominator) * 1000) / 10}%`;
}

function hasAcceptedOwnerEvidence(row, ownerPrefix) {
  return row.ownerEvidence?.some(
    (entry) =>
      entry.status === "owner evidence present" &&
      entry.owner.startsWith(ownerPrefix),
  );
}

function isBattleReadinessRowForLevelBands(row, levelBands) {
  return levelBands.has(row.levelBand);
}

function battleReadinessClosureFromUnitClaim(claim) {
  if (
    claim?.tag === "unsupported-profile" ||
    claim?.tag === "supported-profile"
  ) {
    if (!isBattleReadinessClosure(claim.battleReadinessClosure)) {
      return undefined;
    }
    return {
      source: "unit-claim",
      kind: claim.battleReadinessClosure.kind,
      owner: claim.battleReadinessClosure.owner,
      reason: claim.battleReadinessClosure.reason ?? claim.reason,
    };
  }
  if (claim?.tag !== "profile-subset-supported") {
    return undefined;
  }
  const deferredMechanics = claim.deferredMechanics ?? [];
  if (
    deferredMechanics.length === 0 ||
    deferredMechanics.some(
      (mechanic) => !isBattleReadinessClosure(mechanic.battleReadinessClosure),
    )
  ) {
    return undefined;
  }
  return {
    source: "deferred-mechanics",
    kind: "profile-subset-remaining-mechanics-closed",
    owner: [
      ...new Set(
        deferredMechanics.map(
          (mechanic) => mechanic.battleReadinessClosure.owner,
        ),
      ),
    ].join("; "),
    reason: deferredMechanics
      .map(
        (mechanic) =>
          mechanic.battleReadinessClosure.reason ?? mechanic.mechanic,
      )
      .join("; "),
  };
}

function isBattleRuntimeRelevantFeatureRow(row) {
  return (
    row.rowKind === "mastery-pressure" ||
    battleRuntimeRelevantFeatureUnitIds.has(row.candidateUnitId)
  );
}

function isAcceptedNoBattleEffectSpellRow(row) {
  return (
    row.rowKind === "spell-unit-pressure" &&
    (row.finalDisposition === "catalog-only/dead-for-now" ||
      row.finalDisposition === missingAuthoredRuntimeClosedDisposition)
  );
}

function battleReadinessStatus(
  row,
  levelBands = levelOneBattleReadinessLevelBands,
) {
  if (!isBattleReadinessRowForLevelBands(row, levelBands)) return undefined;
  if (row.finalDisposition === "non-runtime") {
    return "accepted-no-battle-effect";
  }
  if (row.rowKind === "spell-unit-pressure") {
    if (row.unitProfileDisposition === "supported-profile") {
      return hasAcceptedOwnerEvidence(row, "battle-runtime")
        ? "accepted"
        : "battle-runtime-required";
    }
    if (row.unitProfileDisposition === "profile-subset-supported") {
      return row.battleReadinessClosure !== undefined &&
        (hasAcceptedOwnerEvidence(row, "battle-runtime") ||
          row.finalDisposition === "catalog-installed-owner-evidence-present")
        ? "accepted"
        : "partial-battle-runtime";
    }
    if (isAcceptedNoBattleEffectSpellRow(row)) {
      return "accepted-no-battle-effect";
    }
    if (row.finalDisposition === "needs-surface-widening") {
      return "surface-widening-required";
    }
    if (row.finalDisposition === catalogAuthoredReviewRequiredDisposition) {
      return "owner-evidence-required";
    }
    return "battle-runtime-required";
  }
  if (
    (row.rowKind === "class-feature-grant" ||
      row.rowKind === "subclass-feature-grant" ||
      row.rowKind === "mastery-pressure") &&
    isBattleRuntimeRelevantFeatureRow(row)
  ) {
    if (
      row.unitProfileDisposition === "supported-profile" &&
      hasAcceptedOwnerEvidence(row, "battle-runtime")
    ) {
      return "accepted";
    }
    if (row.unitProfileDisposition === "profile-subset-supported") {
      return row.battleReadinessClosure !== undefined &&
        (hasAcceptedOwnerEvidence(row, "battle-runtime") ||
          row.finalDisposition === "catalog-installed-owner-evidence-present")
        ? "accepted"
        : "partial-battle-runtime";
    }
    if (row.battleReadinessClosure !== undefined) {
      return "accepted-no-battle-effect";
    }
    return "battle-runtime-required";
  }
  if (row.finalDisposition === "catalog-installed-owner-evidence-present") {
    return "accepted";
  }
  if (row.finalDisposition === "catalog-only/dead-for-now") {
    return "accepted-no-battle-effect";
  }
  if (row.finalDisposition === missingAuthoredRuntimeClosedDisposition) {
    return "accepted-no-battle-effect";
  }
  if (row.finalDisposition === "needs-surface-widening") {
    return "surface-widening-required";
  }
  return "owner-evidence-required";
}

function countBattleReadiness(
  rows,
  levelBands = levelOneBattleReadinessLevelBands,
) {
  const scopedRows = rows.filter((row) =>
    isBattleReadinessRowForLevelBands(row, levelBands),
  );
  const rowsByStatus = scopedRows.reduce((counts, row) => {
    const status = battleReadinessStatus(row, levelBands);
    counts[status] = (counts[status] ?? 0) + 1;
    return counts;
  }, {});
  const accepted =
    (rowsByStatus.accepted ?? 0) +
    (rowsByStatus["accepted-no-battle-effect"] ?? 0);
  return {
    denominator: scopedRows.length,
    numerator: accepted,
    percent: metricPercent(accepted, scopedRows.length),
    rowsByStatus,
  };
}

function rowRefs(rows) {
  return rows.map((row) => row.id).sort();
}

const completedSrdInventoryBatchIds = new Set([
  "SRDINV31C",
  "SRDINV31D",
  "SRDINV31E",
  "SRDINV31F",
  "SRDINV33",
  "SRDINV34",
  "SRDINV35",
  "SRDINV36",
  "SRDINV37",
  "SRDINV38",
  "SRDINV39",
  "SRDINV40",
  "SRDINV41",
  "SRDINV42",
  "SRDINV43",
  "SRDINV44",
  "SRDINV45",
  "SRDINV46",
  "SRDINV47",
  "SRDINV48",
  "SRDINV49",
  "SRDINV50",
  "SRDINV51",
  "SRDINV52",
  "SRDINV53",
  "SRDINV54",
  "SRDINV55",
]);

function makeBatch({
  id,
  title,
  intent,
  rows,
  nextAction,
  acceptance,
  suggestedStatus = "ready-for-research",
}) {
  return {
    id,
    title,
    suggestedStatus: completedSrdInventoryBatchIds.has(id)
      ? "done"
      : suggestedStatus,
    intent,
    rowCount: rows.length,
    rowIds: rowRefs(rows),
    nextAction,
    acceptance,
  };
}

const srdinv8ClassContainerBlockerIds = [
  "srd521:classes:level-1:class-container:bard_class_container",
  "srd521:classes:level-1:class-container:druid_class_container",
  "srd521:classes:level-1:class-container:monk_class_container",
  "srd521:classes:level-1:class-container:ranger_class_container",
  "srd521:classes:level-1:class-container:rogue_class_container",
];

const warlockPactMagicFeatureRowId =
  "srd521:classes:level-1:class-feature-grant:warlock_pact_magic";

const srdinv10ClassFeatureBlockerIds = [
  "srd521:classes:level-1:class-feature-grant:bard_bardic_inspiration",
  "srd521:classes:level-1:class-feature-grant:cleric_divine_order",
  "srd521:classes:level-1:class-feature-grant:druid_druidic",
  "srd521:classes:level-1:class-feature-grant:druid_primal_order",
  "srd521:classes:level-1:class-feature-grant:monk_martial_arts",
  "srd521:classes:level-1:class-feature-grant:ranger_favored_enemy",
  "srd521:classes:level-1:class-feature-grant:rogue_expertise",
  "srd521:classes:level-1:class-feature-grant:rogue_thieves_cant",
  "srd521:classes:level-1:class-feature-grant:sorcerer_innate_sorcery",
  "srd521:classes:level-1:class-feature-grant:warlock_eldritch_invocations",
];

function rowsByIds(rows, rowIds) {
  const ids = new Set(rowIds);
  return rows.filter((row) => ids.has(row.id));
}

function srdinv8SurfaceWideningRows(levelOne) {
  return rowsByIds(levelOne, srdinv8ClassContainerBlockerIds);
}

function srdinv9SurfaceWideningRows(levelOne) {
  const spellAccessConstructs = new Set(spellAccessSurfaceBlockers.values());
  return levelOne.filter((row) => {
    if (row.finalDisposition !== "needs-surface-widening") return false;
    return (
      spellAccessConstructs.has(row.surface.missingConstruct) ||
      row.id === warlockPactMagicFeatureRowId
    );
  });
}

function srdinv10SurfaceWideningRows(levelOne) {
  return rowsByIds(levelOne, srdinv10ClassFeatureBlockerIds);
}

function spellExecutableFollowUpRows(spellPressure, batchId) {
  return spellPressure.filter((row) => {
    if (row.finalDisposition !== "catalog-authored-executable-follow-up") {
      return false;
    }
    if (!row.candidateUnitId) return false;
    return (
      spellUnitExecutableFollowUps.get(row.candidateUnitId)?.id === batchId
    );
  });
}

function hasRequiredOwnerEvidence(row, owner) {
  return row.ownerEvidence?.some(
    (entry) =>
      entry.owner === owner && entry.status === "owner evidence required",
  );
}

function buildRecommendedBatches(rows) {
  const levelOne = rows.filter((row) => row.levelBand === "level-1");
  const spellPressure = rows.filter((row) =>
    levelOneSpellPressureLevelBands.has(row.levelBand),
  );
  const missingClassContainers = levelOne.filter(
    (row) =>
      row.rowKind === "class-container" &&
      row.finalDisposition === "missing-authored-record",
  );
  const installedNeedsOwnerEvidence = levelOne.filter(
    (row) => row.finalDisposition === "catalog-installed-needs-owner-evidence",
  );
  const classifiedInstalledRows = levelOne.filter(
    (row) =>
      row.finalDisposition === "catalog-installed-owner-evidence-present" ||
      row.finalDisposition === "catalog-installed-owner-evidence-required" ||
      (row.finalDisposition === "catalog-only/dead-for-now" &&
        row.catalogAdmission.state === "installed"),
  );
  const missingClassFeatureRows = levelOne.filter(
    (row) =>
      row.rowKind === "class-feature-grant" &&
      row.finalDisposition === "missing-authored-record",
  );
  const missingCharacterCreationRows = levelOne.filter(
    (row) =>
      row.characterCreationOwnership !== undefined &&
      row.finalDisposition === "missing-authored-record",
  );
  const classifiedCharacterCreationRows = levelOne.filter(
    (row) => row.characterCreationOwnership !== undefined,
  );
  const missingSpellAccessRows = levelOne.filter(
    (row) =>
      row.rowKind === "spell-access" &&
      row.finalDisposition === "missing-authored-record",
  );
  const classifiedSpellAccessRows = levelOne.filter(
    (row) => row.rowKind === "spell-access",
  );
  const missingSpellUnitPressureRows = spellPressure.filter(
    (row) => row.finalDisposition === "missing-authored-record",
  );
  const unclassifiedInstalledSpellUnitPressureRows = spellPressure.filter(
    (row) => row.finalDisposition === "catalog-installed-needs-owner-evidence",
  );
  const classifiedInstalledSpellUnitPressureRows = spellPressure.filter(
    (row) =>
      row.catalogAdmission.state === "installed" &&
      row.authoredContent.state === "authored-record-present",
  );
  const catalogOnlySpellUnitPressureRows = spellPressure.filter(
    (row) => row.finalDisposition === "catalog-only/dead-for-now",
  );
  const executableFollowUpSpellUnitPressureRows = spellPressure.filter(
    (row) => row.finalDisposition === "catalog-authored-executable-follow-up",
  );
  const catalogOnlyRows = levelOne.filter(
    (row) =>
      row.finalDisposition === "catalog-only/dead-for-now" &&
      !levelOneSpellPressureLevelBands.has(row.levelBand),
  );
  const surfaceWideningRows = levelOne.filter(
    (row) => row.finalDisposition === "needs-surface-widening",
  );
  const srdinv8Rows = srdinv8SurfaceWideningRows(levelOne);
  const srdinv9Rows = srdinv9SurfaceWideningRows(levelOne);
  const srdinv10Rows = srdinv10SurfaceWideningRows(levelOne);
  const missingMasteryRows = levelOne.filter(
    (row) =>
      row.rowKind === "mastery-pressure" &&
      row.finalDisposition === "missing-authored-record",
  );
  const srdinv17CharacterCreationClassRows = levelOne.filter(
    (row) =>
      row.finalDisposition === "catalog-installed-owner-evidence-required" &&
      (hasRequiredOwnerEvidence(
        row,
        "Surface class container plus character-creation-runtime",
      ) ||
        hasRequiredOwnerEvidence(row, "character-creation-runtime")) &&
      (row.category === "class container" ||
        row.category === "character-creation or progression mechanic" ||
        row.category === "equipment/weapon/armor pressure"),
  );
  const srdinv18CharacterCreationFeatureRows = levelOne.filter(
    (row) =>
      row.finalDisposition === "catalog-installed-owner-evidence-required" &&
      hasRequiredOwnerEvidence(row, "character-creation-runtime") &&
      row.category === "class feature",
  );
  const srdinv19CharacterCreationSpellAccessRows = levelOne.filter(
    (row) =>
      row.finalDisposition === "catalog-installed-owner-evidence-required" &&
      hasRequiredOwnerEvidence(row, "character-creation-runtime") &&
      row.category === "spell access/list pressure",
  );
  const srdinv20CharacterCreationMasteryRows = levelOne.filter(
    (row) =>
      row.finalDisposition === "catalog-installed-owner-evidence-required" &&
      hasRequiredOwnerEvidence(row, "character-creation-runtime") &&
      row.category === "mastery pressure",
  );
  const srdinv22SharedMulticlassPrimaryAbilityRows = levelOne.filter(
    (row) =>
      row.finalDisposition === "catalog-installed-owner-evidence-required" &&
      hasRequiredOwnerEvidence(
        row,
        "shared-algebras/multiclass-prerequisite-algebra",
      ),
  );
  const srdinv23CharacterSheetArmorClassRows = levelOne.filter(
    (row) =>
      row.finalDisposition === "catalog-only/dead-for-now" &&
      (row.id ===
        "srd521:classes:level-1:class-feature-grant:barbarian_unarmored_defense" ||
        row.id ===
          "srd521:classes:level-1:class-feature-grant:monk_unarmored_defense"),
  );
  const srdinv24CharacterSheetRestRecoveryRows = levelOne.filter(
    (row) =>
      row.id ===
      "srd521:classes:level-1:class-feature-grant:wizard_arcane_recovery",
  );
  const srdinv25CharacterSheetHealingResourceRows = levelOne.filter(
    (row) =>
      row.id ===
      "srd521:classes:level-1:class-feature-grant:paladin_lay_on_hands",
  );
  const srdinv26SpellInvocationRows = levelOne.filter(
    (row) =>
      row.finalDisposition === "catalog-installed-owner-evidence-required" &&
      hasRequiredOwnerEvidence(row, "future spell-access/invocation runtime"),
  );
  const srdinv28SpellAttackAndSaveDamageRows = spellExecutableFollowUpRows(
    spellPressure,
    "spell-attack-and-save-damage-runtime",
  );
  const spellRowsByUnitIds = (unitIds) =>
    spellPressure.filter((row) => unitIds.includes(row.candidateUnitId));
  const srdinv28PureDamageRows = spellRowsByUnitIds([]);
  const srdinv28SpellAttackDamageRows = spellRowsByUnitIds([
    "chill_touch",
    "guiding_bolt",
    "ray_of_sickness",
    "shocking_grasp",
    "starry_wisp",
  ]);
  const srdinv28RiderTimingRows = spellRowsByUnitIds([
    "chill_touch",
    "guiding_bolt",
    "ray_of_sickness",
    "shocking_grasp",
    "vicious_mockery",
  ]);
  const srdinv28StarryWispRows = spellRowsByUnitIds(["starry_wisp"]);
  const srdinv29ABurningHandsRows = spellRowsByUnitIds([]);
  const srdinv29BColorSprayRows = spellRowsByUnitIds([]);
  const srdinv29CEntangleRows = spellRowsByUnitIds([]);
  const srdinv29DGreaseRows = spellRowsByUnitIds([]);
  const srdinv29EIceKnifeRows = spellRowsByUnitIds(["ice_knife"]);
  const srdinv29FChromaticOrbRows = spellRowsByUnitIds(["chromatic_orb"]);
  const srdinv30ASimpleBuffRows = spellRowsByUnitIds([]);
  const srdinv30BRollModifierRows = spellRowsByUnitIds([]);
  const srdinv30CProtectionRows = spellRowsByUnitIds([]);
  const srdinv30DHeroismRows = spellRowsByUnitIds(["heroism"]);
  const srdinv30EFaerieFireRows = spellRowsByUnitIds([]);
  const srdinv30FResistanceRows = spellRowsByUnitIds(["resistance"]);
  const srdinv31ADivineFavorRows = spellRowsByUnitIds(["divine_favor"]);
  const srdinv31BHuntersMarkRows = spellRowsByUnitIds(["hunters_mark"]);
  const srdinv31CDivineSmiteRows = spellRowsByUnitIds(["divine_smite"]);
  const srdinv31DEnsnaringStrikeRows = spellRowsByUnitIds(["ensnaring_strike"]);
  const srdinv31ESearingSmiteRows = spellRowsByUnitIds(["searing_smite"]);
  const srdinv31FTrueStrikeRows = spellRowsByUnitIds(["true_strike"]);
  const srdinv32AProduceFlameLightRows = spellRowsByUnitIds(["produce_flame"]);
  const srdinv32BProduceFlameHurlRows = spellRowsByUnitIds(["produce_flame"]);
  const srdinv34StarryWispObjectTargetRows = spellRowsByUnitIds([
    "starry_wisp",
  ]);
  const srdinv35DetectAuthoringRows = spellRowsByUnitIds([
    "detect_evil_and_good",
    "detect_poison_and_disease",
  ]);
  const srdinv36HellishRebukeReactionRows = spellRowsByUnitIds([
    "hellish_rebuke",
  ]);
  const srdinv37CharmPersonRows = spellRowsByUnitIds(["charm_person"]);
  const srdinv38SleepRows = spellRowsByUnitIds(["sleep"]);
  const srdinv39EldritchBlastRows = spellRowsByUnitIds(["eldritch_blast"]);
  const srdinv40GreaseRows = spellRowsByUnitIds(["grease"]);
  const srdinv42CommandRows = spellRowsByUnitIds(["command"]);
  const srdinv43DissonantWhispersRows = spellRowsByUnitIds([
    "dissonant_whispers",
  ]);
  const srdinv44ThunderwaveRows = spellRowsByUnitIds(["thunderwave"]);
  const srdinv45ExpeditiousRetreatRows = spellRowsByUnitIds([
    "expeditious_retreat",
  ]);
  const srdinv46JumpRows = spellRowsByUnitIds(["jump"]);
  const srdinv47FeatherFallRows = spellRowsByUnitIds(["feather_fall"]);
  const srdinv49ExpeditiousRetreatRuntimeRows = spellRowsByUnitIds([
    "expeditious_retreat",
  ]);
  const srdinv50CommandRuntimeRows = spellRowsByUnitIds(["command"]);
  const srdinv51ThunderwaveRuntimeRows = spellRowsByUnitIds(["thunderwave"]);
  const srdinv52DissonantWhispersRuntimeRows = spellRowsByUnitIds([
    "dissonant_whispers",
  ]);
  const srdinv53JumpRuntimeRows = spellRowsByUnitIds(["jump"]);
  const srdinv54FeatherFallRuntimeRows = spellRowsByUnitIds(["feather_fall"]);

  const batches = [
    makeBatch({
      id: "SRDINV1",
      title: "Classify Installed Level-1 Owner Evidence",
      intent:
        "Stop treating installed level-1 rows as done by catalog load alone; assign operational owner expectations or explicit catalog-only closure.",
      rows:
        installedNeedsOwnerEvidence.length === 0
          ? classifiedInstalledRows
          : installedNeedsOwnerEvidence,
      nextAction:
        installedNeedsOwnerEvidence.length === 0
          ? "Installed level-1 rows have owner-specific classifications; keep evidence-required and catalog-only closures visible in later planning."
          : "For each installed level-1 row, classify the operational owner and evidence requirement, then update generated state names if needed.",
      acceptance:
        "Installed level-1 rows no longer imply support from catalog admission alone; report distinguishes catalog evidence from operational owner evidence.",
    }),
    makeBatch({
      id: "SRDINV2",
      title: "Author Missing Level-1 Class Containers",
      suggestedStatus: "blocked-on-SRDINV1",
      intent:
        "Create or explicitly close missing SRD level-1 class container records.",
      rows: missingClassContainers,
      nextAction:
        "Add SRD-provenance class container records where Surface already expresses the facts, or record explicit closure for any deferred container.",
      acceptance:
        "Missing class container count reaches zero or each remaining row has explicit closure; no PHB/private content enters this pass.",
    }),
    makeBatch({
      id: "SRDINV3",
      title: "Classify Missing Level-1 Class Feature Rows",
      suggestedStatus: "blocked-on-SRDINV1",
      intent:
        "Decide which missing level-1 class feature rows need authored content, Surface widening, non-runtime closure, or later runtime work.",
      rows: missingClassFeatureRows,
      nextAction:
        "Review feature rows by mechanics family and produce the next small authoring or Surface-widening batch.",
      acceptance:
        "Every missing level-1 class feature row has a sharper next action than generic author-or-close wording.",
    }),
    makeBatch({
      id: "SRDINV4",
      title: "Classify Level-1 Character Creation Rows",
      suggestedStatus: "blocked-on-SRDINV1",
      intent:
        "Separate class-container-owned creation/progression facts from rows that require standalone authored records.",
      rows:
        missingCharacterCreationRows.length === 0
          ? classifiedCharacterCreationRows
          : missingCharacterCreationRows,
      nextAction:
        missingCharacterCreationRows.length === 0
          ? "Level-1 hit dice, proficiencies, equipment, multiclass, and table-summary rows have class-container ownership or non-runtime closure classifications."
          : "For each missing class-container-owned creation row, unblock or author the SRD class container instead of creating standalone records.",
      acceptance:
        "Character-creation rows distinguish class-container ownership from missing standalone records.",
    }),
    makeBatch({
      id: "SRDINV5A",
      title: "Classify Level-1 Spell Access Rows",
      suggestedStatus: "blocked-on-SRDINV1",
      intent:
        "Keep class spell access/list facts separate from individual Spell Unit support.",
      rows:
        missingSpellAccessRows.length === 0
          ? classifiedSpellAccessRows
          : missingSpellAccessRows,
      nextAction:
        missingSpellAccessRows.length === 0
          ? "Level-1 class Spellcasting/access rows have owner-specific classifications; keep Surface-widening blockers separate from individual Spell Unit pressure."
          : "Classify missing class Spellcasting/access rows by class-container ownership, Surface widening, authored content, or closure.",
      acceptance:
        "Level-1 spell access rows have owner-specific next actions and are not mixed with individual Spell Unit pressure.",
    }),
    makeBatch({
      id: "SRDINV5B",
      title: "Classify Missing Cantrip and Level-1 Spell Units",
      suggestedStatus: "blocked-on-SRDINV1",
      intent:
        "Classify missing SRD cantrip and level-1 Spell Unit records without loading the whole spell-pressure backlog into one task.",
      rows: missingSpellUnitPressureRows,
      nextAction:
        "Group missing Spell Unit rows by authoring readiness, Surface blockers, and runtime-support pressure.",
      acceptance:
        "Missing cantrip and level-1 Spell Unit pressure rows have sharper next actions than generic author-or-close wording.",
    }),
    makeBatch({
      id: "SRDINV5C",
      title: "Classify Installed Cantrip and Level-1 Spell Units",
      suggestedStatus: "blocked-on-SRDINV1",
      intent:
        "Classify installed SRD cantrip and level-1 Spell Unit owner evidence separately from missing and catalog-only spell rows.",
      rows:
        unclassifiedInstalledSpellUnitPressureRows.length === 0
          ? classifiedInstalledSpellUnitPressureRows
          : unclassifiedInstalledSpellUnitPressureRows,
      nextAction:
        unclassifiedInstalledSpellUnitPressureRows.length === 0
          ? "Installed Spell Unit pressure rows are classified by catalog admission, spell access, invocation/projection evidence, runtime-support requirements, Surface blockers, or catalog-only closure."
          : "For each installed Spell Unit pressure row, classify whether catalog/access/invocation/projection evidence is required or whether the row closes as catalog-only.",
      acceptance:
        "Installed cantrip and level-1 Spell Unit rows distinguish catalog evidence from operational owner evidence.",
    }),
    makeBatch({
      id: "SRDINV5D",
      title: "Review Catalog-Only Cantrip and Level-1 Spell Units",
      suggestedStatus: "blocked-on-SRDINV1",
      intent:
        "Keep catalog-only spell pressure explicit and counted without forcing unrelated class or nonspell rows into the same task.",
      rows: [
        ...catalogOnlySpellUnitPressureRows,
        ...executableFollowUpSpellUnitPressureRows,
      ],
      nextAction:
        executableFollowUpSpellUnitPressureRows.length === 0
          ? "Confirm catalog-only/dead-for-now closure or promote named follow-up batches for any spell rows that should become executable."
          : "Catalog-only/dead-for-now closures are explicit; authored executable spell rows are promoted into named follow-up batches.",
      acceptance:
        "Catalog-only cantrip and level-1 Spell Unit rows remain counted deliberately, or become explicit follow-up work.",
    }),
    makeBatch({
      id: "SRDINV6",
      title: "Review Catalog-Only and Surface-Widening Rows",
      suggestedStatus: "blocked-on-SRDINV1",
      intent:
        "Preserve catalog-only/dead-for-now rows and name missing Surface constructs for nonspell and spell Surface-widening blockers.",
      rows: [...catalogOnlyRows, ...surfaceWideningRows],
      nextAction:
        "Either keep catalog-only rows explicitly catalog-only/dead-for-now or promote a named Surface-widening task for each blocker, including spell Surface pressure.",
      acceptance:
        "Catalog-only rows are counted deliberately, and every nonspell or spell Surface-widening row names the missing construct.",
    }),
    makeBatch({
      id: "SRDINV7",
      title: "Recursive SRD Inventory Planning Review",
      suggestedStatus: "done",
      intent:
        "Reviewed SRDINV1-SRDINV6 findings and appended the next concrete Surface-widening batch.",
      rows: levelOne,
      nextAction:
        "Level-1 remains open; run SRDINV8-SRDINV10 before the next recursive SRDINV11 review.",
      acceptance:
        "SRDINV7 closed with inventory metrics and a concrete multi-task next batch, not a recursive-only continuation.",
    }),
    makeBatch({
      id: "SRDINV8",
      title: "Widen Class Container Proficiency Surface Facts",
      suggestedStatus: "done",
      intent:
        "Widen class-container proficiency and multiclass-entry Surface facts.",
      rows: srdinv8Rows,
      nextAction:
        "Completed Bard and Druid tool proficiency blockers, Monk and Rogue tool plus property-filtered Martial weapon proficiency blockers, and Ranger fixed-plus-choice multiclass-entry blockers.",
      acceptance:
        "Class-container proficiency and multiclass-entry blockers are expressible in Surface without parallel runtime data.",
    }),
    makeBatch({
      id: "SRDINV9",
      title: "Widen Non-Wizard Spell Access Surface Facts",
      suggestedStatus: "done",
      intent:
        "Widen non-Wizard spell-access facts and own the shared Warlock Pact Magic source shape.",
      rows: srdinv9Rows,
      nextAction:
        "Cover non-Wizard list-prepared and prepared-half-caster Spell Access, Spell Slot projection, focus and replacement timing facts, plus Warlock Pact Magic and Pact Slot recovery source facts.",
      acceptance:
        "Non-Wizard Spell Access blockers are expressible in Surface, and Pact Magic has one shared source shape for downstream class-feature projections.",
    }),
    makeBatch({
      id: "SRDINV10",
      title: "Widen Level-1 Class Feature Surface Mechanics",
      suggestedStatus: "done",
      intent:
        "Widen level-1 class-feature Surface mechanics after SRDINV9 lands the Pact Magic source shape.",
      rows: srdinv10Rows,
      nextAction:
        "Completed Bardic Inspiration, Divine Order, Druidic, Primal Order, Martial Arts, Favored Enemy, Expertise, Thieves' Cant, Innate Sorcery, and Eldritch Invocation blockers while consuming SRDINV9 Pact Magic facts.",
      acceptance:
        "Level-1 class-feature blockers are expressible in Surface without duplicating Pact Slot or recovery state.",
    }),
    makeBatch({
      id: "SRDINV11",
      title: "Recursive SRD Inventory Planning Review",
      suggestedStatus: "done",
      intent:
        "Reviewed the SRDINV8-SRDINV10 widening results and appended the next concrete authoring batch.",
      rows: levelOne,
      nextAction:
        "Level-1 remains open; run SRDINV12-SRDINV15 before the next recursive SRDINV16 review.",
      acceptance:
        "The next review either explicitly closes level-1 with final metrics or appends another concrete multi-task batch.",
    }),
    makeBatch({
      id: "SRDINV12",
      title: "Author Expressible Level-1 Class Containers",
      suggestedStatus: "done",
      intent:
        "Author missing SRD-provenance class container records now that class-container source facts are expressible.",
      rows: missingClassContainers,
      nextAction:
        "Completed Bard, Cleric, Druid, Monk, Paladin, Ranger, Rogue, and Sorcerer class container records from SRD source facts without creating standalone records for class-owned creation rows.",
      acceptance:
        "Missing level-1 class container count reaches zero, and class-owned creation rows continue to derive from the class container boundary.",
    }),
    makeBatch({
      id: "SRDINV13",
      title: "Author Expressible Level-1 Spell Access Records",
      suggestedStatus: "done",
      intent:
        "Author missing SRD-provenance class Spell Access records made expressible by SRDINV9.",
      rows: missingSpellAccessRows,
      nextAction:
        "Completed Bard, Cleric, Druid, Paladin, Ranger, and Sorcerer level-1 Spellcasting access records with their class-list preparation, slot, focus, and replacement source facts.",
      acceptance:
        "Level-1 class Spellcasting/access rows are authored where Surface can express the source facts, without admitting individual Spell Definitions as runtime-supported.",
    }),
    makeBatch({
      id: "SRDINV14",
      title: "Author Expressible Level-1 Class Feature Records",
      suggestedStatus: "done",
      intent:
        "Author missing SRD-provenance class feature records made expressible by SRDINV10.",
      rows: missingClassFeatureRows,
      nextAction:
        "Completed Bardic Inspiration, Divine Order, Druidic, Primal Order, Martial Arts, Favored Enemy, Expertise, Thieves' Cant, Innate Sorcery, and Eldritch Invocations records using the widened class-feature mechanics.",
      acceptance:
        "Level-1 class-feature rows that are not explicit catalog-only closures are authored or receive a narrower typed follow-up if authoring exposes a real remaining Surface gap.",
    }),
    makeBatch({
      id: "SRDINV15",
      title: "Author Level-1 Weapon Mastery Records",
      suggestedStatus: "done",
      intent:
        "Author missing SRD-provenance Weapon Mastery records for level-1 classes that grant mastery choices.",
      rows: missingMasteryRows,
      nextAction:
        "Completed Barbarian, Paladin, Ranger, and Rogue Weapon Mastery records as character-sheet choice facts; mastery property runtime behavior remains separate.",
      acceptance:
        "Level-1 mastery-pressure rows have authored records or explicit typed closure, while mastery property execution remains separate runtime work.",
    }),
    makeBatch({
      id: "SRDINV16",
      title: "Recursive SRD Inventory Planning Review",
      suggestedStatus: "done",
      intent:
        "Reviewed SRDINV12-SRDINV15 authoring results and appended the next concrete character-creation owner-evidence batch.",
      rows: levelOne,
      nextAction:
        "Level-1 remains open; run SRDINV17-SRDINV20 before the next recursive SRDINV21 review.",
      acceptance:
        "SRDINV16 closed with inventory metrics and a concrete multi-task next batch, not a recursive-only continuation.",
    }),
    makeBatch({
      id: "SRDINV17",
      title: "Close Character-Creation Class Container Evidence",
      intent:
        "Close character-creation owner evidence for authored class containers and class-owned level-1 creation facts.",
      rows: srdinv17CharacterCreationClassRows,
      nextAction:
        "Widen character-creation support profiles and the checker-readable owner-evidence manifest for class containers, core traits, starting equipment, and multiclass-entry facts without creating standalone duplicate records.",
      acceptance:
        "Class container, core trait, equipment, and multiclass-entry rows derive owner evidence from durable discovery, fill, finalization, and build-projection artifacts.",
    }),
    makeBatch({
      id: "SRDINV18",
      title: "Close Character-Creation Class Feature Evidence",
      suggestedStatus: "blocked-on-SRDINV17",
      intent:
        "Close character-creation owner evidence for authored level-1 class feature records that are retained on CharacterBuilds or discovered as choices.",
      rows: srdinv18CharacterCreationFeatureRows,
      nextAction:
        "Add durable character-creation evidence for Bardic Inspiration, Divine Order, Druidic, Primal Order, Martial Arts, Favored Enemy, Expertise, Thieves' Cant, Innate Sorcery, Eldritch Invocations, and Pact Magic where the current character-creation boundary owns the fact.",
      acceptance:
        "Each task-owned feature row either has manifest-backed character-creation owner evidence or a narrower typed closure if the row belongs to a future runtime owner.",
    }),
    makeBatch({
      id: "SRDINV19",
      title: "Close Character-Creation Spell Access Evidence",
      suggestedStatus: "blocked-on-SRDINV17",
      intent:
        "Close character-creation owner evidence for non-Wizard level-1 Spell Access records without admitting individual Spell Definitions as runtime-supported.",
      rows: srdinv19CharacterCreationSpellAccessRows,
      nextAction:
        "Widen character-creation discovery, fill, finalization, build projection, and manifest evidence for Bard, Cleric, Druid, Paladin, Ranger, and Sorcerer Spellcasting source facts.",
      acceptance:
        "Non-Wizard level-1 Spell Access rows have durable character-creation owner evidence while individual Spell Unit pressure remains separate.",
    }),
    makeBatch({
      id: "SRDINV20",
      title: "Close Character-Creation Weapon Mastery Evidence",
      suggestedStatus: "blocked-on-SRDINV17",
      intent:
        "Close character-creation owner evidence for non-Fighter level-1 Weapon Mastery choice records.",
      rows: srdinv20CharacterCreationMasteryRows,
      nextAction:
        "Widen character-creation discovery, fill, finalization, build projection, and manifest evidence for Barbarian, Paladin, Ranger, and Rogue Weapon Mastery choices.",
      acceptance:
        "Non-Fighter level-1 Weapon Mastery rows have durable character-creation owner evidence, and mastery property execution remains separate runtime work.",
    }),
    makeBatch({
      id: "SRDINV21",
      title: "Recursive SRD Inventory Planning Review",
      suggestedStatus: "done",
      intent:
        "Reviewed SRDINV17-SRDINV20 plus SRDINV18A owner-evidence closure and appended the next concrete promoted-runtime batch.",
      rows: levelOne,
      nextAction:
        "Level-1 remains open; run SRDINV22-SRDINV26 before the next recursive SRDINV27 review.",
      acceptance:
        "SRDINV21 closed with inventory metrics and a concrete multi-task next batch, not a recursive-only continuation.",
    }),
    makeBatch({
      id: "SRDINV22",
      title: "Close Shared Multiclass Primary Ability Evidence",
      suggestedStatus: "done",
      intent:
        "Close owner evidence for all level-1 Primary Ability rows through the shared multiclass prerequisite algebra.",
      rows: srdinv22SharedMulticlassPrimaryAbilityRows,
      nextAction:
        "Connect SRD class Primary Ability source facts to shared-algebra prerequisite checks, QNT coverage, runtime tests, and inventory evidence without duplicating character-creation source state.",
      acceptance:
        "All level-1 Primary Ability rows derive owner evidence from shared-algebras/multiclass-prerequisite-algebra rather than character-creation build projection.",
    }),
    makeBatch({
      id: "SRDINV23",
      title: "Promote Character-Sheet Armor Class Formula Runtime",
      intent:
        "Promote the character-sheet Armor Class derivation owner for base AC and class-derived Unarmored Defense formulas.",
      rows: srdinv23CharacterSheetArmorClassRows,
      nextAction:
        "Model the character-sheet AC formula selection boundary before runtime support, then close Barbarian and Monk Unarmored Defense as executable character-sheet evidence.",
      acceptance:
        "Barbarian and Monk Unarmored Defense rows no longer close as catalog-only/dead-for-now; they have promoted character-sheet runtime evidence for mutually exclusive AC formula derivation.",
    }),
    makeBatch({
      id: "SRDINV24",
      title: "Promote Character-Sheet Rest and Spell Slot Recovery",
      intent:
        "Promote the character-sheet rest recovery owner for Short Rest, Long Rest, Spell Slot recovery, and Wizard Arcane Recovery.",
      rows: srdinv24CharacterSheetRestRecoveryRows,
      nextAction:
        "Model rest completion and spell-slot recovery semantics before runtime support, preserving Spell Slot, Pact Slot, Hit Die, and feature recharge ownership as distinct facts.",
      acceptance:
        "Wizard Arcane Recovery no longer closes as catalog-only/dead-for-now; it has promoted character-sheet runtime evidence tied to Short Rest completion and Long Rest recharge.",
    }),
    makeBatch({
      id: "SRDINV25",
      title: "Promote Character-Sheet Healing Resource Actions",
      intent:
        "Promote the character-sheet resource-action owner for Lay On Hands healing and Poisoned-condition removal.",
      rows: srdinv25CharacterSheetHealingResourceRows,
      nextAction:
        "Model the Lay On Hands pool and Bonus Action spend boundary before runtime support, keeping healing amount and Poisoned removal costs coupled to one pool.",
      acceptance:
        "Paladin Lay On Hands no longer closes as catalog-only/dead-for-now; it has promoted runtime evidence for pool spend, HP restoration, and Poisoned-condition removal without duplicating resource state.",
    }),
    makeBatch({
      id: "SRDINV26",
      title: "Close Wizard Ritual Adept Invocation Ownership",
      intent:
        "Close Wizard Ritual Adept owner evidence through the promoted spell-access/invocation runtime boundary.",
      rows: srdinv26SpellInvocationRows,
      nextAction:
        "Model ritual casting as spell invocation over spellbook Spell Access and ritual-tagged Spell Definitions before runtime evidence, without treating the retained feature Unit ref as execution support.",
      acceptance:
        "Wizard Ritual Adept has owner evidence from the promoted spell-access/invocation runtime, while character creation remains limited to retaining the feature and spellbook facts.",
    }),
    makeBatch({
      id: "SRDINV27",
      title: "Recursive SRD Inventory Planning Review",
      suggestedStatus: "done",
      intent:
        "Reviewed SRDINV22-SRDINV26 promoted-runtime closure, recorded level-1 inventory completion, and appended the next concrete spell-runtime batch.",
      rows: levelOne,
      nextAction:
        "Level-1 is complete; run SRDINV28A-SRDINV28E, the split SRDINV29A-SRDINV32B spell-runtime slices, and then SRDINV33 review.",
      acceptance:
        "SRDINV27 closed with final level-1 metrics and a concrete multi-task spell-runtime batch, not a recursive-only continuation.",
    }),
    makeBatch({
      id: "SRDINV28A",
      title: "Generalize Spell Damage Invocation Runtime",
      intent:
        "Generalize the spell attack/save-damage invocation model before admitting more concrete Spell Definitions.",
      rows: srdinv28SpellAttackAndSaveDamageRows,
      nextAction:
        "Make attack-roll and save-gated spell damage representable for cantrips and prepared spell-slot invocations without Ray-of-Frost-only speed-rider assumptions or Acid-Splash-only area assumptions.",
      acceptance:
        "The shared spell-damage procedure shape is explicit enough for later selected Spell Unit rows to add deterministic admission/projection and promoted runtime evidence.",
    }),
    makeBatch({
      id: "SRDINV28B",
      title: "Promote Pure Spell Damage Runtime",
      suggestedStatus: "blocked-on-SRDINV28A",
      intent:
        "Promote the simplest pure damage Spell Definitions after the shared invocation shape exists.",
      rows: srdinv28PureDamageRows,
      nextAction:
        "Admit Poison Spray, Sacred Flame, Inflict Wounds, and Burning Hands if the slice also adds executable cone target-list support; otherwise leave Burning Hands for area targeting.",
      acceptance:
        "Pure damage Spell Unit rows have deterministic admission/projection without smuggling rider, object, or area semantics into metadata.",
    }),
    makeBatch({
      id: "SRDINV28C",
      title: "Promote Spell Attack Damage Runtime",
      suggestedStatus: "blocked-on-SRDINV28A",
      intent:
        "Promote spell attack damage without mandatory Ray-of-Frost speed-rider coupling.",
      rows: srdinv28SpellAttackDamageRows,
      nextAction:
        "Admit melee/ranged spell attack damage and scaling for damage-only or rider-deferred spell attacks such as Chill Touch, Shocking Grasp, Guiding Bolt, Ray of Sickness, and Starry Wisp only within the supported damage subset.",
      acceptance:
        "Spell attack damage has promoted runtime evidence while rider-deferred rows remain explicitly limited.",
    }),
    makeBatch({
      id: "SRDINV28D",
      title: "Promote Spell Rider Timing Runtime",
      suggestedStatus: "blocked-on-SRDINV28B-SRDINV28C",
      intent: "Promote simple spell rider timing with source-owned expiration.",
      rows: srdinv28RiderTimingRows,
      nextAction:
        "Add executable support for Poisoned, Opportunity Attack denial, next-attack advantage/disadvantage, healing suppression where modeled, and condition/source ownership without removing unrelated pre-existing conditions.",
      acceptance:
        "Rider-bearing Spell Unit rows have promoted runtime evidence only when each SRD expiration anchor is tested.",
    }),
    makeBatch({
      id: "SRDINV28E",
      title: "Decide Starry Wisp Object Targeting",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28C",
      intent:
        "Decide Starry Wisp object targeting before claiming full runtime support.",
      rows: srdinv28StarryWispRows,
      nextAction:
        "Either add executable object target fill/fact support for Starry Wisp or keep it unsupported with explicit matrix evidence; do not claim object targeting as metadata only.",
      acceptance:
        "Starry Wisp has either real object-target support or a checker-visible unsupported blocker.",
    }),
    makeBatch({
      id: "SRDINV29A",
      title: "Promote Burning Hands Cone Damage Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Burning Hands as self-origin cone save-for-half Fire damage with slot scaling.",
      rows: srdinv29ABurningHandsRows,
      nextAction:
        "Add the smallest self-origin cone target-list/fact boundary needed for Burning Hands while keeping spatial derivation caller supplied.",
      acceptance:
        "Burning Hands has deterministic admission/projection and promoted runtime evidence for cone save damage, half damage on success, slot scaling, and spell-slot/action spend.",
    }),
    makeBatch({
      id: "SRDINV29B",
      title: "Promote Color Spray Cone Condition Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Color Spray as self-origin cone Blinded condition application with end-of-caster-next-turn expiration.",
      rows: srdinv29BColorSprayRows,
      nextAction:
        "Reuse the cone target-list/fact boundary from SRDINV29A if available, but keep condition source ownership and expiration tests explicit.",
      acceptance:
        "Color Spray has promoted runtime evidence for save-gated Blinded application and precise source-owned expiration without affecting unrelated Blinded sources.",
    }),
    makeBatch({
      id: "SRDINV29C",
      title: "Promote Entangle Area Restraint Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Entangle as point-origin area Restrained application with Concentration duration and escape action.",
      rows: srdinv29CEntangleRows,
      nextAction:
        "Model caller-supplied square area facts, save-gated Restrained ownership, caster exclusion from the affected save set, Concentration ending, and the Strength (Athletics) escape action. Difficult Terrain remains table/spatial agenda because persistent spell-area movement-cost derivation is not executable in this slice.",
      acceptance:
        "Entangle has promoted runtime evidence for initial area save, caster exclusion, Restrained lifecycle, concentration cleanup, and escape action without grid/pathfinding derivation; Difficult Terrain is explicitly matrix-limited.",
    }),
    makeBatch({
      id: "SRDINV29D",
      title: "Promote Grease Ground Hazard Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Grease as a timed ground area with on-cast Prone and recurring enter/end-turn saves.",
      rows: srdinv29DGreaseRows,
      nextAction:
        "Use SRD one-minute duration semantics and table-supplied area membership; a stored ground-area fact is not enough unless the runtime exposes executable enter-area/end-turn save procedures.",
      acceptance:
        "Grease has promoted runtime evidence for on-cast Prone and recurring hazard saves, or remains explicitly unsupported rather than shortened to next-turn semantics or claimed from inert metadata.",
    }),
    makeBatch({
      id: "SRDINV29E",
      title: "Promote Ice Knife Mixed Attack Burst Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Ice Knife as a primary ranged spell attack followed by a mandatory burst save centered on the primary target.",
      rows: srdinv29EIceKnifeRows,
      nextAction:
        "Model the target hole, attack roll, hit-only Piercing damage, spell-attack critical hits for the Piercing dice only, hit-or-miss burst, primary-target anchored area facts, and Cold slot scaling.",
      acceptance:
        "Ice Knife has promoted runtime evidence proving the burst always happens, includes the primary target in the save set, stays anchored to that target, and doubles only the primary attack's Piercing dice on critical hits.",
    }),
    makeBatch({
      id: "SRDINV29F",
      title: "Research Chromatic Orb Chained Attack Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Research and, only if tractable, promote Chromatic Orb chosen damage type and chained attack loop.",
      rows: srdinv29FChromaticOrbRows,
      nextAction:
        "Treat Chromatic Orb as a state-machine research task: chosen damage type, duplicate-face damage-roll gate, one hole after each qualifying hit, target uniqueness, and slot-level maximum leaps. Use git-history restore sources from the deleted Core/prototype lanes for inspiration, especially commits 3066c771 and 1f192c9c. Do not add chosen damage-type fields to all prepared spell invocation refs unless the exported helper API and every caller can produce them.",
      acceptance:
        "Chromatic Orb is either split again into an implementable vertical slice with no support claim, or has promoted runtime evidence for the full chained-target loop; metadata-only continuation records are not support.",
    }),
    makeBatch({
      id: "SRDINV30A",
      title: "Promote Simple Scalar Buff Spell Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote False Life, Longstrider, and Shield of Faith as simple scalar HP, Speed, and AC effects.",
      rows: srdinv30ASimpleBuffRows,
      nextAction:
        "Cover temp HP, timed Speed bonus, concentration AC bonus, action/bonus-action cost, slot scaling, and source-owned cleanup.",
      acceptance:
        "The scalar buff rows have promoted runtime evidence without mixing in roll modifiers, creature-type protection, or recurring turn-start effects.",
    }),
    makeBatch({
      id: "SRDINV30B",
      title: "Promote Roll Modifier Spell Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent: "Promote Bane, Bless, and Guidance as D20 roll modifier spells.",
      rows: srdinv30BRollModifierRows,
      nextAction:
        "Model save-gated negative modifiers, unconditional positive modifiers, ability-check skill filtering where authored, concentration, and slot-scaled target counts.",
      acceptance:
        "Roll modifier spell rows have promoted runtime evidence for the exact roll kinds they modify and do not duplicate roll facts beside the active effect.",
    }),
    makeBatch({
      id: "SRDINV30C",
      title: "Promote Protection and Charm Spell Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Animal Friendship and Protection from Evil and Good as creature-type-scoped protection/charm effects.",
      rows: srdinv30CProtectionRows,
      nextAction:
        "Keep Beast and creature-type filters executable, and make early-ending or scoped condition/attack effects explicit rather than metadata-only.",
      acceptance:
        "Protection/charm rows have promoted runtime evidence for the selected executable subset and checker-visible blockers for any omitted SRD clauses.",
    }),
    makeBatch({
      id: "SRDINV30D",
      title: "Promote Heroism Turn-Start Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Heroism as Frightened immunity plus turn-start Temporary Hit Points.",
      rows: srdinv30DHeroismRows,
      nextAction:
        "Model concentration cleanup, target scaling, condition immunity, and attached target turn-start temp HP refresh.",
      acceptance:
        "Heroism has promoted runtime evidence for both passive immunity and recurring turn-start temp HP without conflating those effects.",
    }),
    makeBatch({
      id: "SRDINV30E",
      title: "Promote Faerie Fire Area Reveal Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Faerie Fire as area save-gated attack Advantage and visibility/invisibility-denial support where executable.",
      rows: srdinv30EFaerieFireRows,
      nextAction:
        "Use caller-supplied cube facts; prove save-gated affected targets, concentration cleanup, and any supported Invisible/Dim Light subset.",
      acceptance:
        "Faerie Fire has promoted runtime evidence for its attack-advantage effect and explicit blockers for object outline or light/invisibility clauses not yet executable.",
    }),
    makeBatch({
      id: "SRDINV30F",
      title: "Promote Resistance Damage Reduction Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Resistance as chosen-damage-type reduction with once-per-turn semantics.",
      rows: srdinv30FResistanceRows,
      nextAction:
        "Model the damage type choice, concentration duration, damage reduction fill, and per-turn usage cap.",
      acceptance:
        "Resistance has promoted runtime evidence for one reduction per turn against the chosen damage type, or remains unsupported if the usage cap cannot be represented.",
    }),
    makeBatch({
      id: "SRDINV31A",
      title: "Promote Divine Favor Weapon Rider Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Divine Favor as self-hosted extra Radiant damage on weapon hits.",
      rows: srdinv31ADivineFavorRows,
      nextAction:
        "Attach the spell effect to the caster's weapon-hit damage path with timed duration and no target mark state.",
      acceptance:
        "Divine Favor has promoted runtime evidence for extra weapon-hit damage without leaking into spell attacks or unarmed-only paths.",
    }),
    makeBatch({
      id: "SRDINV31B",
      title: "Promote Hunter's Mark Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Hunter's Mark as marked-target damage plus zero-HP retargeting.",
      rows: srdinv31BHuntersMarkRows,
      nextAction:
        "Model mark identity, attack-roll hit damage against the mark, concentration, and Bonus Action retarget after the mark drops to 0 HP.",
      acceptance:
        "Hunter's Mark has promoted runtime evidence for mark-scoped damage and retargeting without treating all caster attacks as eligible.",
    }),
    makeBatch({
      id: "SRDINV31C",
      title: "Promote Divine Smite After-Hit Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Divine Smite as an immediate after-hit Bonus Action damage spell.",
      rows: srdinv31CDivineSmiteRows,
      nextAction:
        "Model the already-hit melee weapon/unarmed trigger, Bonus Action and slot spend, Radiant damage scaling, and Fiend/Undead bonus.",
      acceptance:
        "Divine Smite has promoted runtime evidence for trigger eligibility and damage without replaying or duplicating the base attack.",
    }),
    makeBatch({
      id: "SRDINV31D",
      title: "Promote Ensnaring Strike Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Ensnaring Strike as after-hit save-gated Restrained plus start-turn damage and escape.",
      rows: srdinv31DEnsnaringStrikeRows,
      nextAction:
        "Model the weapon-hit trigger, save gate, concentration, Restrained ownership, start-turn Piercing damage, slot scaling, and escape action.",
      acceptance:
        "Ensnaring Strike has promoted runtime evidence for both initial hit/save behavior and ongoing restrained damage lifecycle.",
    }),
    makeBatch({
      id: "SRDINV31E",
      title: "Promote Searing Smite Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote Searing Smite as after-hit Fire damage plus recurring start-turn damage/save-to-end.",
      rows: srdinv31ESearingSmiteRows,
      nextAction:
        "Model the immediate after-hit damage, timed duration, start-turn damage, Constitution save, success ending, and slot scaling.",
      acceptance:
        "Searing Smite has promoted runtime evidence for immediate and recurring damage without collapsing the end-save into fixed expiration.",
    }),
    makeBatch({
      id: "SRDINV31F",
      title: "Promote True Strike Weapon Spell Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent:
        "Promote True Strike as a spell-hosted weapon attack using spellcasting ability and damage type choice.",
      rows: srdinv31FTrueStrikeRows,
      nextAction:
        "Model material-component weapon eligibility, spellcasting ability override, Radiant-or-normal damage choice, and cantrip scaling.",
      acceptance:
        "True Strike has promoted runtime evidence for the spell-hosted weapon attack without depending on generic weapon mastery behavior.",
    }),
    makeBatch({
      id: "SRDINV32A",
      title: "Promote Produce Flame Held Light Runtime",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E",
      intent: "Promote Produce Flame as held illumination with recast expiry.",
      rows: srdinv32AProduceFlameLightRows,
      nextAction:
        "Model Bonus Action casting, one active held flame, Bright Light and Dim Light facts, timed duration, and ending when the caster recasts the spell.",
      acceptance:
        "Produce Flame held-light state has promoted runtime evidence without coupling it to the later hurled attack.",
    }),
    makeBatch({
      id: "SRDINV32B",
      title: "Promote Produce Flame Hurled Attack Runtime",
      suggestedStatus: "blocked-on-SRDINV32A",
      intent:
        "Promote Produce Flame's later Magic action hurl as a ranged spell attack over the held-flame state.",
      rows: srdinv32BProduceFlameHurlRows,
      nextAction:
        "Model the later Magic action, held-state consumption or continuation per RAW, ranged spell attack, Fire damage, cantrip scaling, and explicit object-target blocker if object support is still absent.",
      acceptance:
        "Produce Flame hurl has promoted runtime evidence for the executable target subset, and object targeting is either real or checker-visible unsupported.",
    }),
    makeBatch({
      id: "SRDINV33",
      title: "Recursive SRD Inventory Planning Review",
      suggestedStatus: "blocked-on-SRDINV28A-SRDINV28E-SRDINV29A-SRDINV32B",
      intent:
        "Review SRDINV28A-SRDINV28E and SRDINV29A-SRDINV32B spell-runtime closure and append the next concrete spell frontier.",
      rows: spellPressure,
      nextAction:
        "Refresh spell Unit inventory metrics after the runtime-ready spell batch, then choose the next concrete frontier among installed unsupported spell evidence, missing Detect spell authoring, and remaining Spell Surface blockers; split any future task with multiple execution invariants before marking it runnable.",
      acceptance:
        "The next review records spell-runtime metrics and appends small coherent follow-up work rather than a passive backlog list or omnibus runtime task.",
    }),
    makeBatch({
      id: "SRDINV34",
      title: "Promote Starry Wisp Object Target Runtime",
      suggestedStatus: "blocked-on-SRDINV33",
      intent:
        "Promote the Starry Wisp creature-or-object target boundary before claiming object-target spell support.",
      rows: srdinv34StarryWispObjectTargetRows,
      nextAction:
        "Add typed object target identity, caller-supplied range/spatial targetability facts, ranged spell attack hit/miss against object targets, object damage disposition, and an executable decision for Dim Light emission and Invisible-benefit denial.",
      acceptance:
        "Starry Wisp has promoted runtime evidence for the executable creature-or-object target subset, or any omitted object/rider clause remains checker-visible unsupported.",
    }),
    makeBatch({
      id: "SRDINV35",
      title: "Author Missing Detect Spell Records",
      suggestedStatus: "blocked-on-SRDINV33",
      intent:
        "Author missing SRD Detect Evil and Good and Detect Poison and Disease Spell Definition records using existing detection Surface atoms.",
      rows: srdinv35DetectAuthoringRows,
      nextAction:
        "Add SRD-provenance spell records for the two Detect spells without promoting detection, occlusion, or exploration runtime behavior.",
      acceptance:
        "Detect Evil and Good and Detect Poison and Disease no longer appear as missing-authored-record Spell Unit pressure, while detection execution remains outside promoted runtime support.",
    }),
    makeBatch({
      id: "SRDINV36",
      title: "Promote Hellish Rebuke Reaction Runtime",
      suggestedStatus: "blocked-on-SRDINV33",
      intent:
        "Promote Hellish Rebuke as a damage-triggered Reaction spell with Dexterity save and half damage on success.",
      rows: srdinv36HellishRebukeReactionRows,
      nextAction:
        "Model the taking-damage reaction window, visible-damager eligibility, Reaction and Spell Slot spend, Dexterity save, Fire damage, half damage on success, and slot scaling.",
      acceptance:
        "Hellish Rebuke has focused runtime-test evidence for its reaction trigger and save-damage resolution; Unit profile support remains unpromoted until the authoritative QNT model owns the behavior.",
    }),
    makeBatch({
      id: "SRDINV37",
      title: "Promote Charm Person Runtime",
      suggestedStatus: "blocked-on-SRDINV33",
      intent:
        "Promote Charm Person as Humanoid-target Charmed application with hostile-target save Advantage and damage-break cleanup.",
      rows: srdinv37CharmPersonRows,
      nextAction:
        "Model Humanoid target filtering, Wisdom save with hostile-target Advantage, Charmed condition ownership, one-hour duration, early ending when the caster or allies damage the target, and slot-scaled target count.",
      acceptance:
        "Charm Person has promoted runtime evidence for its SRD charm lifecycle without reusing Animal Friendship's Beast-specific target rule.",
    }),
    makeBatch({
      id: "SRDINV38",
      title: "Research Sleep Save Loop Runtime",
      suggestedStatus: "blocked-on-SRDINV33",
      intent:
        "Research and split Sleep's save loop and Incapacitated/Unconscious lifecycle before claiming installed support.",
      rows: srdinv38SleepRows,
      nextAction:
        "Design the point-origin target set, initial Wisdom save, next-turn repeat save, Incapacitated and Unconscious application, wake-up damage/help lifecycle, sleep-immunity and Exhaustion-immunity auto-success, and Concentration cleanup; split implementation if the save loop and condition lifecycle do not fit one delivery issue.",
      acceptance:
        "Sleep is either split into implementable vertical slices with no support claim, or has promoted runtime evidence for its save loop and condition lifecycle together.",
    }),
    makeBatch({
      id: "SRDINV39",
      title: "Promote Eldritch Blast Beam Runtime",
      suggestedStatus: "blocked-on-SRDINV33",
      intent:
        "Promote Eldritch Blast as one or more independent ranged spell attack beams with cantrip scaling.",
      rows: srdinv39EldritchBlastRows,
      nextAction:
        "Model per-beam target choice, attack roll, Force damage, cantrip beam-count scaling, independent hit/miss resolution, and one Magic action spell invocation spend.",
      acceptance:
        "Eldritch Blast has promoted runtime evidence for beam-by-beam attack resolution without conflating it with Chromatic Orb's chained continuation protocol.",
    }),
    makeBatch({
      id: "SRDINV40",
      title: "Research Grease Ground Hazard Runtime Retry",
      suggestedStatus: "blocked-on-SRDINV33",
      intent:
        "Research and retry Grease's timed ground area with on-cast Prone and recurring enter/end-turn saves as its own hazard lifecycle.",
      rows: srdinv40GreaseRows,
      nextAction:
        "Design the table-supplied ground-area membership boundary for on-cast creatures, later entering creatures, and end-turn occupants; split implementation before support if recurring hazard event hooks remain too broad.",
      acceptance:
        "Grease has either promoted runtime evidence for on-cast and recurring Prone saves, or a sharper split that keeps the authored spell unsupported without inert area metadata.",
    }),
    makeBatch({
      id: "SRDINV41",
      title: "Recursive SRD Inventory Planning Review",
      suggestedStatus: "blocked-on-SRDINV34-SRDINV40",
      intent:
        "Review the object-target, Detect authoring, reaction, charm, Sleep, beam, and Grease retry batch before selecting the next remaining spell Surface frontier.",
      rows: spellPressure,
      nextAction:
        "Refresh spell Unit inventory metrics, inspect any rejected partial-support findings, and append the next concrete Surface-blocker batch by execution invariant.",
      acceptance:
        "The review records refreshed spell metrics and appends concrete follow-up work rather than a passive backlog list.",
    }),
    makeBatch({
      id: "SRDINV42",
      title: "Widen Command Option Surface",
      suggestedStatus: "blocked-on-SRDINV41",
      intent:
        "Widen Surface for Command's named option grammar before runtime support.",
      rows: srdinv42CommandRows,
      nextAction:
        "Represent Approach, Drop, Flee, Grovel, Halt, next-turn execution, turn-ending clauses, and slot-scaled additional targets without smuggling pathfinding into authored data.",
      acceptance:
        "Command's SRD options are expressible as typed Surface facts, and runtime execution remains a separate follow-up.",
    }),
    makeBatch({
      id: "SRDINV43",
      title: "Widen Dissonant Whispers Forced Reaction Movement Surface",
      suggestedStatus: "blocked-on-SRDINV41",
      intent:
        "Widen Surface for Dissonant Whispers' save-gated damage plus forced Reaction movement.",
      rows: srdinv43DissonantWhispersRows,
      nextAction:
        "Represent failed-save Psychic damage, target Reaction movement away by safest route, no-Reaction fallback, half-damage success, and slot-scaled damage while keeping route derivation caller/table-owned.",
      acceptance:
        "Dissonant Whispers is expressible without claiming runtime movement/pathfinding support.",
    }),
    makeBatch({
      id: "SRDINV44",
      title: "Widen Thunderwave Push Surface",
      suggestedStatus: "blocked-on-SRDINV41",
      intent:
        "Widen Surface for Thunderwave's self-origin Cube damage plus push effects.",
      rows: srdinv44ThunderwaveRows,
      nextAction:
        "Represent Constitution save damage, failed-save creature push, unsecured-object push, audible boom, and slot-scaled Thunder damage without resolving push geometry.",
      acceptance:
        "Thunderwave is expressible as save damage plus typed push/noise facts, with runtime push resolution left separate.",
    }),
    makeBatch({
      id: "SRDINV45",
      title: "Widen Expeditious Retreat Dash Surface",
      suggestedStatus: "blocked-on-SRDINV41",
      intent:
        "Widen Surface for Expeditious Retreat's immediate and ongoing Dash grants.",
      rows: srdinv45ExpeditiousRetreatRows,
      nextAction:
        "Represent the Bonus Action casting-time Dash and Concentration-granted later Bonus Action Dash without duplicating Movement budget state.",
      acceptance:
        "Expeditious Retreat's Dash grants are authored as typed Surface facts while Dash execution stays with Movement/action runtime owners.",
    }),
    makeBatch({
      id: "SRDINV46",
      title: "Widen Jump Movement Replacement Surface",
      suggestedStatus: "blocked-on-SRDINV41",
      intent:
        "Widen Surface for Jump's once-per-turn movement-spend jump replacement.",
      rows: srdinv46JumpRows,
      nextAction:
        "Represent touched willing targets, one jump up to 30 feet by spending 10 feet of movement once on each target turn, timed duration, and slot-scaled additional targets.",
      acceptance:
        "Jump's movement replacement is expressible without deriving jump arcs, landing geometry, or movement execution.",
    }),
    makeBatch({
      id: "SRDINV47",
      title: "Widen Feather Fall Falling Reaction Surface",
      suggestedStatus: "blocked-on-SRDINV41",
      intent:
        "Widen Surface for Feather Fall's falling-trigger Reaction and per-target fall mitigation.",
      rows: srdinv47FeatherFallRows,
      nextAction:
        "Represent the falling trigger, up-to-five falling creature targets, fall-rate cap, fall-damage prevention, and per-target landing cleanup.",
      acceptance:
        "Feather Fall is expressible as a typed falling Reaction spell without adding runtime fall-distance or landing geometry simulation.",
    }),
    makeBatch({
      id: "SRDINV48",
      title: "Recursive SRD Inventory Planning Review",
      suggestedStatus: "blocked-on-SRDINV42-SRDINV47",
      intent:
        "Review the movement/action Surface widening batch before selecting the next spell Surface or runtime frontier.",
      rows: spellPressure,
      nextAction:
        "Refresh spell Unit inventory metrics after SRDINV42-SRDINV47, inspect remaining Surface blockers and deferred partial-support findings, and append the next concrete batch by execution invariant.",
      acceptance:
        "The next review records refreshed metrics and appends small coherent follow-up work rather than an omnibus spell backlog.",
    }),
    makeBatch({
      id: "SRDINV49",
      title: "Promote Expeditious Retreat Dash Runtime",
      suggestedStatus: "blocked-on-SRDINV48",
      intent:
        "Promote Expeditious Retreat's immediate Dash and Concentration-granted Bonus Action Dash as the smallest movement/action runtime slice.",
      rows: srdinv49ExpeditiousRetreatRuntimeRows,
      nextAction:
        "Model the Bonus Action spell invocation, immediate Dash movement-budget increase, Concentration-owned later Bonus Action Dash permission, and cleanup without duplicating Speed or Movement state.",
      acceptance:
        "Expeditious Retreat has deterministic admission/projection and promoted runtime evidence for Dash grants, with Movement budget facts derived from the existing action/movement owner.",
    }),
    makeBatch({
      id: "SRDINV50",
      title: "Research Command Option Runtime Split",
      suggestedStatus: "blocked-on-SRDINV48",
      intent:
        "Split Command's named next-turn option execution into implementable runtime slices before claiming support.",
      rows: srdinv50CommandRuntimeRows,
      nextAction:
        "Design the failed-save next-turn command effect, per-option execution boundaries, turn-ending clauses, held-item drop fact, and caller-supplied route facts for Approach and Flee.",
      acceptance:
        "Command is either split into small executable option tasks or has a precise runtime support contract that keeps route/pathfinding ownership table-supplied.",
    }),
    makeBatch({
      id: "SRDINV51",
      title: "Promote Thunderwave Push Runtime Boundary",
      suggestedStatus: "blocked-on-SRDINV48",
      intent:
        "Promote Thunderwave's failed-save creature push and object/noise outcomes without runtime-owned geometry derivation.",
      rows: srdinv51ThunderwaveRuntimeRows,
      nextAction:
        "Model Constitution save damage, caller-supplied legal pushed positions or blocked-push outcomes, unsecured-object push disposition, audible-boom event evidence, and slot scaling.",
      acceptance:
        "Thunderwave has promoted runtime evidence for damage plus push/noise outcomes, and any push geometry remains caller/table-authored rather than stored as duplicate runtime spatial state.",
    }),
    makeBatch({
      id: "SRDINV52",
      title: "Promote Dissonant Whispers Forced Reaction Movement Runtime",
      suggestedStatus: "blocked-on-SRDINV49",
      intent:
        "Promote Dissonant Whispers' failed-save forced Reaction movement using the movement budget boundary from SRDINV49.",
      rows: srdinv52DissonantWhispersRuntimeRows,
      nextAction:
        "Model Wisdom save damage, failed-save Reaction availability and spend, caller-supplied safest-route movement result, no-Reaction fallback, and Opportunity Attack eligibility from Reaction-based movement.",
      acceptance:
        "Dissonant Whispers has promoted runtime evidence for forced Reaction movement without deriving safest routes or pathfinding inside battle runtime.",
    }),
    makeBatch({
      id: "SRDINV53",
      title: "Promote Jump Movement Replacement Runtime",
      suggestedStatus: "blocked-on-SRDINV49",
      intent:
        "Promote Jump's once-per-turn movement replacement over the movement budget boundary from SRDINV49.",
      rows: srdinv53JumpRuntimeRows,
      nextAction:
        "Model touched willing targets, spell-owned duration, once-per-target-turn use marker, 10-foot Movement spend for up to 30 feet of jump movement, caller-supplied landing facts, and slot-scaled target count.",
      acceptance:
        "Jump has promoted runtime evidence for its movement-spend replacement while jump arc geometry, landing legality, and Difficult Terrain checks remain caller-supplied facts.",
    }),
    makeBatch({
      id: "SRDINV54",
      title: "Research Feather Fall Falling Runtime Boundary",
      suggestedStatus: "done",
      intent:
        "Research the smallest executable falling boundary before promoting Feather Fall's Reaction mitigation.",
      rows: srdinv54FeatherFallRuntimeRows,
      nextAction:
        "Completed: use table-supplied fall-start and landing facts for a focused Feather Fall runtime slice covering falling-trigger discovery, up-to-five falling target admission, descent-rate cap projection, fall-damage prevention, per-target landing cleanup, and Falling-Prone suppression.",
      acceptance:
        "Feather Fall does not need a generic falling hazard simulator before promotion; fall distance, map elevation, and landing geometry remain caller/table-owned.",
    }),
    makeBatch({
      id: "SRDINV55",
      title: "Recursive SRD Inventory Planning Review",
      suggestedStatus: "blocked-on-SRDINV49-SRDINV54",
      intent:
        "Review the movement/action runtime batch before selecting the next spell Surface or runtime frontier.",
      rows: spellPressure,
      nextAction:
        "Refresh spell Unit metrics after SRDINV49-SRDINV54, inspect remaining owner-evidence-required and Surface-widening rows, and append the next concrete batch by execution invariant.",
      acceptance:
        "The review records refreshed metrics and appends small coherent follow-up work rather than collapsing remaining spell pressure into one backlog.",
    }),
  ];
  return batches;
}

function buildSrdUnitInventory({
  root,
  inventory,
  unitClaims = [],
  unitEvidence = [],
  characterCreationOwnerEvidence,
  characterSheetOwnerEvidence,
  sharedAlgebraOwnerEvidence,
}) {
  const completeness = sourceCompleteness(root);
  if (completeness.status !== "complete") {
    throw new Error(
      `SRD mining source completeness unresolved:\n${completeness.issues.join("\n")}`,
    );
  }
  const authored = findAuthored(root);
  const installedIds = new Set(
    inventory
      .filter((unit) => unit.collectionId === "srd-5.2.1")
      .map((unit) => unit.unitId),
  );
  const ownerEvidenceSources = buildOwnerEvidenceSources({
    root,
    unitClaims,
    unitEvidence,
    characterCreationOwnerEvidence,
    characterSheetOwnerEvidence,
    sharedAlgebraOwnerEvidence,
  });
  const rows = withState(
    classOrder.flatMap((className) =>
      classRows(
        root,
        className,
        completeness.crossChapterPressure,
        completeness.supplementalSpellSources,
      ).map((row) => rowWithCanonicalFeatGrantOccurrence(row, authored)),
    ),
    authored,
    installedIds,
    ownerEvidenceSources,
  ).sort((a, b) => a.id.localeCompare(b.id));
  const levelOneRows = rows.filter((row) => row.levelBand === "level-1");
  const levelTwoRows = rows.filter((row) => row.levelBand === "level-2");
  const levelThreeClassRows = rows.filter((row) => row.levelBand === "level-3");
  const levelFourClassRows = rows.filter((row) => row.levelBand === "level-4");
  const levelFiveClassRows = rows.filter((row) => row.levelBand === "level-5");
  const levelSixClassRows = rows.filter((row) => row.levelBand === "level-6");
  const levelSevenClassRows = rows.filter((row) => row.levelBand === "level-7");
  const levelEightClassRows = rows.filter((row) => row.levelBand === "level-8");
  const levelNineClassRows = rows.filter((row) => row.levelBand === "level-9");
  const levelTenClassRows = rows.filter((row) => row.levelBand === "level-10");
  const levelElevenClassRows = rows.filter(
    (row) => row.levelBand === "level-11",
  );
  const levelTwelveClassRows = rows.filter(
    (row) => row.levelBand === "level-12",
  );
  const spellPressureRows = rows.filter((row) =>
    spellPressureLevelBands.has(row.levelBand),
  );
  const levelThreeSpellPressureRows = rows.filter((row) =>
    levelThreeSpellPressureLevelBands.has(row.levelBand),
  );
  const levelFourSpellPressureRows = rows.filter((row) =>
    levelFourSpellPressureLevelBands.has(row.levelBand),
  );
  const levelFiveSpellPressureRows = rows.filter((row) =>
    levelFiveSpellPressureLevelBands.has(row.levelBand),
  );
  const levelSixSpellPressureRows = rows.filter((row) =>
    levelSixSpellPressureLevelBands.has(row.levelBand),
  );
  const levelThreeInstalledSpellPressureRows =
    levelThreeSpellPressureRows.filter(
      (row) => row.catalogAdmission.state === "installed",
    );
  const levelFourInstalledSpellPressureRows = levelFourSpellPressureRows.filter(
    (row) => row.catalogAdmission.state === "installed",
  );
  const levelFiveInstalledSpellPressureRows = levelFiveSpellPressureRows.filter(
    (row) => row.catalogAdmission.state === "installed",
  );
  const levelSixInstalledSpellPressureRows = levelSixSpellPressureRows.filter(
    (row) => row.catalogAdmission.state === "installed",
  );
  return {
    generatedBy: "scripts/unit-profile-coverage-check.cjs",
    sourceCorpus: classSourcePath,
    sourceCompleteness: completeness,
    scope:
      "SRD 5.2.1 class-derived Unit/catalog backlog rows through class level 20 and class-specific spell access through spell level 9. Mining audits are non-blocking support snapshots. Full casters gain spell levels 6-9 through their class tables; Warlock gains those levels through Mystic Arcanum at Warlock levels 11, 13, 15, and 17 while Pact Magic slots stop at level 5. Paladin and Ranger access follows their own class tables. Cross-chapter advancement, multiclass, and Epic Boon pressure is linked to source anchors in sourceCompleteness; the RAW coverage matrix owns their rule coverage.",
    evidenceArtifacts: {
      characterCreationOwnerEvidence: summarizeCharacterCreationOwnerEvidence(
        root,
        characterCreationOwnerEvidence,
      ),
      characterSheetOwnerEvidence: summarizeCharacterSheetOwnerEvidence(
        root,
        characterSheetOwnerEvidence,
      ),
      sharedAlgebraOwnerEvidence: summarizeSharedAlgebraOwnerEvidence(
        root,
        sharedAlgebraOwnerEvidence,
      ),
    },
    metrics: {
      totalRows: rows.length,
      levelOneRows: levelOneRows.length,
      levelTwoRows: levelTwoRows.length,
      levelThreeClassRows: levelThreeClassRows.length,
      levelFourClassRows: levelFourClassRows.length,
      levelFiveClassRows: levelFiveClassRows.length,
      levelSixClassRows: levelSixClassRows.length,
      levelSevenClassRows: levelSevenClassRows.length,
      levelEightClassRows: levelEightClassRows.length,
      levelNineClassRows: levelNineClassRows.length,
      levelTenClassRows: levelTenClassRows.length,
      levelElevenClassRows: levelElevenClassRows.length,
      levelTwelveClassRows: levelTwelveClassRows.length,
      spellPressureRows: spellPressureRows.length,
      levelThreeSpellPressureRows: levelThreeSpellPressureRows.length,
      levelThreeInstalledSpellPressureRows:
        levelThreeInstalledSpellPressureRows.length,
      levelFourSpellPressureRows: levelFourSpellPressureRows.length,
      levelFourInstalledSpellPressureRows:
        levelFourInstalledSpellPressureRows.length,
      levelFiveSpellPressureRows: levelFiveSpellPressureRows.length,
      levelFiveInstalledSpellPressureRows:
        levelFiveInstalledSpellPressureRows.length,
      levelSixSpellPressureRows: levelSixSpellPressureRows.length,
      levelSixInstalledSpellPressureRows:
        levelSixInstalledSpellPressureRows.length,
      levelOneBattleReadiness: countBattleReadiness(
        rows,
        levelOneBattleReadinessLevelBands,
      ),
      levelOneTwoBattleReadiness: countBattleReadiness(
        rows,
        levelOneTwoBattleReadinessLevelBands,
      ),
      levelOneThreeBattleReadiness: countBattleReadiness(
        rows,
        levelOneThreeBattleReadinessLevelBands,
      ),
      levelOneFourBattleReadiness: countBattleReadiness(
        rows,
        levelOneFourBattleReadinessLevelBands,
      ),
      levelThreeClassBattleReadiness: countBattleReadiness(
        rows,
        levelThreeClassBattleReadinessLevelBands,
      ),
      levelFourClassBattleReadiness: countBattleReadiness(
        rows,
        levelFourClassBattleReadinessLevelBands,
      ),
      levelThreeSpellBattleReadiness: countBattleReadiness(
        rows,
        levelThreeSpellPressureLevelBands,
      ),
      levelFourSpellBattleReadiness: countBattleReadiness(
        rows,
        levelFourSpellPressureLevelBands,
      ),
      levelFiveSpellBattleReadiness: countBattleReadiness(
        rows,
        levelFiveSpellPressureLevelBands,
      ),
      levelSixSpellBattleReadiness: countBattleReadiness(
        rows,
        levelSixSpellPressureLevelBands,
      ),
      levelOneClassContainers: levelOneRows.filter(
        (row) => row.rowKind === "class-container",
      ).length,
      levelOneRowsByDisposition: countBy(levelOneRows, "finalDisposition"),
      levelTwoRowsByDisposition: countBy(levelTwoRows, "finalDisposition"),
      levelThreeClassRowsByDisposition: countBy(
        levelThreeClassRows,
        "finalDisposition",
      ),
      levelThreeClassRowsByCategory: countBy(levelThreeClassRows, "category"),
      levelFourClassRowsByDisposition: countBy(
        levelFourClassRows,
        "finalDisposition",
      ),
      levelFourClassRowsByCategory: countBy(levelFourClassRows, "category"),
      levelFiveClassRowsByDisposition: countBy(
        levelFiveClassRows,
        "finalDisposition",
      ),
      levelSixClassRowsByDisposition: countBy(
        levelSixClassRows,
        "finalDisposition",
      ),
      levelSevenClassRowsByDisposition: countBy(
        levelSevenClassRows,
        "finalDisposition",
      ),
      levelEightClassRowsByDisposition: countBy(
        levelEightClassRows,
        "finalDisposition",
      ),
      levelNineClassRowsByDisposition: countBy(
        levelNineClassRows,
        "finalDisposition",
      ),
      levelTenClassRowsByDisposition: countBy(
        levelTenClassRows,
        "finalDisposition",
      ),
      levelElevenClassRowsByDisposition: countBy(
        levelElevenClassRows,
        "finalDisposition",
      ),
      levelTwelveClassRowsByDisposition: countBy(
        levelTwelveClassRows,
        "finalDisposition",
      ),
      levelFiveClassRowsByCategory: countBy(levelFiveClassRows, "category"),
      levelSixClassRowsByCategory: countBy(levelSixClassRows, "category"),
      levelSevenClassRowsByCategory: countBy(levelSevenClassRows, "category"),
      levelEightClassRowsByCategory: countBy(levelEightClassRows, "category"),
      levelNineClassRowsByCategory: countBy(levelNineClassRows, "category"),
      levelTenClassRowsByCategory: countBy(levelTenClassRows, "category"),
      levelElevenClassRowsByCategory: countBy(levelElevenClassRows, "category"),
      levelTwelveClassRowsByCategory: countBy(levelTwelveClassRows, "category"),
      allRowsByDisposition: countBy(rows, "finalDisposition"),
      spellPressureRowsByDisposition: countBy(
        spellPressureRows,
        "finalDisposition",
      ),
      levelThreeSpellPressureRowsByDisposition: countBy(
        levelThreeSpellPressureRows,
        "finalDisposition",
      ),
      levelThreeInstalledSpellPressureRowsByDisposition: countBy(
        levelThreeInstalledSpellPressureRows,
        "finalDisposition",
      ),
      levelFourSpellPressureRowsByDisposition: countBy(
        levelFourSpellPressureRows,
        "finalDisposition",
      ),
      levelFourInstalledSpellPressureRowsByDisposition: countBy(
        levelFourInstalledSpellPressureRows,
        "finalDisposition",
      ),
      levelFiveSpellPressureRowsByDisposition: countBy(
        levelFiveSpellPressureRows,
        "finalDisposition",
      ),
      levelFiveInstalledSpellPressureRowsByDisposition: countBy(
        levelFiveInstalledSpellPressureRows,
        "finalDisposition",
      ),
      levelSixSpellPressureRowsByDisposition: countBy(
        levelSixSpellPressureRows,
        "finalDisposition",
      ),
      levelSixInstalledSpellPressureRowsByDisposition: countBy(
        levelSixInstalledSpellPressureRows,
        "finalDisposition",
      ),
      levelOneRowsByCategory: countBy(levelOneRows, "category"),
      levelOneCharacterCreationOwnership:
        countCharacterCreationOwnership(levelOneRows),
      missingClassContainers: levelOneRows.filter(
        (row) =>
          row.rowKind === "class-container" &&
          row.finalDisposition === "missing-authored-record",
      ).length,
    },
    recommendedBatches: buildRecommendedBatches(rows),
    rows,
  };
}

function validateLaterLevelProgression({
  expectedProgressionDeltaSignatures,
  level,
  report,
}) {
  const issues = [];
  const levelBand = `level-${level}`;
  const tableRows = report.rows.filter(
    (row) =>
      row.levelBand === levelBand && row.rowKind === "class-table-summary",
  );
  if (tableRows.length !== classOrder.length) {
    issues.push(
      `Level-${level} mining inventory must contain ${classOrder.length} class-table-summary rows; got ${tableRows.length}.`,
    );
  }
  for (const row of tableRows) {
    if (
      row.battleReadinessClosure?.source !==
        classTableSummaryClosureSource(levelBand) ||
      row.battleReadinessClosure.kind !==
        battleReadinessClosureKind.outsideBattleRuntime ||
      row.battleReadinessClosure.owner !== "class-progression-accounting"
    ) {
      issues.push(
        `${row.id} lacks the generated level-${level} class-table summary closure.`,
      );
    }
    if (!Array.isArray(row.progressionDeltas)) {
      issues.push(
        `${row.id} lacks generated level-${level} progression deltas.`,
      );
      continue;
    }
    const expectedSignatures = expectedProgressionDeltaSignatures.get(
      row.className,
    );
    if (expectedSignatures === undefined) {
      issues.push(
        `Level-${level} progression delta validation has no expected signatures for ${row.className}.`,
      );
      continue;
    }
    const actualSignatures = row.progressionDeltas
      .map(progressionDeltaSignature)
      .sort();
    const sortedExpectedSignatures = [...expectedSignatures].sort();
    if (!sameStrings(actualSignatures, sortedExpectedSignatures)) {
      issues.push(
        `${row.id} has unexpected level-${level} progression deltas: expected ${sortedExpectedSignatures.join(", ")}; got ${actualSignatures.join(", ")}.`,
      );
    }
  }
  return issues;
}

function validateSubclassOwnership({ expectedOwners, rows, scopeLabel }) {
  const issues = [];
  if (rows.length !== expectedOwners.size) {
    issues.push(
      `${scopeLabel} must contain ${expectedOwners.size} subclass-owned rows; got ${rows.length}.`,
    );
  }
  for (const [candidateUnitId, subclassUnitId] of expectedOwners) {
    const row = rows.find(
      (candidate) => candidate.candidateUnitId === candidateUnitId,
    );
    if (row?.subclassUnitId !== subclassUnitId) {
      issues.push(
        `${scopeLabel} ${candidateUnitId} must be owned by ${subclassUnitId}; got ${row?.subclassUnitId ?? "no mined row"}.`,
      );
    }
  }
  return issues;
}

function validateSrdUnitInventory(report) {
  const issues = [];
  const seen = new Set();
  for (const row of report.rows) {
    if (seen.has(row.id))
      issues.push(`Duplicate SRD inventory row id ${row.id}.`);
    seen.add(row.id);
    if (
      row.rowKind === "spell-unit-pressure" &&
      (!Number.isInteger(row.classAccess?.classLevel) ||
        row.classAccess.classLevel < 1 ||
        row.classAccess.classLevel > maxMiningCharacterLevel ||
        row.classAccess.source?.path !== classSourcePath)
    ) {
      issues.push(`${row.id} lacks a source-backed class spell access level.`);
    }
    if (!row.category) issues.push(`${row.id} is unclassified.`);
    if (!row.finalDisposition) issues.push(`${row.id} lacks finalDisposition.`);
    if (
      subclassOwnedRowKinds.has(row.rowKind) &&
      typeof row.subclassUnitId !== "string"
    ) {
      issues.push(`${row.id} lacks its owning subclass Unit identity.`);
    }
    if (
      !subclassOwnedRowKinds.has(row.rowKind) &&
      row.subclassUnitId !== undefined
    ) {
      issues.push(
        `${row.id} records an owning subclass despite not being a subclass feature grant.`,
      );
    }
    if (
      row.finalDisposition === missingAuthoredRuntimeClosedDisposition &&
      !(
        row.rowKind === "spell-unit-pressure" &&
        row.authoredContent.state === "missing-authored-record" &&
        row.catalogAdmission.state === "not-installed" &&
        row.unitProfileDisposition === "unsupported-profile" &&
        row.battleReadinessClosure !== undefined
      )
    ) {
      issues.push(
        `${row.id} uses ${missingAuthoredRuntimeClosedDisposition} without a missing authored Spell Unit runtime closure.`,
      );
    }
    if (
      row.finalDisposition === "needs-surface-widening" &&
      !row.surface.missingConstruct
    ) {
      issues.push(
        `${row.id} needs Surface widening but lacks missingConstruct.`,
      );
    }
    if (row.finalDisposition === "needs-surface-widening") {
      const missingClassification = spellUnitMissingClassificationForRow(row);
      if (
        missingClassification?.kind === "needs-surface-widening" &&
        typeof missingClassification.owner === "string" &&
        missingClassification.owner.length > 0 &&
        !row.ownerEvidence.some(
          (evidence) => evidence.owner === missingClassification.owner,
        )
      ) {
        issues.push(
          `${row.id} declares a Surface-widening owner but lacks projected owner evidence.`,
        );
      }
      if (
        missingClassification?.kind === "needs-surface-widening" &&
        isBattleReadinessClosure(
          missingClassification.battleReadinessClosure,
        ) &&
        row.battleReadinessClosure?.owner !==
          missingClassification.battleReadinessClosure.owner
      ) {
        issues.push(
          `${row.id} declares a Surface-widening readiness closure but lacks projected closure evidence.`,
        );
      }
    }
    if (
      row.finalDisposition === "catalog-installed-needs-owner-evidence" &&
      row.ownerEvidence.length === 0
    ) {
      issues.push(`${row.id} is installed but lacks catalog evidence.`);
    }
    if (
      row.finalDisposition === "catalog-installed-owner-evidence-present" &&
      !row.ownerEvidence.some(
        (evidence) => evidence.status === "owner evidence present",
      )
    ) {
      issues.push(
        `${row.id} is classified as owner-evidence-present but lacks owner evidence.`,
      );
    }
    if (
      row.finalDisposition === "catalog-installed-owner-evidence-required" &&
      !row.ownerEvidence.some(
        (evidence) => evidence.status === "owner evidence required",
      )
    ) {
      issues.push(
        `${row.id} is classified as owner-evidence-required but lacks owner requirement.`,
      );
    }
    if (
      row.levelBand === "level-1" &&
      row.finalDisposition === "catalog-installed-needs-owner-evidence"
    ) {
      issues.push(
        `${row.id} is an installed level-1 row with generic owner evidence.`,
      );
    }
    if (classProgressionFrontierLevelBands.has(row.levelBand)) {
      for (const evidence of row.ownerEvidence ?? []) {
        if (evidence.status !== "owner evidence present") continue;
        for (const {
          pathFragment,
          owner: expectedOwner,
        } of unitEvidenceOwnerPathFragments) {
          if (
            evidence.evidence.includes(pathFragment) &&
            !ownerFieldIncludes(evidence.owner, expectedOwner)
          ) {
            issues.push(
              `${row.id} has ${pathFragment} owner evidence but labels the owner as ${evidence.owner}.`,
            );
          }
        }
      }
    }
    if (
      row.rowKind === "spell-unit-pressure" &&
      isAuthoredNotInstalledSpellReviewRow(row)
    ) {
      const reviewed = hasAuthoredNotInstalledSpellReview(row);
      if (!reviewed) {
        if (laterFrontierSpellPressureLevelBands.has(row.levelBand)) {
          if (
            row.finalDisposition !== catalogAuthoredReviewRequiredDisposition
          ) {
            issues.push(
              `${row.id} is an unreviewed later-frontier authored not-installed Spell Unit row but is not classified ${catalogAuthoredReviewRequiredDisposition}.`,
            );
          }
        } else {
          issues.push(
            `${row.id} is an authored, not-installed Spell Unit row without SRDINV5D review classification.`,
          );
        }
      }
      if (
        isAuthoredSpellUnitCatalogOnlyClosure(row) &&
        row.finalDisposition !== "catalog-only/dead-for-now"
      ) {
        issues.push(
          `${row.id} is an authored Spell Unit catalog-only closure but is not classified catalog-only/dead-for-now.`,
        );
      }
      if (
        spellUnitExecutableFollowUps.has(row.candidateUnitId) &&
        row.finalDisposition !== "catalog-authored-executable-follow-up" &&
        row.finalDisposition !== "needs-surface-widening"
      ) {
        issues.push(
          `${row.id} is an authored Spell Unit executable follow-up but is not classified catalog-authored-executable-follow-up or needs-surface-widening.`,
        );
      }
    }
    if (
      row.finalDisposition === catalogAuthoredReviewRequiredDisposition &&
      !(
        row.rowKind === "spell-unit-pressure" &&
        laterFrontierSpellPressureLevelBands.has(row.levelBand) &&
        isAuthoredNotInstalledSpellReviewRow(row) &&
        !hasAuthoredNotInstalledSpellReview(row)
      )
    ) {
      issues.push(
        `${row.id} uses ${catalogAuthoredReviewRequiredDisposition} outside an unreviewed later-frontier authored not-installed Spell Unit row.`,
      );
    }
  }
  const levelThreeClassRows = report.rows.filter(
    (row) => row.levelBand === "level-3",
  );
  issues.push(
    ...validateSubclassOwnership({
      expectedOwners: expectedSubclassSpellAccessOwners,
      rows: levelThreeClassRows.filter(
        (row) => row.rowKind === "subclass-spell-access",
      ),
      scopeLabel: "Level-3 subclass Spell Access inventory",
    }),
  );
  if (levelThreeClassRows.length !== 51) {
    issues.push(
      `Level-3 class/subclass inventory must contain 51 rows; got ${levelThreeClassRows.length}.`,
    );
  }
  for (const row of levelThreeClassRows) {
    if (
      row.finalDisposition === "missing-authored-record" ||
      row.finalDisposition === "catalog-installed-needs-owner-evidence"
    ) {
      issues.push(
        `${row.id} is a level-3 class/subclass row with generic disposition ${row.finalDisposition}.`,
      );
    }
    if (
      row.finalDisposition === levelThreeFollowUpRequiredDisposition &&
      !row.nextAction.startsWith("Promote ")
    ) {
      issues.push(
        `${row.id} is a level-3 follow-up row without a precise promoted split.`,
      );
    }
    if (row.rowKind === "subclass-selection") {
      if (row.subclassSelection === undefined) {
        issues.push(
          `${row.id} is a level-3 subclass-selection row without subclass choice audit state.`,
        );
      } else if (
        row.subclassSelection.state === "choice-and-options-installed"
      ) {
        if (
          row.authoredContent.state !== "authored-record-present" ||
          row.catalogAdmission.state !== "installed"
        ) {
          issues.push(
            `${row.id} has installed level-3 subclass choice options but is not authored and catalog-installed.`,
          );
        }
      } else {
        if (row.catalogAdmission.state !== "not-installed") {
          issues.push(
            `${row.id} lacks installed level-3 subclass choice options but catalog admission is not not-installed.`,
          );
        }
        if (row.finalDisposition !== levelThreeFollowUpRequiredDisposition) {
          issues.push(
            `${row.id} lacks installed level-3 subclass choice options but is not classified ${levelThreeFollowUpRequiredDisposition}.`,
          );
        }
        if (
          row.subclassSelection.state !==
            "level-3-choice-missing-option-records" &&
          row.subclassSelection.state !==
            "choice-authored-options-not-installed" &&
          row.subclassSelection.optionUnitIds !== undefined
        ) {
          issues.push(
            `${row.id} exposes subclass option Unit ids even though no level-3 choice options are known.`,
          );
        }
      }
    }
    if (
      row.id ===
      "srd521:classes:level-3:subclass-spell-access:druid_circle_of_the_land_spells"
    ) {
      if (
        row.unitProfileDisposition !== "supported-profile" &&
        row.finalDisposition !== "catalog-installed-owner-evidence-present" &&
        !row.nextAction.includes("Long Rest land-type choice")
      ) {
        issues.push(
          `${row.id} must preserve the Druid Circle of the Land Long Rest land-type choice in its follow-up split.`,
        );
      }
      if (row.nextAction.includes("always-prepared")) {
        issues.push(
          `${row.id} must not use the generic always-prepared subclass Spell Access follow-up.`,
        );
      }
    }
  }
  const levelFourClassRows = report.rows.filter(
    (row) => row.levelBand === "level-4",
  );
  if (levelFourClassRows.length !== 25) {
    issues.push(
      `Level-4 class-feature inventory must contain 25 rows; got ${levelFourClassRows.length}.`,
    );
  }
  const levelFourFeatureCandidateIds = new Set(
    levelFourClassRows
      .filter((row) => row.rowKind === "class-feature-grant")
      .map((row) => row.candidateUnitId),
  );
  for (const unitId of [
    "barbarian_ability_score_improvement_l4",
    "bard_ability_score_improvement_l4",
    "cleric_ability_score_improvement_l4",
    "druid_ability_score_improvement_l4",
    "fighter_ability_score_improvement_l4",
    "monk_ability_score_improvement_l4",
    "monk_slow_fall",
    "paladin_ability_score_improvement_l4",
    "ranger_ability_score_improvement_l4",
    "rogue_ability_score_improvement_l4",
    "sorcerer_ability_score_improvement_l4",
    "warlock_ability_score_improvement_l4",
    "wizard_ability_score_improvement_l4",
  ]) {
    if (!levelFourFeatureCandidateIds.has(unitId)) {
      issues.push(
        `Level-4 class-feature inventory lacks candidate Unit ${unitId}.`,
      );
    }
  }
  for (const row of levelFourClassRows) {
    if (
      row.finalDisposition === "missing-authored-record" ||
      row.finalDisposition === "catalog-installed-needs-owner-evidence"
    ) {
      issues.push(
        `${row.id} is a level-4 class-feature row with generic disposition ${row.finalDisposition}.`,
      );
    }
    if (
      row.finalDisposition === levelFourFollowUpRequiredDisposition &&
      !row.nextAction.startsWith("Promote ")
    ) {
      issues.push(
        `${row.id} is a level-4 follow-up row without a precise promoted split.`,
      );
    }
  }
  const classProgressionExpectedCounts = new Map([
    ["level-5", 28],
    ["level-6", 25],
    ["level-7", 24],
    ["level-8", 24],
    ["level-9", 21],
    ["level-10", 25],
    ["level-11", 19],
    ["level-12", 24],
    ["level-13", 19],
    ["level-14", 24],
    ["level-15", 20],
    ["level-16", 24],
    ["level-17", 21],
    ["level-18", 22],
    ["level-19", 24],
    ["level-20", 24],
  ]);
  for (const [levelBand, expectedCount] of classProgressionExpectedCounts) {
    const levelRows = report.rows.filter((row) => row.levelBand === levelBand);
    if (levelRows.length !== expectedCount) {
      issues.push(
        `${levelBand} class/subclass mining inventory must contain ${expectedCount} rows; got ${levelRows.length}.`,
      );
    }
  }
  for (let level = 13; level <= 20; level += 1) {
    const summaries = report.rows.filter(
      (row) =>
        row.levelBand === `level-${level}` &&
        row.rowKind === "class-table-summary",
    );
    if (
      summaries.length !== classOrder.length ||
      new Set(summaries.map((row) => row.className)).size !== classOrder.length
    ) {
      issues.push(
        `Level-${level} must contain one table summary for each of ${classOrder.length} classes.`,
      );
    }
  }
  for (const [level, expectedRows, expectedUnits] of [
    [7, 52, 20],
    [8, 42, 17],
    [9, 38, 16],
  ]) {
    const spellRows = report.rows.filter(
      (row) => row.levelBand === `spell-level-${level}`,
    );
    if (
      spellRows.length !== expectedRows ||
      new Set(spellRows.map((row) => row.candidateUnitId)).size !==
        expectedUnits
    ) {
      issues.push(
        `Spell-level-${level} mining inventory must contain ${expectedRows} class-list rows and ${expectedUnits} unique Spell Unit identities; got ${spellRows.length} and ${new Set(spellRows.map((row) => row.candidateUnitId)).size}.`,
      );
    }
  }
  const levelSixSpellRows = report.rows.filter(
    (row) => row.levelBand === "spell-level-6",
  );
  if (levelSixSpellRows.length !== expectedLevelSixSpellPressureClassListRows) {
    issues.push(
      `Spell-level-6 mining inventory must contain ${expectedLevelSixSpellPressureClassListRows} class-list rows; got ${levelSixSpellRows.length}.`,
    );
  }
  const levelSixSpellUnitIds = new Set(
    levelSixSpellRows.map((row) => row.candidateUnitId),
  );
  if (levelSixSpellUnitIds.size !== expectedLevelSixSpellPressureUniqueUnits) {
    issues.push(
      `Spell-level-6 mining inventory must contain ${expectedLevelSixSpellPressureUniqueUnits} unique Spell Unit identities; got ${levelSixSpellUnitIds.size}.`,
    );
  }
  const levelSevenTableRows = report.rows.filter(
    (row) =>
      row.levelBand === "level-7" && row.rowKind === "class-table-summary",
  );
  if (levelSevenTableRows.length !== 12) {
    issues.push(
      `Level-7 mining inventory must contain 12 class-table-summary rows; got ${levelSevenTableRows.length}.`,
    );
  }
  for (const row of levelSevenTableRows) {
    if (
      row.battleReadinessClosure?.source !==
        classTableSummaryClosureSource("level-7") ||
      row.battleReadinessClosure.kind !==
        battleReadinessClosureKind.outsideBattleRuntime ||
      row.battleReadinessClosure.owner !== "class-progression-accounting"
    ) {
      issues.push(
        `${row.id} lacks the generated level-7 class-table summary closure.`,
      );
    }
  }
  const levelEightTableRows = report.rows.filter(
    (row) =>
      row.levelBand === "level-8" && row.rowKind === "class-table-summary",
  );
  if (levelEightTableRows.length !== 12) {
    issues.push(
      `Level-8 mining inventory must contain 12 class-table-summary rows; got ${levelEightTableRows.length}.`,
    );
  }
  for (const row of levelEightTableRows) {
    if (
      row.battleReadinessClosure?.source !==
        classTableSummaryClosureSource("level-8") ||
      row.battleReadinessClosure.kind !==
        battleReadinessClosureKind.outsideBattleRuntime ||
      row.battleReadinessClosure.owner !== "class-progression-accounting"
    ) {
      issues.push(
        `${row.id} lacks the generated level-8 class-table summary closure.`,
      );
    }
    if (!Array.isArray(row.progressionDeltas)) {
      issues.push(`${row.id} lacks generated level-8 progression deltas.`);
    }
  }
  const levelEightRowsWithProgressionDeltas = levelEightTableRows.filter(
    (row) =>
      Array.isArray(row.progressionDeltas) && row.progressionDeltas.length > 0,
  );
  if (levelEightRowsWithProgressionDeltas.length === 0) {
    issues.push(
      "Level-8 mining inventory has no non-empty progression deltas.",
    );
  }
  for (const row of levelEightTableRows) {
    const expectedSignatures = expectedLevelEightProgressionDeltaSignatures.get(
      row.className,
    );
    if (expectedSignatures === undefined) {
      issues.push(
        `Level-8 progression delta validation has no expected signatures for ${row.className}.`,
      );
      continue;
    }
    const actualSignatures = (row.progressionDeltas ?? [])
      .map(progressionDeltaSignature)
      .sort();
    const sortedExpectedSignatures = [...expectedSignatures].sort();
    if (
      JSON.stringify(actualSignatures) !==
      JSON.stringify(sortedExpectedSignatures)
    ) {
      issues.push(
        `${row.id} has unexpected level-8 progression deltas: expected ${sortedExpectedSignatures.join(", ")}; got ${actualSignatures.join(", ")}.`,
      );
    }
  }
  const druidLevelEightTableRow = levelEightTableRows.find(
    (row) => row.className === "Druid",
  );
  const druidWildShapeThreshold = druidLevelEightTableRow?.thresholdFacts?.find(
    (fact) => fact.kind === "druid-wild-shape-beast-shapes-threshold",
  );
  if (
    druidWildShapeThreshold === undefined ||
    druidWildShapeThreshold.candidateUnitId !==
      expectedDruidLevelEightWildShapeThreshold.candidateUnitId ||
    druidWildShapeThreshold.flySpeed !==
      expectedDruidLevelEightWildShapeThreshold.flySpeed ||
    druidWildShapeThreshold.knownForms !==
      expectedDruidLevelEightWildShapeThreshold.knownForms ||
    druidWildShapeThreshold.level !==
      expectedDruidLevelEightWildShapeThreshold.level ||
    druidWildShapeThreshold.maxCr !==
      expectedDruidLevelEightWildShapeThreshold.maxCr
  ) {
    issues.push(
      "Druid level-8 class-table-summary row must carry the exact Wild Shape Beast Shapes threshold for known forms, Max CR, and Fly Speed eligibility.",
    );
  }
  const levelNineTableRows = report.rows.filter(
    (row) =>
      row.levelBand === "level-9" && row.rowKind === "class-table-summary",
  );
  if (levelNineTableRows.length !== 12) {
    issues.push(
      `Level-9 mining inventory must contain 12 class-table-summary rows; got ${levelNineTableRows.length}.`,
    );
  }
  for (const row of levelNineTableRows) {
    if (
      row.battleReadinessClosure?.source !==
        classTableSummaryClosureSource("level-9") ||
      row.battleReadinessClosure.kind !==
        battleReadinessClosureKind.outsideBattleRuntime ||
      row.battleReadinessClosure.owner !== "class-progression-accounting"
    ) {
      issues.push(
        `${row.id} lacks the generated level-9 class-table summary closure.`,
      );
    }
    if (!Array.isArray(row.progressionDeltas)) {
      issues.push(`${row.id} lacks generated level-9 progression deltas.`);
    }
  }
  const levelTenTableRows = report.rows.filter(
    (row) =>
      row.levelBand === "level-10" && row.rowKind === "class-table-summary",
  );
  if (levelTenTableRows.length !== 12) {
    issues.push(
      `Level-10 mining inventory must contain 12 class-table-summary rows; got ${levelTenTableRows.length}.`,
    );
  }
  for (const row of levelTenTableRows) {
    if (
      row.battleReadinessClosure?.source !==
        classTableSummaryClosureSource("level-10") ||
      row.battleReadinessClosure.kind !==
        battleReadinessClosureKind.outsideBattleRuntime ||
      row.battleReadinessClosure.owner !== "class-progression-accounting"
    ) {
      issues.push(
        `${row.id} lacks the generated level-10 class-table summary closure.`,
      );
    }
    if (!Array.isArray(row.progressionDeltas)) {
      issues.push(`${row.id} lacks generated level-10 progression deltas.`);
    }
  }
  for (const row of levelTenTableRows) {
    const expectedSignatures = expectedLevelTenProgressionDeltaSignatures.get(
      row.className,
    );
    if (expectedSignatures === undefined) {
      issues.push(
        `Level-10 progression delta validation has no expected signatures for ${row.className}.`,
      );
      continue;
    }
    const actualSignatures = (row.progressionDeltas ?? [])
      .map(progressionDeltaSignature)
      .sort();
    const sortedExpectedSignatures = [...expectedSignatures].sort();
    if (
      JSON.stringify(actualSignatures) !==
      JSON.stringify(sortedExpectedSignatures)
    ) {
      issues.push(
        `${row.id} has unexpected level-10 progression deltas: expected ${sortedExpectedSignatures.join(", ")}; got ${actualSignatures.join(", ")}.`,
      );
    }
  }
  for (const row of levelNineTableRows) {
    const expectedSignatures = expectedLevelNineProgressionDeltaSignatures.get(
      row.className,
    );
    if (expectedSignatures === undefined) {
      issues.push(
        `Level-9 progression delta validation has no expected signatures for ${row.className}.`,
      );
      continue;
    }
    const actualSignatures = (row.progressionDeltas ?? [])
      .map(progressionDeltaSignature)
      .sort();
    const sortedExpectedSignatures = [...expectedSignatures].sort();
    if (
      JSON.stringify(actualSignatures) !==
      JSON.stringify(sortedExpectedSignatures)
    ) {
      issues.push(
        `${row.id} has unexpected level-9 progression deltas: expected ${sortedExpectedSignatures.join(", ")}; got ${actualSignatures.join(", ")}.`,
      );
    }
  }
  issues.push(
    ...validateLaterLevelProgression({
      expectedProgressionDeltaSignatures:
        expectedLevelElevenProgressionDeltaSignatures,
      level: 11,
      report,
    }),
    ...validateLaterLevelProgression({
      expectedProgressionDeltaSignatures:
        expectedLevelTwelveProgressionDeltaSignatures,
      level: 12,
      report,
    }),
  );
  const levelElevenSubclassFeatureRows = report.rows.filter(
    (row) =>
      row.levelBand === "level-11" && row.rowKind === "subclass-feature-grant",
  );
  issues.push(
    ...validateSubclassOwnership({
      expectedOwners: expectedLevelElevenSubclassFeatureOwners,
      rows: levelElevenSubclassFeatureRows,
      scopeLabel: "Level-11 subclass feature inventory",
    }),
  );
  const repeatedFeatGrantRows = new Map(
    report.rows
      .filter((row) => row.rowKind === "class-feature-grant")
      .map((row) => [`${row.className}:${row.levelBand}:${row.concept}`, row]),
  );
  const repeatedAbilityScoreGrants = [
    ["Fighter", "level-6"],
    ...classOrder
      .filter((className) => className !== "Ranger")
      .map((className) => [className, "level-8"]),
  ];
  for (const [className, levelBand] of repeatedAbilityScoreGrants) {
    const row = repeatedFeatGrantRows.get(
      `${className}:${levelBand}:${className} Ability Score Improvement`,
    );
    if (row === undefined) {
      issues.push(
        `${levelBand} table-derived repeated feat-grant inventory lacks ${className} Ability Score Improvement.`,
      );
      continue;
    }
    if (
      !row.relatedSources?.some(
        (source) => source.kind === "dedicated-rule-text",
      )
    ) {
      issues.push(
        `${row.id} repeated feat grant lacks its dedicated rule-text source.`,
      );
    }
    if (
      row.authoredContent.state !== "authored-record-present" ||
      row.catalogAdmission.state !== "installed" ||
      row.unitProfileDisposition !== "supported-profile" ||
      row.finalDisposition !== "catalog-installed-owner-evidence-present"
    ) {
      issues.push(
        `${row.id} repeated feat grant must resolve its installed canonical selection owner and executable occurrence evidence.`,
      );
    }
  }
  if (
    !report.rows.some(
      (row) =>
        row.levelBand === "level-6" &&
        row.rowKind === "class-feature-grant" &&
        row.candidateUnitId === "rogue_expertise",
    )
  ) {
    issues.push(
      "Level-6 table-derived repeated class-feature inventory lacks Rogue Expertise.",
    );
  }
  for (const row of report.rows.filter((candidate) =>
    classProgressionFrontierLevelBands.has(candidate.levelBand),
  )) {
    if (
      row.finalDisposition === "missing-authored-record" ||
      row.finalDisposition === "catalog-installed-needs-owner-evidence"
    ) {
      issues.push(
        `${row.id} is a class progression row with generic disposition ${row.finalDisposition}.`,
      );
    }
    if (
      row.finalDisposition === classProgressionFollowUpRequiredDisposition &&
      !row.nextAction.startsWith("Promote ")
    ) {
      issues.push(
        `${row.id} is a class progression follow-up row without a precise promoted split.`,
      );
    }
  }
  for (const batch of spellUnitExecutableFollowUpBatches) {
    const seenUnitIds = new Set();
    for (const unitId of batch.unitIds) {
      if (seenUnitIds.has(unitId)) {
        issues.push(
          `Spell Unit executable follow-up batch ${batch.id} repeats ${unitId}.`,
        );
      }
      seenUnitIds.add(unitId);
      const row = report.rows.find(
        (candidate) =>
          candidate.rowKind === "spell-unit-pressure" &&
          candidate.candidateUnitId === unitId,
      );
      if (row === undefined) {
        issues.push(
          `Spell Unit executable follow-up batch ${batch.id} references unknown row ${unitId}.`,
        );
        continue;
      }
      if (isAuthoredSpellUnitCatalogOnlyClosure(row)) {
        issues.push(
          `Spell Unit executable follow-up batch ${batch.id} also marks ${unitId} as catalog-only closure.`,
        );
      }
      if (
        row.authoredContent.state !== "authored-record-present" ||
        row.catalogAdmission.state !== "not-installed"
      ) {
        issues.push(
          `Spell Unit executable follow-up ${unitId} must reference an authored, not-installed Spell Unit row.`,
        );
      }
    }
  }
  const characterCreationArtifact =
    report.evidenceArtifacts?.characterCreationOwnerEvidence;
  if (characterCreationArtifact) {
    issues.push(...characterCreationArtifact.issues);
    for (const rowId of characterCreationArtifact.rowIds) {
      if (!seen.has(rowId)) {
        issues.push(
          `Character-creation owner evidence references unknown SRD inventory row id ${rowId}.`,
        );
      }
    }
  }
  const sharedAlgebraArtifact =
    report.evidenceArtifacts?.sharedAlgebraOwnerEvidence;
  if (sharedAlgebraArtifact) {
    issues.push(...sharedAlgebraArtifact.issues);
  }
  for (const rowId of [
    ...classFeatureSurfaceBlockers.keys(),
    ...spellAccessSurfaceBlockers.keys(),
  ]) {
    const row = report.rows.find((candidate) => candidate.id === rowId);
    if (row === undefined) {
      issues.push(`Surface blocker references unknown row ${rowId}.`);
      continue;
    }
    if (row.finalDisposition !== "needs-surface-widening") {
      issues.push(
        `Surface blocker ${rowId} must classify as needs-surface-widening.`,
      );
    }
  }
  for (const [taskId, rowIds] of Object.entries({
    SRDINV8: srdinv8ClassContainerBlockerIds,
    SRDINV10: srdinv10ClassFeatureBlockerIds,
  })) {
    for (const rowId of rowIds) {
      if (!seen.has(rowId)) {
        issues.push(
          `${taskId} historical row group references unknown row ${rowId}.`,
        );
      }
    }
  }
  const spellUnitRowsByUnitId = new Map(
    report.rows
      .filter((row) => row.rowKind === "spell-unit-pressure")
      .map((row) => [row.candidateUnitId, row]),
  );
  for (const row of report.rows.filter(
    (candidate) =>
      candidate.rowKind === "spell-unit-pressure" &&
      candidate.unitProfileDisposition === "unsupported-profile" &&
      candidate.finalDisposition === "catalog-only/dead-for-now" &&
      candidate.battleReadinessClosure !== undefined,
  )) {
    const authoredRecordPresent =
      row.authoredContent.state === "authored-record-present";
    const installedClosureInvalid =
      !authoredRecordPresent ||
      row.catalogAdmission.state !== "installed" ||
      row.finalDisposition !== "catalog-only/dead-for-now";
    const authoredNotInstalledClosureInvalid =
      !authoredRecordPresent ||
      row.catalogAdmission.state !== "not-installed" ||
      row.finalDisposition !== "catalog-only/dead-for-now";
    if (installedClosureInvalid && authoredNotInstalledClosureInvalid) {
      issues.push(
        `Spell Unit catalog-only closure ${row.candidateUnitId} must reference either an authored, installed Spell Unit row classified catalog-only/dead-for-now or an authored not-installed Spell Unit row classified catalog-only/dead-for-now.`,
      );
    }
  }
  const observedInstalledCatalogOnlySpellIds = new Set();
  for (const row of report.rows) {
    if (row.rowKind !== "spell-unit-pressure") continue;
    if (!installedSpellUnitCatalogOnlyClosures.has(row.candidateUnitId))
      continue;
    observedInstalledCatalogOnlySpellIds.add(row.candidateUnitId);
    if (
      row.authoredContent.state !== "authored-record-present" ||
      row.catalogAdmission.state !== "installed" ||
      row.unitProfileDisposition !== undefined ||
      row.finalDisposition !== "catalog-only/dead-for-now"
    ) {
      issues.push(
        `${row.id} must reference an authored, installed, catalog-only Spell Unit without a profile claim.`,
      );
    }
  }
  for (const unitId of installedSpellUnitCatalogOnlyClosures.keys()) {
    if (!observedInstalledCatalogOnlySpellIds.has(unitId)) {
      issues.push(
        `Installed Spell Unit catalog-only closure references unknown row ${unitId}.`,
      );
    }
  }
  for (const unitId of spellUnitMissingClassifications.keys()) {
    const row = spellUnitRowsByUnitId.get(unitId);
    if (row === undefined) {
      issues.push(
        `Spell Unit classification references unknown row ${unitId}.`,
      );
      continue;
    }
    if (
      row.authoredContent.state !== "missing-authored-record" ||
      row.catalogAdmission.state !== "not-installed"
    ) {
      issues.push(
        `Spell Unit missing classification ${unitId} must reference a missing, not-installed Spell Unit row.`,
      );
    }
  }
  for (const row of report.rows) {
    if (
      row.rowKind === "spell-unit-pressure" &&
      row.authoredContent.state === "missing-authored-record" &&
      (row.levelBand === "spell-level-0" ||
        row.levelBand === "spell-level-1") &&
      !spellUnitMissingClassifications.has(row.candidateUnitId)
    ) {
      issues.push(
        `${row.id} is a missing Spell Unit row without SRDINV5B classification.`,
      );
    }
    if (
      row.rowKind === "spell-unit-pressure" &&
      row.authoredContent.state === "authored-record-present" &&
      row.catalogAdmission.state === "installed" &&
      row.finalDisposition === "catalog-installed-needs-owner-evidence"
    ) {
      issues.push(
        `${row.id} is an installed Spell Unit row with generic owner evidence.`,
      );
    }
    if (
      row.finalDisposition === "catalog-only/dead-for-now" &&
      row.levelBand === "level-1" &&
      row.rowKind !== "spell-unit-pressure" &&
      row.catalogAdmission.state !== "installed" &&
      !catalogOnlyClosures.has(row.id)
    ) {
      issues.push(
        `${row.id} is a nonspell catalog-only closure without an explicit SRDINV6 reason.`,
      );
    }
  }
  for (const batch of report.recommendedBatches) {
    if (!batch.id) issues.push("Recommended SRD inventory batch lacks id.");
    if (!batch.title) issues.push(`${batch.id} lacks title.`);
    if (!batch.nextAction) issues.push(`${batch.id} lacks nextAction.`);
    if (!batch.acceptance) issues.push(`${batch.id} lacks acceptance.`);
  }
  return issues;
}

function ownerFieldIncludes(ownerField, expectedOwner) {
  return ownerField
    .split(";")
    .map((owner) => owner.trim())
    .includes(expectedOwner);
}

function renderSrdUnitInventory(report) {
  const levelOne = report.rows.filter((row) => row.levelBand === "level-1");
  const levelTwo = report.rows.filter((row) => row.levelBand === "level-2");
  const levelThreeClass = report.rows.filter(
    (row) => row.levelBand === "level-3",
  );
  const levelFourClass = report.rows.filter(
    (row) => row.levelBand === "level-4",
  );
  const levelFiveClass = report.rows.filter(
    (row) => row.levelBand === "level-5",
  );
  const levelSixClass = report.rows.filter(
    (row) => row.levelBand === "level-6",
  );
  const levelSevenClass = report.rows.filter(
    (row) => row.levelBand === "level-7",
  );
  const levelEightClass = report.rows.filter(
    (row) => row.levelBand === "level-8",
  );
  const levelNineClass = report.rows.filter(
    (row) => row.levelBand === "level-9",
  );
  const levelThreeSpellPressure = report.rows.filter(
    (row) => row.levelBand === "spell-level-3",
  );
  const levelFourSpellPressure = report.rows.filter(
    (row) => row.levelBand === "spell-level-4",
  );
  const levelFiveSpellPressure = report.rows.filter(
    (row) => row.levelBand === "spell-level-5",
  );
  const missingClassContainers = levelOne
    .filter(
      (row) =>
        row.rowKind === "class-container" &&
        row.finalDisposition === "missing-authored-record",
    )
    .map((row) => row.concept.replace(/ class container$/, ""));
  const missingClassContainerDetail =
    missingClassContainers.length === 0
      ? ""
      : ` (${missingClassContainers.join(", ")})`;
  const lines = [
    "# SRD Unit Inventory",
    "",
    "Generated by `scripts/unit-profile-coverage-check.cjs`. Source corpus: `.references/srd-5.2.1/classes.md`.",
    "",
    "Generated detail; do not edit or read wholesale. Start with `plans/unit-profile-coverage/README.md` and Metrics, then inspect only the relevant rows.",
    "",
    "This is a Unit/catalog backlog denominator, not RAW span coverage and not an MBT queue.",
    "",
    "Character level and spell level are separate axes. Class-specific access follows each SRD class table. Warlock Pact Magic slots stop at spell level 5; Mystic Arcanum opens spell levels 6-9 at Warlock levels 11, 13, 15, and 17. Paladin and Ranger access follows their own class tables.",
    "",
    "## Metrics",
    "",
    `- Total generated rows: ${report.metrics.totalRows}`,
    `- Level-1 rows: ${report.metrics.levelOneRows}`,
    `- Level-2 rows: ${report.metrics.levelTwoRows}`,
    `- Level-3 class/subclass rows: ${report.metrics.levelThreeClassRows}`,
    `- Level-4 class-feature rows: ${report.metrics.levelFourClassRows}`,
    `- Level-5 class/subclass mining rows: ${report.metrics.levelFiveClassRows}`,
    `- Level-6 class/subclass mining rows: ${report.metrics.levelSixClassRows}`,
    `- Level-7 class/subclass mining rows: ${report.metrics.levelSevenClassRows}`,
    `- Level-8 class/subclass mining rows: ${report.metrics.levelEightClassRows}`,
    `- Level-9 class/subclass mining rows: ${report.metrics.levelNineClassRows}`,
    `- Level-10 class/subclass mining rows: ${report.metrics.levelTenClassRows}`,
    `- Level-11 class/subclass mining rows: ${report.metrics.levelElevenClassRows}`,
    `- Level-12 class/subclass mining rows: ${report.metrics.levelTwelveClassRows}`,
    `- Spell-list pressure rows for cantrips and spell levels 1-2: ${report.metrics.spellPressureRows}`,
    `- Spell-level-3 pressure rows (character-level-5 frontier): ${report.metrics.levelThreeSpellPressureRows}`,
    `- Spell-level-3 installed SRD Surface pressure rows (later character-level-5 frontier): ${report.metrics.levelThreeInstalledSpellPressureRows}`,
    `- Spell-level-4 pressure rows (character-level-7 frontier): ${report.metrics.levelFourSpellPressureRows}`,
    `- Spell-level-4 installed SRD Surface pressure rows (later character-level-7 frontier): ${report.metrics.levelFourInstalledSpellPressureRows}`,
    `- Spell-level-5 pressure rows (character-level-9 frontier): ${report.metrics.levelFiveSpellPressureRows}`,
    `- Spell-level-5 installed SRD Surface pressure rows (later character-level-9 frontier): ${report.metrics.levelFiveInstalledSpellPressureRows}`,
    `- Spell-level-6 pressure rows (character-level-11 frontier): ${report.metrics.levelSixSpellPressureRows}`,
    `- Spell-level-6 installed SRD Surface pressure rows (later character-level-11 frontier): ${report.metrics.levelSixInstalledSpellPressureRows}`,
    `- Missing level-1 class containers: ${report.metrics.missingClassContainers}${missingClassContainerDetail}`,
    "",
    "### Default Progress Metric: Level-1 Battle Readiness",
    "",
    "This is the default `%` for level-1 readiness questions. A row counts only when the Unit/source fact is loaded, character-creation availability is covered where applicable, and battle-relevant behavior is fully usable in battle. Rows with no battle effect count as accepted only through explicit non-runtime or catalog-only closure.",
    "",
    `- Accepted: ${report.metrics.levelOneBattleReadiness.numerator}/${report.metrics.levelOneBattleReadiness.denominator} (${report.metrics.levelOneBattleReadiness.percent})`,
    "",
    "#### Level-1 Battle Readiness by Status",
    "",
    ...Object.entries(report.metrics.levelOneBattleReadiness.rowsByStatus)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Expanded Progress Metric: Character Levels 1-2 Battle Readiness",
    "",
    "This is the default `%` for character-level-1 plus character-level-2 readiness questions. It uses the same acceptance rules as the level-1 metric, but includes character-level-2 class-feature rows. It deliberately excludes spell-level-2 pressure.",
    "",
    `- Accepted: ${report.metrics.levelOneTwoBattleReadiness.numerator}/${report.metrics.levelOneTwoBattleReadiness.denominator} (${report.metrics.levelOneTwoBattleReadiness.percent})`,
    "",
    "#### Character Levels 1-2 Battle Readiness by Status",
    "",
    ...Object.entries(report.metrics.levelOneTwoBattleReadiness.rowsByStatus)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Expanded Progress Metric: Character Levels 1-3 Battle Readiness",
    "",
    "This is the default `%` for character-level-1 through character-level-3 readiness questions. It includes character-level-3 class/subclass rows and spell-level-2 pressure. It deliberately excludes spell-level-3 pressure.",
    "",
    `- Accepted: ${report.metrics.levelOneThreeBattleReadiness.numerator}/${report.metrics.levelOneThreeBattleReadiness.denominator} (${report.metrics.levelOneThreeBattleReadiness.percent})`,
    "",
    "#### Character Levels 1-3 Battle Readiness by Status",
    "",
    ...Object.entries(report.metrics.levelOneThreeBattleReadiness.rowsByStatus)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Expanded Progress Metric: Character Levels 1-4 Battle Readiness",
    "",
    "This is the default `%` for character-level-1 through character-level-4 readiness questions. It includes character-level-4 class-feature rows and spell-level-2 pressure. It deliberately excludes spell-level-3 pressure, which first enters the character-level-5 frontier for full casters.",
    "",
    `- Accepted: ${report.metrics.levelOneFourBattleReadiness.numerator}/${report.metrics.levelOneFourBattleReadiness.denominator} (${report.metrics.levelOneFourBattleReadiness.percent})`,
    "",
    "#### Character Levels 1-4 Battle Readiness by Status",
    "",
    ...Object.entries(report.metrics.levelOneFourBattleReadiness.rowsByStatus)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-3 Class/Subclass Battle Readiness",
    "",
    "This metric is a separate seed for level-3 class feature, subclass selection, subclass feature, and subclass Spell Access rows. It covers both always-prepared subclass grants and choice-derived prepared grants without affecting the Level 1-2 readiness denominator or level-3 spell-list pressure.",
    "",
    `- Accepted: ${report.metrics.levelThreeClassBattleReadiness.numerator}/${report.metrics.levelThreeClassBattleReadiness.denominator} (${report.metrics.levelThreeClassBattleReadiness.percent})`,
    "",
    "#### Level-3 Class/Subclass Battle Readiness by Status",
    "",
    ...Object.entries(
      report.metrics.levelThreeClassBattleReadiness.rowsByStatus,
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-4 Class Feature Battle Readiness",
    "",
    "This metric is a separate seed for level-4 class feature rows, including Ability Score Improvement feat-selection containers and any additional level-4 class features. It does not affect spell-level-3 readiness.",
    "",
    `- Accepted: ${report.metrics.levelFourClassBattleReadiness.numerator}/${report.metrics.levelFourClassBattleReadiness.denominator} (${report.metrics.levelFourClassBattleReadiness.percent})`,
    "",
    "#### Level-4 Class Feature Battle Readiness by Status",
    "",
    ...Object.entries(report.metrics.levelFourClassBattleReadiness.rowsByStatus)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Spell-Level-3 Battle Readiness",
    "",
    "This metric is a separate seed for spell-level-3 pressure only. It belongs to the later character-level-5 frontier for full casters and Warlock Pact Magic, with half-caster rows excluded until their own class tables grant matching slots. It does not affect Character Levels 1-2 or Character Levels 1-3 readiness denominators.",
    "",
    `- Accepted: ${report.metrics.levelThreeSpellBattleReadiness.numerator}/${report.metrics.levelThreeSpellBattleReadiness.denominator} (${report.metrics.levelThreeSpellBattleReadiness.percent})`,
    "",
    "#### Spell-Level-3 Battle Readiness by Status",
    "",
    ...Object.entries(
      report.metrics.levelThreeSpellBattleReadiness.rowsByStatus,
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Spell-Level-4 Battle Readiness",
    "",
    "This metric is a separate seed for spell-level-4 pressure only. It belongs to the later character-level-7 frontier for full casters and Warlock Pact Magic, with half-caster rows excluded until their own class tables grant matching slots.",
    "",
    `- Accepted: ${report.metrics.levelFourSpellBattleReadiness.numerator}/${report.metrics.levelFourSpellBattleReadiness.denominator} (${report.metrics.levelFourSpellBattleReadiness.percent})`,
    "",
    "#### Spell-Level-4 Battle Readiness by Status",
    "",
    ...Object.entries(report.metrics.levelFourSpellBattleReadiness.rowsByStatus)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Spell-Level-5 Battle Readiness",
    "",
    "This metric is a separate seed for spell-level-5 pressure only. It belongs to the later character-level-9 frontier for full casters and Warlock Pact Magic. Paladin and Ranger spell-level-5 lists remain outside this character-level-9 frontier because their SRD class tables do not grant matching slots by class level 9.",
    "",
    `- Accepted: ${report.metrics.levelFiveSpellBattleReadiness.numerator}/${report.metrics.levelFiveSpellBattleReadiness.denominator} (${report.metrics.levelFiveSpellBattleReadiness.percent})`,
    "",
    "#### Spell-Level-5 Battle Readiness by Status",
    "",
    ...Object.entries(report.metrics.levelFiveSpellBattleReadiness.rowsByStatus)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Spell-Level-6 Battle Readiness",
    "",
    "This metric is a separate seed for spell-level-6 pressure only. It belongs to the character-level-11 frontier for full casters and Warlock Mystic Arcanum. Class-specific access remains derived from each SRD class table.",
    "",
    `- Accepted: ${report.metrics.levelSixSpellBattleReadiness.numerator}/${report.metrics.levelSixSpellBattleReadiness.denominator} (${report.metrics.levelSixSpellBattleReadiness.percent})`,
    "",
    "#### Spell-Level-6 Battle Readiness by Status",
    "",
    ...Object.entries(report.metrics.levelSixSpellBattleReadiness.rowsByStatus)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-1 Rows by Disposition",
    "",
    ...Object.entries(report.metrics.levelOneRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-2 Rows by Disposition",
    "",
    ...Object.entries(report.metrics.levelTwoRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-3 Class/Subclass Rows by Disposition",
    "",
    ...Object.entries(report.metrics.levelThreeClassRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-4 Class Feature Rows by Disposition",
    "",
    ...Object.entries(report.metrics.levelFourClassRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-5 Class/Subclass Mining Rows by Disposition",
    "",
    ...Object.entries(report.metrics.levelFiveClassRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-6 Class/Subclass Mining Rows by Disposition",
    "",
    ...Object.entries(report.metrics.levelSixClassRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-7 Class/Subclass Mining Rows by Disposition",
    "",
    ...Object.entries(report.metrics.levelSevenClassRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-8 Class/Subclass Mining Rows by Disposition",
    "",
    ...Object.entries(report.metrics.levelEightClassRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-9 Class/Subclass Mining Rows by Disposition",
    "",
    ...Object.entries(report.metrics.levelNineClassRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-10 Class/Subclass Mining Rows by Disposition",
    "",
    ...Object.entries(report.metrics.levelTenClassRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-11 Class/Subclass Mining Rows by Disposition",
    "",
    ...Object.entries(report.metrics.levelElevenClassRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-12 Class/Subclass Mining Rows by Disposition",
    "",
    ...Object.entries(report.metrics.levelTwelveClassRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-3 Class/Subclass Rows by Category",
    "",
    ...Object.entries(report.metrics.levelThreeClassRowsByCategory)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-4 Class Feature Rows by Category",
    "",
    ...Object.entries(report.metrics.levelFourClassRowsByCategory)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-5 Class/Subclass Mining Rows by Category",
    "",
    ...Object.entries(report.metrics.levelFiveClassRowsByCategory)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-6 Class/Subclass Mining Rows by Category",
    "",
    ...Object.entries(report.metrics.levelSixClassRowsByCategory)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-7 Class/Subclass Mining Rows by Category",
    "",
    ...Object.entries(report.metrics.levelSevenClassRowsByCategory)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-8 Class/Subclass Mining Rows by Category",
    "",
    ...Object.entries(report.metrics.levelEightClassRowsByCategory)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-9 Class/Subclass Mining Rows by Category",
    "",
    ...Object.entries(report.metrics.levelNineClassRowsByCategory)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-1 Rows by Category",
    "",
    ...Object.entries(report.metrics.levelOneRowsByCategory)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Level-1 Character-Creation Ownership",
    "",
    ...Object.entries(report.metrics.levelOneCharacterCreationOwnership)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Spell Unit Pressure by Disposition (Cantrips and Spell Levels 1-2)",
    "",
    ...Object.entries(report.metrics.spellPressureRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Spell-Level-3 Unit Pressure by Disposition",
    "",
    ...Object.entries(report.metrics.levelThreeSpellPressureRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Spell-Level-3 Installed Unit Pressure by Disposition",
    "",
    ...Object.entries(
      report.metrics.levelThreeInstalledSpellPressureRowsByDisposition,
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Spell-Level-4 Unit Pressure by Disposition",
    "",
    ...Object.entries(report.metrics.levelFourSpellPressureRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Spell-Level-4 Installed Unit Pressure by Disposition",
    "",
    ...Object.entries(
      report.metrics.levelFourInstalledSpellPressureRowsByDisposition,
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Spell-Level-5 Unit Pressure by Disposition",
    "",
    ...Object.entries(report.metrics.levelFiveSpellPressureRowsByDisposition)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "### Spell-Level-5 Installed Unit Pressure by Disposition",
    "",
    ...Object.entries(
      report.metrics.levelFiveInstalledSpellPressureRowsByDisposition,
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => `- ${key}: ${count}`),
    "",
    "## Recommended Delivery Batches",
    "",
    "These batches are generated planning recommendations for future tracker-authoritative delivery issues. They are not QMBT tasks unless a later issue explicitly promotes battle-runtime behavior.",
    "",
    "| Batch | Status | Rows | Intent | Next action | Acceptance |",
    "|---|---|---:|---|---|---|",
    ...report.recommendedBatches.map((batch) =>
      [
        batch.id,
        batch.suggestedStatus,
        batch.rowCount,
        batch.intent,
        batch.nextAction,
        batch.acceptance,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
    "## Level-1 Backlog Rows",
    "",
    "| Row | Category | Creation ownership | Surface | Authored | Catalog | Unit profile | Disposition | Battle readiness | Readiness closure | Owner evidence | Next action | Source |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...levelOne.map((row) =>
      [
        row.concept,
        row.category,
        row.characterCreationOwnership?.state ?? "",
        row.surface.state,
        row.authoredContent.state,
        row.catalogAdmission.state,
        row.unitProfileDisposition ?? "",
        row.finalDisposition,
        row.battleReadinessStatus ?? "",
        row.battleReadinessClosure === undefined
          ? ""
          : `${row.battleReadinessClosure.kind}: ${row.battleReadinessClosure.owner}`,
        row.ownerEvidence
          .map((evidence) => `${evidence.owner}: ${evidence.status}`)
          .join("; "),
        row.nextAction,
        `${row.source.path}:${row.source.lineStart}`,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
    "## Level-2 Backlog Rows",
    "",
    "| Row | Category | Creation ownership | Surface | Authored | Catalog | Unit profile | Disposition | Battle readiness | Readiness closure | Owner evidence | Next action | Source |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...levelTwo.map((row) =>
      [
        row.concept,
        row.category,
        row.characterCreationOwnership?.state ?? "",
        row.surface.state,
        row.authoredContent.state,
        row.catalogAdmission.state,
        row.unitProfileDisposition ?? "",
        row.finalDisposition,
        row.battleReadinessStatus ?? "",
        row.battleReadinessClosure === undefined
          ? ""
          : `${row.battleReadinessClosure.kind}: ${row.battleReadinessClosure.owner}`,
        row.ownerEvidence
          .map((evidence) => `${evidence.owner}: ${evidence.status}`)
          .join("; "),
        row.nextAction,
        `${row.source.path}:${row.source.lineStart}`,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
    "## Level-3 Class/Subclass Backlog Rows",
    "",
    "| Row | Category | Surface | Authored | Catalog | Unit profile | Disposition | Battle readiness | Readiness closure | Owner evidence | Next action | Source |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...levelThreeClass.map((row) =>
      [
        row.concept,
        row.category,
        row.surface.state,
        row.authoredContent.state,
        row.catalogAdmission.state,
        row.unitProfileDisposition ?? "",
        row.finalDisposition,
        row.battleReadinessStatus ?? "",
        row.battleReadinessClosure === undefined
          ? ""
          : `${row.battleReadinessClosure.kind}: ${row.battleReadinessClosure.owner}`,
        row.ownerEvidence
          .map((evidence) => `${evidence.owner}: ${evidence.status}`)
          .join("; "),
        row.nextAction,
        `${row.source.path}:${row.source.lineStart}`,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
    "## Level-4 Class Feature Rows",
    "",
    "| Row | Category | Surface | Authored | Catalog | Unit profile | Disposition | Battle readiness | Readiness closure | Owner evidence | Next action | Source |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...levelFourClass.map((row) =>
      [
        row.concept,
        row.category,
        row.surface.state,
        row.authoredContent.state,
        row.catalogAdmission.state,
        row.unitProfileDisposition ?? "",
        row.finalDisposition,
        row.battleReadinessStatus ?? "",
        row.battleReadinessClosure === undefined
          ? ""
          : `${row.battleReadinessClosure.kind}: ${row.battleReadinessClosure.owner}`,
        row.ownerEvidence
          .map((evidence) => `${evidence.owner}: ${evidence.status}`)
          .join("; "),
        row.nextAction,
        `${row.source.path}:${row.source.lineStart}`,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
    "## Level-5 Class/Subclass Mining Rows",
    "",
    "| Row | Category | Surface | Authored | Catalog | Unit profile | Disposition | Battle readiness | Readiness closure | Owner evidence | Next action | Source |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...levelFiveClass.map((row) =>
      [
        row.concept,
        row.category,
        row.surface.state,
        row.authoredContent.state,
        row.catalogAdmission.state,
        row.unitProfileDisposition ?? "",
        row.finalDisposition,
        row.battleReadinessStatus ?? "",
        row.battleReadinessClosure === undefined
          ? ""
          : `${row.battleReadinessClosure.kind}: ${row.battleReadinessClosure.owner}`,
        row.ownerEvidence
          .map((evidence) => `${evidence.owner}: ${evidence.status}`)
          .join("; "),
        row.nextAction,
        `${row.source.path}:${row.source.lineStart}`,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
    "## Level-6 Class/Subclass Mining Rows",
    "",
    "| Row | Category | Surface | Authored | Catalog | Unit profile | Disposition | Battle readiness | Readiness closure | Owner evidence | Next action | Source |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...levelSixClass.map((row) =>
      [
        row.concept,
        row.category,
        row.surface.state,
        row.authoredContent.state,
        row.catalogAdmission.state,
        row.unitProfileDisposition ?? "",
        row.finalDisposition,
        row.battleReadinessStatus ?? "",
        row.battleReadinessClosure === undefined
          ? ""
          : `${row.battleReadinessClosure.kind}: ${row.battleReadinessClosure.owner}`,
        row.ownerEvidence
          .map((evidence) => `${evidence.owner}: ${evidence.status}`)
          .join("; "),
        row.nextAction,
        `${row.source.path}:${row.source.lineStart}`,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
    "## Level-7 Class/Subclass Mining Rows",
    "",
    "| Row | Category | Surface | Authored | Catalog | Unit profile | Disposition | Battle readiness | Readiness closure | Owner evidence | Next action | Source |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...levelSevenClass.map((row) =>
      [
        row.concept,
        row.category,
        row.surface.state,
        row.authoredContent.state,
        row.catalogAdmission.state,
        row.unitProfileDisposition ?? "",
        row.finalDisposition,
        row.battleReadinessStatus ?? "",
        row.battleReadinessClosure === undefined
          ? ""
          : `${row.battleReadinessClosure.kind}: ${row.battleReadinessClosure.owner}`,
        row.ownerEvidence
          .map((evidence) => `${evidence.owner}: ${evidence.status}`)
          .join("; "),
        row.nextAction,
        `${row.source.path}:${row.source.lineStart}`,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
    "## Level-8 Class/Subclass Mining Rows",
    "",
    "| Row | Category | Surface | Authored | Catalog | Unit profile | Disposition | Battle readiness | Readiness closure | Owner evidence | Next action | Source |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...levelEightClass.map((row) =>
      [
        row.concept,
        row.category,
        row.surface.state,
        row.authoredContent.state,
        row.catalogAdmission.state,
        row.unitProfileDisposition ?? "",
        row.finalDisposition,
        row.battleReadinessStatus ?? "",
        row.battleReadinessClosure === undefined
          ? ""
          : `${row.battleReadinessClosure.kind}: ${row.battleReadinessClosure.owner}`,
        row.ownerEvidence
          .map((evidence) => `${evidence.owner}: ${evidence.status}`)
          .join("; "),
        row.nextAction,
        `${row.source.path}:${row.source.lineStart}`,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
    "## Level-9 Class/Subclass Mining Rows",
    "",
    "| Row | Category | Surface | Authored | Catalog | Unit profile | Disposition | Battle readiness | Readiness closure | Owner evidence | Next action | Source |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...levelNineClass.map((row) =>
      [
        row.concept,
        row.category,
        row.surface.state,
        row.authoredContent.state,
        row.catalogAdmission.state,
        row.unitProfileDisposition ?? "",
        row.finalDisposition,
        row.battleReadinessStatus ?? "",
        row.battleReadinessClosure === undefined
          ? ""
          : `${row.battleReadinessClosure.kind}: ${row.battleReadinessClosure.owner}`,
        row.ownerEvidence
          .map((evidence) => `${evidence.owner}: ${evidence.status}`)
          .join("; "),
        row.nextAction,
        `${row.source.path}:${row.source.lineStart}`,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
    "## Spell-Level-3 Pressure Rows",
    "",
    "| Row | Category | Surface | Authored | Catalog | Unit profile | Disposition | Battle readiness | Readiness closure | Owner evidence | Next action | Source |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...levelThreeSpellPressure.map((row) =>
      [
        row.concept,
        row.category,
        row.surface.state,
        row.authoredContent.state,
        row.catalogAdmission.state,
        row.unitProfileDisposition ?? "",
        row.finalDisposition,
        row.battleReadinessStatus ?? "",
        row.battleReadinessClosure === undefined
          ? ""
          : `${row.battleReadinessClosure.kind}: ${row.battleReadinessClosure.owner}`,
        row.ownerEvidence
          .map((evidence) => `${evidence.owner}: ${evidence.status}`)
          .join("; "),
        row.nextAction,
        `${row.source.path}:${row.source.lineStart}`,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
    "## Spell-Level-4 Pressure Rows",
    "",
    "| Row | Category | Surface | Authored | Catalog | Unit profile | Disposition | Battle readiness | Readiness closure | Owner evidence | Next action | Source |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...levelFourSpellPressure.map((row) =>
      [
        row.concept,
        row.category,
        row.surface.state,
        row.authoredContent.state,
        row.catalogAdmission.state,
        row.unitProfileDisposition ?? "",
        row.finalDisposition,
        row.battleReadinessStatus ?? "",
        row.battleReadinessClosure === undefined
          ? ""
          : `${row.battleReadinessClosure.kind}: ${row.battleReadinessClosure.owner}`,
        row.ownerEvidence
          .map((evidence) => `${evidence.owner}: ${evidence.status}`)
          .join("; "),
        row.nextAction,
        `${row.source.path}:${row.source.lineStart}`,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
    "## Spell-Level-5 Pressure Rows",
    "",
    "| Row | Category | Surface | Authored | Catalog | Unit profile | Disposition | Battle readiness | Readiness closure | Owner evidence | Next action | Source |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...levelFiveSpellPressure.map((row) =>
      [
        row.concept,
        row.category,
        row.surface.state,
        row.authoredContent.state,
        row.catalogAdmission.state,
        row.unitProfileDisposition ?? "",
        row.finalDisposition,
        row.battleReadinessStatus ?? "",
        row.battleReadinessClosure === undefined
          ? ""
          : `${row.battleReadinessClosure.kind}: ${row.battleReadinessClosure.owner}`,
        row.ownerEvidence
          .map((evidence) => `${evidence.owner}: ${evidence.status}`)
          .join("; "),
        row.nextAction,
        `${row.source.path}:${row.source.lineStart}`,
      ]
        .map((cell) => String(cell).replace(/\|/g, "\\|"))
        .join("|")
        .replace(/^/, "|")
        .replace(/$/, "|"),
    ),
    "",
  ];
  return `${lines.join("\n")}\n`;
}

module.exports = {
  buildSrdUnitInventory,
  classSpellLevelIsReachableByCharacterLevel,
  sourceCompleteness,
  characterSheetOwnerEvidenceReferenceIssues,
  countBattleReadiness,
  renderSrdUnitInventory,
  validateSrdUnitInventory,
};
