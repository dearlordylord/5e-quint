// UNIT-IDENTITY-EVIDENCE: selected-identity-replay armor-class-base-formula barbarian_unarmored_defense monk_unarmored_defense
// UNIT-IDENTITY-REPLAY: armor-class-base-formula barbarian_unarmored_defense doSelectBarbarianUnarmoredDefense doSelectBarbarianUnarmoredDefenseWithShield
// UNIT-IDENTITY-REPLAY: armor-class-base-formula monk_unarmored_defense doSelectMonkUnarmoredDefense
// KERNEL-COVERAGE: parity-witness SHEET.ARMOR_CLASS.BASE_FORMULA_CHOICE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.armor-class-base-formula
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";

import {
  abilityScoreAssignment,
  characterBuildCatalogEquipmentItem,
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  classUnitId,
  copperPieceAmount,
  type CharacterBuildProjection,
} from "@dnd/character-creation-runtime";
import {
  currentArmorClass,
  type ArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { Ability } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import { characterSheetArmorClassState } from "./index.ts";

const BARBARIAN_UNARMORED_DEFENSE_UNIT_ID = "barbarian_unarmored_defense";
const MONK_UNARMORED_DEFENSE_UNIT_ID = "monk_unarmored_defense";
type ArmorFormulaUnitId =
  | "armor_leather"
  | "armor_chain_shirt"
  | "armor_chain_mail";

const armorClassBaseSelectedIdentityActions = {
  doSelectBarbarianUnarmoredDefense: () =>
    selectedBarbarianUnarmoredDefenseProjection({
      shield: false,
    }),
  doSelectBarbarianUnarmoredDefenseWithShield: () =>
    selectedBarbarianUnarmoredDefenseProjection({
      shield: true,
    }),
  doSelectMonkUnarmoredDefense: selectedMonkUnarmoredDefenseProjection,
  doProjectLightArmor: () =>
    armorFormulaProjectionForBuild({
      armor: "armor_leather",
      shield: false,
    }),
  doProjectMediumArmorDexCap: () =>
    armorFormulaProjectionForBuild({
      armor: "armor_chain_shirt",
      shield: false,
      dexterityScore: 16,
    }),
  doProjectHeavyArmorWithShield: () =>
    armorFormulaProjectionForBuild({
      armor: "armor_chain_mail",
      shield: true,
    }),
};
type ArmorClassBaseSelectedIdentityAction =
  keyof typeof armorClassBaseSelectedIdentityActions;

type ArmorClassBaseSelectedIdentityProjection = {
  readonly outcome: "init" | "selected";
  readonly base: {
    readonly source: string;
    readonly sourceUnitId?: string;
    readonly category?: string;
    readonly formula?: string;
    readonly baseArmorClass: number;
    readonly abilityModifiers: { readonly [ability in Ability]?: true };
  };
  readonly shieldBonus: number;
  readonly armorClass: number;
};
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly ArmorClassBaseSelectedIdentityAction[];
  readonly expected: ArmorClassBaseSelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "armor-class-base-formula";
  readonly unitId: "barbarian_unarmored_defense" | "monk_unarmored_defense";
  readonly actions: readonly ArmorClassBaseSelectedIdentityAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};
