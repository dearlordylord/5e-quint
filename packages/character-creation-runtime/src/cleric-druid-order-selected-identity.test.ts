// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1D2-CLERIC-DRUID-ORDER cleric_divine_order druid_primal_order
// UNIT-IDENTITY-REPLAY: L1D2-CLERIC-DRUID-ORDER cleric_divine_order doSelectClericProtectorOrder doSelectClericThaumaturgeOrder
// UNIT-IDENTITY-REPLAY: L1D2-CLERIC-DRUID-ORDER druid_primal_order doSelectDruidMagicianOrder doSelectDruidWardenOrder
// KERNEL-COVERAGE: parity-witness CREATION.CLASS_FEATURE_OPTION.PROJECTION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.class-feature-option-projection
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import {
  abilityScoreAssignment,
  characterBuildArmorTraining,
  characterBuildProficiencies,
  characterBuildUnitRefs,
  characterDraftId,
  choiceCardinalityBounds,
  classUnitId,
  computeTotalLevel,
  createCharacterDraft,
  creationChoiceOptionId,
  discoverCreationHoles,
  fillCreationHoles,
  finalizeCharacterDraft,
  unitChoiceKey,
  unitChoiceSourceKey,
  unitChoiceSourceUnitId,
  type CharacterBuild,
  type CharacterBuildFeature,
  type CharacterDraft,
  type CharacterProgression,
  type CreationBatchFillResult,
  type CreationChoiceOptionId,
  type CreationFill,
  type CreationHole,
  type UnitChoiceKey,
} from "./index.ts";
import { progressionClassPath } from "./character-progression-types.ts";
import { progressionFill } from "./supported-progression-fill.test-support.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  DIVINE_ORDER_CHOICE_KEY,
  PRIMAL_ORDER_CHOICE_KEY,
} from "./phase1-manifest.ts";
import { supportedHoleOptionIds } from "./support-gates.ts";
import { soldierBackgroundFixtureOptionIds } from "./background-fixture.test-support.ts";

const CLERIC_CLASS_UNIT_ID = "class_cleric";
const DRUID_CLASS_UNIT_ID = "class_druid";
const CLERIC_DIVINE_ORDER_UNIT_ID = "cleric_divine_order";
const DRUID_PRIMAL_ORDER_UNIT_ID = "druid_primal_order";
const PROTECTOR_OPTION_ID = "protector";
const THAUMATURGE_OPTION_ID = "thaumaturge";
const MAGICIAN_OPTION_ID = "magician";
const WARDEN_OPTION_ID = "warden";
const LIGHT_CANTRIP_UNIT_ID = "light";
const GUIDANCE_CANTRIP_UNIT_ID = "guidance";

type OrderAbilityCheckBonusKind =
  | "none"
  | "int_arcana_religion_wis_min1"
  | "int_arcana_nature_wis_min1";

type ChoiceCreationHole = Extract<CreationHole, { readonly kind: "choice" }>;
type AbilityCheckBonusFeature = Extract<
  CharacterBuildFeature,
  { readonly kind: "abilityCheckBonus" }
