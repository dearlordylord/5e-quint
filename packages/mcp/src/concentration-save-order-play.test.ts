// rules-glossary.md:1297: "If two or more things happen at the same time on a
// turn, the person at the game table—player or GM—whose turn it is decides the
// order in which those things happen."
// rules-glossary.md:453: "If the effect's creator loses Concentration, the
// effect ends."
// spells.md:810: "Whenever a target makes an attack roll or a saving throw
// before the spell ends, the target adds 1d4 to the attack roll or save."
// The battle takes the saves in the order of the damage (A229).
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createdBattle } from "./chosen-target-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  dealsOrdinaryDamage,
  failsSave,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";
import { castsAtOnly } from "./spell-target-answers.test-support.ts";

const CLERIC = "cleric";
const SORCERER = "sorcerer";
const WIZARD = "wizard";

/** The spell targets these creatures, each in range. */
const targets =
  (...targetIds: readonly string[]): Answer =>
  (hole) =>
    hole.kind === "spellTargetList"
      ? {
          value: { targetIds },
          spatialFacts: targetIds.flatMap((targetId) =>
            Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
              castsAtOnly(targetId)(hole)?.spatialFacts,
            ),
          ),
        }
      : undefined;

/** Nobody is near enough to react to the casting. */
const nobodyReacts: Answer = ifAsked((hole) =>
  hole.kind === "targetSpatialFacts" ? { spatialFacts: [] } : undefined,
);

/** Fireball catches the Cleric and then the Wizard, and both fail. */
const catchesClericThenWizard: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? {
        value: {
          area: {
            kind: "pointOriginSphereSaveDamageArea",
            originAnchor: { kind: "combatant", combatantId: CLERIC },
            affectedTargetIds: [CLERIC, WIZARD],
            objectIgnitionFacts: [],
          },
          outcomes: [CLERIC, WIZARD].map((targetId) => ({
            targetId,
            succeeded: false,
            withoutRoll: true,
          })),
        },
      }
    : undefined;

const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("available"),
          arguments: Schema.Record(Schema.String, Schema.Unknown),
        }),
        Schema.Struct({ kind: Schema.String }),
      ]),
    }),
  }),
});

/** The Cleric's trait leaves it 1 Hit Point. */
const keepsOneHitPoint: Answer = (hole) => {
  if (hole.kind !== "attackDamageDisposition") return undefined;
  const { choices } = Schema.decodeUnknownSync(
    Schema.Struct({
      choices: Schema.Array(
        Schema.Struct({
          kind: Schema.String,
          procedureRef: Schema.optionalKey(Schema.String),
        }),
      ),
    }),
  )(hole);
  return {
    value: choices.find(({ kind }) => kind === "zeroHitPointReplacement"),
  };
};

const SaveSchema = Schema.Struct({
  combatantId: Schema.String,
  targetBonuses: Schema.Array(Schema.Unknown),
});

/** The Cleric's Bless adds 1d4 to the save. */
const BlessDieSchema = Schema.Struct({
  sourceCombatantId: Schema.Literal(CLERIC),
  delta: Schema.Struct({
    dice: Schema.Literal(1),
    dieSize: Schema.Literal(4),
    sign: Schema.Literal("+"),
  }),
});

type Asked = { readonly saver: string; readonly blessDie: boolean };

/** Saves as told, and notes each save as it is asked. */
const saves = (
  succeeds: Readonly<Record<string, boolean>>,
  asked: Asked[],
): Answer =>
  Object.assign(
    (hole: Json) => {
      if (hole.kind !== "concentrationSavingThrow") return undefined;
      const { combatantId: saver, targetBonuses } =
        Schema.decodeUnknownSync(SaveSchema)(hole);
      asked.push({
        saver,
        blessDie: targetBonuses.some(Schema.is(BlessDieSchema)),
      });
      return {
        value: { succeeded: succeeds[saver] ?? true, withoutRoll: true },
      };
    },
    { isWaiting: () => false },
  );

/** Whether the battle shows the creature concentrating. */
const concentrates = async (table: Table, id: string): Promise<boolean> => {
  const { json } = await table.call("read_battle_state", {});
  const { combatants } =
    Schema.decodeUnknownSync(CheckpointSchema)(json).operation.result.envelope
      .checkpoint;
  const creature = combatants.find(({ combatantId }) => combatantId === id);
  if (creature === undefined) throw new Error(`Expected ${id} in the battle.`);
  return creature.concentrating;
};

const CheckpointSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              concentrating: Schema.Boolean,
            }),
          ),
        }),
      }),
    }),
  }),
});

/**
 * The Cleric blesses itself and the Wizard, the Wizard holds the Ogre, and the
 * Sorcerer's Fireball catches both casters.
 */
async function fireballOnBoth(
  table: Table,
  concentrationAnswers: readonly Answer[],
) {
  await table.act(casts("Bless"), [nobodyReacts, targets(CLERIC, WIZARD)]);
  await table.endTurn();
  await table.act(casts("Hold Monster"), [
    nobodyReacts,
    targets(OGRE),
    failsSave(OGRE),
  ]);
  await table.endTurn();
  return table.act(casts("Fireball"), [
    nobodyReacts,
    catchesClericThenWizard,
    rollsSpellDamage(2, 2, 2, 2, 2, 2, 2, 2),
    ...concentrationAnswers,
  ]);
}

