// .references/srd-5.2.1/playing-the-game.md:287: "If you don't want to resist
// the effect, you can choose to fail the save without rolling."
// .references/srd-5.2.1/monsters-A-Z.md:13797 (Rakshasa, Greater Magic
// Resistance): "The rakshasa automatically succeeds on saving throws against
// spells and other magical effects". ASSUMPTIONS.md A153: it may still choose
// to fail, also against Sanctuary.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  RAKSHASA,
  SECOND_CASTER,
  clericSorcererAndRakshasa,
} from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  castsAt,
  rolls,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { connected } from "./surface-connection.test-support.ts";

type Played = Awaited<ReturnType<Table["played"]>>;

const CHOICE_TEXT = "without rolling, unless its player chooses to fail.";
const CHOSEN_FAILURE_TEXT =
  "For a failure its player chooses, give succeeded false and withoutRoll true, with no d20TestRoll";
const REFUSAL = `${RAKSHASA} automatically succeeds on this saving throw; its outcome is a success without a roll, or a failure without a roll if it chooses to fail.`;

const InstructionsSchema = Schema.Struct({
  chatGptBattleOperations: Schema.Struct({
    inputs: Schema.Array(
      Schema.Struct({ instructions: Schema.Array(Schema.String) }),
    ),
  }),
});

/** What tools/list says about the input of fill_battle_hole. */
async function fillDescription(): Promise<string> {
  const { client, close } = await connected("regular");
  try {
    const { tools } = await client.listTools();
    const fill = tools.find(({ name }) => name === "fill_battle_hole");
    return JSON.stringify(fill?.inputSchema);
  } finally {
    await close();
  }
}

/** All that the tools tell the host about the open question. */
async function textOf(table: Table, surface: string): Promise<string> {
  if (surface !== "chatgpt") return fillDescription();
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(InstructionsSchema)(json)
    .chatGptBattleOperations.inputs.flatMap(({ instructions }) => instructions)
    .join(" ");
}

/** Takes the act and gives these answers, which leave a question open. */
async function leavesOpen(
  table: Table,
  act: Parameters<Table["act"]>[0],
  answers: readonly Answer[],
): Promise<Played> {
  await expect(table.act(act, answers)).rejects.toThrow("Nobody answers");
  return table.played("read_battle_state", {});
}

/** The one open question of this kind. */
function question(open: Played, kind: string): Json {
  const found = open.operation.result.envelope.frontier.holes?.find(
    (hole) => hole.kind === kind,
  );
  if (found === undefined) throw new Error(`Nobody asks ${kind}.`);
  return found;
}

/** The Cleric wards itself with Sanctuary. */
const wardsItself: Answer = (hole) => {
  if (hole.kind !== "spellTargetList") return undefined;
  const { spellTargetSpatialFactRequest } = Schema.decodeUnknownSync(
    Schema.Struct({
      spellTargetSpatialFactRequest: Schema.Struct({
        sourceProcedureRef: Schema.String,
      }),
    }),
  )(hole);
  return {
    value: { targetIds: [CASTER] },
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId: CASTER,
        targetId: CASTER,
        sourceProcedureRef: spellTargetSpatialFactRequest.sourceProcedureRef,
      },
    ],
  };
};

/** The warded creature's attacker turns on the Sorcerer, 5 feet from it. */
function turnsOnTheSorcerer(ward: Json): Json {
  const { attack } = Schema.decodeUnknownSync(
    Schema.Struct({
      attack: Schema.Struct({
        actorId: Schema.String,
        selection: Schema.Record(Schema.String, Schema.Unknown),
      }),
    }),
  )(ward);
  return {
    kind: "newTarget",
    targetId: SECOND_CASTER,
    replacementTargetKind: "attackRoll",
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId: attack.actorId,
        targetId: SECOND_CASTER,
        distanceFeet: 5,
        ...attack.selection,
      },
    ],
  };
}

const rolledThree = { tag: "single", naturalD20: 3 };

