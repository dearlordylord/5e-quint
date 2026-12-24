import type { DamageTakenReactionTrigger } from "../damage-taken-reaction-trigger.ts";
import type {
  BattleInterruptCheckpointInput,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";

/** One reactor's damage-taken Reaction, asked about at an afterDamage window. */
export type DamageTakenReactionCandidate = {
  readonly trigger: DamageTakenReactionTrigger;
  readonly reactorId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};

/**
 * Whether a damage-taken Reaction's trigger holds at a window: the reactor took
 * damage above 0 from another creature, and the table reports that creature
 * within the trigger's range (and seen, when the trigger needs sight). The
 * distance of the attack that dealt the damage is such a report, but it says
 * nothing about the reactor's sight.
 */
export function damageTakenReactionTriggerMatches(
  candidate: DamageTakenReactionCandidate,
  frame: BattleInterruptCheckpointInput,
): boolean {
  if (
    frame.trigger !== "afterDamage" ||
    Number(frame.damageAmount) <= 0 ||
    frame.damagedId !== candidate.reactorId ||
    frame.damageSourceId === frame.damagedId
  ) {
    return false;
  }
  const damageSourceId = frame.damageSourceId;
  return frame.reactionSpellTargetFacts.some((fact) =>
    damageSourceFactMeetsTrigger(fact, candidate, damageSourceId),
  );
}

function damageSourceFactMeetsTrigger(
  fact: BattleTargetSpatialFact,
  candidate: DamageTakenReactionCandidate,
  damageSourceId: CombatantId,
): boolean {
  if (fact.kind === "attackTargetDistance") {
    return (
      fact.actorId === damageSourceId &&
      fact.targetId === candidate.reactorId &&
      fact.distanceFeet <= candidate.trigger.rangeFeet &&
      !candidate.trigger.requiresVisibleSource
    );
  }
  return (
    fact.kind === "damageSourceWithinReactionRange" &&
    fact.reactorId === candidate.reactorId &&
    fact.damageSourceId === damageSourceId &&
    fact.sourceProcedureRef === candidate.sourceProcedureRef &&
    fact.rangeFeet === candidate.trigger.rangeFeet &&
    (fact.reactorCanSeeSource || !candidate.trigger.requiresVisibleSource)
  );
}
