// The questions a play leaves open, the wrong dice it gives them, and the
// dice that lower damage, for plays that answer what the tools ask.
import { Schema } from "effect";
import { expect } from "vitest";
import { castsAtWilling } from "./damage-reaction-answers.test-support.ts";
import type {
  Answer,
  Json,
  Table,
} from "./damage-reaction-table.test-support.ts";

/** Casts Resistance on the willing creature, against this damage type. */
export const wards = (
  targetId: string,
  damageType: string,
): readonly Answer[] => [
  castsAtWilling(targetId),
  (hole) =>
    hole.kind === "damageTypeChoice" ? { value: damageType } : undefined,
];

export const RESISTANCE_DIE = "Resistance damage reduction (1d4)";
/** Each time this question is asked, its dice roll the next of these. */
export const rollsFor =
  (label: string, ...rolls: (readonly number[])[]): Answer =>
  (hole) => {
    if (hole.kind !== "rolledDice" || hole.label !== label) return undefined;
    const results = rolls.shift();
    return results === undefined ? undefined : { value: [{ results }] };
  };

const ReductionSchema = Schema.Struct({
  kind: Schema.Literal("rolledDice"),
  spellDamageReduction: Schema.Struct({ targetId: Schema.String }),
});
/** The Resistance die of this creature rolls these. */
export const lowersDamageOf =
  (targetId: string, results: readonly number[]): Answer =>
  (hole) =>
    Schema.is(ReductionSchema)(hole) &&
    hole.spellDamageReduction.targetId === targetId
      ? { value: [{ results }] }
      : undefined;

const QuestionSchema = Schema.Struct({
  kind: Schema.String,
  holeId: Schema.String,
  label: Schema.String,
});
const OpenSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          holes: Schema.NonEmptyArray(QuestionSchema),
        }),
      }),
    }),
  }),
});
const RefusedSchema = Schema.Union([
  Schema.Struct({
    operation: Schema.Struct({
      result: Schema.Struct({
        result: Schema.Struct({
          tag: Schema.Literal("invalid"),
          message: Schema.String,
        }),
      }),
    }),
  }),
  Schema.Struct({
    operation: Schema.Struct({
      result: Schema.Struct({
        details: Schema.Struct({ message: Schema.String }),
      }),
    }),
  }),
]);

export async function openQuestion(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(OpenSchema)(json).operation.result.envelope
    .frontier.holes[0];
}

/** The play gives answers that leave a question open; returns its label. */
export async function leavesOpen(
  table: Table,
  played: Promise<unknown>,
): Promise<string> {
  await expect(played).rejects.toThrow("Nobody answers");
  return (await openQuestion(table)).label;
}

export const actsUpTo = (
  table: Table,
  match: Parameters<Table["act"]>[0],
  answers: readonly Answer[],
) => leavesOpen(table, table.act(match, answers));

/** Gives this wrong answer to the open question. It stays open. */
export async function refusal(table: Table, wrong: Json): Promise<string> {
  const { kind, holeId } = await openQuestion(table);
  const { json } = await table.tries({ kind, holeId, ...wrong });
  const refused =
    Schema.decodeUnknownSync(RefusedSchema)(json).operation.result;
  expect((await openQuestion(table)).holeId).toBe(holeId);
  return "result" in refused ? refused.result.message : refused.details.message;
}

/** Gives each wrong dice roll to the open question. It stays open. */
export async function refusals(
  table: Table,
  wrong: readonly (readonly number[])[],
): Promise<readonly string[]> {
  const messages: string[] = [];
  for (const results of wrong)
    messages.push(await refusal(table, { value: [{ results }] }));
  return messages;
}

const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({ actionCancellation: Schema.Unknown }),
  }),
});

/**
 * The open question comes after the dice and saves were taken, within a
 * Reaction, or within End Turn, so the act can't be cancelled; the table
 * answers it to go on.
 */
export async function cannotCancel(
  table: Table,
  reason:
    | "acceptedOutcome"
    | "checkpointProgress"
    | "nestedProcedure"
    | "runtimeProcedure" = "acceptedOutcome",
) {
  const { json } = await table.call("read_battle_state", {});
  expect(
    Schema.decodeUnknownSync(CancellationSchema)(json).operation.result
      .actionCancellation,
  ).toEqual({ kind: "unavailable", reason });
}

/** Answers the open question and what follows it, until the act is resolved. */
export const answersRest = async (table: Table, answers: readonly Answer[]) =>
  table.settle(await table.played("read_battle_state", {}), answers);

export const MISMATCH =
  "A die that lowers the damage doesn't match its question.";
export const WRONG_D4 = [[5], [1, 2]] as const;
export const RAY_DIE = "Source damage roll penalty (1d8)";
export const WRONG_D8 = [[9], [1, 2]] as const;

const OrderSchema = Schema.Struct({
  kind: Schema.Literal("simultaneousEffectOrder"),
  effects: Schema.Array(
    Schema.Struct({
      kind: Schema.String,
      useRef: Schema.optional(Schema.String),
    }),
  ),
});
/** The things that happen at the same time happen in the order they are listed. */
export const ordersAsListed: Answer = (hole) =>
  Schema.is(OrderSchema)(hole)
    ? {
        value: {
          effects: hole.effects.map(({ kind, useRef }) =>
            useRef === undefined ? { kind } : { kind, useRef },
          ),
        },
      }
    : undefined;

/** Moonbeam's Cylinder is centred on a point the table chooses. */
export const moonbeamAtAPoint: Answer = (hole) =>
  hole.kind === "spellAreaChoice"
    ? {
        value: {
          kind: "anchoredPointOriginCylinderArea",
          areaId: "moonbeam",
          originAnchor: { kind: "tableSelectedPoint" },
        },
      }
    : undefined;

/** The first spell a hit offers is cast, and any other is not. */
export const castsFirstOffered = (): Answer => {
  let cast = false;
  return (hole) => {
    if (hole.kind !== "triggeredUseDecision") return undefined;
    const value = cast ? "decline" : "use";
    cast = true;
    return { value };
  };
};

/** The spell deals this type of damage. */
export const dealsDamageOfType =
  (damageType: string): Answer =>
  (hole) =>
    hole.kind === "damageTypeChoice" ? { value: damageType } : undefined;

/** Spirit Guardians' Emanation spares nobody the caster names. */
export const guardiansAroundTheCaster: Answer = (hole) =>
  hole.kind === "spellAreaChoice"
    ? {
        value: {
          kind: "casterDesignatedSelfEmanationArea",
          areaId: "spirit-guardians",
          unaffectedCreatureIds: [],
        },
      }
    : undefined;