describe.each(SURFACES)(
  "two Concentration saves from one Fireball on the %s surface",
  (surface) => {
    it("asks the Cleric first, and the Wizard's save has no d4 once Bless ends", async () => {
      await Table.play(
        surface,
        createdBattle([CLERIC, WIZARD, SORCERER]),
        async (table) => {
          const asked: Asked[] = [];
          await fireballOnBoth(table, [
            saves({ [CLERIC]: false, [WIZARD]: true }, asked),
          ]);
          expect(asked).toEqual([
            { saver: CLERIC, blessDie: true },
            { saver: WIZARD, blessDie: false },
          ]);
          expect(await concentrates(table, CLERIC)).toBe(false);
          expect(await concentrates(table, WIZARD)).toBe(true);
          await table.goesOn();
        },
      );
    });

    it("keeps the d4 on the Wizard's save when the Cleric keeps Bless", async () => {
      await Table.play(
        surface,
        createdBattle([CLERIC, WIZARD, SORCERER]),
        async (table) => {
          const asked: Asked[] = [];
          await fireballOnBoth(table, [saves({}, asked)]);
          expect(asked).toEqual([
            { saver: CLERIC, blessDie: true },
            { saver: WIZARD, blessDie: true },
          ]);
          expect(await concentrates(table, CLERIC)).toBe(true);
          await table.goesOn();
        },
      );
    });

    it("asks no save of a Cleric that drops to 0, and the Wizard's save has no d4", async () => {
      await Table.play(
        surface,
        createdBattle([CLERIC, WIZARD, SORCERER], { currentHp: { cleric: 5 } }),
        async (table) => {
          const asked: Asked[] = [];
          await fireballOnBoth(table, [dealsOrdinaryDamage, saves({}, asked)]);
          expect(asked).toEqual([{ saver: WIZARD, blessDie: false }]);
          expect(await concentrates(table, CLERIC)).toBe(false);
          expect(await concentrates(table, WIZARD)).toBe(true);
          await table.goesOn();
        },
      );
    });

    it("refuses the Wizard's save while the Cleric's is asked, and the battle goes on", async () => {
      await Table.play(
        surface,
        createdBattle([CLERIC, WIZARD, SORCERER]),
        async (table) => {
          await expect(fireballOnBoth(table, [])).rejects.toThrow(
            "Nobody answers",
          );
          const open = await table.played("read_battle_state", {});
          const { holes = [] } = open.operation.result.envelope.frontier;
          expect(holes.map(({ kind }) => kind)).toEqual([
            "concentrationSavingThrow",
          ]);
          const early = await table.tries({
            kind: "concentrationSavingThrow",
            holeId: `battle:concentration:saving-throw:${WIZARD}`,
            value: { succeeded: true, withoutRoll: true },
          });
          expect(early.refused).toBe(true);
          expect(early.text).toContain(
            "Battle fill does not match the current Hole frontier.",
          );
          const ended = await table.call("end_battle", {});
          expect(ended.text).toContain(
            "Cannot end battle with pending battle fills.",
          );
          // The damage is rolled, so the Fireball can't be taken back.
          const { actionCancellation } = Schema.decodeUnknownSync(
            CancellationSchema,
          )((await table.call("read_battle_state", {})).json).operation.result;
          expect(actionCancellation).toEqual({ kind: "unavailable" });
          const cancelled = await table.call("cancel_battle_action", {
            expectedSelectionId: "battle-action-selection:3",
          });
          expect(cancelled.refused).toBe(true);
          expect(cancelled.text).toContain(
            "BATTLE_ACTION_CANCELLATION_UNAVAILABLE",
          );
          const asked: Asked[] = [];
          const answers = saves({ [CLERIC]: false }, asked);
          const [clericSave] = holes;
          if (clericSave === undefined) throw new Error("Expected a save.");
          const clericFill = {
            kind: clericSave.kind,
            holeId: clericSave.holeId,
            ...answers(clericSave),
          };
          const afterCleric = await table.answer(
            open.operation.result.envelope.frontier.replaySubject,
            clericFill,
          );
          const twice = await table.tries(clericFill);
          expect(twice.refused).toBe(true);
          expect(twice.text).toContain(
            "Battle fill does not match the current Hole frontier.",
          );
          await table.settle(afterCleric, [answers]);
          expect(asked).toEqual([
            { saver: CLERIC, blessDie: true },
            { saver: WIZARD, blessDie: false },
          ]);
          await table.goesOn();
        },
      );
    });

    it("refuses a save of the Cleric that dropped to 0, and the battle goes on", async () => {
      await Table.play(
        surface,
        createdBattle([CLERIC, WIZARD, SORCERER], { currentHp: { cleric: 5 } }),
        async (table) => {
          await expect(
            fireballOnBoth(table, [dealsOrdinaryDamage]),
          ).rejects.toThrow("Nobody answers");
          const fallen = await table.tries({
            kind: "concentrationSavingThrow",
            holeId: `battle:concentration:saving-throw:${CLERIC}`,
            value: { succeeded: true, withoutRoll: true },
          });
          expect(fallen.refused).toBe(true);
          expect(fallen.text).toContain(
            "Battle fill does not match the current Hole frontier.",
          );
          const asked: Asked[] = [];
          await table.settle(await table.played("read_battle_state", {}), [
            saves({}, asked),
          ]);
          expect(asked).toEqual([{ saver: WIZARD, blessDie: false }]);
          await table.goesOn();
        },
      );
    });

    it("asks the Cleric's save first when it keeps 1 Hit Point instead", async () => {
      await Table.play(
        surface,
        createdBattle([CLERIC, WIZARD, SORCERER], { currentHp: { cleric: 5 } }),
        async (table) => {
          const asked: Asked[] = [];
          await fireballOnBoth(table, [
            keepsOneHitPoint,
            saves({ [CLERIC]: false }, asked),
          ]);
          expect(asked).toEqual([
            { saver: CLERIC, blessDie: true },
            { saver: WIZARD, blessDie: false },
          ]);
          await table.goesOn();
        },
      );
    });
  },
);
