import type { BattleState } from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { combatantCanTakeReactions } from "./creature-state-leaves.ts";
import { interruptedProcedureSubject } from "./subject-continuation-phase.ts";

/**
 * Whether the creature that holds a readied spell can release it: the release
 * is its Reaction (rules-glossary.md, "Ready [Action]"), whether a Reaction
 * window or the table's act starts it.
 */
export function casterCanReleaseReadiedSpell(
  state: BattleState,
  casterId: CombatantId,
): boolean {
  const caster = state.combatants.get(casterId);
  return (
    combatantCanTakeReactions(state, caster) &&
    // A creature in the form a spell gave it can't cast spells.
    caster?.trueForm === undefined
  );
}

/**
 * Whether the caster is releasing its readied spell now: as the Reaction that a
 * window waits for, or as the act that a window interrupted. A spell being
 * released is no longer held (ASSUMPTIONS.md A190).
 */
export function readiedSpellIsBeingReleased(
  { interruptStack }: BattleState,
  casterId: CombatantId,
): boolean {
  return interruptStack.some(
    (entry) =>
      entry.kind === "interruptCheckpoint" &&
      [
        entry.frame.activeInterrupt?.subject,
        interruptedProcedureSubject(entry.frame.continuation),
      ].some((work) => work !== undefined && isReleaseBy(work, casterId)),
  );
}

const isReleaseBy = (work: BattleSubject, casterId: CombatantId): boolean =>
  work.tag === "runtimeCommand" &&
  work.command === "releaseReadiedSpell" &&
  work.readiedSpellCasterId === casterId;
