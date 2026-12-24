// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.failed-saving-throw-reaction-reroll
// RAW: .references/srd-5.2.1/classes.md:914-916, Level 7: Countercharm.
import { combatantId } from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { bardCreationAtLevel } from "../../character-creation-runtime/src/bard-feature-sdk.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  legalFighterBuild,
  levelFiveWizardBuild,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  attacksFrom,
  declines,
  noting,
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

const WIZARD = "wizard";
const BARD = "bard";
const FIGHTER = "fighter";
const SKELETON = "skeleton";
const REACTION_REROLL = "failed_saving_throw_reaction_reroll";

/**
 * A Wizard 5 with Charm Person and Shield, a Bard 7, a Fighter 5 and a
 * Skeleton.
 */
function countercharmBattle(): Battle {
  const characters = [
    characterSheet({
      characterIdText: "character:wizard",
      combatantId: combatantId(WIZARD),
      build: levelFiveWizardBuild({
        preparedSpells: [unitId("charm_person"), unitId("shield")],
      }),
      initiative: 20,
    }),
    characterSheet({
      characterIdText: "character:bard",
      combatantId: combatantId(BARD),
      build: bardCreationAtLevel(7, unitLibrary).build,
      initiative: 15,
    }),
    characterSheet({
      characterIdText: "character:fighter",
      combatantId: combatantId(FIGHTER),
      build: legalFighterBuild(5),
      initiative: 12,
    }),
  ];
  return {
    session: battleSessionFromSheets({
      battleIdText: "battle:countercharm-play",
      characters,
      monsters: [
        monsterBattleInput(
          combatantId(SKELETON),
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ],
    }),
    sheets: characters.flatMap(({ sheet }) =>
      hasCreationHistory(sheet) ? [sheet] : [],
    ),
  };
}

/** Whether the sheet has the history of its creation, which a session keeps. */
const hasCreationHistory = (
  sheet: ReturnType<typeof characterSheet>["sheet"],
): sheet is CharacterSheet => sheet.build.development !== undefined;

const SpellTargetListHoleSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
  relationshipFactRequest: Schema.optionalKey(
    Schema.Struct({
      kind: Schema.String,
      casterId: Schema.String,
      sourceProcedureRef: Schema.String,
    }),
  ),
});

/** Charm Person's one target, which the table says is hostile to the caster. */
const charmsOne =
  (targetId: string): Answer =>
  (hole) => {
    if (hole.kind !== "spellTargetList") return undefined;
    const { spellTargetSpatialFactRequest: request, relationshipFactRequest } =
      Schema.decodeUnknownSync(SpellTargetListHoleSchema)(hole);
    return {
      value: { targetIds: [targetId] },
      ...(relationshipFactRequest === undefined
        ? {}
        : {
            relationshipFacts: [
              {
                kind: relationshipFactRequest.kind,
                casterId: relationshipFactRequest.casterId,
                targetId,
                sourceProcedureRef: relationshipFactRequest.sourceProcedureRef,
                targetIsHostileToCaster: true,
              },
            ],
          }),
      spatialFacts: [
        {
          kind: "spellTarget",
          casterId: request.casterId,
          targetId,
          sourceProcedureRef: request.sourceProcedureRef,
        },
      ],
    };
  };

const twoD20s = (first: number, second: number) => ({
  tag: "multiple",
  first,
  second,
  rollMode: "advantage",
});

/** The Bard fails Charm Person's save, which has Advantage in a fight. */
const failedSave = {
  targetId: BARD,
  succeeded: false,
  d20TestRoll: twoD20s(3, 2),
};

const offersCountercharm = (hole: Json): boolean =>
  Array.isArray(hole.failedSavingThrowReactionRerolls);

/**
 * The Bard's save: failed at first, and once Countercharm is offered, the
 * reroll that this answer gives.
 */
const savesWith =
  (reroll: Json | undefined): Answer =>
  (hole) => {
    if (hole.kind !== "savingThrowOutcome") return undefined;
    const outcome =
      reroll !== undefined && offersCountercharm(hole)
        ? { ...failedSave, d20TestRerolls: [reroll] }
        : failedSave;
    return { value: { outcomes: [outcome] } };
  };

/** Countercharm's reroll, with the new roll the Bard makes. */
const countercharm = (d20TestRoll: Json, succeeded: boolean) => ({
  kind: "reroll",
  effectKind: REACTION_REROLL,
  reactorId: BARD,
  replacement: { succeeded, d20TestRoll },
});

const rolledD20 = (naturalD20: number) => ({ tag: "single", naturalD20 });

const attackRolls =
  (total: number): Answer =>
  (hole) =>
    hole.kind === "attackRoll"
      ? { value: { total, d20TestRoll: rolledD20(total - 4) } }
      : undefined;

type Played = Awaited<ReturnType<Table["act"]>>;

const ConditionsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              conditions: Schema.Array(Schema.Unknown),
            }),
          ),
        }),
      }),
    }),
  }),
});

