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
import { describe, expect, it } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  attacksFrom,
  hits,
  noting,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Battle,
  type Json,
  SURFACES,
  Table,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { takesWith } from "./opportunity-attack-choice.test-support.ts";

const MONK = "monk";
const SKELETON = "skeleton";

/** A Monk 6 who took two Druid levels, so it has Empowered Strikes and Wild Shape. */
function druidMonkBuild() {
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

/** The Druid 2 / Monk 6 beside a Skeleton, on the Monk's turn. */
function wolfMonkBattle(): Battle {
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
          combatantId(SKELETON),
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ],
    }),
  };
}

const DispositionHoleSchema = Schema.Struct({
  candidates: Schema.Array(JsonSchema),
});

/** The Monk's gear merges into the Wolf form. */
const merges: Answer = (hole) =>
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

const walk =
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

/** The last blow deals ordinary damage rather than knocking the target out. */
const dealsOrdinaryDamage: Answer = (hole) =>
  hole.kind === "attackDamageDisposition"
    ? { value: { kind: "ordinaryDamage" } }
    : undefined;

const strikes =
  (damageType: "bludgeoning" | "force") =>
  ({ summary }: { readonly summary: string }) =>
    summary === `Take the Attack action with Unarmed Strike (${damageType}).`;

const AttackSelectionSchema = Schema.Struct({
  attack: Schema.Struct({ selection: JsonSchema }),
});

/** The selection of the first attack target question among `questions`. */
function attackSelection(questions: readonly Json[]): Json {
  const question = questions.find(({ kind }) => kind === "targetChoice");
  return Schema.decodeUnknownSync(AttackSelectionSchema)(question).attack
    .selection;
}

const hpOf = (played: Awaited<ReturnType<Table["played"]>>, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.hp;

// .references/srd-5.2.1/classes.md:3580 (Wild Shape): "You also retain ...
// class features; languages; and feats." classes.md:5204 (Empowered Strikes):
// "Whenever you deal damage with your Unarmed Strike, it can deal your choice
// of Force damage or its normal damage type."
describe.each(SURFACES)(
  "Empowered Strikes in Wolf form on the %s surface",
  (surface) => {
    it("strikes with Force, refuses a target out of reach, takes an Opportunity Attack and ends the battle", async () => {
      await Table.play(surface, wolfMonkBattle(), async (table) => {
        const shaped = await table.act(
          ({ label }) => label === "Wild Shape: Wolf",
          [merges],
        );
        expect(hpOf(shaped, SKELETON)).toBe(13);
        const strikesOffered = (await table.acts())
          .map(({ summary }) => summary)
          .filter((summary) => summary.includes("with Unarmed Strike ("));
        expect(strikesOffered).toEqual([
          "Take the Attack action with Unarmed Strike (bludgeoning).",
          "Take the Attack action with Unarmed Strike (force).",
        ]);

        const strike = [attacksFrom(SKELETON, 5), hits];
        await expect(
          table.act(strikes("force"), [attacksFrom(SKELETON, 10), hits]),
        ).rejects.toThrow(
          "Attack target is outside the selected attack's supported target constraint.",
        );
        const stillOpen = await table.played("read_battle_state", {});
        expect(stillOpen.operation.result.envelope.frontier.kind).toBe("holes");
        expect(hpOf(stillOpen, SKELETON)).toBe(13);
        const questions: Json[] = [];
        const struck = await table.settle(stillOpen, [
          noting(questions),
          ...strike,
        ]);
        expect(attackSelection(questions)).toMatchObject({
          attackDamageType: "force",
        });
        // The Wolf's Unarmed Strike deals 1 + its Strength modifier, 3.
        expect(hpOf(struck, SKELETON)).toBe(10);
        expect(
          hpOf(
            await table.act(strikes("force"), [attacksFrom(SKELETON, 5), hits]),
            SKELETON,
          ),
        ).toBe(7);
        await table.endTurn();

        const provoked = await table.act(
          ({ label }) => label === "Move",
          [walk([{ reactorId: MONK, distanceFeet: 5 }])],
        );
        expect(offeredCommands(provoked)).toContain("opportunityAttack");
        const answered = await takesWith(
          table,
          surface,
          "Unarmed Strike (force)",
          [hits],
        );
        expect(hpOf(answered, SKELETON)).toBe(4);
        await table.endTurn();

        await table.act(({ label }) => label === "Move", [walk([])]);
        // A Skeleton has Vulnerability to Bludgeoning damage, and none to Force.
        const finished = await table.act(strikes("bludgeoning"), [
          ...strike,
          dealsOrdinaryDamage,
        ]);
        expect(hpOf(finished, SKELETON)).toBe(0);
        // The battle hands the sheet back only once the Monk leaves the form.
        await table.act(({ label }) => label === "Wild Shape", []);
        await table.goesOn();
      });
    });
  },
);
