// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-save-protected-creatures
import { combatantId } from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { withSightConditions } from "../../battle-runtime/src/creature-sight-cases.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  legalFighterBuild,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  attacksFrom,
  declines,
  noting,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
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
const UNSEEN = "unseen-skeleton";

/** Whether the sheet has the history of its creation, which a session keeps. */
const hasCreationHistory = (
  sheet: ReturnType<typeof characterSheet>["sheet"],
): sheet is CharacterSheet => sheet.build.development !== undefined;

/** A created Evoker 8 and Fighter 5, a Skeleton and an Invisible Skeleton. */
function evokerAndUnseenSkeleton(
  evoker: { readonly blinded?: true } = {},
): Battle {
  const characters = [
    characterSheet({
      characterIdText: "character:evoker",
      combatantId: combatantId(EVOKER),
      build: createClassLevelPathBuild(wizardLevelPathScenario, unitLibrary, 8),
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
    session: withSightConditions(
      battleSessionFromSheets({
        battleIdText: "battle:sculpt-spells-sight",
        characters,
        monsters: [
          monsterBattleInput(combatantId(SKELETON), 10, skeleton),
          monsterBattleInput(combatantId(UNSEEN), 8, skeleton),
        ],
      }),
      { ...evoker, targetInvisible: true },
      { observerId: combatantId(EVOKER), targetId: combatantId(UNSEEN) },
    ),
    sheets: characters.flatMap(({ sheet }) =>
      hasCreationHistory(sheet) ? [sheet] : [],
    ),
  };
}

const PROTECTED = { succeeded: true, withoutRoll: true };
const ROLLED_WELL = {
  succeeded: true,
  d20TestRoll: { tag: "single", naturalD20: 19 },
};

/** The ally's save is as given; the Skeletons roll, and one takes half. */
const fireballSaves =
  (allySave: Json): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            area: {
              kind: "pointOriginSphereSaveDamageArea",
              originAnchor: { kind: "combatant", combatantId: SKELETON },
              affectedTargetIds: [ALLY, SKELETON, UNSEEN],
              objectIgnitionFacts: [],
            },
            outcomes: [
              { targetId: ALLY, ...allySave },
              { targetId: SKELETON, ...ROLLED_WELL },
              {
                targetId: UNSEEN,
                succeeded: false,
                d20TestRoll: { tag: "single", naturalD20: 2 },
              },
            ],
          },
        }
      : undefined;

const missesThroughShield: Answer = (hole) =>
  hole.kind === "attackRoll"
    ? { value: { total: 14, d20TestRoll: { tag: "single", naturalD20: 9 } } }
    : undefined;

const hp = (played: Awaited<ReturnType<Table["act"]>>, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.hp;

const OpenedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({ holes: Schema.Array(JsonSchema) }),
      }),
    }),
  }),
});

const AvailableCancellationSchema = Schema.Struct({
  kind: Schema.Literal("available"),
  arguments: JsonSchema,
});
const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.optionalKey(AvailableCancellationSchema),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({
      cancellation: Schema.optionalKey(AvailableCancellationSchema),
    }),
  ),
});

const SIGHT_INSTRUCTION =
  "The acting creature must see each chosen target. When distance, cover, the sight line, light or obscurement could stop it, state the table's targetSightFacts, with distanceFeet, for the target on that target's own spatialFacts entry.";
const fireballDamage = rollsSpellDamage(2, 2, 2, 2, 2, 2, 2, 2);
const IN_THE_DARK = {
  distanceFeet: 30,
  cover: "none",
  targetSightFacts: { hasSightLine: true, illumination: "darkness" },
};
const FOG = { hasSightLine: false, illumination: "brightLight" };

/**
 * Casts Fireball and checks its Sculpt Spells question. Returns how to answer
 * it: the protected creatures, with the table's word on the Evoker's sight of
 * the ally.
 */
async function opensFireball(table: Table, surface: (typeof SURFACES)[number]) {
  const [fireball] = (await table.acts()).filter(casts("Fireball"));
  if (fireball === undefined) throw new Error("Expected Fireball.");
  const [ready] = fireball.readyCalls ?? [];
  let questions = fireball.initialHoles ?? [];
  if (surface === "chatgpt") {
    const opened = await table.call(
      ready?.tool ?? "cast_spell",
      ready?.arguments ?? {},
    );
    // The ChatGPT surface's own text for the question names the sight rule.
    expect(opened.text).toContain(SIGHT_INSTRUCTION);
    questions = Schema.decodeUnknownSync(OpenedSchema)(opened.json).operation
      .result.envelope.frontier.holes;
  }
  const protection = questions.find(({ kind }) => kind === "spellTargetList");
  expect(protection).toMatchObject({
    choices: [ALLY, SKELETON],
    targetSightRequest: { kind: "actorSeesTarget", actorId: EVOKER },
  });
  return (targetIds: readonly string[], allySight?: Json) =>
    table.answer(fireball.subject, {
      kind: "spellTargetList",
      holeId: protection?.holeId,
      value: { targetIds },
      spatialFacts:
        allySight === undefined
          ? []
          : [
              {
                kind: "spellTarget",
                casterId: EVOKER,
                targetId: ALLY,
                sourceProcedureRef: protection?.sourceProcedureRef,
                ...allySight,
              },
            ],
    });
}