describe.each(SURFACES)(
  "a Rakshasa that chooses to fail on the %s surface",
  (surface) => {
    it("fails Sacred Flame's and Sanctuary's saves by what the tools say, through Shield, until the battle ends", async () => {
      await Table.play(surface, clericSorcererAndRakshasa(), async (table) => {
        table.failOnUnaskedAnswers();
        // Sacred Flame asks for the Rakshasa's save, which it succeeds without
        // rolling unless it chooses to fail.
        const flame = await leavesOpen(table, casts("Sacred Flame"), [
          castsAt(RAKSHASA),
        ]);
        const save = question(flame, "savingThrowOutcome");
        expect(save.targetAutomaticSuccesses).toEqual([RAKSHASA]);
        const saveText = await textOf(table, surface);
        expect(saveText).toContain(CHOICE_TEXT);
        expect(saveText).toContain(CHOSEN_FAILURE_TEXT);

        // A rolled failure is refused, and the refusal gives both answers.
        const rolled = await table.tries({
          kind: "savingThrowOutcome",
          holeId: save.holeId,
          value: {
            outcomes: [
              {
                targetId: RAKSHASA,
                succeeded: false,
                d20TestRoll: rolledThree,
              },
            ],
          },
        });
        expect(rolled.text).toContain(REFUSAL);

        // It chooses to fail, and the radiance burns it.
        const before = hitPointsOf(flame, RAKSHASA);
        const burnt = await table.settle(
          await table.answer(undefined, {
            kind: "savingThrowOutcome",
            holeId: save.holeId,
            value: {
              outcomes: [
                { targetId: RAKSHASA, succeeded: false, withoutRoll: true },
              ],
            },
          }),
          [rollsSpellDamage(4, 4)],
        );
        expect(burnt.operation.result.result?.tag).toBe("resolved");
        expect(hitPointsOf(burnt, RAKSHASA)).toBe(Number(before) - 8);

        // The Cleric wards itself, and the Sorcerer passes.
        await table.act(casts("Sanctuary"), [wardsItself]);
        await table.endTurn();
        await table.endTurn();

        // The Rakshasa punches at the Cleric, and Sanctuary asks for its save.
        const aimed = await leavesOpen(
          table,
          casts("Attack action with Unarmed Strike"),
          [attacksFrom(CASTER, 5)],
        );
        const ward = question(aimed, "targetingSaveInterdictionOutcome");
        expect(ward).toMatchObject({
          triggeringCombatantId: RAKSHASA,
          automaticSuccess: true,
        });
        const wardText = await textOf(table, surface);
        expect(wardText).toContain(CHOICE_TEXT);
        expect(wardText).toContain(CHOSEN_FAILURE_TEXT);
        const rolledWard = await table.tries({
          kind: "targetingSaveInterdictionOutcome",
          holeId: ward.holeId,
          value: {
            succeeded: false,
            d20TestRoll: rolledThree,
            failedOutcome: { kind: "loseAttackOrSpell" },
          },
        });
        expect(rolledWard.text).toContain(REFUSAL);

        // It chooses to fail and turns on the Sorcerer, whose Shield stops it.
        const hit = await table.settle(
          await table.answer(undefined, {
            kind: "targetingSaveInterdictionOutcome",
            holeId: ward.holeId,
            value: {
              succeeded: false,
              withoutRoll: true,
              failedOutcome: turnsOnTheSorcerer(ward),
            },
          }),
          [rolls(14)],
        );
        expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
        const shielded = await table.react(
          hit,
          "castTriggeredReactionSpell",
          [],
        );
        expect(reactionIsAvailable(shielded, SECOND_CASTER)).toBe(false);
        expect(hitPointsOf(shielded, SECOND_CASTER)).toBe(
          hitPointsOf(hit, SECOND_CASTER),
        );
        expect(hitPointsOf(shielded, CASTER)).toBe(hitPointsOf(hit, CASTER));
        await table.goesOn();
      });
    });
  },
);