/** The creature's conditions, as read_battle_state reports them. */
async function conditionsOf(table: Table, id: string): Promise<string> {
  const { refused, text, json } = await table.call("read_battle_state", {});
  if (refused) throw new Error(`read_battle_state: ${text}`);
  const creature = Schema.decodeUnknownSync(ConditionsSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  );
  if (creature === undefined) throw new Error(`No ${id} in the battle.`);
  return JSON.stringify(creature.conditions);
}

const hpOf = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.hp;

/** The reason an answer is refused, or "" when it is accepted. */
async function refusal(answered: Promise<Played>): Promise<string> {
  try {
    const { result } = (await answered).operation.result;
    return result?.tag === "invalid" ? (result.message ?? "invalid") : "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** Starts the act through its ready call and leaves its first question open. */
async function opens(
  table: Table,
  match: Parameters<Table["act"]>[0],
): Promise<void> {
  const act = (await table.acts()).find(match);
  const [ready] = act?.readyCalls ?? [];
  if (ready === undefined) throw new Error("The act has no ready call.");
  const opened = await table.played(ready.tool, ready.arguments);
  expect(opened.operation.result.envelope.frontier.kind).toBe("holes");
}

/**
 * What the session says about cancelling the pending action: the selection
 * cancel_battle_action names, or why it can't be cancelled.
 */
async function cancellationOf(
  table: Table,
): Promise<
  | { readonly kind: "available"; readonly expectedSelectionId: string }
  | { readonly kind: "unavailable"; readonly reason: string }
> {
  // A regular host reads it with the battle state, a ChatGPT host with the
  // play session.
  const text = [
    (await table.call("read_play_session", {})).text,
    (await table.call("read_battle_state", {})).text,
  ].join("\n");
  const available = /"expectedSelectionId":"([^"]+)"/u.exec(text)?.[1];
  if (available !== undefined)
    return { kind: "available", expectedSelectionId: available };
  const reason = /"kind":"unavailable","reason":"([A-Za-z]+)"/u.exec(text)?.[1];
  if (reason === undefined) throw new Error(`No cancellation in ${text}`);
  return { kind: "unavailable", reason };
}

const ReactionSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              reactionAvailable: Schema.Boolean,
            }),
          ),
        }),
      }),
    }),
  }),
});

