import type { BattleSheetHistory as FixtureHistory } from "./battle-creature-init.ts";
import type { FixtureBuild } from "./sdk-integration.test-support.ts";
import { attackActionOptionsForActor } from "../../battle-runtime/src/battle-reducer/attack-damage-apply.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
// KERNEL-COVERAGE: parity-witness CHARACTER.BATTLE.HANDOFF.INIT_PROJECTION CHARACTER.BATTLE.HANDOFF.IDENTITY_CONFLICTS
import { statBlockId, unitId as authoredUnitId } from "@dnd/shared/game-facts";

import {
  battleId,
  characterId,
  combatantId,
  initiativeScore,
  startBattle,
  type BattleCreatureState,
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "@dnd/battle-runtime";
import {
  abilityScoreAssignment,
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  classUnitId,
  copperPieceAmount,
  sorcererMetamagicOptionId,
} from "@dnd/character-creation-runtime";

import {
  characterSheetId,
  convertFontOfMagicSorceryPointsToSpellSlot,
  rebuildCharacterSheet as rebuildCharacterSheetCore,
  type CharacterSheet,
  type CharacterSheetRebuildInput,
} from "@dnd/character-sheet-runtime";
import { elapsedTimeTicks } from "@dnd/shared/elapsed-time";
import { currentArmorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  HAND_USES,
  Hp,
  PositiveInteger,
  resourceCount,
  spellSlotLevel,
  WEAPON_GRIPS,
  type HandUse,
  type WeaponGrip,
} from "@dnd/shared/types";
import { srdStatBlockCollection } from "@dnd/surface/surface/stat-block-catalog";
import { buildStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { defineDriver, stateCheck } from "@firfi/quint-connect";
import { Result } from "effect";
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import {
  battleCreatureInitFromCharacterBuild,
  characterSheetBattleInit,
} from "./index.ts";

import { authoredStatBlockBattleInit } from "./ammunition-stock.test-support.ts";
import { requireResultSuccess as expectSuccess } from "./result.test-support.ts";
const battleInitProjectionScenarios = [
  "init",
  "sheet-hit-points-armor-class-conditions-and-profiles",
  "sheet-spellcasting-and-metamagic",
  "runtime-detached-spell-choice",
  "pure-pact-magic-slot-projection",
  "mixed-spell-and-pact-slot-projection",
  "build-maximum-above-build-maximum-rejected",
  "stable-recovery-progress-during-init-rejected",
  "versatile-weapon-one-handed",
  "versatile-weapon-two-handed",
  "two-handed-weapon",
  "non-versatile-weapon-two-handed",
] as const;
type BattleInitProjectionScenario =
  (typeof battleInitProjectionScenarios)[number];
const battleInitReplayStepCount = battleInitProjectionScenarios.length - 1;
const battleInitProjectionScenarioByVariant = {
  BattleInitProjectionInit: "init",
  BattleInitProjectionSheetHitPointsArmorClassConditionsAndProfiles:
    "sheet-hit-points-armor-class-conditions-and-profiles",
  BattleInitProjectionSheetSpellcastingAndMetamagic:
    "sheet-spellcasting-and-metamagic",
  BattleInitProjectionRuntimeDetachedSpellChoice:
    "runtime-detached-spell-choice",
  BattleInitProjectionPurePactMagicSlotProjection:
    "pure-pact-magic-slot-projection",
  BattleInitProjectionMixedSpellAndPactSlotProjection:
    "mixed-spell-and-pact-slot-projection",
  BattleInitProjectionBuildMaximumAboveBuildMaximumRejected:
    "build-maximum-above-build-maximum-rejected",
  BattleInitProjectionStableRecoveryProgressDuringInitRejected:
    "stable-recovery-progress-during-init-rejected",
  BattleInitProjectionVersatileWeaponOneHanded: "versatile-weapon-one-handed",
  BattleInitProjectionVersatileWeaponTwoHanded: "versatile-weapon-two-handed",
  BattleInitProjectionTwoHandedWeapon: "two-handed-weapon",
  BattleInitProjectionNonVersatileWeaponTwoHanded:
    "non-versatile-weapon-two-handed",
} as const satisfies Readonly<Record<string, BattleInitProjectionScenario>>;

type BattleInitProjection = {
  readonly outcome: BattleInitProjectionScenario;
  readonly accepted: boolean;
  readonly message: string;
  readonly characterIdentity: string;
  readonly currentHp: number;
  readonly maxHp: number;
  readonly temporaryHitPoints: number;
  readonly armorClass: number;
  readonly poisoned: boolean;
  readonly spellLevel1Count: number;
  readonly spellLevel1Expended: number;
  readonly spellLevel2Count: number;
  readonly spellLevel2Expended: number;
  readonly spellLevel3Count: number;
  readonly spellLevel3Expended: number;
  readonly pactSlotCount: number;
  readonly pactSlotExpended: number;
  readonly passiveArmorClassProfileCount: number;
  readonly metamagicKnownOptions: number;
  readonly selectedCantripCount: number;
  readonly projectedCantripCount: number;
  readonly selectedLeveledSpellCount: number;
  readonly projectedLeveledSpellCount: number;
  readonly mainWeaponGrip: WeaponGrip | "none";
  readonly leftHandUse: HandUse;
  readonly rightHandUse: HandUse;
  readonly mainWeaponDamageDieSize: number;
  readonly replayIndex: number;
};

type CharacterBattleCombatant = BattleCreatureState & {
  readonly origin: Extract<
    BattleCreatureState["origin"],
    { readonly kind: "character" }
  >;
};

const driverSchema = {
  init: {},
  doProjectSheetHitPointsArmorClassConditionsAndProfiles: {},
  doProjectSheetSpellcastingAndMetamagic: {},
  doProjectRuntimeDetachedSpellChoice: {},
  doProjectPurePactMagicSlot: {},
  doProjectMixedSpellAndPactSlots: {},
  doRejectBuildMaximumAboveBuildMaximum: {},
  doRejectStableRecoveryProgressDuringInit: {},
  doProjectVersatileWeaponOneHanded: {},
  doProjectVersatileWeaponTwoHanded: {},
  doProjectTwoHandedWeapon: {},
  doProjectNonVersatileWeaponTwoHanded: {},
  step: {},
} as const;

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
const statBlockCatalogResult = buildStatBlockCatalog({
  collections: [srdStatBlockCollection],
});
if (unitCatalogResult.tag !== "ok" || statBlockCatalogResult.tag !== "ok") {
  throw new Error("Character battle init projection catalogs must build.");
}
const unitLibrary = unitCatalogResult.catalog;
const statBlockCatalog = statBlockCatalogResult.catalog;
const battleInitProjectionStateCheck = stateCheck(
  normalizeBattleInitProjectionQuintState,
  compareBattleInitProjectionState,
);

describe("Character Battle initialization deterministic QNT replay", () => {
  it(
    "replays Character Sheet and build facts projected into battle initialization",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "character-battle-init-projection.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createBattleInitProjectionDriver(),
        maxSteps: battleInitReplayStepCount,
        stateCheck: battleInitProjectionStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createBattleInitProjectionDriver() {
  return defineDriver(driverSchema, () => {
    let projection = initialProjection();

    function reset(): void {
      projection = initialProjection();
    }

    return {
      init: reset,
      doProjectSheetHitPointsArmorClassConditionsAndProfiles: () => {
        projection = sheetHitPointsArmorClassConditionsAndProfilesProjection();
      },
      doProjectSheetSpellcastingAndMetamagic: () => {
        projection = sheetSpellcastingAndMetamagicProjection();
      },
      doProjectRuntimeDetachedSpellChoice: () => {
        projection = runtimeDetachedSpellChoiceProjection();
      },
      doProjectPurePactMagicSlot: () => {
        projection = purePactMagicSlotProjection();
      },
      doProjectMixedSpellAndPactSlots: () => {
        projection = mixedSpellAndPactSlotProjection();
      },
      doRejectBuildMaximumAboveBuildMaximum: () => {
        projection = rejectBuildMaximumAboveBuildMaximumProjection();
      },
      doRejectStableRecoveryProgressDuringInit: () => {
        projection = rejectStableRecoveryProgressDuringInitProjection();
      },
      doProjectVersatileWeaponOneHanded: () => {
        projection = mainWeaponProjection({
          outcome: "versatile-weapon-one-handed",
          replayIndex: 8,
          weaponUnitId: "weapon_longsword",
          grip: "one_handed",
        });
      },
      doProjectVersatileWeaponTwoHanded: () => {
        projection = mainWeaponProjection({
          outcome: "versatile-weapon-two-handed",
          replayIndex: 9,
          weaponUnitId: "weapon_longsword",
          grip: "two_handed",
        });
      },
      doProjectTwoHandedWeapon: () => {
        projection = mainWeaponProjection({
          outcome: "two-handed-weapon",
          replayIndex: 10,
          weaponUnitId: "weapon_greataxe",
          grip: "two_handed",
        });
      },
      doProjectNonVersatileWeaponTwoHanded: () => {
        projection = mainWeaponProjection({
          outcome: "non-versatile-weapon-two-handed",
          replayIndex: 11,
          weaponUnitId: "weapon_club",
          grip: "two_handed",
        });
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

function sheetHitPointsArmorClassConditionsAndProfilesProjection(): BattleInitProjection {
  const combatantIdValue = combatantId("combatant:battle-init-fighter");
  const sheet = expectSuccess(
    rebuildCharacterSheet({
      characterId: characterSheetId("character:battle-init-fighter"),
      build: defenseBuild({ wearingArmor: true }),
      hitPointMaximumReduction: Hp(2),
      currentHp: Hp(6),
      tempHp: Hp(4),
      conditions: ["poisoned"],
      unitLibrary,
    }),
  );
  const combatant = startCharacterBattle({
    battleIdText: "battle:init-fighter",
    combatantId: combatantIdValue,
    sheet,
  });
  return projectionFromCombatant({
    outcome: "sheet-hit-points-armor-class-conditions-and-profiles",
    replayIndex: 1,
    combatant,
  });
}

function sheetSpellcastingAndMetamagicProjection(): BattleInitProjection {
  const sheet = expectSuccess(
    rebuildCharacterSheet({
      characterId: characterSheetId("character:battle-init-sorcerer"),
      build: sorcererMetamagicBuild(),
      currentHp: Hp(24),
      tempHp: Hp(0),
      spellSlotExpenditures: [
        { spellLevel: spellSlotLevel(1), expended: resourceCount(1) },
      ],
      unitLibrary,
    }),
  );
  const withCreatedSlot = expectSuccess(
    convertFontOfMagicSorceryPointsToSpellSlot({
      sheet,
      unitLibrary,
      spellLevel: spellSlotLevel(3),
    }),
  );
  const combatant = startCharacterBattle({
    battleIdText: "battle:init-sorcerer",
    combatantId: combatantId("combatant:battle-init-sorcerer"),
    sheet: withCreatedSlot,
  });
  return projectionFromCombatant({
    outcome: "sheet-spellcasting-and-metamagic",
    replayIndex: 2,
    combatant,
  });
}

function purePactMagicSlotProjection(): BattleInitProjection {
  const sheet = expectSuccess(
    rebuildCharacterSheet({
      characterId: characterSheetId("character:battle-init-warlock"),
      build: warlockPactMagicBuild(),
      currentHp: Hp(8),
      tempHp: Hp(0),
      unitLibrary,
    }),
  );
  const combatant = startCharacterBattle({
    battleIdText: "battle:init-warlock",
    combatantId: combatantId("combatant:battle-init-warlock"),
    sheet,
  });
  return projectionFromCombatant({
    outcome: "pure-pact-magic-slot-projection",
    replayIndex: 4,
    combatant,
  });
}

function runtimeDetachedSpellChoiceProjection(): BattleInitProjection {
  const build = wizardRuntimeDetachedSpellChoiceBuild();
  const sheet = expectSuccess(
    rebuildCharacterSheet({
      characterId: characterSheetId(
        "character:battle-init-runtime-detached-spell",
      ),
      build,
      currentHp: Hp(7),
      tempHp: Hp(0),
      unitLibrary,
    }),
  );
  const projection = projectCharacterBattle({
    battleIdText: "battle:init-runtime-detached-spell",
    combatantId: combatantId("combatant:battle-init-runtime-detached-spell"),
    sheet,
  });
  return {
    ...projectionFromCombatant({
      outcome: "runtime-detached-spell-choice",
      replayIndex: 3,
      combatant: projection.combatant,
    }),
    selectedCantripCount:
      build.spellcasting?.sources.flatMap((source) => source.cantrips).length ??
      0,
    projectedCantripCount:
      projection.init.creatureInit.kind === "character"
        ? (projection.init.creatureInit.spellcasting?.cantrips.length ?? 0)
        : 0,
    selectedLeveledSpellCount:
      build.spellcasting?.sources.flatMap((source) => source.preparedSpells)
        .length ?? 0,
    projectedLeveledSpellCount:
      projection.init.creatureInit.kind === "character"
        ? (projection.init.creatureInit.spellcasting?.preparedSpells.length ??
          0)
        : 0,
  };
}

function mixedSpellAndPactSlotProjection(): BattleInitProjection {
  const sheet = expectSuccess(
    rebuildCharacterSheet({
      characterId: characterSheetId("character:battle-init-mixed-slots"),
      build: mixedSpellAndPactSlotBuild(),
      currentHp: Hp(8),
      tempHp: Hp(0),
      unitLibrary,
      spellSlotExpenditures: [
        { spellLevel: spellSlotLevel(1), expended: resourceCount(1) },
      ],
      pactSlots: { expended: resourceCount(0) },
    }),
  );
  const combatant = startCharacterBattle({
    battleIdText: "battle:init-mixed-slots",
    combatantId: combatantId("combatant:battle-init-mixed-slots"),
    sheet,
  });
  return projectionFromCombatant({
    outcome: "mixed-spell-and-pact-slot-projection",
    replayIndex: 5,
    combatant,
  });
}

function rejectBuildMaximumAboveBuildMaximumProjection(): BattleInitProjection {
  const result = battleCreatureInitFromCharacterBuild({
    combatantId: combatantId("combatant:contradictory-maximum-init"),
    characterId: characterId("character:contradictory-maximum-init"),
    displayName: "Fighter",
    build: defenseBuild({ wearingArmor: false }),
    initiative: initiativeScore(20),
    ammunitionStocks: [],
    resourceExpenditures: [],
    unitLibrary,
    hitPointMaximum: Hp(13),
  });

  return projectFromParts({
    outcome: "build-maximum-above-build-maximum-rejected",
    accepted: Result.isSuccess(result),
    message: Result.isFailure(result) ? result.failure.message : "none",
    replayIndex: 6,
  });
}

function rejectStableRecoveryProgressDuringInitProjection(): BattleInitProjection {
  const result = characterSheetBattleInit({
    sheet: expectSuccess(
      rebuildCharacterSheet({
        characterId: characterSheetId("character:stable-recovery-init"),
        build: defenseBuild({ wearingArmor: true }),
        currentHp: Hp(0),
        tempHp: Hp(0),
        unitLibrary,
        zeroHpLifecycle: {
          tag: "stable",
          recovery: {
            kind: "regains1HpAfter1d4Hours",
            elapsedBeforeRecoveryRoll: elapsedTimeTicks(1),
          },
        },
      }),
    ),
    unitLibrary,
    statBlockCatalog,
    combatantId: combatantId("combatant:stable-recovery-init"),
    displayName: "Character",
    initiative: initiativeScore(20),
    ammunitionStocks: [],
  });

  return projectFromParts({
    outcome: "stable-recovery-progress-during-init-rejected",
    accepted: Result.isSuccess(result),
    message: Result.isFailure(result) ? result.failure.message : "none",
    replayIndex: 7,
  });
}

// The main weapon's grip, the hands it holds, and the damage die of a melee
// attack with it, read from the battle combatant a sheet starts.
function mainWeaponProjection(input: {
  readonly outcome: BattleInitProjectionScenario;
  readonly replayIndex: number;
  readonly weaponUnitId: string;
  readonly grip: WeaponGrip;
}): BattleInitProjection {
  const identity = `character:battle-init-${input.outcome}`;
  const sheet = expectSuccess(
    rebuildCharacterSheet({
      characterId: characterSheetId(identity),
      build: mainWeaponBuild(input),
      currentHp: Hp(9),
      tempHp: Hp(0),
      unitLibrary,
    }),
  );
  const { combatant, state } = projectCharacterBattle({
    battleIdText: `battle:init-${input.outcome}`,
    combatantId: combatantId(`combatant:battle-init-${input.outcome}`),
    sheet,
  });
  const attack = attackActionOptionsForActor(state, combatant.combatantId).find(
    (option) => option.kind === "weapon" && option.weaponDelivery === undefined,
  );
  const damage = attack?.kind === "weapon" ? attack.weapon.damage : undefined;
  return projectFromParts({
    outcome: input.outcome,
    accepted: true,
    message: "none",
    characterIdentity: combatant.origin.characterId,
    mainWeaponGrip: combatant.origin.selectedLoadout.weapon?.grip ?? "none",
    leftHandUse: combatant.armorClass.leftHandUse,
    rightHandUse: combatant.armorClass.rightHandUse,
    mainWeaponDamageDieSize: damage?.kind === "dice" ? damage.dieSize : 0,
    replayIndex: input.replayIndex,
  });
}

function mainWeaponBuild(input: {
  readonly weaponUnitId: string;
  readonly grip: WeaponGrip;
}): FixtureBuild {
  const weaponItemId = characterEquipmentItemId({
    slot: "main",
    unitId: expectSuccess(
      characterEquipmentItemUnitId(authoredUnitId(input.weaponUnitId)),
    ),
  });
  const build = defenseBuild({ wearingArmor: false });
  return {
    ...build,
    equipment: {
      ...build.equipment,
      owned: [
        ...build.equipment.owned,
        {
          kind: "catalogItem",
          itemId: weaponItemId,
          quantity: PositiveInteger(1),
        },
      ],
      loadout: { weapon: { itemId: weaponItemId, grip: input.grip } },
    },
  };
}

function startCharacterBattle(input: {
  readonly battleIdText: string;
  readonly combatantId: ReturnType<typeof combatantId>;
  readonly sheet: CharacterSheet<FixtureHistory>;
}): CharacterBattleCombatant {
  return projectCharacterBattle(input).combatant;
}

function projectCharacterBattle(input: {
  readonly battleIdText: string;
  readonly combatantId: ReturnType<typeof combatantId>;
  readonly sheet: CharacterSheet<FixtureHistory>;
}) {
  const characterInit = expectSuccess(
    characterSheetBattleInit({
      sheet: input.sheet,
      unitLibrary,
      statBlockCatalog,
      combatantId: input.combatantId,
      displayName: "Character",
      initiative: initiativeScore(20),
      ammunitionStocks: [],
    }),
  );
  const session = expectSuccess(
    startBattle({
      battleId: battleId(input.battleIdText),
      combatants: [
        characterInit,
        authoredStatBlockBattleInit({
          combatantId: combatantId(`${input.battleIdText}:skeleton`),
          unitCatalog: unitLibrary,
          statBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_skeleton"),
          ),
          initiative: initiativeScore(10),
        }),
      ],
    }),
  );
  const combatant = session.state.combatants.get(input.combatantId);
  if (!isCharacterBattleCombatant(combatant)) {
    throw new Error("Expected character-origin battle combatant.");
  }
  return { combatant, init: characterInit, state: session.state };
}

function isCharacterBattleCombatant(
  combatant: BattleCreatureState | undefined,
): combatant is CharacterBattleCombatant {
  return combatant?.origin.kind === "character";
}

function projectionFromCombatant(input: {
  readonly outcome: BattleInitProjectionScenario;
  readonly replayIndex: number;
  readonly combatant: CharacterBattleCombatant;
}): BattleInitProjection {
  const spellSlot1 = spellSlotProjection(input.combatant, 1);
  const spellSlot2 = spellSlotProjection(input.combatant, 2);
  const spellSlot3 = spellSlotProjection(input.combatant, 3);
  const pactSlot = input.combatant.origin.spellcasting?.spellSlots.find(
    (slot) => slot.slotPool === "pactMagic",
  );
  return projectFromParts({
    outcome: input.outcome,
    accepted: true,
    message: "none",
    characterIdentity: input.combatant.origin.characterId,
    currentHp: input.combatant.hp,
    maxHp: input.combatant.maxHp,
    temporaryHitPoints: input.combatant.tempHp,
    armorClass: currentArmorClass(input.combatant.armorClass),
    poisoned: hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, input.combatant),
      "poisoned",
    ),
    spellLevel1Count: spellSlot1.count,
    spellLevel1Expended: spellSlot1.expended,
    spellLevel2Count: spellSlot2.count,
    spellLevel2Expended: spellSlot2.expended,
    spellLevel3Count: spellSlot3.count,
    spellLevel3Expended: spellSlot3.expended,
    pactSlotCount: pactSlot?.count ?? 0,
    pactSlotExpended: pactSlot?.expended ?? 0,
    passiveArmorClassProfileCount: supportProfileKindCount(
      input.combatant,
      "passiveArmorClassBonus",
    ),
    metamagicKnownOptions:
      input.combatant.origin.metamagic?.knownOptions.length ?? 0,
    selectedCantripCount: 0,
    projectedCantripCount: 0,
    replayIndex: input.replayIndex,
  });
}

function spellSlotProjection(
  combatant: CharacterBattleCombatant,
  level: number,
): { readonly count: number; readonly expended: number } {
  const slot = combatant.origin.spellcasting?.spellSlots.find(
    (candidate) =>
      candidate.slotPool === "spellcasting" && candidate.spellLevel === level,
  );
  return {
    count: slot?.count ?? 0,
    expended: slot?.expended ?? 0,
  };
}

function supportProfileKindCount(
  combatant: CharacterBattleCombatant,
  kind: string,
): number {
  return combatant.origin.execution.procedureBindings.filter((binding) => {
    if (binding.procedure.kind !== "unitSupportProfile") return false;
    const execution = binding.procedure.execution;
    return (
      (typeof execution === "string" ? execution : execution.kind) === kind
    );
  }).length;
}

type CharacterSheetTestInput = Omit<
  CharacterSheetRebuildInput<FixtureHistory>,
  | "companion"
  | "conditions"
  | "hitPointMaximumReduction"
  | "spellSlotExpenditures"
> &
  Partial<
    Pick<
      CharacterSheetRebuildInput<FixtureHistory>,
      | "conditions"
      | "hitPointMaximumReduction"
      | "spellSlotExpenditures"
      | "zeroHpLifecycle"
    >
  >;

function rebuildCharacterSheet(input: CharacterSheetTestInput) {
  return rebuildCharacterSheetCore({
    companion: { tag: "none" },
    conditions: [],
    hitPointMaximumReduction: Hp(0),
    ...input,
  });
}

function defenseBuild(input: { readonly wearingArmor: boolean }): FixtureBuild {
  const armorItemId = characterEquipmentItemId({
    slot: "armor",
    unitId: expectSuccess(
      characterEquipmentItemUnitId(authoredUnitId("armor_chain_mail")),
    ),
  });

  return {
    development: undefined,
    progression: {
      startingClass: classUnitId(authoredUnitId("class_fighter")),
      advancements: [],
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: expectSuccess(
      abilityScoreAssignment({
        str: 15,
        dex: 14,
        con: 13,
        int: 8,
        wis: 10,
        cha: 12,
      }),
    ),
    proficiencyChoices: [],
    features: [
      {
        selectedFromUnitId: authoredUnitId("fighter_fighting_style"),
        kind: "selectedClassChoice",
        unitId: authoredUnitId("defense"),
      },
    ],
    magicInitiateSpellAccesses: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [
        {
          kind: "catalogItem",
          itemId: armorItemId,
          quantity: PositiveInteger(1),
        },
      ],
      loadout: input.wearingArmor ? { armor: armorItemId } : {},
    },
  };
}

function sorcererMetamagicBuild(): FixtureBuild {
  return {
    development: undefined,
    progression: {
      startingClass: classUnitId(authoredUnitId("class_sorcerer")),
      advancements: Array.from({ length: 4 }, () => ({
        classUnitId: classUnitId(authoredUnitId("class_sorcerer")),
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
        constitutionModifierAtGain: 1,
      })),
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: expectSuccess(
      abilityScoreAssignment({
        str: 8,
        dex: 14,
        con: 13,
        int: 10,
        wis: 12,
        cha: 16,
      }),
    ),
    proficiencyChoices: [],
    features: [
      {
        kind: "selectedSorcererMetamagicOption",
        selectedFromUnitId: authoredUnitId("sorcerer_metamagic"),
        optionId: expectSuccess(
          sorcererMetamagicOptionId("sorcerer_empowered_spell"),
        ),
      },
      {
        kind: "selectedSorcererMetamagicOption",
        selectedFromUnitId: authoredUnitId("sorcerer_metamagic"),
        optionId: expectSuccess(
          sorcererMetamagicOptionId("sorcerer_heightened_spell"),
        ),
      },
    ],
    magicInitiateSpellAccesses: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_sorcerer"),
          spellcastingAbility: "cha",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: [
            { spellLevel: 1, count: 4 },
            { spellLevel: 2, count: 3 },
            { spellLevel: 3, count: 2 },
          ],
        },
      },
    },
  };
}

function wizardRuntimeDetachedSpellChoiceBuild(): FixtureBuild {
  return {
    development: undefined,
    progression: {
      startingClass: classUnitId(authoredUnitId("class_wizard")),
      advancements: [],
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: expectSuccess(
      abilityScoreAssignment({
        str: 8,
        dex: 14,
        con: 13,
        int: 16,
        wis: 10,
        cha: 12,
      }),
    ),
    proficiencyChoices: [],
    features: [],
    magicInitiateSpellAccesses: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_wizard"),
          spellcastingAbility: "int",
          cantrips: [
            authoredUnitId("true_strike"),
            authoredUnitId("mage_hand"),
          ],
          spellbook: [authoredUnitId("unseen_servant")],
          preparedSpells: [authoredUnitId("unseen_servant")],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {},
    },
  };
}

function warlockPactMagicBuild(): FixtureBuild {
  return {
    development: undefined,
    progression: {
      startingClass: classUnitId(authoredUnitId("class_warlock")),
      advancements: [],
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: expectSuccess(
      abilityScoreAssignment({
        str: 8,
        dex: 14,
        con: 13,
        int: 10,
        wis: 10,
        cha: 16,
      }),
    ),
    proficiencyChoices: [],
    features: [],
    magicInitiateSpellAccesses: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_warlock"),
          spellcastingAbility: "cha",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        pactMagic: {
          kind: "pactMagic",
          slotLevel: 1,
          count: 1,
        },
      },
    },
  };
}

function mixedSpellAndPactSlotBuild(): FixtureBuild {
  const build = warlockPactMagicBuild();
  const spellcasting = build.spellcasting;
  if (spellcasting === undefined) {
    throw new Error("Expected Warlock fixture spellcasting.");
  }
  const pactMagic = spellcasting.slotPools.pactMagic;
  if (pactMagic === undefined) {
    throw new Error("Expected Warlock fixture Pact Magic.");
  }
  return {
    ...build,
    spellcasting: {
      ...spellcasting,
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: [{ spellLevel: 1, count: 2 }],
        },
        pactMagic,
      },
    },
  };
}

function initialProjection(): BattleInitProjection {
  return projectFromParts({
    outcome: "init",
    accepted: false,
    message: "none",
    replayIndex: 0,
  });
}

function projectFromParts(
  input: Pick<
    BattleInitProjection,
    "outcome" | "accepted" | "message" | "replayIndex"
  > &
    Partial<
      Omit<
        BattleInitProjection,
        "outcome" | "accepted" | "message" | "replayIndex"
      >
    >,
): BattleInitProjection {
  return {
    outcome: input.outcome,
    accepted: input.accepted,
    message: input.message,
    characterIdentity: input.characterIdentity ?? "none",
    currentHp: input.currentHp ?? 0,
    maxHp: input.maxHp ?? 0,
    temporaryHitPoints: input.temporaryHitPoints ?? 0,
    armorClass: input.armorClass ?? 0,
    poisoned: input.poisoned ?? false,
    spellLevel1Count: input.spellLevel1Count ?? 0,
    spellLevel1Expended: input.spellLevel1Expended ?? 0,
    spellLevel2Count: input.spellLevel2Count ?? 0,
    spellLevel2Expended: input.spellLevel2Expended ?? 0,
    spellLevel3Count: input.spellLevel3Count ?? 0,
    spellLevel3Expended: input.spellLevel3Expended ?? 0,
    pactSlotCount: input.pactSlotCount ?? 0,
    pactSlotExpended: input.pactSlotExpended ?? 0,
    passiveArmorClassProfileCount: input.passiveArmorClassProfileCount ?? 0,
    metamagicKnownOptions: input.metamagicKnownOptions ?? 0,
    selectedCantripCount: input.selectedCantripCount ?? 0,
    projectedCantripCount: input.projectedCantripCount ?? 0,
    selectedLeveledSpellCount: input.selectedLeveledSpellCount ?? 0,
    projectedLeveledSpellCount: input.projectedLeveledSpellCount ?? 0,
    mainWeaponGrip: input.mainWeaponGrip ?? "none",
    leftHandUse: input.leftHandUse ?? "free",
    rightHandUse: input.rightHandUse ?? "free",
    mainWeaponDamageDieSize: input.mainWeaponDamageDieSize ?? 0,
    replayIndex: input.replayIndex,
  };
}

function normalizeBattleInitProjectionQuintState(
  raw: unknown,
): BattleInitProjection {
  const state = recordField(quintStateRecord(raw), "qState");
  const facts = recordField(state, "facts");
  return {
    outcome: scenarioVariantField(state["outcome"]),
    accepted: booleanField(state["accepted"], "qState.accepted"),
    message: stringField(state["message"], "qState.message"),
    characterIdentity: stringField(
      facts["characterIdentity"],
      "facts.characterIdentity",
    ),
    currentHp: numberFromQuintInt(facts["currentHp"], "facts.currentHp"),
    maxHp: numberFromQuintInt(facts["maxHp"], "facts.maxHp"),
    temporaryHitPoints: numberFromQuintInt(
      facts["temporaryHitPoints"],
      "facts.temporaryHitPoints",
    ),
    armorClass: numberFromQuintInt(facts["armorClass"], "facts.armorClass"),
    poisoned: booleanField(facts["poisoned"], "facts.poisoned"),
    spellLevel1Count: numberFromQuintInt(
      facts["spellLevel1Count"],
      "facts.spellLevel1Count",
    ),
    spellLevel1Expended: numberFromQuintInt(
      facts["spellLevel1Expended"],
      "facts.spellLevel1Expended",
    ),
    spellLevel2Count: numberFromQuintInt(
      facts["spellLevel2Count"],
      "facts.spellLevel2Count",
    ),
    spellLevel2Expended: numberFromQuintInt(
      facts["spellLevel2Expended"],
      "facts.spellLevel2Expended",
    ),
    spellLevel3Count: numberFromQuintInt(
      facts["spellLevel3Count"],
      "facts.spellLevel3Count",
    ),
    spellLevel3Expended: numberFromQuintInt(
      facts["spellLevel3Expended"],
      "facts.spellLevel3Expended",
    ),
    pactSlotCount: numberFromQuintInt(
      facts["pactSlotCount"],
      "facts.pactSlotCount",
    ),
    pactSlotExpended: numberFromQuintInt(
      facts["pactSlotExpended"],
      "facts.pactSlotExpended",
    ),
    passiveArmorClassProfileCount: numberFromQuintInt(
      facts["passiveArmorClassProfileCount"],
      "facts.passiveArmorClassProfileCount",
    ),
    metamagicKnownOptions: numberFromQuintInt(
      facts["metamagicKnownOptions"],
      "facts.metamagicKnownOptions",
    ),
    selectedCantripCount: numberFromQuintInt(
      facts["selectedCantripCount"],
      "facts.selectedCantripCount",
    ),
    projectedCantripCount: numberFromQuintInt(
      facts["projectedCantripCount"],
      "facts.projectedCantripCount",
    ),
    selectedLeveledSpellCount: numberFromQuintInt(
      facts["selectedLeveledSpellCount"],
      "facts.selectedLeveledSpellCount",
    ),
    projectedLeveledSpellCount: numberFromQuintInt(
      facts["projectedLeveledSpellCount"],
      "facts.projectedLeveledSpellCount",
    ),
    mainWeaponGrip: literalField(
      facts["mainWeaponGrip"],
      "facts.mainWeaponGrip",
      [...WEAPON_GRIPS, "none"] as const,
    ),
    leftHandUse: literalField(
      facts["leftHandUse"],
      "facts.leftHandUse",
      HAND_USES,
    ),
    rightHandUse: literalField(
      facts["rightHandUse"],
      "facts.rightHandUse",
      HAND_USES,
    ),
    mainWeaponDamageDieSize: numberFromQuintInt(
      facts["mainWeaponDamageDieSize"],
      "facts.mainWeaponDamageDieSize",
    ),
    replayIndex: numberFromQuintInt(state["replayIndex"], "qState.replayIndex"),
  };
}

function compareBattleInitProjectionState(
  runtime: BattleInitProjection,
  quint: BattleInitProjection,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) throw new Error(error.message);
    throw error;
  }
  return true;
}