>;
type OrderAction = keyof typeof clericDruidOrderSelectedIdentityActions;
type ClericOrderProjectionInput = {
  readonly draftId: string;
  readonly classUnitId: typeof CLERIC_CLASS_UNIT_ID;
  readonly orderUnitId: typeof CLERIC_DIVINE_ORDER_UNIT_ID;
  readonly orderChoiceKey: typeof DIVINE_ORDER_CHOICE_KEY;
  readonly selectedOrderOptionId:
    | typeof PROTECTOR_OPTION_ID
    | typeof THAUMATURGE_OPTION_ID;
  readonly extraCantripUnitId: typeof LIGHT_CANTRIP_UNIT_ID | "none";
  readonly outcome: "clericProtector" | "clericThaumaturge";
};
type DruidOrderProjectionInput = {
  readonly draftId: string;
  readonly classUnitId: typeof DRUID_CLASS_UNIT_ID;
  readonly orderUnitId: typeof DRUID_PRIMAL_ORDER_UNIT_ID;
  readonly orderChoiceKey: typeof PRIMAL_ORDER_CHOICE_KEY;
  readonly selectedOrderOptionId:
    | typeof MAGICIAN_OPTION_ID
    | typeof WARDEN_OPTION_ID;
  readonly extraCantripUnitId: typeof GUIDANCE_CANTRIP_UNIT_ID | "none";
  readonly outcome: "druidMagician" | "druidWarden";
};
type OrderProjectionInput =
  | ClericOrderProjectionInput
  | DruidOrderProjectionInput;
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly OrderAction[];
  readonly expected: ClericDruidOrderSelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "L1D2-CLERIC-DRUID-ORDER";
  readonly unitId:
    | typeof CLERIC_DIVINE_ORDER_UNIT_ID
    | typeof DRUID_PRIMAL_ORDER_UNIT_ID;
  readonly actions: readonly OrderAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const clericDruidOrderSelectedIdentityActions = {
  doSelectClericProtectorOrder: clericProtectorProjection,
  doSelectClericThaumaturgeOrder: clericThaumaturgeProjection,
  doSelectDruidMagicianOrder: druidMagicianProjection,
  doSelectDruidWardenOrder: druidWardenProjection,
};