async function reactionOf(
  table: Table,
  id: string,
): Promise<boolean | undefined> {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(ReactionSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.reactionAvailable;
}

/** The responder lets the Reaction window pass, as this surface does. */
async function declinesReaction(
  table: Table,
  surface: (typeof SURFACES)[number],
  offered: Played,
  responderId: string,
): Promise<Played> {
  const { decisionHole, replaySubject } =
    offered.operation.result.envelope.frontier;
  if (decisionHole === undefined) throw new Error("No Reaction is offered.");
  const fill = {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: { kind: "decline", responderId },
  };
  const ready = offered.chatGptBattleOperations?.readyCalls?.find(
    ({ tool }) => tool === "decline_reaction",
  );
  if (surface === "chatgpt") {
    if (ready === undefined) throw new Error("decline_reaction isn't ready.");
    expect(ready.arguments).toEqual({ fill });
    return table.settle(await table.played(ready.tool, ready.arguments), []);
  }
  return table.settle(await table.answer(replaySubject, fill), []);
}

describe.each(SURFACES)("Countercharm on the %s surface", (surface) => {
  it("rerolls the Bard's failed save against Charm Person, through Shield, until the battle ends", async () => {
    await Table.play(surface, countercharmBattle(), async (table) => {
      // The Bard fails the save, and the save is asked again with Countercharm.
      const questions: Json[] = [];
      await expect(
        table.act(casts("Charm Person"), [
          noting(questions),
          charmsOne(BARD),
          savesWith(countercharm(rolledD20(18), true)),
        ]),
      ).rejects.toThrow(
        "A failed saving throw Reaction reroll's new roll must have the mode the hole states",
      );
      const reasked = questions.filter(
        (hole) =>
          hole.kind === "savingThrowOutcome" && offersCountercharm(hole),
      );
      expect(reasked.at(-1)?.failedSavingThrowReactionRerolls).toEqual([
        expect.objectContaining({
          effectKind: REACTION_REROLL,
          reactorId: BARD,
          rollerId: BARD,
          rangeFeet: 30,
          reactorWithinRangeFact: "notRequired",
          newRollMode: "advantage",
        }),
      ]);
      const save = reasked.at(-1);
      if (save === undefined) throw new Error("Countercharm wasn't offered.");

      // The new roll with Advantage succeeds: the Bard isn't Charmed, and its
      // Reaction is spent.
      const rerolled = await table.settle(
        await table.answer(undefined, {
          kind: "savingThrowOutcome",
          holeId: save.holeId,
          value: {
            outcomes: [
              {
                ...failedSave,
                d20TestRerolls: [countercharm(twoD20s(17, 9), true)],
              },
            ],
          },
        }),
        [],
      );
      expect(rerolled.operation.result.result?.tag).toBe("resolved");
      expect(reactionIsAvailable(rerolled, BARD)).toBe(false);
      expect(await conditionsOf(table, BARD)).not.toContain("charmed");
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();

      // The Skeleton's 14 hits the Wizard; with Shield it misses.
      const hit = await table.act(
        ({ summary }) => summary.includes("with Shortsword"),
        [attacksFrom(WIZARD, 5), attackRolls(14), declines],
      );
      expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
      const shielded = await table.react(hit, "castTriggeredReactionSpell", []);
      expect(reactionIsAvailable(shielded, WIZARD)).toBe(false);
      // The Bard has its Reaction again since its turn, and lets the hit be.
      const declined = await declinesReaction(table, surface, shielded, BARD);
      expect(declined.operation.result.result?.tag).toBe("resolved");
      expect(hpOf(declined, WIZARD)).toBe(hpOf(hit, WIZARD));
      await table.goesOn();
    });
  });

  it("leaves the Bard Charmed when the Bard declines Countercharm", async () => {
    await Table.play(surface, countercharmBattle(), async (table) => {
      const declined = await table.act(casts("Charm Person"), [
        charmsOne(BARD),
        savesWith({ kind: "decline", effectKind: REACTION_REROLL }),
      ]);
      expect(declined.operation.result.result?.tag).toBe("resolved");
      expect(reactionIsAvailable(declined, BARD)).toBe(true);
      expect(await conditionsOf(table, BARD)).toContain("charmed");
    });
  });

  // classes.md:916: "If you or a creature within 30 feet of you fails a
  // saving throw ..., you can take a Reaction to cause the save to be rerolled,
  // and the new roll has Advantage."
  it("refuses each wrong answer to the Fighter's Countercharm question, and the battle still ends", async () => {
    await Table.play(surface, countercharmBattle(), async (table) => {
      const fighterFails = {
        targetId: FIGHTER,
        succeeded: false,
        d20TestRoll: twoD20s(3, 2),
      };
      // On the ChatGPT surface, Charm Person's first question can be
      // cancelled, and the spell cast again. A regular host has nothing
      // pending before its first answer.
      if (surface === "chatgpt") {
        await opens(table, casts("Charm Person"));
        const pending = await cancellationOf(table);
        if (pending.kind !== "available") throw new Error(pending.reason);
        const cancelled = await table.call("cancel_battle_action", {
          expectedSelectionId: pending.expectedSelectionId,
        });
        expect(cancelled.refused).toBe(false);
        expect(cancelled.text).toContain("battleActionCancelled");
      }

      const questions: Json[] = [];
      await expect(
        table.act(casts("Charm Person"), [
          noting(questions),
          charmsOne(FIGHTER),
          (hole) =>
            hole.kind === "savingThrowOutcome" && !offersCountercharm(hole)
              ? { value: { outcomes: [fighterFails] } }
              : undefined,
        ]),
      ).rejects.toThrow("Nobody answers");
      const save = questions.find(
        (hole) =>
          hole.kind === "savingThrowOutcome" && offersCountercharm(hole),
      );
      if (save === undefined) throw new Error("Countercharm wasn't offered.");
      expect(save.failedSavingThrowReactionRerolls).toEqual([
        expect.objectContaining({
          reactorId: BARD,
          rollerId: FIGHTER,
          reactorWithinRangeFact: "required",
        }),
      ]);
      const answer = (outcome: Json) =>
        refusal(
          table.answer(undefined, {
            kind: "savingThrowOutcome",
            holeId: save.holeId,
            value: { outcomes: [outcome] },
          }),
        );
      const reroll = {
        ...countercharm(twoD20s(17, 9), true),
        reactorWithinRange: true,
      };
      const { reactorWithinRange: _range, ...withoutRange } = reroll;
      // The Fighter's save needs the table's word that it is within 30 feet.
      expect(
        await answer({ ...fighterFails, d20TestRerolls: [withoutRange] }),
      ).toContain("must state that the roller is within its range");
      expect(
        await answer({
          ...fighterFails,
          d20TestRerolls: [
            {
              ...reroll,
              replacement: { succeeded: true, d20TestRoll: rolledD20(17) },
            },
          ],
        }),
      ).toContain("new roll must have the mode the hole states");
      expect(
        await answer({
          ...fighterFails,
          succeeded: true,
          d20TestRerolls: [reroll],
        }),
      ).toContain("A hole asked again keeps its accepted fill");
      expect(
        await answer({
          ...fighterFails,
          d20TestRerolls: [{ ...reroll, reactorId: WIZARD }],
        }),
      ).toContain("needs a reactor the hole offers it to");
      const { replacement: _replacement, ...withoutRoll } = reroll;
      expect(
        await answer({ ...fighterFails, d20TestRerolls: [withoutRoll] }),
      ).not.toBe("");

      // A save that was rolled stays: the cast can't be cancelled now. The
      // Bard takes Countercharm with the range fact, and the battle ends.
      expect(await cancellationOf(table)).toEqual({
        kind: "unavailable",
        reason: "acceptedOutcome",
      });
      expect(await answer({ ...fighterFails, d20TestRerolls: [reroll] })).toBe(
        "",
      );
      expect(await conditionsOf(table, FIGHTER)).not.toContain("charmed");
      expect(await reactionOf(table, BARD)).toBe(false);
      await table.goesOn();
    });
  });
});
