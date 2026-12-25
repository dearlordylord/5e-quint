// A Druid 2 / Monk 6 made by character creation, who knows the Rat, Riding
// Horse, Spider and Wolf forms, beside one foe on the Monk's turn.
import { combatantId } from "@dnd/battle-runtime";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import type {
  Answer,
  Battle,
  Json,
} from "./damage-reaction-table.test-support.ts";

export const MONK = "monk";

/** A Monk 6 who took two Druid levels, so it has Empowered Strikes and Wild Shape. */
export function druidMonkBuild() {
  const monk = testProgression(unitLibrary, unitId("class_monk"), 6);
  const druid = testProgression(unitLibrary, unitId("class_druid"), 1);
  const druidLevel = {
    classUnitId: druid.startingClass,
    hitPointRule: { tag: "fixedHigherLevelGain" as const },
  };
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:wolf-monk",
    unitLibrary,
    progression: {
      ...monk,
      advancements: [...monk.advancements, druidLevel, druidLevel],
    },
    fixtureOptionIds: manifestFixtureOptionIds,
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(
        unitId("monk_ability_score_improvement_l4"),
        "class_feature_feat_choice",
      )]: [creationChoiceOptionId("feat_ability_score_improvement")],
      [testUnitChoiceSourceKey(
        unitId("monk_ability_score_improvement_l4"),
        "class_feature_ability_score_increase_choice",
      )]: [creationChoiceOptionId("ability_score:dex:+2:max20")],
    },
    standardArrayAssignment: {
      str: 8,
      dex: 15,
      con: 13,
      int: 10,
      wis: 14,
      cha: 12,
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(`Creation: ${result.tag}`);
  return result.build;
}

/** The Druid 2 / Monk 6 beside the foe, on the Monk's turn. */
export function druidMonkBattle(
  foeId: string,
  foeStatBlock: Parameters<typeof statBlockId>[0],
): Battle {
  const monk = characterSheet({
    characterIdText: "character:wolf-monk",
    combatantId: combatantId(MONK),
    build: druidMonkBuild(),
    initiative: 20,
    druidWildShapeKnownFormStatBlockIds: [
      statBlockId("stat_block_rat"),
      statBlockId("stat_block_riding_horse"),
      statBlockId("stat_block_spider"),
      statBlockId("stat_block_wolf"),
    ],
  });
  const sheets: CharacterSheet[] = [];
  if (monk.sheet.build.development !== undefined) sheets.push(monk.sheet);
  return {
    sheets,
    session: battleSessionFromSheets({
      battleIdText: "battle:wolf-monk",
      characters: [monk],
      monsters: [
        monsterBattleInput(
          combatantId(foeId),
          10,
          srdStatBlock(statBlockId(foeStatBlock)),
        ),
      ],
    }),
  };
}

const DispositionHoleSchema = Schema.Struct({
  candidates: Schema.Array(JsonSchema),
});

/** The Monk's gear merges into the Wolf form. */
export const merges: Answer = (hole) =>
  hole.kind === "wildShapeEquipmentDisposition"
    ? {
        value: {
          formLimbs: { kind: "cannotHandleObjects" },
          choices: Schema.decodeUnknownSync(DispositionHoleSchema)(
            hole,
          ).candidates.map((item) => ({ item, disposition: "merges" })),
        },
      }
    : undefined;

export const walk =
  (provokedOpportunityAttacks: readonly Json[]): Answer =>
  (hole) =>
    hole.kind === "movement"
      ? {
          value: {
            speedKind: "walk",
            path: [
              {
                distanceFeet: 10,
                activity: "ordinary",
                difficultTerrain: "none",
                movesCloserThroughDirectionalArea: false,
                draggedGrappledTargetIds: [],
              },
            ],
            provokedOpportunityAttacks,
          },
        }
      : undefined;

const EffectsSchema = Schema.Struct({
  effects: Schema.Array(
    Schema.Struct({
      kind: Schema.String,
      useRef: Schema.optionalKey(Schema.String),
    }),
  ),
});

/** Deals the attack's damage before what the hit offers, such as Stunning Strike. */
export const dealsDamageFirst: Answer = (hole) => {
  if (hole.kind !== "simultaneousEffectOrder") return undefined;
  const { effects } = Schema.decodeUnknownSync(EffectsSchema)(hole);
  return {
    value: {
      effects: [...effects].sort(
        (one, other) =>
          Number(one.kind === "triggeredUse") -
          Number(other.kind === "triggeredUse"),
      ),
    },
  };
};

/** Takes the use with this label, with this answer. */
export const takes =
  (label: string, value = "use"): Answer =>
  (hole) =>
    hole.kind === "triggeredUseDecision" && hole.label === label
      ? { value }
      : undefined;

const AutomaticFailuresSchema = Schema.Struct({
  targetAutomaticFailures: Schema.Array(
    Schema.Struct({ targetId: Schema.String }),
  ),
});

/** A target that fails the save without a roll, as a Stunned one fails Dexterity saves. */
export const failsWithoutRoll =
  (targetId: string): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome" &&
    Schema.is(AutomaticFailuresSchema)(hole) &&
    hole.targetAutomaticFailures.some(
      (failure) => failure.targetId === targetId,
    )
      ? {
          value: {
            outcomes: [{ targetId, succeeded: false, withoutRoll: true }],
          },
        }
      : undefined;
