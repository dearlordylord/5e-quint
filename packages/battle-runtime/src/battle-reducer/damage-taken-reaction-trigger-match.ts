import type { MovementFeet } from "@dnd/shared/types";
import type { DamageTakenReactionTrigger } from "../damage-taken-reaction-trigger.ts";
import type {
  BattleInterruptCheckpointInput,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { combatantOnBattlefield } from "./away-from-battlefield.ts";
import { zeroHpLifecycleIsTerminal } from "./creature-state-leaves.ts";

/**
 * Whether the creature that dealt a window's damage is still there for a
 * Reaction to answer: on the battlefield (ASSUMPTIONS.md A119) and not dead,
 * though it may be dying (A73, A88). An earlier Reaction to the same damage can
 * have changed that. Only the offer asks this: a Reaction already taken goes on
 * (A190).
 */
export function damageSourceCanBeAnswered(
  state: BattleState,
  { damageSourceId }: { readonly damageSourceId: CombatantId },
): boolean {
  const source = combatantOnBattlefield(state, damageSourceId);
  return source !== undefined && !zeroHpLifecycleIsTerminal(source);
}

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
 * distance of the attack or spell that dealt the damage is such a report, but it
 * says nothing about the reactor's sight.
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
  const distance = reportedDistanceBetween(
    fact,
    candidate.reactorId,
    damageSourceId,
  );
  return distance === null
    ? damageSourceReportMeetsTrigger(fact, candidate, damageSourceId)
    : distanceMeetsTrigger(distance, candidate.trigger);
}

/** A distance alone settles only a trigger that needs no sight. */
function distanceMeetsTrigger(
  distance: MovementFeet,
  trigger: DamageTakenReactionTrigger,
): boolean {
  return distance <= trigger.rangeFeet && !trigger.requiresVisibleSource;
}

/** The table's own report of the damage source, made for this Reaction. */
function damageSourceReportMeetsTrigger(
  fact: BattleTargetSpatialFact,
  { trigger, reactorId, sourceProcedureRef }: DamageTakenReactionCandidate,
  damageSourceId: CombatantId,
): boolean {
  return (
    fact.kind === "damageSourceWithinReactionRange" &&
    fact.reactorId === reactorId &&
    fact.damageSourceId === damageSourceId &&
    fact.sourceProcedureRef === sourceProcedureRef &&
    fact.rangeFeet === trigger.rangeFeet &&
    (fact.reactorCanSeeSource || !trigger.requiresVisibleSource)
  );
}

/**
 * The distance between two creatures that an attack's or a spell's target fact
 * reports, whichever of the two attacked; null when it reports none.
 */
export function reportedDistanceBetween(
  fact: BattleTargetSpatialFact,
  one: CombatantId,
  other: CombatantId,
): MovementFeet | null {
  if (fact.kind !== "attackTargetDistance" && fact.kind !== "spellTarget") {
    return null;
  }
  const attackerId = fact.kind === "spellTarget" ? fact.casterId : fact.actorId;
  return attackIsBetween({ attackerId, targetId: fact.targetId }, one, other)
    ? (fact.distanceFeet ?? null)
    : null;
}

/** Whether one of the two creatures attacked the other. */
function attackIsBetween(
  attack: { readonly attackerId: CombatantId; readonly targetId: CombatantId },
  one: CombatantId,
  other: CombatantId,
): boolean {
  return (
    (attack.attackerId === one && attack.targetId === other) ||
    (attack.attackerId === other && attack.targetId === one)
  );
}
