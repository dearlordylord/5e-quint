// The interrupt decisions with which a creature takes a Reaction that a play was
// offered.
import type { Json } from "./damage-reaction-prepared-answers.test-support.ts";

/** The tool with which a ChatGPT host takes a Reaction that lowers this. */
export const REDUCTION_TOOLS = {
  attackDamageReduction: "reduce_attack_damage",
  attackRollReduction: "reduce_attack_roll",
  damageRollReduction: "reduce_damage_roll",
  fallDamageReduction: "reduce_fall_damage",
} as const;

/** Takes the offered Reaction that this subject names. */
export function takesFill(holeId: string, subject: Json) {
  const {
    tag: _tag,
    actorId: _actorId,
    reactorId,
    readiedSpellCasterId,
    readiedMovementActorId,
    targetId,
    distanceFeet: _distanceFeet,
    command: kind,
    ...selection
  } = subject;
  return {
    kind: "interruptDecision",
    holeId,
    value: {
      kind: "resolve",
      responderId: reactorId ?? readiedSpellCasterId ?? readiedMovementActorId,
      choice:
        kind === "castTriggeredReactionSpell" || kind === "releaseReadiedSpell"
          ? { kind, procedureRef: selection.procedureRef, fills: [] }
          : kind === "releaseReadiedMovement"
            ? { kind, fills: [] }
            : kind === "releaseReadiedAttack"
              ? {
                  kind,
                  targetId,
                  procedureRef: selection.procedureRef,
                  fills: [],
                }
              : { kind, selection, fills: [] },
    },
  };
}

/** Takes the Reaction that lowers a roll or damage, with these dice. */
export function reducesFill(
  holeId: string,
  responderId: string,
  taken: {
    readonly modifierKind: string;
    readonly procedureRef: unknown;
    readonly initialHoles: readonly Json[];
    readonly results: readonly number[];
  },
) {
  const { modifierKind, procedureRef, initialHoles, results } = taken;
  return {
    kind: "interruptDecision",
    holeId,
    value: {
      kind: "resolve",
      responderId,
      choice: {
        kind: "reactionRollOrDamageReduction",
        procedureRef,
        modifierKind,
        fills: initialHoles.map(({ kind, holeId }) => ({
          kind,
          holeId,
          value: [{ results }],
        })),
      },
    },
  };
}