function scenarioVariantField(raw: unknown): BattleInitProjectionScenario {
  const tag = nullaryVariantTag(raw, "qState.outcome");
  const scenario = Object.entries(battleInitProjectionScenarioByVariant).find(
    ([variant]) => variant === tag,
  )?.[1];
  if (scenario !== undefined) return scenario;
  throw new Error(`Unknown battle-init projection outcome variant ${tag}.`);
}

function numberFromQuintInt(raw: unknown, field: string): number {
  if (typeof raw === "number") return raw;
  if (typeof raw === "bigint") return Number(raw);
  throw new Error(`Expected Quint integer field ${field}.`);
}

function booleanField(raw: unknown, field: string): boolean {
  if (typeof raw === "boolean") return raw;
  throw new Error(`Expected Quint boolean field ${field}.`);
}

function literalField<const Values extends readonly string[]>(
  raw: unknown,
  field: string,
  values: Values,
): Values[number] {
  const value = stringField(raw, field);
  const literal = values.find((candidate) => candidate === value);
  if (literal === undefined) {
    throw new Error(`Expected ${field} to be one of ${values.join(", ")}.`);
  }
  return literal;
}

function stringField(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  throw new Error(`Expected Quint string field ${field}.`);
}

function quintStateRecord(raw: unknown): Readonly<Record<string, unknown>> {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint battle-init projection state object.");
  }
  return Object.fromEntries(Object.entries(raw));
}

function recordField(
  raw: Readonly<Record<string, unknown>>,
  field: string,
): Readonly<Record<string, unknown>> {
  const value = raw[field];
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Expected Quint record field ${field}.`);
  }
  return Object.fromEntries(Object.entries(value));
}

function nullaryVariantTag(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  if (raw !== null && typeof raw === "object" && "tag" in raw) {
    const record = Object.fromEntries(Object.entries(raw));
    const tag = record["tag"];
    if (typeof tag !== "string") {
      throw new Error(`Expected string tag for Quint variant field ${field}.`);
    }
    return tag;
  }
  throw new Error(`Expected Quint variant field ${field}.`);
}
