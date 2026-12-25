// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-save-protected-creatures
import { combatantId } from "@dnd/battle-runtime";
import {
  type CharacterBuild,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { withSightConditions } from "../../battle-runtime/src/creature-sight-cases.test-support.ts";
import {
  gustOfWindAreaId,
  gustOfWindNorthDirectionId,
} from "../../battle-runtime/src/unit-profile-admission-catalog.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  legalFighterBuild,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  createClassLevelPathBuild,
  creationDraftInput,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { completeCreationDraftWithFill } from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { BattleActionCancellationGuidanceSchema } from "./battle-action-cancellation-guidance.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  keepsConcentration,
  noting,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Battle,
  type Json,
  SURFACES,
  Table,
  casts,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";

const EVOKER = "evoker";
const ALLY = "ally";
const SKELETON = "skeleton";
const SECOND_SKELETON = "second-skeleton";

/** The created Evoker 8 of the Wizard path, with Gust of Wind for Wall of Fire. */
const gustOfWindEvoker = {
  ...wizardLevelPathScenario,
  levels: {
    ...wizardLevelPathScenario.levels,
    8: {
      choices: wizardLevelPathScenario.levels[8].choices.map((choice) => ({
        ...choice,
        optionIds: choice.optionIds.map((id) =>
          id === "wall_of_fire" ? "gust_of_wind" : id,
        ),
      })),
    },
  },
};

/** Whether the sheet has the history of its creation, which a session keeps. */
const hasCreationHistory = (
  sheet: ReturnType<typeof characterSheet>["sheet"],
): sheet is CharacterSheet => sheet.build.development !== undefined;

/** What an Acolyte chooses where the Wizard path is a Soldier. */
const ACOLYTE_CHOICES: readonly (readonly [RegExp, readonly string[]])[] = [
  [/draft\.background$/, ["background_acolyte"]],
  [/background_acolyte.*ability_score/, ["two_and_one:int:wis"]],
  [/background_acolyte.*tool/, ["calligraphers_supplies"]],
  [/magic_initiate.*cantrip/, ["guidance", "sacred_flame"]],
  [/magic_initiate.*ability/, ["wis"]],
  [/magic_initiate/, ["bless"]],
  [/wizard_scholar/, ["religion"]],
];

/** A created Evoker 8 whose Acolyte background gave it Sacred Flame. */
function sacredFlameEvoker(): CharacterBuild {
  const input = creationDraftInput(wizardLevelPathScenario, unitLibrary, 8);
  const finalized = finalizeCharacterDraft({
    draft: completeCreationDraftWithFill({
      ...input,
      fillForHole: (hole) => {
        const [, optionIds] =
          ACOLYTE_CHOICES.find(([choice]) => choice.test(hole.holeId)) ?? [];
        return optionIds === undefined
          ? input.fillForHole(hole)
          : {
              kind: "choice",
              holeId: hole.holeId,
              optionIds: optionIds.map(creationChoiceOptionId),
            };
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  return finalized.build;
}

/** A created Evoker 8 and Fighter 5 against two Skeletons. */
function createdEvokerBattle(evoker: CharacterBuild): Battle {
  const characters = [
    characterSheet({
      characterIdText: "character:evoker",
      combatantId: combatantId(EVOKER),
      build: evoker,
      initiative: 20,
      unitLibrary,
    }),
    characterSheet({
      characterIdText: "character:ally",
      combatantId: combatantId(ALLY),
      build: legalFighterBuild(5),
      initiative: 9,
    }),
  ];
  const skeleton = srdStatBlock(statBlockId("stat_block_skeleton"));
  return {
    session: battleSessionFromSheets({
      battleIdText: "battle:sculpt-spells-play",
      characters,
      monsters: [
        monsterBattleInput(combatantId(SKELETON), 10, skeleton),
        monsterBattleInput(combatantId(SECOND_SKELETON), 8, skeleton),
      ],
    }),
    sheets: characters.flatMap(({ sheet }) =>
      hasCreationHistory(sheet) ? [sheet] : [],
    ),
  };
}

const lineAround = (affectedTargetIds: readonly string[]) => ({
  kind: "directionalPersistentAreaArea",
  areaId: gustOfWindAreaId,
  directionId: gustOfWindNorthDirectionId,
  originAnchorId: EVOKER,
  affectedTargetIds,
  creaturePushes: [],
});

const rolledD20 = (naturalD20: number) => ({ tag: "single", naturalD20 });

const protects =
  (targetIds: readonly string[]): Answer =>
  (hole) =>
    hole.kind === "spellTargetList"
      ? { value: { targetIds }, spatialFacts: [] }
      : undefined;

const saves =
  (value: Json): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome" ? { value } : undefined;

const succeedsWithoutRoll = (targetId: string): Answer =>
  saves({ outcomes: [{ targetId, succeeded: true, withoutRoll: true }] });

const attackRolls =
  (total: number): Answer =>
  (hole) =>
    hole.kind === "attackRoll"
      ? { value: { total, d20TestRoll: rolledD20(total - 5) } }
      : undefined;

const hp = (played: Awaited<ReturnType<Table["act"]>>, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  )?.hp;

const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: BattleActionCancellationGuidanceSchema,
    }),
  }),
});