type ArmorFormulaReplaySequence = {
  readonly name: string;
  readonly actions: readonly ArmorClassBaseSelectedIdentityAction[];
  readonly expected: ArmorClassBaseSelectedIdentityProjection;
};
type ArmorFormulaReplay = {
  readonly taskId: "armor-class-base-formula";
  readonly unitId: ArmorFormulaUnitId;
  readonly actions: readonly ArmorClassBaseSelectedIdentityAction[];
  readonly sequences: readonly ArmorFormulaReplaySequence[];
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Sheet Armor Class base selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const selectedUnitIdentityReplays = [
  {
    taskId: "armor-class-base-formula",
    unitId: "barbarian_unarmored_defense",
    actions: [
      "doSelectBarbarianUnarmoredDefense",
      "doSelectBarbarianUnarmoredDefenseWithShield",
    ],
    sequences: [
      {
        name: "selected-barbarian-unarmored-defense-base-formula",
        actions: ["doSelectBarbarianUnarmoredDefense"],
        expected: {
          outcome: "selected",
          base: {
            source: "unarmored_defense",
            sourceUnitId: "barbarian_unarmored_defense",
            baseArmorClass: 10,
            abilityModifiers: { dex: true, con: true },
          },
          shieldBonus: 0,
          armorClass: 13,
        },
      },
      {
        name: "selected-barbarian-unarmored-defense-with-shield-bonus",
        actions: ["doSelectBarbarianUnarmoredDefenseWithShield"],
        expected: {
          outcome: "selected",
          base: {
            source: "unarmored_defense",
            sourceUnitId: "barbarian_unarmored_defense",
            baseArmorClass: 10,
            abilityModifiers: { dex: true, con: true },
          },
          shieldBonus: 2,
          armorClass: 15,
        },
      },
    ],
  },
  {
    taskId: "armor-class-base-formula",
    unitId: "monk_unarmored_defense",
    actions: ["doSelectMonkUnarmoredDefense"],
    sequences: [
      {
        name: "selected-monk-unarmored-defense-base-formula",
        actions: ["doSelectMonkUnarmoredDefense"],
        expected: {
          outcome: "selected",
          base: {
            source: "unarmored_defense",
            sourceUnitId: "monk_unarmored_defense",
            baseArmorClass: 10,
            abilityModifiers: { dex: true, wis: true },
          },
          shieldBonus: 0,
          armorClass: 15,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

const armorFormulaReplays = [
  {
    taskId: "armor-class-base-formula",
    unitId: "armor_leather",
    actions: ["doProjectLightArmor"],
    sequences: [
      {
        name: "before-armor-is-worn",
        actions: [],
        expected: {
          outcome: "init",
          base: {
            source: "default_unarmored",
            baseArmorClass: 10,
            abilityModifiers: { dex: true },
          },
          shieldBonus: 0,
          armorClass: 12,
        },
      },
      {
        name: "light-armor-adds-full-dexterity-modifier",
        actions: ["doProjectLightArmor"],
        expected: {
          outcome: "selected",
          base: {
            source: "armor",
            sourceUnitId: "armor_leather",
            category: "light",
            formula: "light_dex",
            baseArmorClass: 11,
            abilityModifiers: { dex: true },
          },
          shieldBonus: 0,
          armorClass: 13,
        },
      },
    ],
  },
  {
    taskId: "armor-class-base-formula",
    unitId: "armor_chain_shirt",
    actions: ["doProjectMediumArmorDexCap"],
    sequences: [
      {
        name: "medium-armor-caps-dexterity-modifier-at-two",
        actions: ["doProjectMediumArmorDexCap"],
        expected: {
          outcome: "selected",
          base: {
            source: "armor",
            sourceUnitId: "armor_chain_shirt",
            category: "medium",
            formula: "medium_dex_max_2",
            baseArmorClass: 13,
            abilityModifiers: { dex: true },
          },
          shieldBonus: 0,
          armorClass: 15,
        },
      },
    ],
  },
  {
    taskId: "armor-class-base-formula",
    unitId: "armor_chain_mail",
    actions: ["doProjectHeavyArmorWithShield"],
    sequences: [
      {
        name: "heavy-armor-uses-fixed-ac-and-trained-shield-bonus",
        actions: ["doProjectHeavyArmorWithShield"],
        expected: {
          outcome: "selected",
          base: {
            source: "armor",
            sourceUnitId: "armor_chain_mail",
            category: "heavy",
            formula: "heavy_fixed",
            baseArmorClass: 16,
            abilityModifiers: {},
          },
          shieldBonus: 2,
          armorClass: 18,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<ArmorFormulaReplay>;

describe("Character Sheet Armor Class base selected identity replay", () => {
  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions = new Set<ArmorClassBaseSelectedIdentityAction>();

      for (const sequence of replay.sequences) {
        let runtime = unarmoredFighterProjection();

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime = armorClassBaseSelectedIdentityActions[actionName]();
        }

        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });

  it("replays SRD armor base formulas deterministically", () => {
    for (const replay of armorFormulaReplays) {
      const replayedActions = new Set<ArmorClassBaseSelectedIdentityAction>();

      for (const sequence of replay.sequences) {
        let runtime = unarmoredFighterProjection();

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime = armorClassBaseSelectedIdentityActions[actionName]();
        }

        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});

function selectedBarbarianUnarmoredDefenseProjection(input: {
  readonly shield: boolean;
}): ArmorClassBaseSelectedIdentityProjection {
  return unarmoredDefenseProjection(
    BARBARIAN_UNARMORED_DEFENSE_UNIT_ID,
    input.shield,
  );
}

function selectedMonkUnarmoredDefenseProjection(): ArmorClassBaseSelectedIdentityProjection {
  return unarmoredDefenseProjection(MONK_UNARMORED_DEFENSE_UNIT_ID, false);
}

function unarmoredDefenseProjection(
  unitId: string,
  shield: boolean,
): ArmorClassBaseSelectedIdentityProjection {
  return armorClassProjection(
    "selected",
    requireSuccess(
      characterSheetArmorClassState({
        build: armorClassBuild({
          startingClass: "class_barbarian",
          advancements: ["class_monk"],
          shield,
        }),
        unitLibrary,
        baseChoice: { kind: "class_feature", unitId: authoredUnitId(unitId) },
      }),
    ),
  );
}

function unarmoredFighterProjection(): ArmorClassBaseSelectedIdentityProjection {
  return armorClassProjection(
    "init",
    requireSuccess(
      characterSheetArmorClassState({
        build: armorClassBuild({
          startingClass: "class_fighter",
          shield: false,
        }),
        unitLibrary,
      }),
    ),
  );
}

function armorFormulaProjectionForBuild(input: {
  readonly armor: ArmorFormulaUnitId;
  readonly shield: boolean;
  readonly dexterityScore?: number;
}): ArmorClassBaseSelectedIdentityProjection {
  const build = armorClassBuild({
    startingClass: "class_fighter",
    armor: input.armor,
    shield: input.shield,
    ...(input.dexterityScore === undefined
      ? {}
      : { dexterityScore: input.dexterityScore }),
  });
  const projection = armorClassProjection(
    "selected",
    requireSuccess(characterSheetArmorClassState({ build, unitLibrary })),
  );
  // The Armor Class state names no armor Unit; the loadout does.
  return {
    ...projection,
    base: { ...projection.base, sourceUnitId: input.armor },
  };
}

function armorClassBuild(input: {
  readonly startingClass: string;
  readonly advancements?: readonly string[];
  readonly armor?: ArmorFormulaUnitId;
  readonly shield: boolean;
  readonly dexterityScore?: number;
}): CharacterBuildProjection {
  const armorItemId =
    input.armor === undefined
      ? undefined
      : characterEquipmentItemId({
          slot: "armor",
          unitId: requireSuccess(
            characterEquipmentItemUnitId(authoredUnitId(input.armor)),
          ),
        });
  const shieldItemId =
    input.shield === true
      ? characterEquipmentItemId({
          slot: "shield",
          unitId: requireSuccess(
            characterEquipmentItemUnitId(authoredUnitId("equipment_shield")),
          ),
        })
      : undefined;
  return {
    progression: {
      startingClass: classUnitId(authoredUnitId(input.startingClass)),
      advancements: (input.advancements ?? []).map((classId) => ({
        classUnitId: classUnitId(authoredUnitId(classId)),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        constitutionModifierAtGain: 1,
      })),
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: requireSuccess(
      abilityScoreAssignment({
        str: 13,
        dex: input.dexterityScore ?? 14,
        con: 13,
        int: 8,
        wis: 16,
        cha: 10,
      }),
    ),
    proficiencyChoices: [],
    features: [],
    magicInitiateSpellAccesses: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [
        ...(armorItemId === undefined || input.armor === undefined
          ? []
          : [
              characterBuildCatalogEquipmentItem({
                itemId: armorItemId,
              }),
            ]),
        ...(shieldItemId === undefined
          ? []
          : [
              characterBuildCatalogEquipmentItem({
                itemId: shieldItemId,
              }),
            ]),
      ],
      loadout: {
        ...(armorItemId === undefined ? {} : { armor: armorItemId }),
        ...(shieldItemId === undefined ? {} : { shield: shieldItemId }),
      },
    },
  };
}

function armorClassProjection(
  outcome: ArmorClassBaseSelectedIdentityProjection["outcome"],
  state: ArmorClassState,
): ArmorClassBaseSelectedIdentityProjection {
  return {
    outcome,
    base: armorClassBaseProjection(state.base),
    shieldBonus: projectedShieldBonus(state),
    armorClass: Number(currentArmorClass(state)),
  };
}

function armorClassBaseProjection(
  base: ArmorClassState["base"],
): ArmorClassBaseSelectedIdentityProjection["base"] {
  if (base.kind === "ability_sum") {
    return {
      source: base.source,
      ...("sourceUnitId" in base ? { sourceUnitId: base.sourceUnitId } : {}),
      baseArmorClass: Number(base.base),
      abilityModifiers: Object.fromEntries(
        base.abilityModifiers.map((ability) => [ability, true as const]),
      ),
    };
  }
  if (base.kind !== "armor") {
    throw new Error(
      `Expected a character's Armor Class base, got ${base.kind}.`,
    );
  }
  return {
    source: "armor",
    category: base.category,
    formula: base.formula.kind,
    baseArmorClass: Number(
      base.formula.kind === "heavy_fixed" ? base.formula.ac : base.formula.base,
    ),
    abilityModifiers: base.formula.kind === "heavy_fixed" ? {} : { dex: true },
  };
}

function projectedShieldBonus(state: ArmorClassState): number {
  return state.bonuses
    .filter((bonus) => bonus.kind === "shield")
    .reduce((total, bonus) => total + Number(bonus.bonus), 0);
}

function requireSuccess<T, E>(result: Result.Result<T, E>): T {
  if (Result.isSuccess(result)) return result.success;
  const failure = result.failure;
  if (
    failure !== null &&
    typeof failure === "object" &&
    "message" in failure &&
    typeof failure.message === "string"
  ) {
    throw new Error(failure.message);
  }
  throw new Error(JSON.stringify(failure));
}