type ClericDruidOrderSelectedIdentityProjection = {
  readonly outcome: string;
  readonly selectedOrderUnitId: string;
  readonly selectedOrderOptionId: string;
  readonly extraCantripUnitId: string;
  readonly selectedOrderOptionCount: number;
  readonly selectedSuborderClassChoiceFeatureCount: number;
  readonly orderUnitRefPresent: boolean;
  readonly totalLevel: number;
  readonly extraCantripUnitRefPresent: boolean;
  readonly martialWeaponProficiencyPresent: boolean;
  readonly heavyArmorTrainingPresent: boolean;
  readonly mediumArmorTrainingPresent: boolean;
  readonly abilityCheckBonusKind: string;
  readonly abilityCheckBonusFeatureCount: number;
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Creation Cleric and Druid Order selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const selectedUnitIdentityReplays = [
  {
    taskId: "L1D2-CLERIC-DRUID-ORDER",
    unitId: "cleric_divine_order",
    actions: ["doSelectClericProtectorOrder", "doSelectClericThaumaturgeOrder"],
    sequences: [
      {
        name: "cleric-one-finalizes-protector-divine-order",
        actions: ["doSelectClericProtectorOrder"],
        expected: {
          outcome: "clericProtector",
          selectedOrderUnitId: "cleric_divine_order",
          selectedOrderOptionId: "protector",
          extraCantripUnitId: "none",
          selectedOrderOptionCount: 1,
          selectedSuborderClassChoiceFeatureCount: 0,
          orderUnitRefPresent: true,
          totalLevel: 1,
          extraCantripUnitRefPresent: false,
          martialWeaponProficiencyPresent: true,
          heavyArmorTrainingPresent: true,
          mediumArmorTrainingPresent: true,
          abilityCheckBonusKind: "none",
          abilityCheckBonusFeatureCount: 0,
        },
      },
      {
        name: "cleric-one-finalizes-thaumaturge-divine-order",
        actions: ["doSelectClericThaumaturgeOrder"],
        expected: {
          outcome: "clericThaumaturge",
          selectedOrderUnitId: "cleric_divine_order",
          selectedOrderOptionId: "thaumaturge",
          extraCantripUnitId: "light",
          selectedOrderOptionCount: 1,
          selectedSuborderClassChoiceFeatureCount: 0,
          orderUnitRefPresent: true,
          totalLevel: 1,
          extraCantripUnitRefPresent: true,
          martialWeaponProficiencyPresent: false,
          heavyArmorTrainingPresent: false,
          mediumArmorTrainingPresent: true,
          abilityCheckBonusKind: "int_arcana_religion_wis_min1",
          abilityCheckBonusFeatureCount: 1,
        },
      },
    ],
  },
  {
    taskId: "L1D2-CLERIC-DRUID-ORDER",
    unitId: "druid_primal_order",
    actions: ["doSelectDruidMagicianOrder", "doSelectDruidWardenOrder"],
    sequences: [
      {
        name: "druid-one-finalizes-magician-primal-order",
        actions: ["doSelectDruidMagicianOrder"],
        expected: {
          outcome: "druidMagician",
          selectedOrderUnitId: "druid_primal_order",
          selectedOrderOptionId: "magician",
          extraCantripUnitId: "guidance",
          selectedOrderOptionCount: 1,
          selectedSuborderClassChoiceFeatureCount: 0,
          orderUnitRefPresent: true,
          totalLevel: 1,
          extraCantripUnitRefPresent: true,
          martialWeaponProficiencyPresent: false,
          heavyArmorTrainingPresent: false,
          mediumArmorTrainingPresent: false,
          abilityCheckBonusKind: "int_arcana_nature_wis_min1",
          abilityCheckBonusFeatureCount: 1,
        },
      },
      {
        name: "druid-one-finalizes-warden-primal-order",
        actions: ["doSelectDruidWardenOrder"],
        expected: {
          outcome: "druidWarden",
          selectedOrderUnitId: "druid_primal_order",
          selectedOrderOptionId: "warden",
          extraCantripUnitId: "none",
          selectedOrderOptionCount: 1,
          selectedSuborderClassChoiceFeatureCount: 0,
          orderUnitRefPresent: true,
          totalLevel: 1,
          extraCantripUnitRefPresent: false,
          martialWeaponProficiencyPresent: true,
          heavyArmorTrainingPresent: false,
          mediumArmorTrainingPresent: true,
          abilityCheckBonusKind: "none",
          abilityCheckBonusFeatureCount: 0,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Creation Cleric and Druid Order selected identity replay", () => {
  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions = new Set<OrderAction>();

      for (const sequence of replay.sequences) {
        let runtime: ClericDruidOrderSelectedIdentityProjection | undefined;

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime = clericDruidOrderSelectedIdentityActions[actionName]();
        }

        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});

function clericProtectorProjection(): ClericDruidOrderSelectedIdentityProjection {
  return orderProjection({
    draftId: "cleric-divine-order-selected-identity-protector",
    classUnitId: CLERIC_CLASS_UNIT_ID,
    orderUnitId: CLERIC_DIVINE_ORDER_UNIT_ID,
    orderChoiceKey: DIVINE_ORDER_CHOICE_KEY,
    selectedOrderOptionId: PROTECTOR_OPTION_ID,
    extraCantripUnitId: "none",
    outcome: "clericProtector",
  });
}

function clericThaumaturgeProjection(): ClericDruidOrderSelectedIdentityProjection {
  return orderProjection({
    draftId: "cleric-divine-order-selected-identity-thaumaturge",
    classUnitId: CLERIC_CLASS_UNIT_ID,
    orderUnitId: CLERIC_DIVINE_ORDER_UNIT_ID,
    orderChoiceKey: DIVINE_ORDER_CHOICE_KEY,
    selectedOrderOptionId: THAUMATURGE_OPTION_ID,
    extraCantripUnitId: LIGHT_CANTRIP_UNIT_ID,
    outcome: "clericThaumaturge",
  });
}

function druidMagicianProjection(): ClericDruidOrderSelectedIdentityProjection {
  return orderProjection({
    draftId: "druid-primal-order-selected-identity-magician",
    classUnitId: DRUID_CLASS_UNIT_ID,
    orderUnitId: DRUID_PRIMAL_ORDER_UNIT_ID,
    orderChoiceKey: PRIMAL_ORDER_CHOICE_KEY,
    selectedOrderOptionId: MAGICIAN_OPTION_ID,
    extraCantripUnitId: GUIDANCE_CANTRIP_UNIT_ID,
    outcome: "druidMagician",
  });
}

function druidWardenProjection(): ClericDruidOrderSelectedIdentityProjection {
  return orderProjection({
    draftId: "druid-primal-order-selected-identity-warden",
    classUnitId: DRUID_CLASS_UNIT_ID,
    orderUnitId: DRUID_PRIMAL_ORDER_UNIT_ID,
    orderChoiceKey: PRIMAL_ORDER_CHOICE_KEY,
    selectedOrderOptionId: WARDEN_OPTION_ID,
    extraCantripUnitId: "none",
    outcome: "druidWarden",
  });
}

function orderProjection(
  input: OrderProjectionInput,
): ClericDruidOrderSelectedIdentityProjection {
  const { draft, build } = finalizedOrderState(input);
  const selectedOrderOptionIds = selectedChoiceOptionIds(
    draft,
    input.orderUnitId,
    input.orderChoiceKey,
  );
  const extraCantripIds = selectedChoiceOptionIds(
    draft,
    input.orderUnitId,
    CLASS_CANTRIP_CHOICE_KEY,
  );
  const unitRefIds = characterBuildUnitRefs(build, unitLibrary).map(
    (ref) => ref.unitId,
  );
  const proficiencies = expectRight(
    characterBuildProficiencies(build, unitLibrary),
  );
  const armorTraining = expectRight(
    characterBuildArmorTraining(build, unitLibrary),
  );
  const abilityCheckBonusFacts = orderAbilityCheckBonusFacts(
    build.features,
    input.orderUnitId,
  );

  return {
    outcome: input.outcome,
    selectedOrderUnitId: input.orderUnitId,
    selectedOrderOptionId: selectedOrderOptionIds.join(","),
    extraCantripUnitId: extraCantripIds.join(",") || "none",
    selectedOrderOptionCount: selectedOrderOptionIds.length,
    selectedSuborderClassChoiceFeatureCount: build.features.filter(
      (feature) =>
        feature.kind === "selectedClassChoice" &&
        feature.selectedFromUnitId === input.orderUnitId,
    ).length,
    orderUnitRefPresent: unitRefIds.includes(authoredUnitId(input.orderUnitId)),
    extraCantripUnitRefPresent: extraCantripIds.some((cantripId) =>
      unitRefIds.includes(authoredUnitId(cantripId)),
    ),
    martialWeaponProficiencyPresent: proficiencies.weapon.includes("martial"),
    heavyArmorTrainingPresent: armorTraining.includes("heavy"),
    mediumArmorTrainingPresent: armorTraining.includes("medium"),
    abilityCheckBonusKind: abilityCheckBonusFacts.kind,
    abilityCheckBonusFeatureCount: abilityCheckBonusFacts.count,
    totalLevel: computeTotalLevel(build.progression),
  };
}

function finalizedOrderState(input: OrderProjectionInput): {
  readonly draft: CharacterDraft;
  readonly build: CharacterBuild;
} {
  const draft = completeOrderDraft(input);
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") {
    throw new Error(
      `Expected ${input.orderUnitId} selected identity draft to finalize, received ${JSON.stringify(finalized)}.`,
    );
  }

  return { draft, build: finalized.build };
}

function completeOrderDraft(input: OrderProjectionInput): CharacterDraft {
  let draft = createCharacterDraft({
    draftId: characterDraftId(input.draftId),
  });
  const progression = levelOneProgression(input.classUnitId);
  const optionSelectionPolicy = orderOptionSelectionPolicy(input);
  draft = acceptedBatch(
    fillCreationHoles({
      draft,
      unitLibrary,
      expectedRevision: draft.revision,
      fills: discoverCreationHoles({ draft, unitLibrary }).map((hole) =>
        supportProfileFillForHole(hole, optionSelectionPolicy, progression),
      ),
    }),
  ).draft;

  for (let pass = 0; pass < 8; pass += 1) {
    const holes = discoverCreationHoles({ draft, unitLibrary });
    if (holes.length === 0) {
      return draft;
    }

    draft = acceptedBatch(
      fillCreationHoles({
        draft,
        unitLibrary,
        expectedRevision: draft.revision,
        fills: holes.map((hole) =>
          supportProfileFillForHole(hole, optionSelectionPolicy, progression),
        ),
      }),
    ).draft;
  }

  throw new Error(
    `Order selected identity fixture still has holes after iterative fills: ${JSON.stringify(
      discoverCreationHoles({ draft, unitLibrary }),
    )}`,
  );
}

type PreferredOrderOptionIdsBySource = Readonly<
  Record<string, readonly CreationChoiceOptionId[]>
>;
type OrderOptionSelectionPolicy = {
  readonly preferredOptionIdsBySource: PreferredOrderOptionIdsBySource;
  readonly excludedOptionIdsBySource: PreferredOrderOptionIdsBySource;
};

function orderOptionSelectionPolicy(
  input: OrderProjectionInput,
): OrderOptionSelectionPolicy {
  const extraCantripOptionIds =
    input.extraCantripUnitId === "none"
      ? []
      : [creationChoiceOptionId(input.extraCantripUnitId)];
  return {
    preferredOptionIdsBySource: {
      [orderChoiceSourceKey(input.orderUnitId, input.orderChoiceKey)]: [
        creationChoiceOptionId(input.selectedOrderOptionId),
      ],
      ...(extraCantripOptionIds.length === 0
        ? {}
        : {
            [orderChoiceSourceKey(input.orderUnitId, CLASS_CANTRIP_CHOICE_KEY)]:
              extraCantripOptionIds,
          }),
    },
    excludedOptionIdsBySource:
      extraCantripOptionIds.length === 0
        ? {}
        : {
            [orderChoiceSourceKey(input.classUnitId, CLASS_CANTRIP_CHOICE_KEY)]:
              extraCantripOptionIds,
          },
  };
}

function supportProfileFillForHole(
  hole: CreationHole,
  optionSelectionPolicy: OrderOptionSelectionPolicy,
  progression: CharacterProgression,
): CreationFill {
  if (hole.kind === "progression") {
    return progressionFill(progressionClassPath(progression));
  }
  if (hole.kind === "abilityScores") {
    const scores = abilityScoreAssignment({
      str: 15,
      dex: 14,
      con: 13,
      int: 8,
      wis: 10,
      cha: 12,
    });
    if (Result.isFailure(scores)) {
      throw new Error(
        "Order selected identity Standard Array fixture must parse.",
      );
    }

    return {
      kind: "abilityScores",
      holeId: hole.holeId,
      method: "standardArray",
      value: scores.success,
    };
  }
  const supportedOptionIds = supportedHoleOptionIds(hole);
  if (supportedOptionIds === undefined) {
    throw new Error(
      `No support-profile options for Order selected identity hole ${hole.holeId}.`,
    );
  }
  const supportedOptionIdSet = new Set(supportedOptionIds);
  const holeOptionIdSet = new Set(
    hole.options.map((option) => option.optionId),
  );
  const sourceKey =
    hole.source.tag === "unitChoice"
      ? unitChoiceSourceKey(hole.source)
      : undefined;
  const excludedOptionIds = new Set(
    sourceKey === undefined
      ? []
      : (optionSelectionPolicy.excludedOptionIdsBySource[sourceKey] ?? []),
  );
  const preferredOptionIds =
    hole.source.tag === "draft" && hole.source.path === "draft.background"
      ? [creationChoiceOptionId("background_soldier")]
      : hole.source.tag === "draft" && hole.source.path === "draft.species"
        ? [creationChoiceOptionId("species_orc")]
        : hole.source.tag === "unitChoice"
          ? (optionSelectionPolicy.preferredOptionIdsBySource[
              unitChoiceSourceKey(hole.source)
            ] ?? soldierBackgroundFixtureOptionIds(hole.source))
          : undefined;
  const defaultOptionIds = hole.options
    .map((option) => option.optionId)
    .filter((optionId) => !excludedOptionIds.has(optionId));
  if (
    hole.source.tag === "unitChoice" &&
    hole.source.choiceKey === "equipment_purchase"
  ) {
    return {
      kind: "choice",
      holeId: hole.holeId,
      optionIds: [creationChoiceOptionId("weapon_quarterstaff")],
    };
  }
  const selectedOptionIds = (preferredOptionIds ?? defaultOptionIds)
    .filter((optionId) => holeOptionIdSet.has(optionId))
    .filter((optionId) => supportedOptionIdSet.has(optionId))
    .slice(0, choiceCardinalityBounds(hole.cardinality).max);
  if (
    selectedOptionIds.length < choiceCardinalityBounds(hole.cardinality).max
  ) {
    throw new Error(
      `Not enough support-profile options for Order selected identity hole ${hole.holeId}.`,
    );
  }

  return choiceFill(hole, selectedOptionIds);
}

function orderAbilityCheckBonusFacts(
  features: readonly CharacterBuildFeature[],
  orderUnitId:
    | typeof CLERIC_DIVINE_ORDER_UNIT_ID
    | typeof DRUID_PRIMAL_ORDER_UNIT_ID,
): { readonly kind: OrderAbilityCheckBonusKind; readonly count: number } {
  const matchingFeatures = features.filter(
    (feature): feature is AbilityCheckBonusFeature =>
      feature.kind === "abilityCheckBonus" &&
      feature.selectedFromUnitId === orderUnitId,
  );
  const feature = matchingFeatures[0];
  if (feature === undefined) {
    return { kind: "none", count: 0 };
  }
  if (matchingFeatures.length !== 1) {
    throw new Error(
      `Expected at most one ${orderUnitId} ability-check bonus feature, received ${matchingFeatures.length}.`,
    );
  }
  if (
    feature.ability === "int" &&
    feature.bonus.kind === "abilityModifier" &&
    feature.bonus.ability === "wis" &&
    feature.bonus.minimum === 1 &&
    feature.skills.length === 2 &&
    feature.skills[0] === "arcana" &&
    feature.skills[1] === "religion"
  ) {
    return { kind: "int_arcana_religion_wis_min1", count: 1 };
  }
  if (
    feature.ability === "int" &&
    feature.bonus.kind === "abilityModifier" &&
    feature.bonus.ability === "wis" &&
    feature.bonus.minimum === 1 &&
    feature.skills.length === 2 &&
    feature.skills[0] === "arcana" &&
    feature.skills[1] === "nature"
  ) {
    return { kind: "int_arcana_nature_wis_min1", count: 1 };
  }

  throw new Error(
    `Unexpected ${orderUnitId} ability-check bonus feature ${JSON.stringify(feature)}.`,
  );
}

function levelOneProgression(
  classId: typeof CLERIC_CLASS_UNIT_ID | typeof DRUID_CLASS_UNIT_ID,
): CharacterProgression {
  return {
    startingClass: classUnitId(authoredUnitId(classId)),
    advancements: [],
  };
}

function selectedChoiceOptionIds(
  draft: CharacterDraft,
  unitId: string,
  choiceKey: string,
): readonly CreationChoiceOptionId[] {
  return draft.selections.choices.flatMap((selection) =>
    selection.kind === "unitChoice" &&
    selection.source.unitId === unitId &&
    selection.source.choiceKey === choiceKey
      ? selection.options.map((option) => option.optionId)
      : [],
  );
}

function orderChoiceSourceKey(
  unitId: string,
  choiceKey: UnitChoiceKey,
): string {
  return unitChoiceSourceKey({
    tag: "unitChoice",
    unitId: expectRight(unitChoiceSourceUnitId(authoredUnitId(unitId))),
    choiceKey: expectRight(unitChoiceKey(choiceKey)),
  });
}

function choiceFill(
  hole: ChoiceCreationHole,
  optionIds: readonly CreationChoiceOptionId[],
): CreationFill {
  return {
    kind: "choice",
    holeId: hole.holeId,
    optionIds,
  };
}

function acceptedBatch(
  result: CreationBatchFillResult,
): Extract<CreationBatchFillResult, { readonly tag: "accepted" }> {
  if (result.tag !== "accepted") {
    throw new Error(
      `Expected Order selected identity fill batch to be accepted, received ${JSON.stringify(result.issues)}.`,
    );
  }

  return result;
}

function expectRight<T, E>(result: Result.Result<T, E>): T {
  if (Result.isFailure(result)) {
    throw new Error(
      `Expected Result.succeed, received ${JSON.stringify(result.failure)}.`,
    );
  }

  return result.success;
}