/** Withdraws the action that is being asked about, if this surface holds one. */
async function withdrawOpenAction(table: Table): Promise<void> {
  const { json } = await table.call("read_battle_state", {});
  const { actionCancellation: guidance } =
    Schema.decodeUnknownSync(CancellationSchema)(json).operation.result;
  if (guidance.kind === "unavailable") {
    expect(guidance.reason).toBe("noPendingTransaction");
    return;
  }
  const { refused, text } = await table.call(guidance.tool, guidance.arguments);
  expect(refused, text).toBe(false);
}

/** The question of this kind that the table was asked. */
const asked = (questions: readonly Json[], kind: string): Json => {
  const question = questions.find((hole) => hole.kind === kind);
  if (question === undefined) throw new Error(`Nobody asked ${kind}.`);
  return question;
};

// classes.md:11534 (Sculpt Spells): "The chosen creatures automatically
// succeed on their saving throws against the spell, and they take no damage if
// they would normally take half damage on a successful save."
describe.each(SURFACES)("an Evoker's battle on the %s surface", (surface) => {
  it("spares the ally from Gust of Wind's later saves, through Shield, until the battle ends", async () => {
    const evoker = createClassLevelPathBuild(gustOfWindEvoker, unitLibrary, 8);
    await Table.play(surface, createdEvokerBattle(evoker), async (table) => {
      // The ally is protected; the Skeleton in the Line rolls.
      const gust = await table.act(casts("Gust of Wind"), [
        protects([ALLY]),
        saves({
          area: lineAround([ALLY, SKELETON]),
          outcomes: [
            { targetId: ALLY, succeeded: true, withoutRoll: true },
            { targetId: SKELETON, succeeded: true, d20TestRoll: rolledD20(18) },
          ],
        }),
      ]);
      expect(gust.operation.result.result?.tag).toBe("resolved");
      await table.endTurn();

      // The Skeleton's 14 hits the Evoker; with Shield it misses.
      const hit = await table.act(
        ({ summary }) => summary.includes("with Shortsword"),
        [attacksFrom(EVOKER, 5), attackRolls(14), declines],
      );
      expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
      const shielded = await table.react(hit, "castTriggeredReactionSpell", []);
      expect(reactionIsAvailable(shielded, EVOKER)).toBe(false);
      expect(hp(shielded, EVOKER)).toBe(hp(hit, EVOKER));

      // The Skeleton was not protected, so its later Line save is rolled. The
      // save of a creature that ends its turn in the Line ends that turn.
      const skeletonQuestions: Json[] = [];
      await table.act(casts("Gust of Wind Saving Throw"), [
        noting(skeletonQuestions),
        saves({
          area: lineAround([SKELETON]),
          outcomes: [
            { targetId: SKELETON, succeeded: true, d20TestRoll: rolledD20(17) },
          ],
        }),
      ]);
      expect(asked(skeletonQuestions, "savingThrowOutcome")).not.toHaveProperty(
        "targetAutomaticSuccesses",
      );

      // The ally's later save succeeds without a roll, and a roll is refused.
      const allyQuestions: Json[] = [];
      await expect(
        table.act(casts("Gust of Wind Saving Throw"), [
          noting(allyQuestions),
          saves({
            area: lineAround([ALLY]),
            outcomes: [
              { targetId: ALLY, succeeded: true, d20TestRoll: rolledD20(15) },
            ],
          }),
        ]),
      ).rejects.toThrow(
        `${ALLY} automatically succeeds on this saving throw: give a success without a roll. If no Careful Spell or Sculpt Spells protects it, its player can also choose a failure without a roll.`,
      );
      const lineSave = asked(allyQuestions, "savingThrowOutcome");
      expect(lineSave.targetAutomaticSuccesses).toEqual([ALLY]);
      const allySaved = await table.settle(
        await table.answer(undefined, {
          kind: "savingThrowOutcome",
          holeId: lineSave.holeId,
          value: {
            area: lineAround([ALLY]),
            outcomes: [{ targetId: ALLY, succeeded: true, withoutRoll: true }],
          },
        }),
        [],
      );
      expect(allySaved.operation.result.result?.tag).toBe("resolved");
      // The second Skeleton passes. A battle ends with no Concentration left.
      await table.endTurn();
      await table.act(({ label }) => label === "End Concentration", []);
      await table.goesOn();
    });
  });

  it("asks after Sacred Flame's target whom it protects, and offers only the target", async () => {
    const battle = createdEvokerBattle(sacredFlameEvoker());
    await Table.play(surface, battle, async (table) => {
      const before = await table.played("read_battle_state", {});
      const questions: Json[] = [];
      await expect(
        table.act(casts("Use Sacred Flame"), [
          noting(questions),
          castsAt(SECOND_SKELETON),
          protects([ALLY]),
        ]),
      ).rejects.toThrow(
        `Choose 0 to 1 different creatures from: ${SECOND_SKELETON}.`,
      );
      expect(questions.map(({ kind }) => kind)).toEqual([
        "targetChoice",
        "spellTargetList",
      ]);
      const protection = asked(questions, "spellTargetList");
      expect(protection).toMatchObject({
        minTargets: 0,
        maxTargets: 1,
        choices: [SECOND_SKELETON],
        targetSightRequest: {
          kind: "actorSeesTarget",
          actorId: EVOKER,
          sightFactsRequiredFor: [],
        },
      });
      const asking = await table.answer(undefined, {
        kind: "spellTargetList",
        holeId: protection.holeId,
        value: { targetIds: [SECOND_SKELETON] },
        spatialFacts: [],
      });
      // A protected creature may not choose to fail (ASSUMPTIONS A164).
      const save = asked(
        asking.operation.result.envelope.frontier.holes ?? [],
        "savingThrowOutcome",
      );
      const chosenFailure = await table.tries({
        kind: "savingThrowOutcome",
        holeId: save.holeId,
        value: {
          outcomes: [
            { targetId: SECOND_SKELETON, succeeded: false, withoutRoll: true },
          ],
        },
      });
      expect(chosenFailure.text).toContain(
        "Each creature that the caster's Careful Spell or Sculpt Spells protects must succeed on the saving throw without rolling: give its outcome succeeded true and withoutRoll true.",
      );
      const spared = await table.settle(asking, [
        noting(questions),
        succeedsWithoutRoll(SECOND_SKELETON),
      ]);
      expect(asked(questions, "savingThrowOutcome")).toMatchObject({
        targetAutomaticSuccesses: [SECOND_SKELETON],
      });
      expect(spared.operation.result.result?.tag).toBe("resolved");
      expect(hp(spared, SECOND_SKELETON)).toBe(hp(before, SECOND_SKELETON));
      await table.goesOn();
    });
  });

  it("asks nobody to be spared when the Evoker can't see Sacred Flame's target", async () => {
    const battle = createdEvokerBattle(sacredFlameEvoker());
    const session = withSightConditions(
      battle.session,
      { targetInvisible: true },
      {
        observerId: combatantId(EVOKER),
        targetId: combatantId(SECOND_SKELETON),
      },
    );
    await Table.play(surface, { ...battle, session }, async (table) => {
      const questions: Json[] = [];
      const played = await table.act(casts("Use Sacred Flame"), [
        noting(questions),
        castsAt(SECOND_SKELETON),
        saves({
          outcomes: [
            {
              targetId: SECOND_SKELETON,
              succeeded: true,
              d20TestRoll: rolledD20(18),
            },
          ],
        }),
        rollsSpellDamage(2, 2),
      ]);
      // Potent Cantrip halves the damage of a cantrip whose save succeeds.
      expect(questions.map(({ kind }) => kind)).toEqual([
        "targetChoice",
        "savingThrowOutcome",
        "rolledDice",
      ]);
      expect(played.operation.result.result?.tag).toBe("resolved");
      await table.goesOn();
    });
  });

  it("can withdraw Sacred Flame when every creature is behind Total Cover", async () => {
    const battle = createdEvokerBattle(sacredFlameEvoker());
    await Table.play(surface, battle, async (table) => {
      // Nothing can be answered before the target, so nothing holds the cast.
      const questions: Json[] = [];
      await expect(
        table.act(casts("Use Sacred Flame"), [
          noting(questions),
          protects([SKELETON]),
        ]),
      ).rejects.toThrow("Nobody answers");
      expect(questions.map(({ kind }) => kind)).toEqual(["targetChoice"]);
      const target = asked(questions, "targetChoice");
      for (const id of [SKELETON, SECOND_SKELETON, ALLY]) {
        const covered = castsAt(id, () => [], { cover: "total" })(target);
        const refused = await table.answer(undefined, {
          kind: "targetChoice",
          holeId: target.holeId,
          ...covered,
        });
        expect(refused.operation.result.result).toMatchObject({
          tag: "invalid",
          message: expect.stringContaining("Spell target must be a combatant"),
        });
      }
      await withdrawOpenAction(table);
      await table.goesOn();
    });
  });

  it.each([
    ["out of range", { distanceFeet: 130 }],
    ["behind Total Cover", { distanceFeet: 5, cover: "total" }],
  ])(
    "keeps a Readied Sacred Flame whose target is %s, and asks at the next one whom it protects",
    async (_where, unreachable) => {
      const battle = createdEvokerBattle(sacredFlameEvoker());
      await Table.play(surface, battle, async (table) => {
        await table.act(
          ({ summary }) => summary === "Ready Sacred Flame for an attack hit.",
          [],
        );
        await table.endTurn();
        const isHurt = [rollsTwos, keepsConcentration];
        const hitsTheEvoker = () =>
          table.act(
            ({ summary }) => summary.includes("with Shortsword"),
            [attacksFrom(EVOKER, 5), attackRolls(25)],
          );

        // The spell can't reach the Skeleton, so nobody asks whom to protect.
        const missed: Json[] = [];
        const ended = await table.react(
          await hitsTheEvoker(),
          "releaseReadiedSpell",
          [noting(missed), castsAt(SKELETON, () => [], unreachable), ...isHurt],
        );
        const kinds = missed.map(({ kind }) => kind);
        expect(kinds[0]).toBe("targetChoice");
        expect(kinds).not.toContain("spellTargetList");
        expect(kinds).not.toContain("savingThrowOutcome");
        expect(reactionIsAvailable(ended, EVOKER)).toBe(true);

        // The ally passes, and the second Skeleton sets the trigger off again.
        await table.endTurn();
        await table.endTurn();
        const hit = await hitsTheEvoker();
        const questions: Json[] = [];
        const released = await table.react(hit, "releaseReadiedSpell", [
          noting(questions),
          castsAt(SKELETON, () => [], { distanceFeet: 5 }),
          protects([SKELETON]),
          succeedsWithoutRoll(SKELETON),
          ...isHurt,
        ]);
        expect(questions.slice(0, 3).map(({ kind }) => kind)).toEqual([
          "targetChoice",
          "spellTargetList",
          "savingThrowOutcome",
        ]);
        expect(asked(questions, "spellTargetList")).toMatchObject({
          maxTargets: 1,
          choices: [SKELETON],
        });
        expect(asked(questions, "savingThrowOutcome")).toMatchObject({
          targetAutomaticSuccesses: [SKELETON],
        });
        expect(hp(released, SKELETON)).toBe(hp(hit, SKELETON));
        expect(reactionIsAvailable(released, EVOKER)).toBe(false);
        await table.goesOn();
      });
    },
  );
});
