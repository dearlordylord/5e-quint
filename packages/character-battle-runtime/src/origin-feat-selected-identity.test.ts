// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B7-FEAT-IDENTITY-BATCH alert
// UNIT-IDENTITY-REPLAY: B7-FEAT-IDENTITY-BATCH alert doFinalizeCriminalAlertOriginFeat doProjectAlertInitiativeHandoff
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import {
  statBlockId as authoredStatBlockId,
  unitId as authoredUnitId,
} from "@dnd/shared/game-facts";

import {
  abilityScoreAssignment,
  characterBuildUnitRefs,
  characterDraftId,
  createCharacterDraft,
  creationChoiceOptionId,
  creationHoleId,
  fillCreationHoles,
  finalizeCharacterDraft,
  loadoutEquipmentUnitId,
  loadoutSourceHoleIdText,
  type CharacterBuild,
  type CharacterDraft,
  type CreationFill,
  type CreationHoleIdText,
  type LoadoutSlot,
  type UnitChoiceKey,
  unitChoiceSourceHoleIdText,
  unitChoiceSourceUnitId,
} from "@dnd/character-creation-runtime";
import { progressionFill } from "@dnd/character-creation-runtime/test-support";
import {
  battleAmmunitionStock,
  battleId,
  battleInitializationIssueMessage,
  combatantId,
  initiativeScore,
  startBattle,
} from "@dnd/battle-runtime";
import {
  characterSheetId,
  rebuildCharacterSheet,
} from "@dnd/character-sheet-runtime";
import { Hp } from "@dnd/shared/types";
import { srdStatBlockCollection } from "@dnd/surface/surface/stat-block-catalog";
import { buildStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import { requireResultSuccess as expectSuccess } from "./result.test-support.ts";

import {
  characterBattleInitiativeScore,
  characterBattleRuntimeIssueMessage,
  characterSheetBattleInitWithRoute,
  composeBattleRoster,
  type CharacterBattleRouteEvent,
} from "./index.ts";

const ALERT_UNIT_ID = "alert";
const CRIMINAL_BACKGROUND_UNIT_ID = "background_criminal";

type OriginFeatSelectedIdentityResult =
  | "criminal-alert-origin-feat"
  | "alert-initiative-handoff";
type OriginFeatSelectedIdentityProjection = {
  readonly outcome: OriginFeatSelectedIdentityResult;
  readonly originFeatUnitId: typeof ALERT_UNIT_ID | "none";
  readonly backgroundUnitId: typeof CRIMINAL_BACKGROUND_UNIT_ID | "none";
  readonly initiativeScore: number;
};
type OriginFeatSelectedIdentityAction =
  keyof typeof originFeatSelectedIdentityActions;
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly OriginFeatSelectedIdentityAction[];
  readonly expected: OriginFeatSelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "B7-FEAT-IDENTITY-BATCH";
  readonly unitId: typeof ALERT_UNIT_ID;
  readonly actions: readonly OriginFeatSelectedIdentityAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const originFeatSelectedIdentityActions = {
  doFinalizeCriminalAlertOriginFeat: criminalAlertOriginFeatProjection,
  doProjectAlertInitiativeHandoff: alertInitiativeHandoffProjection,
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
const statBlockCatalogResult = buildStatBlockCatalog({
  collections: [srdStatBlockCollection],
});
if (unitCatalogResult.tag !== "ok" || statBlockCatalogResult.tag !== "ok") {
  throw new Error("Origin feat selected identity catalogs must build.");
}
const unitLibrary = unitCatalogResult.catalog;
const statBlockCatalog = statBlockCatalogResult.catalog;

const selectedUnitIdentityReplays = [
  {
    taskId: "B7-FEAT-IDENTITY-BATCH",
    unitId: "alert",
    actions: [
      "doFinalizeCriminalAlertOriginFeat",
      "doProjectAlertInitiativeHandoff",
    ],
    sequences: [
      {
        name: "selected-criminal-background-retains-alert-origin-feat",
        actions: ["doFinalizeCriminalAlertOriginFeat"],
        expected: {
          outcome: "criminal-alert-origin-feat",
          originFeatUnitId: "alert",
          backgroundUnitId: "background_criminal",
          initiativeScore: 0,
        },
      },
      {
        name: "selected-alert-origin-feat-projects-initiative-handoff",
        actions: [
          "doFinalizeCriminalAlertOriginFeat",
          "doProjectAlertInitiativeHandoff",
        ],
        expected: {
          outcome: "alert-initiative-handoff",
          originFeatUnitId: "alert",
          backgroundUnitId: "background_criminal",
          initiativeScore: 16,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Battle origin feat selected identity replay", () => {
  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions = new Set<OriginFeatSelectedIdentityAction>();

      for (const sequence of replay.sequences) {
        let runtime: OriginFeatSelectedIdentityProjection | undefined;

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime = originFeatSelectedIdentityActions[actionName]();
        }

        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });

  it("retains SRD Origin feat identity through supported backgrounds", () => {
    const cases = [
      {
        backgroundUnitId: "background_acolyte",
        originFeatUnitId: "feat_magic_initiate_cleric",
        asiOptionId: "two_and_one:int:wis",
        toolOptionId: "calligraphers_supplies",
        magicInitiate: {
          cantrips: ["guidance", "sacred_flame"],
          levelOneSpell: "bless",
          ability: "wis",
        },
      },
      {
        backgroundUnitId: CRIMINAL_BACKGROUND_UNIT_ID,
        originFeatUnitId: ALERT_UNIT_ID,
        asiOptionId: "two_and_one:dex:con",
        toolOptionId: "thieves_tools",
        magicInitiate: false,
      },
      {
        backgroundUnitId: "background_sage",
        originFeatUnitId: "feat_magic_initiate_wizard",
        asiOptionId: "two_and_one:int:wis",
        toolOptionId: "calligraphers_supplies",
        magicInitiate: {
          cantrips: ["fire_bolt", "light"],
          levelOneSpell: "burning_hands",
          ability: "int",
        },
      },
      {
        backgroundUnitId: "background_soldier",
        originFeatUnitId: "feat_savage_attacker",
        asiOptionId: "two_and_one:str:con",
        toolOptionId: "tool_dice_set",
        magicInitiate: false,
      },
    ] as const;

    for (const expected of cases) {
      const build = finalizedFighterBuildForBackground(expected);
      const unitRefIds = characterBuildUnitRefs(build, unitLibrary).map(
        (ref) => ref.unitId,
      );

      expect(unitRefIds).toContain(expected.backgroundUnitId);
      expect(unitRefIds).toContain(expected.originFeatUnitId);
      expect(
        build.features.some(
          (feature) =>
            "unitId" in feature && feature.unitId === expected.originFeatUnitId,
        ),
      ).toBe(false);
    }
  });

  it("observes selected Origin feat qRoute through public handoff entrypoints", () => {
    const build = finalizedFighterBuildForBackground({
      backgroundUnitId: CRIMINAL_BACKGROUND_UNIT_ID,
      originFeatUnitId: ALERT_UNIT_ID,
      asiOptionId: "two_and_one:dex:con",
      toolOptionId: "thieves_tools",
      magicInitiate: false,
    });
    const unitRefIds = characterBuildUnitRefs(build, unitLibrary).map(
      (ref) => ref.unitId,
    );
    const retentionRoute =
      publicCharacterSheetBattleInitSelectedReferenceRetentionRoute(build);
    const initiativeHandoffRoute =
      publicStartBattleSelectedReferenceRuntimeRoute(build);

    expect(unitRefIds).toContain(CRIMINAL_BACKGROUND_UNIT_ID);
    expect(unitRefIds).toContain(ALERT_UNIT_ID);
    expect(retentionRoute).toEqual([
      {
        kind: "projectCharacterSheetToBattle",
        subject: "handoffSelectedReference",
        owner: "characterBattleBuildProjection",
      },
      {
        kind: "recordCharacterBattleHandoffFacts",
        subject: "handoffSelectedReference",
        facts: ["selectedReferenceRetention"],
        owner: "characterBattleBuildProjection",
      },
    ]);
    expect(initiativeHandoffRoute).toEqual([
      {
        kind: "projectCharacterSheetToBattle",
        subject: "handoffSelectedReference",
        owner: "characterBattleBuildProjection",
      },
      {
        kind: "recordCharacterBattleHandoffFacts",
        subject: "handoffSelectedReference",
        facts: ["selectedReferenceRetention"],
        owner: "characterBattleBuildProjection",
      },
      {
        kind: "projectCharacterSheetToBattle",
        subject: "handoffSelectedReference",
        owner: "characterBattleInitProjection",
      },
      {
        kind: "enterBattleRuntime",
        subject: "handoffSelectedReference",
        owner: "characterBattleRuntime",
      },
    ]);
  });
});

function criminalAlertOriginFeatProjection(): OriginFeatSelectedIdentityProjection {
  const build = finalizedFighterBuildForBackground({
    backgroundUnitId: CRIMINAL_BACKGROUND_UNIT_ID,
    originFeatUnitId: ALERT_UNIT_ID,
    asiOptionId: "two_and_one:dex:con",
    toolOptionId: "thieves_tools",
    magicInitiate: false,
  });
  const unitRefIds = characterBuildUnitRefs(build, unitLibrary).map(
    (ref) => ref.unitId,
  );

  return {
    outcome: "criminal-alert-origin-feat",
    originFeatUnitId: unitRefIds.includes(authoredUnitId(ALERT_UNIT_ID))
      ? ALERT_UNIT_ID
      : "none",
    backgroundUnitId: unitRefIds.includes(
      authoredUnitId(CRIMINAL_BACKGROUND_UNIT_ID),
    )
      ? CRIMINAL_BACKGROUND_UNIT_ID
      : "none",
    initiativeScore: 0,
  };
}

function alertInitiativeHandoffProjection(): OriginFeatSelectedIdentityProjection {
  const build = finalizedFighterBuildForBackground({
    backgroundUnitId: CRIMINAL_BACKGROUND_UNIT_ID,
    originFeatUnitId: ALERT_UNIT_ID,
    asiOptionId: "two_and_one:dex:con",
    toolOptionId: "thieves_tools",
    magicInitiate: false,
  });
  const score = characterBattleInitiativeScore({
    build,
    unitLibrary,
    rollTotal: 14,
    proficiencyBonusChoice: "add",
  });
  if (Result.isFailure(score)) {
    throw new Error(characterBattleRuntimeIssueMessage(score.failure));
  }

  return {
    ...criminalAlertOriginFeatProjection(),
    outcome: "alert-initiative-handoff",
    initiativeScore: score.success,
  };
}

function publicCharacterSheetBattleInitSelectedReferenceRetentionRoute(
  build: CharacterBuild,
): readonly CharacterBattleRouteEvent[] {
  const projection = characterSheetBattleInitWithRoute({
    sheet: characterSheetForBuild(build),
    unitLibrary,
    statBlockCatalog,
    combatantId: combatantId("combatant:origin-feat-retention"),
    displayName: "Origin Feat Retention",
    initiative: alertInitiativeScoreForBuild(build),
    ammunitionStocks: [],
  });
  if (Result.isFailure(projection)) {
    throw new Error(characterBattleRuntimeIssueMessage(projection.failure));
  }

  return selectedReferenceRouteEvents(projection.success.routeEvents).filter(
    (event) => event.owner === "characterBattleBuildProjection",
  );
}

function publicStartBattleSelectedReferenceRuntimeRoute(
  build: CharacterBuild,
): readonly CharacterBattleRouteEvent[] {
  const character = {
    sheet: characterSheetForBuild(build),
    unitLibrary,
    statBlockCatalog,
    combatantId: combatantId("combatant:origin-feat-runtime-entry"),
    displayName: "Origin Feat Runtime Entry",
    initiative: alertInitiativeScoreForBuild(build),
    ammunitionStocks: [],
  };
  const statBlockEntryInput = {
    combatantId: combatantId("combatant:origin-feat-skeleton"),
    unitCatalog: unitLibrary,
    statBlock: assertStatBlockForTest(
      statBlockCatalog,
      authoredStatBlockId("stat_block_skeleton"),
    ),
    initiative: initiativeScore(10),
    ammunitionStocks: [battleAmmunitionStock("arrow", 20)],
    conditions: [],
  };
  const roster = composeBattleRoster([
    {
      kind: "characterSheet",
      source: { kind: "available", input: character },
    },
    {
      kind: "statBlock",
      source: { kind: "available", input: statBlockEntryInput },
    },
  ]);
  if (roster.tag === "rejected") {
    throw new Error(`Roster admission failed: ${roster.issues[0].kind}`);
  }
  const session = startBattle({
    battleId: battleId("battle:origin-feat-runtime-entry"),
    combatants: roster.admissions.map((admission) => admission.combatant),
  });
  if (Result.isFailure(session)) {
    throw new Error(battleInitializationIssueMessage(session.failure));
  }

  return selectedReferenceRouteEvents(
    roster.admissions.flatMap((admission) =>
      admission.kind === "characterSheet" ? admission.routeEvents : [],
    ),
  );
}

function selectedReferenceRouteEvents(
  routeEvents: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return routeEvents.filter(
    (event) => event.subject === "handoffSelectedReference",
  );
}

function characterSheetForBuild(build: CharacterBuild) {
  const sheet = rebuildCharacterSheet({
    characterId: characterSheetId("character:origin-feat"),
    build,
    tempHp: Hp(0),
    hitPointMaximumReduction: Hp(0),
    conditions: [],
    companion: { tag: "none" },
    unitLibrary,
  });
  if (Result.isFailure(sheet)) {
    throw new Error(JSON.stringify(sheet.failure));
  }
  return sheet.success;
}

function alertInitiativeScoreForBuild(build: CharacterBuild) {
  const score = characterBattleInitiativeScore({
    build,
    unitLibrary,
    rollTotal: 14,
    proficiencyBonusChoice: "add",
  });
  if (Result.isFailure(score)) {
    throw new Error(characterBattleRuntimeIssueMessage(score.failure));
  }
  return score.success;
}

type FighterBackgroundFixtureInput = {
  readonly backgroundUnitId: string;
  readonly originFeatUnitId: string;
  readonly asiOptionId: string;
  readonly toolOptionId: string;
  readonly magicInitiate:
    | false
    | {
        readonly cantrips: readonly [string, string];
        readonly levelOneSpell: string;
        readonly ability: "int" | "wis" | "cha";
      };
};

function finalizedFighterBuildForBackground(
  input: FighterBackgroundFixtureInput,
): CharacterBuild {
  const finalized = finalizeCharacterDraft({
    draft: completeFighterDraftForBackground(input),
    unitLibrary,
  });
  if (finalized.tag !== "ready") {
    throw new Error(
      `Expected ${input.backgroundUnitId} origin feat draft to finalize, received ${finalized.tag}${finalized.tag === "incomplete" ? ` with holes ${JSON.stringify(finalized.holes.map((hole) => hole.holeId))}` : ` with issues ${JSON.stringify(finalized.issues)}`}.`,
    );
  }
  const unitRefIds = characterBuildUnitRefs(finalized.build, unitLibrary).map(
    (ref) => ref.unitId,
  );
  if (!unitRefIds.includes(authoredUnitId(input.originFeatUnitId))) {
    throw new Error(
      `Expected ${input.backgroundUnitId} build refs to include ${input.originFeatUnitId}.`,
    );
  }
  return finalized.build;
}

function completeFighterDraftForBackground(
  input: FighterBackgroundFixtureInput,
): CharacterDraft {
  const background = unitLibrary.requireUnit(
    authoredUnitId(input.backgroundUnitId),
  );
  if (background.kind !== "background") {
    throw new Error("Origin feat fixture requires a background Unit.");
  }
  const originFeatUnitId = background.originFeatId;
  const draft = createCharacterDraft({
    unitLibrary,
    draftId: characterDraftId(`origin-feat-${input.backgroundUnitId}`),
  });
  const afterInitial = requireAcceptedBatch(
    fillCreationHoles({
      draft,
      unitLibrary,
      expectedRevision: draft.revision,
      fills: [
        progressionFill([authoredUnitId("class_fighter")]),
        choiceFill("cc:draft:draft.background", input.backgroundUnitId),
        choiceFill("cc:draft:draft.species", "species_orc"),
        {
          kind: "abilityScores",
          holeId: creationHoleId("cc:draft:draft.abilityScoreGeneration"),
          method: "standardArray",
          value: expectSuccess(
            abilityScoreAssignment({
              str: 15,
              dex: 14,
              con: 13,
              int: 8,
              wis: 10,
              cha: 12,
            }),
          ),
        },
        choiceFill("cc:draft:draft.languages", "Dwarvish", "Goblin"),
        choiceFill("cc:draft:draft.alignment", "lawful_good"),
      ],
    }),
  );
  const afterOriginFeatChoices =
    input.magicInitiate === false
      ? afterInitial
      : requireAcceptedBatch(
          fillCreationHoles({
            draft: afterInitial,
            unitLibrary,
            expectedRevision: afterInitial.revision,
            fills: [
              choiceFill(
                unitChoiceHoleId(
                  originFeatUnitId,
                  "origin_feat_magic_initiate_cantrip_choice",
                ),
                ...input.magicInitiate.cantrips,
              ),
              choiceFill(
                unitChoiceHoleId(
                  originFeatUnitId,
                  "origin_feat_magic_initiate_level_one_spell_choice",
                ),
                input.magicInitiate.levelOneSpell,
              ),
              choiceFill(
                unitChoiceHoleId(
                  originFeatUnitId,
                  "origin_feat_magic_initiate_spellcasting_ability_choice",
                ),
                input.magicInitiate.ability,
              ),
            ],
          }),
        );
  const afterChoices = requireAcceptedBatch(
    fillCreationHoles({
      draft: afterOriginFeatChoices,
      unitLibrary,
      expectedRevision: afterOriginFeatChoices.revision,
      fills: [
        choiceFill(
          unitChoiceHoleId("class_fighter", "class_skill_proficiency_choice"),
          "perception",
          "survival",
        ),
        choiceFill(
          unitChoiceHoleId(
            "fighter_fighting_style",
            "class_feature_feat_choice",
          ),
          "defense",
        ),
        choiceFill(
          unitChoiceHoleId("fighter_weapon_mastery", "weapon_mastery_options"),
          "weapon_longsword",
          "weapon_spear",
          "weapon_flail",
        ),
        choiceFill(
          unitChoiceHoleId(
            input.backgroundUnitId,
            "background_ability_score_increase",
          ),
          input.asiOptionId,
        ),
        choiceFill(
          unitChoiceHoleId(input.backgroundUnitId, "background_tool_choice"),
          input.toolOptionId,
        ),
        choiceFill(
          unitChoiceHoleId("class_fighter", "class_equipment_choice"),
          "option_c",
        ),
        choiceFill(
          unitChoiceHoleId(
            input.backgroundUnitId,
            "background_equipment_choice",
          ),
          "option_b",
        ),
      ],
    }),
  );
  const afterPurchase = requireAcceptedBatch(
    fillCreationHoles({
      draft: afterChoices,
      unitLibrary,
      expectedRevision: afterChoices.revision,
      fills: [
        choiceFill(
          unitChoiceHoleId("class_fighter", "equipment_purchase"),
          "armor_chain_mail",
          "weapon_longsword",
          "equipment_shield",
        ),
      ],
    }),
  );

  return requireAcceptedBatch(
    fillCreationHoles({
      draft: afterPurchase,
      unitLibrary,
      expectedRevision: afterPurchase.revision,
      fills: [
        choiceFill(loadoutHoleId("armor_chain_mail", "armor"), "worn"),
        choiceFill(loadoutHoleId("equipment_shield", "shield"), "wielded"),
        choiceFill(
          loadoutHoleId("weapon_longsword", "weapon"),
          "wielded_one_handed",
        ),
      ],
    }),
  );
}

function requireAcceptedBatch(result: ReturnType<typeof fillCreationHoles>) {
  if (result.tag !== "accepted") {
    throw new Error(
      `Expected accepted origin feat fill batch, received ${JSON.stringify(result.issues)}`,
    );
  }

  return result.draft;
}

function choiceFill(
  holeId: CreationHoleIdText,
  ...optionIds: readonly string[]
): CreationFill {
  return {
    kind: "choice",
    holeId: creationHoleId(holeId),
    optionIds: optionIds.map(creationChoiceOptionId),
  };
}

function unitChoiceHoleId(
  unitId: string,
  choiceKey: UnitChoiceKey,
): CreationHoleIdText {
  const parsedUnitId = unitChoiceSourceUnitId(authoredUnitId(unitId));
  if (Result.isFailure(parsedUnitId)) {
    throw new Error(`Invalid unit choice source Unit id ${unitId}.`);
  }
  return unitChoiceSourceHoleIdText({
    tag: "unitChoice",
    unitId: parsedUnitId.success,
    choiceKey,
  });
}

function loadoutHoleId(
  equipmentUnitId: string,
  slot: LoadoutSlot,
): CreationHoleIdText {
  const parsedEquipmentUnitId = loadoutEquipmentUnitId(
    authoredUnitId(equipmentUnitId),
  );
  if (Result.isFailure(parsedEquipmentUnitId)) {
    throw new Error(`Invalid loadout equipment Unit id ${equipmentUnitId}.`);
  }
  return loadoutSourceHoleIdText({
    tag: "loadout",
    equipmentUnitId: parsedEquipmentUnitId.success,
    slot,
  });
}
