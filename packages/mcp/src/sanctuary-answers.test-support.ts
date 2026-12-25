// The table's answers to the Wisdom save that Sanctuary asks of a creature
// that targets the warded one with an attack roll.
import { Schema } from "effect";
import { attacksFrom } from "./damage-reaction-answers.test-support.ts";
import type { Answer, Json } from "./damage-reaction-table.test-support.ts";

const SanctuaryQuestionSchema = Schema.Struct({
  kind: Schema.Literal("targetingSaveInterdictionOutcome"),
  choices: Schema.Array(Schema.String),
  attack: Schema.Struct({
    actorId: Schema.String,
    selection: Schema.Record(Schema.String, Schema.Unknown),
  }),
});

/** The Sanctuary question, with the creatures it offers as new targets. */
export const sanctuaryQuestion = (hole: unknown) =>
  Schema.decodeUnknownSync(SanctuaryQuestionSchema)(hole);

const failsWith = (failedOutcome: Json): Json => ({
  value: {
    succeeded: false,
    d20TestRoll: { tag: "single", naturalD20: 2 },
    failedOutcome,
  },
});

/**
 * The save fails, and the attacker turns to this creature, which the table
 * places this many feet away.
 */
export const newTarget = (
  hole: unknown,
  targetId: string,
  distanceFeet: number,
): Json => {
  const { attack } = sanctuaryQuestion(hole);
  return failsWith({
    kind: "newTarget",
    replacementTargetKind: "attackRoll",
    targetId,
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId: attack.actorId,
        targetId,
        distanceFeet,
        ...attack.selection,
      },
    ],
  });
};

export const turnsTo =
  (targetId: string, distanceFeet: number): Answer =>
  (hole) =>
    hole.kind === "targetingSaveInterdictionOutcome"
      ? newTarget(hole, targetId, distanceFeet)
      : undefined;

export const losesTheAttack: Answer = (hole) =>
  hole.kind === "targetingSaveInterdictionOutcome"
    ? failsWith({ kind: "loseAttackOrSpell" })
    : undefined;

const SpellTargetListSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
});

/** The Cleric casts Sanctuary on this creature, within the spell's range. */
export const wards =
  (targetId: string): Answer =>
  (hole) => {
    if (hole.kind !== "spellTargetList") return undefined;
    const { casterId, sourceProcedureRef } = Schema.decodeUnknownSync(
      SpellTargetListSchema,
    )(hole).spellTargetSpatialFactRequest;
    return {
      value: { targetIds: [targetId] },
      spatialFacts: [
        { kind: "spellTarget", casterId, targetId, sourceProcedureRef },
      ],
    };
  };

const LandingSchema = Schema.Struct({
  attack: Schema.Struct({
    actorId: Schema.String,
    selection: Schema.Struct({ procedureRef: Schema.String }),
    requiresThrownWeaponLanding: Schema.Literal(true),
  }),
});
/** Throws at the creature; the weapon lands beside it. */
export const throwsAt = (targetId: string, distanceFeet: number): Answer =>
  attacksFrom(targetId, distanceFeet, (hole) => {
    const { attack } = Schema.decodeUnknownSync(LandingSchema)(hole);
    return [
      {
        kind: "thrownWeaponLanding",
        attackerId: attack.actorId,
        procedureRef: attack.selection.procedureRef,
        positionId: "beside-the-target",
      },
    ];
  });