// classes.md:11534 (Sculpt Spells): "When you cast an Evocation spell that
// affects other creatures that you can see, you can choose a number of them
// equal to 1 plus the spell's level."
describe.each(SURFACES)("an Evoker's battle on the %s surface", (surface) => {
  it("protects only creatures the Evoker can see, through Shield, until the battle ends", async () => {
    await Table.play(surface, evokerAndUnseenSkeleton(), async (table) => {
      const protecting = await opensFireball(table, surface);
      // The Invisible Skeleton is refused, and the question stays open.
      expect((await protecting([UNSEEN])).operation.result.result).toEqual({
        tag: "invalid",
        message: `Choose 0 to 4 different creatures from: ${ALLY}, ${SKELETON}.`,
      });
      // The Evoker is an Orc, whose Darkvision reaches the ally in the dark.
      const burned = await table.settle(await protecting([ALLY], IN_THE_DARK), [
        fireballSaves(PROTECTED),
        fireballDamage,
      ]);
      expect(burned.operation.result.result?.tag).toBe("resolved");
      expect(hp(burned, SKELETON)).toBe(5);
      expect(hp(burned, UNSEEN)).toBe(0);
      const allyHp = hp(burned, ALLY);
      await table.endTurn();

      // The Skeleton's 14 hits AC 11; with Shield it misses.
      const hit = await table.act(
        ({ summary }) => summary.includes("with Shortsword"),
        [attacksFrom(EVOKER, 5), missesThroughShield, declines],
      );
      expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
      const shielded = await table.react(hit, "castTriggeredReactionSpell", []);
      expect(reactionIsAvailable(shielded, EVOKER)).toBe(false);
      expect(hp(shielded, EVOKER)).toBe(hp(hit, EVOKER));
      expect(hp(shielded, ALLY)).toBe(allyHp);
      await table.endTurn();
      await table.goesOn();
    });
  });

  it("doesn't take the Skeleton's sight of the ally for the Evoker's", async () => {
    await Table.play(surface, evokerAndUnseenSkeleton(), async (table) => {
      const protecting = await opensFireball(table, surface);
      const burned = await table.settle(
        await protecting([ALLY], {
          casterId: SKELETON,
          distanceFeet: 10,
          targetSightFacts: FOG,
        }),
        [fireballSaves(PROTECTED), fireballDamage],
      );
      expect(burned.operation.result.result?.tag).toBe("resolved");
      await table.goesOn();
    });
  });

  it("asks a Blinded Evoker for the saves at once, and the battle ends", async () => {
    await Table.play(
      surface,
      evokerAndUnseenSkeleton({ blinded: true }),
      async (table) => {
        const questions: Json[] = [];
        const burned = await table.act(casts("Fireball"), [
          noting(questions),
          fireballSaves(ROLLED_WELL),
          fireballDamage,
        ]);
        expect(questions.map(({ kind }) => kind)).toEqual([
          "savingThrowOutcome",
          "rolledDice",
        ]);
        expect(burned.operation.result.result?.tag).toBe("resolved");
        expect(hp(burned, SKELETON)).toBe(5);
        await table.goesOn();
      },
    );
  });

  it("refuses each wrong protection once, then cancels Fireball and the battle ends", async () => {
    await Table.play(surface, evokerAndUnseenSkeleton(), async (table) => {
      const protecting = await opensFireball(table, surface);
      const offered = `Choose 0 to 4 different creatures from: ${ALLY}, ${SKELETON}.`;
      const wrong: readonly [readonly string[], Json | undefined, string][] = [
        [[UNSEEN], undefined, offered],
        [[EVOKER], undefined, offered],
        [[ALLY, ALLY], undefined, offered],
        [[ALLY, SKELETON, UNSEEN, EVOKER, "nobody"], undefined, offered],
        [
          [ALLY],
          { distanceFeet: 10, targetSightFacts: FOG },
          `${ALLY}: The user can't see the target.`,
        ],
        [
          [ALLY],
          { targetSightFacts: FOG },
          `${ALLY}: sight facts for a protected creature need its distanceFeet.`,
        ],
      ];
      for (const [targetIds, allySight, message] of wrong) {
        expect(
          (await protecting(targetIds, allySight)).operation.result.result,
        ).toEqual({ tag: "invalid", message });
      }
      const state = await table.call("read_battle_state", {});
      const cancellation = Schema.decodeUnknownSync(CancellationSchema)(
        state.json,
      );
      const cancelled = await table.call("cancel_battle_action", {
        ...(
          cancellation.operation.result.actionCancellation ??
          cancellation.chatGptBattleOperations?.cancellation
        )?.arguments,
      });
      expect(cancelled.refused).toBe(false);
      expect(cancelled.text).toContain("battleActionCancelled");
      await table.goesOn();
    });
  });
});
